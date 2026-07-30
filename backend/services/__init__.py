from .audio_router import (
    transcribe_audio,
)
from app.core.json_utils import (
    is_kannada_text,
    clean_json_wrapping,
)

from .complaint_letter_service import (
    extract_complaint_fields,
    generate_complaint_letter,
    extract_names_from_narrative,
    strip_transcript_metadata,
    extract_chronological_fact_list,
    check_and_align_narrative_names,
)
