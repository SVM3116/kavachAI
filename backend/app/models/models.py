import uuid
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, Integer, Boolean, BigInteger, Float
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

    # FIR Configuration (per-station)
    circle_sub_division = Column(String(255), nullable=True)           # "Belagavi Traffic Sub Division"
    court_name          = Column(String(500), nullable=True)           # "JMFC - II Court, Belagavi"
    sho_name            = Column(String(255), nullable=True)           # Station House Officer name
    sho_designation     = Column(String(100), nullable=True)           # "Inspector" / "ASI"
    copy_to_default     = Column(JSONB, nullable=True, default=[])     # Default copy-to list template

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
    password_hash = Column(String(255), nullable=False)
    mobile_number     = Column(String(20), nullable=True)
    is_mobile_verified= Column(Boolean, default=False)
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


class Complaint(Base):
    __tablename__ = "complaints"

    # ═══ SYSTEM INFRASTRUCTURE (PRESERVED) ═══════════════════════════════════
    complaint_id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    complaint_reference_number = Column(String(64), unique=True, nullable=False, index=True)
    # Format: "BGM-NTR-PS/104/2026" — internally unique, PDF shows Crime No "104/2026"
    police_station_id          = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="RESTRICT"), nullable=False)
    receiving_officer_id       = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)

    raw_transcript_text     = Column(Text, nullable=True)
    formal_complaint_letter = Column(Text, nullable=True)
    letter_language         = Column(String(20), default="kn", nullable=True)
    cleaned_audio_path      = Column(Text, nullable=True)
    supporting_documents    = Column(JSONB, nullable=True, default=[])

    complaint_status     = Column(String(32), nullable=False, default="Draft")
    draft_step           = Column(Integer, default=1)
    created_at           = Column(DateTime, default=now_ist_naive)

    # ═══ OFFICIAL FIR FIELDS (Section 173 BNSS) ═════════════════════════════

    # ── Section 1: FIR Admin & Station Details ───────────────────────────────
    fir_date                   = Column(String(50), nullable=True)             # "10/08/2026"
    district                   = Column(String(255), nullable=True)            # "Belagavi City"

    # ── Section 2: Act & Section ─────────────────────────────────────────────
    act_and_section            = Column(Text, nullable=True)
    # e.g. "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 281, 125(a), 125(b))"

    # ── Section 3: Occurrence of Offence ─────────────────────────────────────
    occurrence_day             = Column(String(20), nullable=True)             # "Sunday"
    occurrence_from_date       = Column(String(50), nullable=True)             # "09/08/2026"
    occurrence_from_time       = Column(String(50), nullable=True)             # "20:30:00"
    occurrence_to_date         = Column(String(50), nullable=True)             # "09/08/2026"
    occurrence_to_time         = Column(String(50), nullable=True)             # "20:31:00"
    info_received_datetime     = Column(String(100), nullable=True)            # "10/08/2026 17:50:00"
    info_type                  = Column(String(20), nullable=True, default="Written")
    delay_reason               = Column(Text, nullable=True)
    gd_entry_no_time           = Column(String(100), nullable=True)            # "10 , 18:26:00"

    # ── Section 4: Place of Occurrence ───────────────────────────────────────
    place_of_occurrence        = Column(Text, nullable=True)                   # Full address
    distance_direction_from_ps = Column(String(255), nullable=True)            # "Towards North 4.0 Km"
    village_area               = Column(String(255), nullable=True)
    beat_name                  = Column(String(255), nullable=True)
    other_ps_jurisdiction      = Column(String(255), nullable=True)
    other_district             = Column(String(255), nullable=True)

    # ── Section 5: Complainant / Informant ───────────────────────────────────
    complainant_name           = Column(String(255), nullable=True)            # (a)
    father_husband_name        = Column(String(255), nullable=True)            # Father's/Husband's Name
    complainant_age            = Column(String(20), nullable=True)             # (b)
    complainant_occupation     = Column(String(255), nullable=True)            # (c)
    complainant_religion       = Column(String(100), nullable=True)            # (d)
    complainant_caste          = Column(String(100), nullable=True)            # (e)
    complainant_email          = Column(String(255), nullable=True)            # (f)
    complainant_phone          = Column(String(50), nullable=True)             # (g)
    complainant_sex            = Column(String(20), nullable=True)             # (h)
    complainant_nationality    = Column(String(100), nullable=True, default="India")  # (i)
    complainant_passport_no    = Column(String(100), nullable=True)            # (j)
    complainant_passport_doi   = Column(String(50), nullable=True)            # Date of Issue
    complainant_address        = Column(Text, nullable=True)                   # (k)
    complainant_seen_heard     = Column(Text, nullable=True)                   # (l)

    # ── Section 6: Details of Accused ────────────────────────────────────────
    accused_details            = Column(JSONB, nullable=True, default=[])
    # [{slNo, name, fatherName, caste, address, type, personType, sex, age, occupation}]

    # ── Section 7: Details of Victims ────────────────────────────────────────
    victim_details             = Column(JSONB, nullable=True, default=[])
    # [{slNo, name, address, injuryType, sex, age, occupation}]

    # ── Section 8: Property Stolen / Involved ────────────────────────────────
    property_stolen_details    = Column(Text, nullable=True)
    property_total_value       = Column(String(100), nullable=True)

    # ── Section 9: Inquest Report ────────────────────────────────────────────
    inquest_ud_case_no         = Column(String(255), nullable=True)

    # ── Section 10: FIR Contents (Main Narrative) ────────────────────────────
    fir_contents               = Column(Text, nullable=True)

    # ── Section 11: Action Taken ─────────────────────────────────────────────
    action_taken               = Column(String(100), nullable=True, default="Investigation")
    fir_read_to_complainant    = Column(String(10), nullable=True, default="Yes")
    crpc_157_reasons           = Column(Text, nullable=True)

    # ── Section 13: Court Dispatch (post-registration) ───────────────────────
    court_dispatch_datetime    = Column(String(100), nullable=True)

    # ── Section 14: FIR Carrier & SHO (post-registration) ────────────────────
    fir_carrier_name           = Column(String(255), nullable=True)
    sho_name                   = Column(String(255), nullable=True)            # Auto from station
    sho_designation            = Column(String(100), nullable=True)            # Auto from station
    copy_to_list               = Column(JSONB, nullable=True, default=[])

    # ═══ RELATIONSHIPS (PRESERVED) ══════════════════════════════════════════
    station           = relationship("PoliceStation", back_populates="complaints")
    receiving_officer = relationship("User", back_populates="complaints")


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

    # Relationships
    station = relationship("PoliceStation", back_populates="dashboard_stats")


