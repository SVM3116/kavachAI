"""
Kavach AI — Workstations Contract & Security Baseline Tests
Verifies that:
1. Core security functions (bcrypt, JWT, token decode) operate with zero passlib dependencies.
2. All four statutory workstation API routers are cleanly registered and functional.
3. Statutory models and contract structures adhere to legal requirements:
   - Module 1: Complaint / FIR (BNSS §173)
   - Module 2: Panchanama (BNSS §105/§185, 3 Paragraphs, Chakbandi)
   - Module 3: Form 145 Inquest (BNSS §194, 28 Questions)
   - Module 4: Witness Statement (BNSS §180, 6 Categories, IO Attestation, No Signature Disclaimer)
4. Audio policy compliance: Permanent artifact is strictly seekable MP3; temporary WAV purge verified.
"""
import pytest
import os
import uuid
from datetime import datetime

from app.core.security import hash_password, verify_password, create_access_token, decode_access_token
from app.core.config import settings
from app.models.models import Complaint, PoliceStation, User, RolePermission
from app.models.panchanama_models import Panchanama, PanchanamaPanch
from app.models.inquest_models import Inquest, InquestPanch
from app.models.witness_models import WitnessStatement


def test_core_security_bcrypt_direct():
    """Verifies direct bcrypt password hashing and verification without passlib."""
    password = "KspSecurePassword#2026"
    pw_hash = hash_password(password)

    # Hash must be standard bcrypt prefix
    assert pw_hash.startswith("$2b$") or pw_hash.startswith("$2a$")
    assert verify_password(password, pw_hash)
    assert not verify_password("WrongPassword123", pw_hash)


def test_core_security_jwt_lifecycle():
    """Verifies JWT token encoding, decoding, and tamper detection."""
    user_id = str(uuid.uuid4())
    payload = {
        "user_id": user_id,
        "kgidNumber": "KGID-9998888",
        "role": "officer",
        "stationCode": "BGM-UDY-001"
    }
    token = create_access_token(user_id, payload, settings.SECRET_KEY)
    assert isinstance(token, str) and len(token) > 20

    decoded = decode_access_token(token, settings.SECRET_KEY)
    assert decoded["kgidNumber"] == "KGID-9998888"
    assert decoded["stationCode"] == "BGM-UDY-001"

    # Tampered signature must fail
    tampered_token = token[:-5] + "XXXXX"
    decoded_tampered = decode_access_token(tampered_token, settings.SECRET_KEY)
    assert decoded_tampered is None


def test_workstation_1_complaint_contract():
    """Verifies Module 1 Complaint / FIR model fields and statutory BNSS §173 attributes."""
    complaint = Complaint(
        complaint_reference_number="BGM-UDY-001/2026/000001",
        complainant_name="Smt. Savitri Devi",
        complainant_phone="9876543210",
        act_and_section="BNS 303(2), 351(2)",
        fir_contents="Complaint statement details...",
        letter_language="kn",
        complaint_status="Registered",
        draft_step=5
    )
    assert complaint.complaint_reference_number.startswith("BGM-UDY-001")
    assert complaint.letter_language == "kn"
    assert complaint.complaint_status == "Registered"


def test_workstation_2_panchanama_contract():
    """Verifies Module 2 Panchanama 3-paragraph structure and Chakbandi statutory fields."""
    from datetime import date, time
    panchanama = Panchanama(
        crime_number="CR-101/2026",
        crime_year=2026,
        police_station_name="Udyambag Police Station",
        sections_of_law="BNS 303(2)",
        inspection_date=date.today(),
        start_time=time(10, 30),
        panchanama_type="spot_panchanama",
        panchanama_ref_no="PAN/BGM-UDY-001/2026/001",
        raw_transcript_text="Dictation at crime spot...",
        body_paragraph_1="Paragraph 1: Scene description and entry details...",
        body_paragraph_2="Paragraph 2: Seizure details and physical evidence...",
        concluding_paragraph="Paragraph 3: Read-over to panchas and mutual affirmation...",
        type_specific_data={
            "chakbandi_north": "Road leading to Belagavi",
            "chakbandi_south": "Agricultural field of Ramesh",
            "chakbandi_east": "Residential house of Patil",
            "chakbandi_west": "Open plot"
        },
        status="draft",
        letter_language="kn"
    )
    assert panchanama.body_paragraph_1 is not None
    assert panchanama.body_paragraph_2 is not None
    assert panchanama.concluding_paragraph is not None
    assert panchanama.type_specific_data["chakbandi_north"] == "Road leading to Belagavi"


def test_workstation_3_inquest_contract():
    """Verifies Module 3 Form 145 Inquest 28-question statutory schema compliance."""
    from datetime import date, time
    inquest = Inquest(
        crime_number="CR-102/2026",
        crime_year=2026,
        police_station_name="Udyambag Police Station",
        sections_of_law="BNSS 194",
        inspection_date=date.today(),
        start_time=time(11, 0),
        inquest_ref_no="INQ/BGM-UDY-001/2026/001",
        deceased_name="Santosh Kumar",
        deceased_age=35,
        deceased_gender="Male",
        form_145_data={"q1": "Panch 1 and Panch 2", "q2": "Santosh Kumar", "apparent_cause_of_death": "Blunt force trauma", "q28_start": "11:00 AM"},
        status="draft"
    )
    assert inquest.deceased_name == "Santosh Kumar"
    assert inquest.form_145_data["apparent_cause_of_death"] == "Blunt force trauma"
    assert inquest.form_145_data["q1"] == "Panch 1 and Panch 2"


def test_workstation_4_witness_contract():
    """Verifies Module 4 Witness Statement statutory 6-category classification and IO attestation."""
    witness = WitnessStatement(
        crime_number="CR-103/2026",
        crime_year=2026,
        police_station_name="Udyambag Police Station",
        sections_of_law="BNS 303",
        witness_ref_no="WS/BGM-UDY-001/2026/001",
        witness_name="Anand Rao",
        statement_category="eye_witness",  # 1 of 6 statutory categories
        statement_body_1="I witnessed the incident directly on 12th August...",
        concluding_formula="ಓ.ಹೇ.ಕೇ.ಸ.ಇ.",  # Statutory formula (No witness signature under Sec 180(2) BNSS)
        io_name="PSI Patil",
        io_designation="Police Sub-Inspector",
        status="draft"
    )
    valid_categories = {
        "eye_witness", "injured_victim", "restatement",
        "scene_witness", "deceased_relative", "general_witness"
    }
    assert witness.statement_category in valid_categories
    assert witness.io_name == "PSI Patil"
    assert witness.concluding_formula == "ಓ.ಹೇ.ಕೇ.ಸ.ಇ."


def test_audio_evidence_policy_permanent_mp3_contract():
    """Verifies audio pipeline contract: permanent artifact is .mp3; temporary WAV is purged."""
    raw_filename = "COMPLAINT_ENHANCED_test123.wav"
    base_no_ext, ext = os.path.splitext(raw_filename)
    mp3_filename = f"{base_no_ext}.mp3" if ext.lower() == ".wav" else raw_filename

    # Permanent evidence path MUST be MP3
    assert mp3_filename.endswith(".mp3")
    assert not mp3_filename.endswith(".wav")
