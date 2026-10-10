"""
audio/processor.py — KavachAI Audio Processing Pipeline
Handles audio duration detection, chunking, and noise enhancement.
Platform-aware: uses system ffmpeg on Linux, optional DeepFilterNet if available.
"""
import os
import math
import uuid
import shutil
import subprocess
import logging
import threading
import asyncio
import functools
from typing import Optional, List
from concurrent.futures import ThreadPoolExecutor

from config import config

logger = logging.getLogger("kavachai.audio")

# Use system ffmpeg from PATH (Linux apt-get install, or Windows PATH)
FFMPEG_PATH = config.FFMPEG_PATH or "ffmpeg"

from pydub import AudioSegment

# ── Resource-Bounded Concurrency Architecture for CPU-Heavy Audio Processing (BUG-13) ──
# Bounded workers and per-subprocess thread limits ensure DeepFilterNet does not starve
# Uvicorn / FastAPI request threads or exhaust server CPU cores under concurrent traffic.
MAX_CONCURRENT_AUDIO_WORKERS = max(1, min(2, (os.cpu_count() or 2) // 2))
AUDIO_WORKER_SEMAPHORE = threading.Semaphore(MAX_CONCURRENT_AUDIO_WORKERS)
AUDIO_EXECUTOR = ThreadPoolExecutor(
    max_workers=MAX_CONCURRENT_AUDIO_WORKERS,
    thread_name_prefix="kavach_audio_worker"
)


def get_file_size_mb(file_path: str) -> float:
    """Returns the size of the file in Megabytes."""
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")
    return os.path.getsize(file_path) / (1024 * 1024)


def get_audio_duration_minutes(file_path: str) -> float:
    """Returns the duration of the audio file in minutes."""
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")
    try:
        audio = AudioSegment.from_file(file_path)
        return len(audio) / 60000.0
    except Exception:
        # Fallback for WAV files
        if file_path.lower().endswith(".wav"):
            import wave
            try:
                with wave.open(file_path, 'r') as w:
                    frames = w.getnframes()
                    rate = w.getframerate()
                    return (frames / float(rate)) / 60.0
            except Exception:
                pass
        return 0.0


def chunk_audio(file_path: str, max_size_mb: float = 24.0, output_dir: Optional[str] = None) -> List[str]:
    """
    Splits audio files exceeding max_size_mb into smaller chunks.
    Returns list of file paths (original if no splitting needed).
    """
    file_size_mb = get_file_size_mb(file_path)

    if file_size_mb <= max_size_mb:
        return [os.path.abspath(file_path)]

    logger.info("Splitting audio file", extra={"size_mb": round(file_size_mb, 2), "threshold_mb": max_size_mb})

    if output_dir is None:
        output_dir = os.path.join(os.path.dirname(os.path.abspath(file_path)), f"temp_chunks_{uuid.uuid4().hex}")

    os.makedirs(output_dir, exist_ok=True)

    try:
        audio = AudioSegment.from_file(file_path)
    except Exception as e:
        raise RuntimeError(
            f"Failed to load audio file {file_path}. Ensure 'ffmpeg' is installed.\nError: {e}"
        ) from e

    duration_ms = len(audio)
    num_chunks = math.ceil(file_size_mb / max_size_mb)
    chunk_duration_ms = math.floor(duration_ms / num_chunks)

    chunk_paths = []
    base_name = os.path.splitext(os.path.basename(file_path))[0]
    ext = os.path.splitext(file_path)[1].lower()
    export_format = ext.replace(".", "")

    if export_format == "m4a":
        export_format = "ipod"

    for i in range(num_chunks):
        start_ms = i * chunk_duration_ms
        end_ms = (i + 1) * chunk_duration_ms if i < num_chunks - 1 else duration_ms

        chunk = audio[start_ms:end_ms]
        chunk_name = f"{base_name}_chunk_{i+1}{ext}"
        chunk_path = os.path.join(output_dir, chunk_name)

        logger.info("Exporting chunk", extra={"chunk": f"{i+1}/{num_chunks}", "start_s": round(start_ms/1000, 1), "end_s": round(end_ms/1000, 1)})
        chunk.export(chunk_path, format=export_format if export_format != "m4a" else None)

        chunk_size = get_file_size_mb(chunk_path)
        if chunk_size > max_size_mb:
            logger.warning("Chunk still exceeds limit", extra={"chunk": i+1, "size_mb": round(chunk_size, 2)})

        chunk_paths.append(os.path.abspath(chunk_path))

    return chunk_paths


def cleanup_chunks(chunk_paths: List[str], original_file_path: str) -> None:
    """Deletes temporary chunk files from disk."""
    abs_orig = os.path.abspath(original_file_path)
    for path in chunk_paths:
        if os.path.abspath(path) != abs_orig:
            try:
                if os.path.exists(path):
                    os.remove(path)
                    logger.debug("Cleaned up chunk", extra={"path": path})
            except Exception as e:
                logger.warning("Failed to delete chunk", extra={"path": path, "error": str(e)})

    if chunk_paths and os.path.abspath(chunk_paths[0]) != abs_orig:
        temp_dir = os.path.dirname(chunk_paths[0])
        try:
            if os.path.exists(temp_dir) and not os.listdir(temp_dir):
                os.rmdir(temp_dir)
        except Exception:
            pass


def _find_deepfilter_binary() -> str:
    """
    Finds the DeepFilterNet binary on the system.
    Checks: system PATH 'deep-filter', then platform-specific locations.
    Returns empty string if not found.
    """
    # Check system PATH first (works on both Linux and Windows)
    if shutil.which("deep-filter"):
        return "deep-filter"

    # Check local bin directory (platform-aware)
    bin_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "bin"))
    if os.path.isdir(bin_dir):
        # Linux binary
        linux_path = os.path.join(bin_dir, "deep-filter")
        if os.path.isfile(linux_path) and os.access(linux_path, os.X_OK):
            return linux_path
        # Windows binary
        win_path = os.path.join(bin_dir, "deep-filter.exe")
        if os.path.isfile(win_path):
            return win_path

    return ""


