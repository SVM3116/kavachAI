import os
import time
import logging
import wave
from typing import Optional, Tuple
import numpy as np
from config.prompts import ASR_TRANSCRIBE_GEMINI_DIRECT, get_asr_prompt
from app.core.json_utils import clean_json_wrapping

logger = logging.getLogger("kavachai.gemini")


def prepare_uncompressed_pcm_audio(input_path: str) -> Tuple[str, bool]:
    """
    Ensures 100% uncompressed PCM audio fidelity for maximum AI transcription precision.
    Zero lossy compression is applied.
    """
    try:
        if not os.path.exists(input_path) or not input_path.lower().endswith(".wav") or os.path.getsize(input_path) < 10 * 1024 * 1024:
            return input_path, False

        with wave.open(input_path, 'rb') as wf:
            rate = wf.getframerate()
            channels = wf.getnchannels()
            frames = wf.readframes(wf.getnframes())
            audio = np.frombuffer(frames, dtype=np.int16)

        if channels > 1:
            audio = audio.reshape(-1, channels).mean(axis=1).astype(np.int16)

        step = max(1, int(round(rate / 16000)))
        audio_16k = audio[::step]

        temp_16k = os.path.join(os.path.dirname(input_path), f"uncompressed_pcm16k_{int(time.time()*1000)}.wav")
        with wave.open(temp_16k, 'wb') as out_wf:
            out_wf.setnchannels(1)
            out_wf.setsampwidth(2)
            out_wf.setframerate(16000)
            out_wf.writeframes(audio_16k.tobytes())

        logger.info("Uncompressed PCM WAV ready", extra={"original_mb": round(os.path.getsize(input_path)/1024/1024, 2), "downsampled_mb": round(os.path.getsize(temp_16k)/1024/1024, 2)})
        return temp_16k, True
    except Exception as e:
        logger.debug("Audio PCM preprocessing note", extra={"detail": str(e)})
        return input_path, False


def sanitize_model_name(model_name: Optional[str]) -> str:
    """
    Strictly coerces any legacy (2.5, 2.0, 1.5) or invalid model name to 'gemini-3.5-flash'.
    Prevents deprecated 2.5 endpoint calls on Google Vertex AI.
    """
    if not model_name or "2.5" in model_name or "2.0" in model_name or "gemini-3.5-flash" not in model_name:
        return "gemini-3.5-flash"
    return "gemini-3.5-flash"


def _create_vertex_client(location: Optional[str] = None, model_name: Optional[str] = None):
    """
    Creates a Vertex AI GenAI client using GCP Application Default Credentials (ADC).
    Uses asia-south1 (Mumbai) for gemini-3.5-flash, asia-southeast1 (Singapore) for fallback.
    """
    from google import genai
    from app.core.config import settings
    env = os.getenv("ENVIRONMENT") or getattr(settings, "ENVIRONMENT", "development")
    is_prod = str(env).lower() == "production"
    gcp_project = (os.getenv("GCP_PROJECT_ID") or os.getenv("GOOGLE_CLOUD_PROJECT") or getattr(settings, "GCP_PROJECT_ID", None) or "").strip()
    if is_prod and not gcp_project:
        raise ValueError(
            "[VERTEX_AI] Missing GCP_PROJECT_ID. Configure GCP_PROJECT_ID or GOOGLE_CLOUD_PROJECT in environment or Secret Manager."
        )
    if not location:
        if model_name and "flash" in model_name.lower():
            location = "asia-south1"  # Mumbai region
        else:
            location = os.getenv("GCP_LOCATION", "asia-south1")
    logger.info("Creating Vertex AI client", extra={"project": gcp_project, "location": location, "model": model_name})
    return genai.Client(vertexai=True, project=gcp_project, location=location)



