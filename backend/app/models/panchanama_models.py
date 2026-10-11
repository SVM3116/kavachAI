import uuid
from sqlalchemy import Column, String, Integer, Float, Date, Time, DateTime, Text, ForeignKey, JSON, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from app.models.models import Base
from app.core.timezone import now_ist_naive

class Panchanama(Base):
    __tablename__ = "panchanamas"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_id = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="SET NULL"), nullable=True)
    io_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    case_ref_no = Column(String(100), index=True, nullable=True)

    # 1. Case Docket
    crime_number = Column(String(50), nullable=False)
    crime_year = Column(Integer, nullable=False)
    police_station_name = Column(Text, nullable=False)
    sections_of_law = Column(Text, nullable=False)
    panchanama_type = Column(String(50), nullable=False)  # spot_panchanama, seizure_panchanama, search_raid_panchanama, digital_panchanama, property_release_panchanama

    # 2. Timing
    inspection_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=True)

    # 3. Investigating Officer (Kannada Details)
    io_name = Column(Text, nullable=True)
    io_designation = Column(Text, nullable=True)

    # 4. Source Context
    complainant_name = Column(Text, nullable=True)
    complaint_letter_text = Column(Text, nullable=True)
    raw_transcript_text = Column(Text, nullable=True)

    # 4. Authentic VTU 3-Paragraph Narrative
    body_paragraph_1 = Column(Text, nullable=True)  # Scribe opening, summoning, notice, consent, complainant intro
    body_paragraph_2 = Column(Text, nullable=True)  # Scene forensics, road features, bold bullet boundaries, nil seizure
    concluding_paragraph = Column(Text, nullable=True)  # Read-over clause, timing, and confirmation statement

    # 5. Type-Specific & Workstation State
    type_specific_data = Column(JSON, nullable=True)
    panchanama_ref_no = Column(String(100), index=True, nullable=True)
    draft_step = Column(Integer, default=1)
    letter_language = Column(String(20), default="kn")
    status = Column(String(50), default="draft")  # draft, finalized
    created_at = Column(DateTime, default=now_ist_naive)
    updated_at = Column(DateTime, default=now_ist_naive, onupdate=now_ist_naive)

    # 6. Supporting Evidence & Media Attachments (Matches complaints.supporting_documents)
    supporting_documents = Column(JSONB, nullable=True, default=[])
    audio_path = Column(Text, nullable=True)

    # 7. Companion Panch Legal Documents (Section 179 BNSS Notice & Form 29 Oppige Patra)
    companion_docs = Column(JSONB, nullable=True, default={})

    # Panch Witnesses (Legally mandatory 2 independent panchas under BNSS §179 / KPM Order 1384)
    panchas = relationship("PanchanamaPanch", back_populates="panchanama", cascade="all, delete-orphan", order_by="PanchanamaPanch.panch_order")

    __table_args__ = (
        Index("idx_panchanama_crime_yr", "crime_number", "crime_year"),
        Index("idx_panchanama_station_status", "station_id", "status"),
        Index("ix_panchanamas_station_ref", "station_id", "panchanama_ref_no"),
    )


class PanchanamaPanch(Base):
    __tablename__ = "panchanama_panchas"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    panchanama_id = Column(UUID(as_uuid=True), ForeignKey("panchanamas.id", ondelete="CASCADE"), nullable=False)
    panch_order = Column(Integer, nullable=False)  # 1 or 2
    full_name = Column(Text, nullable=False)
    father_name = Column(Text, nullable=True)
    age = Column(Integer, nullable=False)
    caste = Column(Text, nullable=True)
    occupation = Column(Text, nullable=True)
    address = Column(Text, nullable=False)
    mobile_number = Column(String(50), nullable=True)

    panchanama = relationship("Panchanama", back_populates="panchas")
