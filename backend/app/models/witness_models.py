import uuid
from sqlalchemy import Column, String, Integer, Date, Time, DateTime, Text, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from app.models.models import Base
from app.core.timezone import now_ist_naive


class WitnessStatement(Base):
    """
    Witness Statement Table (Section 180 Bharatiya Nagarik Suraksha Sanhita, 2023 / former Sec 161 CrPC).
    Stores witness statements, auto-extracted demographics, first-person narrative paragraphs,
    supporting evidence proofs, and audio recordings.
    """
    __tablename__ = "witness_statements"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_id = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="SET NULL"), nullable=True)
    io_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    case_ref_no = Column(String(100), index=True, nullable=True)
    witness_ref_no = Column(String(100), index=True, nullable=True)  # Format: WS/{crime_no}/{crime_year}/{seq:02d}

    # 1. Case Docket & Category
    crime_number = Column(String(50), nullable=False, default="Draft")
    crime_year = Column(Integer, nullable=False, default=2026)
    police_station_name = Column(Text, nullable=False)
    district = Column(Text, nullable=True)
    sections_of_law = Column(Text, nullable=False, default="Under Investigation")
    statement_category = Column(
        String(100),
        nullable=False,
        default="general_witness"
    )  # eye_witness, injured_victim, restatement, scene_witness, deceased_relative, general_witness

    # 2. Witness Demographics (AI Extracted from Audio Transcript in Step 4)
    witness_name = Column(Text, nullable=True)
    witness_relation_type = Column(String(50), nullable=True)  # "ತಂದೆ" / "ಗಂಡ"
    witness_relative_name = Column(Text, nullable=True)
    witness_age = Column(Integer, nullable=True)
    witness_caste = Column(Text, nullable=True)
    witness_occupation = Column(Text, nullable=True)
    witness_address = Column(Text, nullable=True)
    witness_mobile = Column(String(50), nullable=True)

    # 3. Statement Narrative Content (Kannada)
    preamble_text = Column(Text, nullable=True)        # Formal scribe introduction
    statement_body_1 = Column(Text, nullable=True)     # Chronological background
    statement_body_2 = Column(Text, nullable=True)     # Direct crime occurrence observations
    statement_body_3 = Column(Text, nullable=True)     # Post-incident conduct / readiness to testify
    concluding_formula = Column(Text, nullable=True)   # "ಓ.ಹೇ.ಕೇ.ಸ.ಇ." (Statutory: no signature)
    full_statement_text = Column(Text, nullable=True)

    # 4. Investigating Officer (Kannada Details) & Timing
    io_name = Column(Text, nullable=True)
    io_designation = Column(Text, nullable=True)
    io_station = Column(Text, nullable=True)
    statement_date = Column(Date, nullable=True)
    statement_time = Column(Time, nullable=True)

    # 5. Source Audio & Transcripts
    audio_path = Column(Text, nullable=True)
    raw_transcript_text = Column(Text, nullable=True)

    # 6. Supporting Documents / Evidence Proofs (SHA-256 Hashed JSONB Array)
    supporting_documents = Column(JSONB, nullable=True, default=[])

    # 7. Workstation Workflow State & Audit
    status = Column(String(50), nullable=False, default="draft")  # draft, finalized
    draft_step = Column(Integer, nullable=False, default=1)
    letter_language = Column(String(20), default="kn")
    created_at = Column(DateTime, default=now_ist_naive)
    updated_at = Column(DateTime, default=now_ist_naive, onupdate=now_ist_naive)

    __table_args__ = (
        Index("idx_witness_crime_yr", "crime_number", "crime_year"),
        Index("idx_witness_station_status", "station_id", "status"),
        Index("idx_witness_category", "statement_category"),
        Index("uq_witness_station_ref", "station_id", "witness_ref_no", unique=True),
    )
