import uuid
from sqlalchemy import Column, String, Integer, Float, Date, Time, DateTime, Text, ForeignKey, JSON, Index, text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from app.models.models import Base
from app.core.timezone import now_ist_naive


class Inquest(Base):
    __tablename__ = "inquests"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_id = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="SET NULL"), nullable=True)
    io_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    case_ref_no = Column(String(100), index=True, nullable=True)

    # 1. Case Docket
    crime_number = Column(String(50), nullable=False)
    crime_year = Column(Integer, nullable=False)
    udr_number = Column(String(50), nullable=True)  # Unnatural Death Report number
    police_station_name = Column(Text, nullable=False)
    district = Column(Text, nullable=True)
    sub_division = Column(Text, nullable=True)
    sections_of_law = Column(Text, nullable=False)

    # 2. Timing
    inspection_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=True)

    # 3. Investigating Officer (Kannada Details)
    io_name = Column(Text, nullable=True)
    io_designation = Column(Text, nullable=True)

    # 4. Deceased Details (Form 145 Q2)
    deceased_name = Column(Text, nullable=True)
    deceased_gender = Column(String(20), nullable=True)
    deceased_age = Column(Integer, nullable=True)
    deceased_caste = Column(Text, nullable=True)
    deceased_father_husband = Column(Text, nullable=True)
    deceased_address = Column(Text, nullable=True)
    deceased_occupation = Column(Text, nullable=True)
    deceased_count = Column(Integer, default=1)  # Number of deceased

    # 5. Source Context (Audio + Transcript)
    raw_transcript_text = Column(Text, nullable=True)
    audio_path = Column(Text, nullable=True)
    complainant_name = Column(Text, nullable=True)
    complaint_letter_text = Column(Text, nullable=True)

    # 6. Form 145 — All 28 Q&A answers stored as structured JSONB
    # {"q1": "...", "q2": "...", ..., "q28_start": "...", "q28_end": "..."}
    form_145_data = Column(JSONB, nullable=True, default={})

    # 7. Workstation State & Registry
    inquest_ref_no = Column(String(100), index=True, nullable=True)
    draft_step = Column(Integer, default=1)
    letter_language = Column(String(20), default="kn")
    status = Column(String(50), default="draft")  # draft, finalized
    created_at = Column(DateTime, default=now_ist_naive)
    updated_at = Column(DateTime, default=now_ist_naive, onupdate=now_ist_naive)

    # 8. Supporting Evidence & Media Attachments
    supporting_documents = Column(JSONB, nullable=True, default=[])

    # Panch Witnesses (Form 145 Q1 — mandatory 2 independent panchas)
    panchas = relationship("InquestPanch", back_populates="inquest", cascade="all, delete-orphan", order_by="InquestPanch.panch_order")

    __table_args__ = (
        Index("idx_inquest_crime_yr", "crime_number", "crime_year"),
        Index("idx_inquest_station_status", "station_id", "status"),
        Index(
            "uq_inquests_station_ref",
            "station_id",
            "inquest_ref_no",
            unique=True,
            postgresql_where=text("inquest_ref_no IS NOT NULL AND inquest_ref_no != ''"),
            sqlite_where=text("inquest_ref_no IS NOT NULL AND inquest_ref_no != ''"),
        ),
    )


class InquestPanch(Base):
    __tablename__ = "inquest_panchas"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    inquest_id = Column(UUID(as_uuid=True), ForeignKey("inquests.id", ondelete="CASCADE"), nullable=False)
    panch_order = Column(Integer, nullable=False)  # 1 or 2
    full_name = Column(Text, nullable=False)
    father_name = Column(Text, nullable=True)
    age = Column(Integer, nullable=False)
    caste = Column(Text, nullable=True)
    occupation = Column(Text, nullable=True)
    address = Column(Text, nullable=False)
    mobile_number = Column(String(50), nullable=True)

    inquest = relationship("Inquest", back_populates="panchas")
