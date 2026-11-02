from .gemini_service import transcribe_audio_gemini_sync, sanitize_model_name

def transcribe_audio(client, model_name: str, file_path: str, language_hint: str = 'kn') -> tuple[str, float]:
    """
    Transcribes an audio file. Strictly routes to Google Gemini 3.5 Flash on Vertex AI.
    Returns (transcript, latency_seconds).
    This is a synchronous wrapper — use asyncio executor when calling from async endpoints.
    """
    resolved_model = sanitize_model_name(model_name)
    return transcribe_audio_gemini_sync(client, file_path, model_name=resolved_model, language=language_hint)