class AuditLog(Base):
    """Immutable audit trail for sensitive administrative, evidence, and case actions."""
    __tablename__ = "audit_logs"

    log_id        = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_id    = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="SET NULL"), nullable=True)
    user_id       = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    action        = Column(String(100), nullable=False, index=True)
    resource_type = Column(String(50), nullable=False)   # complaint / panchanama / inquest / witness
    resource_id   = Column(String(100), nullable=False, index=True)
    details       = Column(JSONB, nullable=True)
    ip_address    = Column(String(50), nullable=True)
    created_at    = Column(DateTime, default=now_ist_naive)


class RevokedToken(Base):
    """Persistent token blacklist for logout and session invalidation across instances and restarts."""
    __tablename__ = "revoked_tokens"

    jti        = Column(String(64), primary_key=True)
    expires_at = Column(BigInteger, nullable=False, index=True)
    revoked_at = Column(DateTime, default=now_ist_naive)


class MediaStationRegistry(Base):
    """
    Station-Scoped Media & Digital Evidence Registry (REM-10).
    Maps every uploaded/generated media file (audio, document, image, video)
    to its originating police station, ensuring fail-closed cross-station isolation.
    """
    __tablename__ = "media_station_registry"

    file_key     = Column(String(255), primary_key=True)
    station_id   = Column(UUID(as_uuid=True), ForeignKey("policestations.station_id", ondelete="CASCADE"), nullable=True, index=True)
    station_code = Column(String(50), nullable=True, index=True)
    uploader_id  = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    created_at   = Column(DateTime, default=now_ist_naive)


class AudioTaskRecord(Base):
    """
    Durable Audio Processing Task State (P1-04).
    Persists audio preprocessing task lifecycle and results to PostgreSQL,
    enabling safe Cloud Run multi-instance scaling and process restarts.
    """
    __tablename__ = "audio_tasks"

    task_id        = Column(String(64), primary_key=True, index=True)
    workstation    = Column(String(50), nullable=False)
    status         = Column(String(50), nullable=False, default="PENDING")
    filename       = Column(String(255), nullable=False)
    apply_cleaning = Column(Boolean, default=True)
    station_id     = Column(String(64), nullable=True, index=True)
    station_code   = Column(String(50), nullable=True, index=True)
    uploader_id    = Column(String(64), nullable=True, index=True)
    created_at     = Column(Float, nullable=False)
    started_at     = Column(Float, nullable=True)
    completed_at   = Column(Float, nullable=True)
    result         = Column(JSONB, nullable=True)
    error          = Column(Text, nullable=True)
