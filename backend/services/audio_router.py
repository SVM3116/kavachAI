from .gemini_service import transcribe_audio_gemini_sync

def transcribe_audio(client, model_name: str, file_path: str, language_hint: str = 'kn') -> tuple[str, float]:
    """
    Transcribes an audio file. Routes to Google Gemini.
    Returns (transcript, latency_seconds).
    This is a synchronous wrapper — use asyncio executor when calling from async endpoints.
    """
    if "gemini" in model_name:
        return transcribe_audio_gemini_sync(client, file_path, model_name=model_name, language=language_hint)
    else:
        raise ValueError(f"Unsupported model: {model_name}")