def clean_audio_file(file_path: str, timeout_seconds: float = 120.0) -> str:
    """
    Cleans background noise and enhances voice quality.
    Uses DeepFilterNet with bounded concurrency and resource limits (BUG-13).
    Returns the path to the enhanced audio file.
    """
    import tempfile

    abs_path = os.path.abspath(file_path)
    if not os.path.exists(abs_path):
        raise FileNotFoundError(f"Audio file to clean not found: {abs_path}")

    # Acquire bounded concurrency semaphore with timeout to prevent queuing starvation
    acquired = AUDIO_WORKER_SEMAPHORE.acquire(timeout=timeout_seconds)
    if not acquired:
        logger.warning(
            "Audio processing queue full or timed out waiting for worker slot. "
            "Falling back safely to standard audio."
        )
        return abs_path

    temp_dir = tempfile.gettempdir()
    input_wav = os.path.join(temp_dir, f"input_pcm_{uuid.uuid4().hex}.wav")
    df_out_dir = os.path.join(temp_dir, f"df_out_{uuid.uuid4().hex}")
    os.makedirs(df_out_dir, exist_ok=True)
    enhanced_final = os.path.join(temp_dir, f"enhanced_{uuid.uuid4().hex}.wav")

    logger.info("Starting audio preprocessing", extra={"input": abs_path})

    try:
        # Sensible thread allocation per worker to avoid saturating all CPU cores
        threads_per_worker = str(max(1, min(2, (os.cpu_count() or 2) // MAX_CONCURRENT_AUDIO_WORKERS)))

        # 1. Convert input to 48kHz mono WAV PCM using system ffmpeg (bounded threads)
        cmd_decode = [
            FFMPEG_PATH, "-y", "-threads", threads_per_worker, "-i", abs_path,
            "-ac", "1", "-ar", "48000",
            "-threads", threads_per_worker,
            input_wav
        ]
        subprocess.run(cmd_decode, capture_output=True, text=True, check=True)

        # 2. DeepFilterNet noise enhancement — bounded threads & timeout protection
        deep_filter_exe = _find_deepfilter_binary()
        if deep_filter_exe:
            cmd_df = [deep_filter_exe, "-o", df_out_dir, input_wav]
            df_env = os.environ.copy()
            df_env["RAYON_NUM_THREADS"] = threads_per_worker
            df_env["OMP_NUM_THREADS"] = threads_per_worker
            df_env["MKL_NUM_THREADS"] = threads_per_worker
            df_env["OPENBLAS_NUM_THREADS"] = threads_per_worker
            df_result = subprocess.run(cmd_df, capture_output=True, text=True, env=df_env, timeout=timeout_seconds)
            if df_result.returncode != 0:
                raise RuntimeError(f"deep-filter failed (code {df_result.returncode}): {df_result.stderr[:300]}")
            df_output_file = os.path.join(df_out_dir, os.path.basename(input_wav))
            if os.path.exists(df_output_file):
                logger.info("DeepFilterNet enhancement SUCCESS", extra={"output": df_output_file})
                shutil.move(df_output_file, enhanced_final)
            else:
                actual_files = os.listdir(df_out_dir) if os.path.exists(df_out_dir) else []
                raise RuntimeError(f"deep-filter ran but output file not found. Expected: {df_output_file}, Found: {actual_files}")
        else:
            logger.error("DeepFilterNet binary not found in PATH or local bin dir!")
            raise RuntimeError("DeepFilterNet binary 'deep-filter' not found. Cannot clean audio without it.")

        # Clean up temporary files
        if os.path.exists(input_wav):
            try:
                os.remove(input_wav)
            except Exception:
                pass
        if os.path.exists(df_out_dir):
            shutil.rmtree(df_out_dir, ignore_errors=True)

        logger.info("Audio preprocessing completed", extra={"output": enhanced_final})
        return enhanced_final

    except Exception as e:
        logger.warning("Audio preprocessing failed, falling back to converted audio", extra={"error": str(e)})
        if os.path.exists(df_out_dir):
            shutil.rmtree(df_out_dir, ignore_errors=True)
        # If input_wav was decoded by ffmpeg, return it so caller gets a valid WAV (not raw MP4/video)
        if os.path.exists(input_wav):
            if os.path.getsize(input_wav) > 1000:
                try:
                    shutil.move(input_wav, enhanced_final)
                    return enhanced_final
                except Exception:
                    return input_wav
            else:
                try:
                    os.remove(input_wav)
                except Exception:
                    pass
        return abs_path

    finally:
        AUDIO_WORKER_SEMAPHORE.release()


async def clean_audio_file_async(file_path: str, timeout_seconds: float = 120.0) -> str:
    """
    Asynchronous non-blocking wrapper that runs audio enhancement in the dedicated bounded
    AUDIO_EXECUTOR, preventing CPU-heavy DeepFilterNet from blocking the FastAPI event loop.
    """
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(
        AUDIO_EXECUTOR,
        functools.partial(clean_audio_file, file_path, timeout_seconds)
    )


def convert_to_mp3(input_path: str, output_path: Optional[str] = None) -> str:
    """
    Converts any audio/video container (MP4, M4A, WAV, WEBM, OGG, etc.) to 128kbps MP3.
    Ensures video streams are stripped (-vn) so that Gemini or web players receive pure audio.
    Returns the path to the converted MP3 file.
    """
    import tempfile
    abs_input = os.path.abspath(input_path)
    if not os.path.exists(abs_input):
        raise FileNotFoundError(f"Input file not found for MP3 conversion: {abs_input}")

    if output_path is None:
        temp_dir = tempfile.gettempdir()
        output_path = os.path.join(temp_dir, f"converted_{uuid.uuid4().hex}.mp3")

    cmd = [
        FFMPEG_PATH, "-y", "-i", abs_input,
        "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k",
        output_path
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if res.returncode != 0 or not os.path.exists(output_path) or os.path.getsize(output_path) < 100:
        if os.path.exists(output_path):
            try:
                os.remove(output_path)
            except Exception:
                pass
        raise RuntimeError(f"FFmpeg MP3 conversion failed: {res.stderr[:300]}")

    return output_path