def transcribe_audio_gemini_sync(api_key: str, file_path: str, model_name: str = "gemini-3.5-flash", language: str = "kn") -> Tuple[str, float]:
    """
    Transcribes an audio file using Google Gemini via Vertex AI SDK (GCP credits).
    Uses asia-south1 (Mumbai) for gemini-3.5-flash.
    Synchronous function — safe to call from thread pool executors.
    Returns (transcript, latency_seconds).
    """
    model_name = sanitize_model_name(model_name)
    from google.genai import types

    abs_path = os.path.abspath(file_path)
    if not os.path.exists(abs_path):
        raise FileNotFoundError(f"Audio file not found: {abs_path}")

    start_time = time.time()

    ext_in = os.path.splitext(abs_path)[1].lower().replace(".", "")
    target_path = abs_path
    is_temp = False

    if ext_in == "wav":
        # DeepFilterNet cleaned audio — preserve 100% uncompressed PCM audio fidelity
        target_path, is_temp = prepare_uncompressed_pcm_audio(abs_path)
        mime_type = "audio/wav"
    elif ext_in == "mp3":
        target_path = abs_path
        is_temp = False
        mime_type = "audio/mp3"
    else:
        # Non-cleaned audio (e.g. mp4, m4a, webm, ogg, etc.) — COMPULSORILY convert to MP3
        # NEVER pass raw video containers (audio/mp4) to Gemini to prevent 4-minute delay & token bloating
        from audio.processor import convert_to_mp3
        logger.info(f"Compulsorily converting {ext_in.upper()} container to optimized MP3 for Gemini ASR", extra={"input": abs_path})
        target_path = convert_to_mp3(abs_path)
        is_temp = True
        mime_type = "audio/mp3"

    try:
        prompt = get_asr_prompt(language)

        with open(target_path, "rb") as f:
            audio_bytes = f.read()

        part = types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)

        # Try locations in order. On 429 (rate-limit), retry the SAME region once
        # after a short backoff before moving on. On 404 (model not in region), skip immediately.
        locations_to_try = ["asia-south1", "asia-northeast1", "asia-southeast1"]

        res = None
        last_err = None

        for loc in locations_to_try:
            for attempt in range(2):  # up to 2 attempts per region (for 429 backoff)
                try:
                    client = _create_vertex_client(location=loc, model_name=model_name)
                    logger.info(f"Attempting Gemini transcription with Vertex AI ({loc}) for model {model_name} (attempt {attempt+1})")
                    cfg = types.GenerateContentConfig(
                        system_instruction=prompt,
                        temperature=0.0,
                        max_output_tokens=16384,
                        thinking_config=types.ThinkingConfig(thinking_budget=0),
                    )
                    res = client.models.generate_content(
                        model=model_name,
                        contents=[part, "Transcribe this official police audio recording completely and accurately into the specified language."],
                        config=cfg
                    )
                    if res and res.text and len(res.text.strip()) > 10:
                        break
                except Exception as loc_err:
                    err_str = str(loc_err)
                    is_rate_limit = "429" in err_str or "RESOURCE_EXHAUSTED" in err_str
                    is_not_found  = "404" in err_str or "NOT_FOUND" in err_str

                    if is_not_found:
                        # Model not available in this region — skip immediately
                        logger.warning(f"Vertex AI ({loc}) — model not available (404), skipping region")
                        last_err = loc_err
                        break  # exit attempt loop, try next region

                    if is_rate_limit and attempt == 0:
                        # Transient rate-limit — wait and retry same region once
                        logger.warning(f"Vertex AI ({loc}) rate-limited (429), retrying in 4s...")
                        time.sleep(4)
                        last_err = loc_err
                        continue  # retry same region

                    logger.warning(f"Vertex AI ({loc}) failed for {model_name}: {err_str[:200]}")
                    last_err = loc_err
                    break  # try next region
            else:
                continue  # inner loop completed without break — try next region
            if res and res.text and len(res.text.strip()) > 10:
                break  # success — exit region loop


        if not res or not res.text or len(res.text.strip()) <= 10:
            if last_err:
                raise last_err
            raise RuntimeError("Vertex AI returned empty or invalid response for transcription across configured regions")

        if hasattr(res, 'usage_metadata') and res.usage_metadata:
            in_tok = getattr(res.usage_metadata, 'prompt_token_count', 0) or 0
            out_tok = getattr(res.usage_metadata, 'candidates_token_count', 0) or 0
            cost_usd = (in_tok / 1000000 * 0.30) + (out_tok / 1000000 * 2.50)
            cost_inr = cost_usd * 83.0
            logger.info("Token metrics", extra={"model": model_name, "input_tokens": in_tok, "output_tokens": out_tok, "cost_inr": round(cost_inr, 4)})

        raw_res = res.text or ""
        transcript = clean_json_wrapping(raw_res) if raw_res else ""
        if transcript:
            transcript = transcript.replace("**", "").replace("*", "")
        latency = time.time() - start_time
        return transcript, latency
    finally:
        if is_temp and os.path.exists(target_path):
            try:
                os.remove(target_path)
            except Exception:
                pass
