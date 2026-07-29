from .audio_router import (
    transcribe_audio,
)
from .translation_service import (
    translate_english_to_kannada_gemini,
    is_kannada_text,
    clean_json_wrapping,
)

# Backwards compatible alias for Gemini translation
translate_english_to_kannada = translate_english_to_kannada_gemini

from .complaint_letter_service import (
    extract_complaint_fields,
    generate_complaint_letter,
    extract_names_from_narrative,
    strip_transcript_metadata,
    extract_chronological_fact_list,
    check_and_align_narrative_names,
)
