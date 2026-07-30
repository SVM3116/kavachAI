import uuid
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, Integer, Boolean, BigInteger
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship, declarative_base
from app.core.timezone import now_ist_naive

Base = declarative_base()

class PoliceStation(Base):
    __tablename__ = "policestations"

    station_id     = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_code   = Column(String(32), unique=True, nullable=False, index=True)
    station_name   = Column(String(255), nullable=False)
    district       = Column(String(100), nullable=False)
    address        = Column(Text, nullable=True)
    contact_number = Column(String(20), nullable=True)
    created_at     = Column(DateTime, default=now_ist_naive)

    # Relationships
    users       = relationship("User", back_populates="station")
    complaints  = relationship("Complaint", back_populates="station")
    dashboard_stats = relationship("DashboardStatistics", back_populates="station", uselist=False)


class User(Base):
    __tablename__ = "users"

    user_id       = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_id    = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="SET NULL"), nullable=True)
    kgid_number   = Column(String(50), unique=True, nullable=False, index=True)
    full_name     = Column(String(255), nullable=False)
    designation   = Column(String(100), nullable=False)
    role          = Column(String(32), nullable=False) # developer / system_admin / officer
    email         = Column(String(255), unique=True, nullable=True)
    password_hash = Column(String(255), nullable=False)
    mobile_number     = Column(String(20), nullable=True)
    is_email_verified = Column(Boolean, default=False)
    is_mobile_verified= Column(Boolean, default=False)
    email_verified_at = Column(DateTime, nullable=True)
    mobile_verified_at= Column(DateTime, nullable=True)
    status            = Column(String(20), default="active")
    created_at        = Column(DateTime, default=now_ist_naive)

    # Relationships
    station     = relationship("PoliceStation", back_populates="users")
    complaints  = relationship("Complaint", back_populates="receiving_officer")


class StationComplaintSequence(Base):
    """Atomic station-wise annual complaint sequence generator table."""
    __tablename__ = "station_complaint_sequences"

    station_code     = Column(String(50), primary_key=True)
    sequence_year    = Column(Integer, primary_key=True)
    current_sequence = Column(Integer, default=0, nullable=False)
    updated_at       = Column(DateTime, default=now_ist_naive, onupdate=now_ist_naive)


class Complaint(Base):
    __tablename__ = "complaints"

    complaint_id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    complaint_reference_number = Column(String(64), unique=True, nullable=False, index=True)
    police_station_id          = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="RESTRICT"), nullable=False)
    receiving_officer_id       = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    
    received_on                = Column(DateTime, default=now_ist_naive)
    jurisdiction_details       = Column(String(255), nullable=False, default="Yes Within Jurisdiction")

    # Confirmation & Verification Details (Phase 3)
    verification_method        = Column(String(50), nullable=False, default="MANUAL_SIGNATURE")
    verification_status        = Column(String(50), nullable=False, default="RECORDED")
    verified_at                = Column(DateTime, nullable=True)

    # Complainant Details (PDF Sec 2)
    complainant_name            = Column(String(255), nullable=True)
    father_or_husband_name      = Column(String(255), nullable=True)
    age                         = Column(String(20), nullable=True)
    gender                      = Column(String(20), nullable=True)
    residential_address         = Column(Text, nullable=True)
    mobile_number               = Column(String(255), nullable=True)
    identification_details      = Column(String(255), nullable=True)
    complainant_otp_verified    = Column(Boolean, default=False)
    complainant_otp_verified_at = Column(DateTime, nullable=True)

    # Incident Details (PDF Sec 3)
    incident_date        = Column(String(50), nullable=True)
    incident_time        = Column(String(50), nullable=True)
    incident_location    = Column(Text, nullable=True)
    incident_description = Column(Text, nullable=True)
    nature_of_incident   = Column(String(100), nullable=True, index=True)

    # Narrative & Transcripts (PDF Sec 4)
    raw_transcript_text     = Column(Text, nullable=True)
    formal_complaint_letter = Column(Text, nullable=True)

    # Audio & Evidence Paths (PDF Sec 6)
    cleaned_audio_path   = Column(Text, nullable=True)
    supporting_documents = Column(JSONB, nullable=True, default=[])

    # Status & Workflow Progress (PDF Sec 7)
    complaint_status     = Column(String(32), nullable=False, default="Draft")
    draft_step           = Column(Integer, default=1)
    created_at           = Column(DateTime, default=now_ist_naive)
    updated_at           = Column(DateTime, default=now_ist_naive, onupdate=now_ist_naive)

    # Relationships
    station           = relationship("PoliceStation", back_populates="complaints")
    receiving_officer = relationship("User", back_populates="complaints")
    edit_history      = relationship("ComplaintEditHistory", back_populates="complaint", cascade="all, delete-orphan", order_by="ComplaintEditHistory.edited_at.desc()")
    edit_grants       = relationship("ComplaintEditGrant", back_populates="complaint", cascade="all, delete-orphan")


