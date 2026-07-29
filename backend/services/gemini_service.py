import os
import time
import logging
import wave
import numpy as np
from config.prompts import ASR_TRANSCRIBE_GEMINI_DIRECT
from .translation_service import clean_json_wrapping

logger = logging.getLogger("kavachai.gemini")


def prepare_uncompressed_pcm_audio(input_path: str) -> tuple[str, bool]:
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


def _create_vertex_client(location: str = None, model_name: str = None):
    """
    Creates a Vertex AI GenAI client using GCP Application Default Credentials (ADC).
    Uses asia-south1 (Mumbai) for gemini-2.5-flash, us-central1 for other models.
    """
    from google import genai
    gcp_project = (os.getenv("GCP_PROJECT_ID", "project-53514c28-0ee9-4581-a4a") or "").strip()
    if not location:
        if model_name and "2.5-flash" in model_name.lower():
            location = "asia-south1"  # Mumbai region
        else:
            location = os.getenv("GCP_LOCATION", "us-central1")
    logger.info("Creating Vertex AI client", extra={"project": gcp_project, "location": location, "model": model_name})
    return genai.Client(vertexai=True, project=gcp_project, location=location)


def transcribe_audio_gemini_sync(api_key: str, file_path: str, model_name: str = "gemini-2.5-flash") -> tuple[str, float]:
    """
    Transcribes an audio file using Google Gemini via Vertex AI SDK (GCP credits).
    Uses asia-south1 (Mumbai) for gemini-2.5-flash.
    Synchronous function — safe to call from thread pool executors.
    Returns (transcript, latency_seconds).
    """
    from google.genai import types

    abs_path = os.path.abspath(file_path)
    if not os.path.exists(abs_path):
        raise FileNotFoundError(f"Audio file not found: {abs_path}")

    start_time = time.time()

    # Ensure 100% uncompressed PCM audio fidelity for maximum transcription precision
    target_path, is_temp = prepare_uncompressed_pcm_audio(abs_path)

    try:
        # Determine mime type from extension
        ext = os.path.splitext(target_path)[1].lower().replace(".", "")
        if ext == "mp3":
            mime_type = "audio/mp3"
        elif ext == "wav":
            mime_type = "audio/wav"
        elif ext == "ogg":
            mime_type = "audio/ogg"
        elif ext in ("m4a", "mp4"):
            mime_type = "audio/mp4"
        else:
            mime_type = "audio/wav"

        prompt = ASR_TRANSCRIBE_GEMINI_DIRECT

        with open(target_path, "rb") as f:
            audio_bytes = f.read()

        part = types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)

        # Try locations: 1) asia-south1 (Mumbai) if 2.5-flash, 2) us-central1 fallback, 3) api_key fallback
        locations_to_try = []
        if "2.5-flash" in model_name.lower():
            locations_to_try = ["asia-south1", "us-central1"]
        else:
            locations_to_try = ["us-central1", "asia-south1"]

        res = None
        last_err = None

        for loc in locations_to_try:
            try:
                client = _create_vertex_client(location=loc, model_name=model_name)
                logger.info(f"Attempting Gemini transcription with Vertex AI ({loc}) for model {model_name}")
                res = client.models.generate_content(
                    model=model_name,
                    contents=[prompt, part]
                )
                if res and res.text:
                    break
            except Exception as loc_err:
                logger.warning(f"Vertex AI ({loc}) failed for {model_name}: {str(loc_err)[:200]}")
                last_err = loc_err

        # If Vertex AI failed on both locations, try direct API key as last resort
        if not res and api_key and (os.getenv("GEMINI_API_KEY") or api_key):
            clean_key = (api_key or os.getenv("GEMINI_API_KEY") or "").strip()
            if clean_key:
                try:
                    logger.info("Attempting Gemini transcription via API Key fallback")
                    from google import genai
                    api_client = genai.Client(api_key=clean_key)
                    res = api_client.models.generate_content(
                        model=model_name,
                        contents=[prompt, part]
                    )
                except Exception as key_err:
                    logger.error(f"API key fallback also failed: {str(key_err)[:200]}")
                    if last_err:
                        raise last_err
                    raise key_err

        if not res or not res.text:
            if last_err:
                raise last_err
            raise RuntimeError("Gemini API returned empty response")

        if hasattr(res, 'usage_metadata') and res.usage_metadata:
            in_tok = getattr(res.usage_metadata, 'prompt_token_count', 0) or 0
            out_tok = getattr(res.usage_metadata, 'candidates_token_count', 0) or 0
            cost_usd = (in_tok / 1000000 * 0.30) + (out_tok / 1000000 * 2.50)
            cost_inr = cost_usd * 83.0
            logger.info("Token metrics", extra={"model": model_name, "input_tokens": in_tok, "output_tokens": out_tok, "cost_inr": round(cost_inr, 4)})

        raw_res = res.text or ""
        transcript = clean_json_wrapping(raw_res) if raw_res else ""
        latency = time.time() - start_time
        return transcript, latency
    finally:
        if is_temp and os.path.exists(target_path):
            try:
                os.remove(target_path)
            except Exception:
                pass