class RolePermission(Base):
    """DB-level role permissions — server-side enforcement layer on top of frontend roleAccess.js."""
    __tablename__ = "role_permissions"

    permission_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    role          = Column(String(32), nullable=False, index=True)   # developer / system_admin / officer
    module_name   = Column(String(50), nullable=False, index=True)   # complaints / users / stations / audit_logs / dashboard
    can_create    = Column(Boolean, default=False)
    can_view      = Column(Boolean, default=False)
    can_update    = Column(Boolean, default=False)
    can_delete    = Column(Boolean, default=False)
    can_approve   = Column(Boolean, default=False)
    created_at    = Column(DateTime, default=now_ist_naive)
    updated_at    = Column(DateTime, default=now_ist_naive, onupdate=now_ist_naive)


class ComplaintEditHistory(Base):
    """Field-level edit history for every update to a complaint record."""
    __tablename__ = "complaint_edit_history"

    history_id        = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    complaint_id      = Column(UUID(as_uuid=True), ForeignKey("complaints.complaint_id", ondelete="CASCADE"), nullable=False, index=True)
    edited_by_user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    edit_reason       = Column(Text, nullable=False)          # mandatory reason for edit
    fields_changed    = Column(JSONB, nullable=True)          # [{field, label, old_value, new_value}, ...]
    edited_at         = Column(DateTime, default=now_ist_naive, index=True)

    # Relationships
    complaint         = relationship("Complaint", back_populates="edit_history")
    editor            = relationship("User")


class ComplaintEditGrant(Base):
    """Controls which officers have been granted edit access to a specific complaint by a senior officer."""
    __tablename__ = "complaint_edit_grants"

    grant_id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    complaint_id       = Column(UUID(as_uuid=True), ForeignKey("complaints.complaint_id", ondelete="CASCADE"), nullable=False, index=True)
    granted_to_user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False)
    granted_by_user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    granted_at         = Column(DateTime, default=now_ist_naive)
    is_active          = Column(Boolean, default=True)
    revoked_at         = Column(DateTime, nullable=True)

    # Relationships
    complaint         = relationship("Complaint", back_populates="edit_grants")
    granted_to_user   = relationship("User", foreign_keys=[granted_to_user_id])
    granted_by_user   = relationship("User", foreign_keys=[granted_by_user_id])


# Alias for backward compatibility
CaseEditGrant = ComplaintEditGrant


class DashboardStatistics(Base):
    """
    Cached per-station dashboard statistics.
    Updated on every GET /api/dashboard/stats call.
    Avoids recomputing heavy aggregate queries for repeated dashboard loads.
    """
    __tablename__ = "dashboard_statistics"

    stat_id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_id            = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="CASCADE"), nullable=True, unique=True, index=True)
    total_complaints      = Column(BigInteger, default=0)
    pending_complaints    = Column(BigInteger, default=0)
    registered_complaints = Column(BigInteger, default=0)
    draft_complaints      = Column(BigInteger, default=0)
    total_officers        = Column(BigInteger, default=0)
    updated_at            = Column(DateTime, default=now_ist_naive)

    # Relationships
    station = relationship("PoliceStation", back_populates="dashboard_stats")
