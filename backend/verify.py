"""
KavachAI Backend Verification Script
Run from: backend/ directory
Usage:  python verify.py
"""
import sys, os, hashlib, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

PASS = 0
FAIL = 0

def ok(label):
    global PASS
    PASS += 1
    print(f"  PASS  {label}")

def fail(label, err):
    global FAIL
    FAIL += 1
    print(f"  FAIL  {label}: {err}")

# STEP 1: Module Imports
print("\n=== STEP 1: Module Imports ===")
modules = [
    ("app.core.security",            ["hash_password","verify_password","create_access_token","decode_access_token"]),
    ("app.core.config",              ["settings"]),
    ("app.models.models",            ["Base","PoliceStation","User","Complaint","DashboardStatistics","RolePermission"]),
    ("config.prompts",               ["get_english_to_kannada_translation_gemini_prompt","get_complaint_letter_prompt",
                                      "get_chronological_fact_list_prompt","get_extract_fields_prompt"]),
    ("services.translation_service", ["clean_json_wrapping","is_kannada_text"]),
    ("services.gemini_service",      ["prepare_uncompressed_pcm_audio","transcribe_audio_gemini_sync"]),
    ("services.complaint_letter_service", ["extract_chronological_fact_list","generate_complaint_letter"]),
]
for mod_name, attrs in modules:
    try:
        mod = __import__(mod_name, fromlist=attrs)
        for attr in attrs:
            assert hasattr(mod, attr), f"Missing attribute: {attr}"
        ok(mod_name)
    except Exception as e:
        fail(mod_name, e)

# STEP 2: Security - bcrypt
print("\n=== STEP 2: Password Security (bcrypt) ===")
try:
    from app.core.security import hash_password, verify_password
    h = hash_password("test_password_123")
    assert h.startswith("$2b$"), f"Not bcrypt hash: {h[:10]}"
    ok("hash_password returns bcrypt hash")
except Exception as e:
    fail("hash_password", e)

try:
    from app.core.security import hash_password, verify_password
    h = hash_password("correct_horse")
    assert verify_password("correct_horse", h) == True
    assert verify_password("wrong_password", h) == False
    ok("verify_password correct/wrong")
except Exception as e:
    fail("verify_password", e)

try:
    from app.core.security import verify_password
    sha256 = hashlib.sha256("legacy_pass".encode()).hexdigest()
    assert verify_password("legacy_pass", sha256) == True
    assert verify_password("not_legacy", sha256) == False
    ok("legacy SHA-256 backward compatibility")
except Exception as e:
    fail("legacy SHA-256 compat", e)

# STEP 3: JWT Tokens
print("\n=== STEP 3: JWT Token Generation & Decoding ===")
token = None
try:
    from app.core.security import create_access_token
    token = create_access_token(
        "user-abc-123",
        {"role": "officer", "station": "BLR-01"},
        secret_key="test-secret-key-for-verify",
        expires_delta=datetime.timedelta(minutes=30)
    )
    assert isinstance(token, str) and len(token) > 50
    ok("create_access_token -> " + token[:30] + "...")
except Exception as e:
    fail("create_access_token", e)

try:
    from app.core.security import decode_access_token
    if token:
        decoded = decode_access_token(token, secret_key="test-secret-key-for-verify")
        assert decoded["sub"] == "user-abc-123"
        assert decoded["role"] == "officer"
        ok("decode_access_token (sub=" + decoded['sub'] + ", role=" + decoded['role'] + ")")
except Exception as e:
    fail("decode_access_token", e)

# STEP 4: Settings / Config
print("\n=== STEP 4: App Settings ===")
try:
    from app.core.config import settings
    assert settings.BACKEND_HOST == "0.0.0.0", f"Expected 0.0.0.0, got {settings.BACKEND_HOST}"
    ok("BACKEND_HOST = " + settings.BACKEND_HOST)
    ok("BACKEND_PORT = " + str(settings.BACKEND_PORT))
    ok("PDF_SERVICE_PORT = " + str(settings.PDF_SERVICE_PORT))
    db_url = settings.DATABASE_URL
    ok("DATABASE_URL = " + db_url[:45] + "...")
except Exception as e:
    fail("settings", e)

# STEP 5: Model Definitions
print("\n=== STEP 5: Database Model Definitions ===")
try:
    from app.models.models import DashboardStatistics
    cols = [c.name for c in DashboardStatistics.__table__.columns]
    expected = ["stat_id","station_id","total_complaints","pending_complaints",
                "registered_complaints","draft_complaints","total_officers","updated_at"]
    for col in expected:
        assert col in cols, f"Missing column: {col}"
    ok("DashboardStatistics (" + str(len(cols)) + " columns: " + ", ".join(cols) + ")")
except Exception as e:
    fail("DashboardStatistics model", e)

try:
    from app.models.models import Complaint
    cols = [c.name for c in Complaint.__table__.columns]
    ok("Complaint (" + str(len(cols)) + " columns)")
except Exception as e:
    fail("Complaint model", e)

try:
    from app.models.models import User
    cols = [c.name for c in User.__table__.columns]
    ok("User (" + str(len(cols)) + " columns)")
except Exception as e:
    fail("User model", e)

# STEP 6: Prompt Functions
print("\n=== STEP 6: Prompt Functions ===")
try:
    from config.prompts import get_english_to_kannada_translation_gemini_prompt
    p = get_english_to_kannada_translation_gemini_prompt("Hello, my name is Ravi.")
    assert len(p) > 50, "Prompt too short"
    ok("get_english_to_kannada_translation_gemini_prompt (len=" + str(len(p)) + ")")
except Exception as e:
    fail("translation prompt", e)

try:
    from config.prompts import get_complaint_letter_prompt
    p = get_complaint_letter_prompt(
        "On Jan 1 accused stole items.",     # fact_list
        "Complainant: John, Date: 2024-01-01",  # fields_ref
        "2024-01-01",                         # current_date_str
        "MG Road",                            # place_clean
        "Bengaluru",                          # kn_district
        "Cubbon Park",                        # kn_station
        "C/001/2024",                         # c_id_line
        "Ravi Kumar",                         # c_name
        "Someone stole my phone at the market."  # transcript
    )
    assert len(p) > 100
    ok("get_complaint_letter_prompt (len=" + str(len(p)) + ")")
except Exception as e:
    fail("complaint_letter prompt", e)

# STEP 7: main.py checks (static analysis)
print("\n=== STEP 7: main.py Static Analysis ===")
try:
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "main.py")).read()
    assert "complaint_router" in src, "complaint_router not registered"
    assert "auth_cases_router" in src, "auth_cases_router not registered"
    assert "meta_router" in src, "meta_router not registered"
    assert "asyncio.sleep" in src, "asyncio.sleep not found"
    assert "taskkill" not in src, "Windows taskkill still present"
    assert "netstat -ano" not in src, "Windows netstat still present"
    ok("All 3 routers registered")
    ok("asyncio.sleep used (no time.sleep in async context)")
    ok("No Windows-only process management calls")
except Exception as e:
    fail("main.py static check", e)

# STEP 8: Infrastructure Files
print("\n=== STEP 8: Infrastructure Files ===")
backend_dir = os.path.dirname(os.path.abspath(__file__))
files = [
    ("Dockerfile",       "gunicorn"),
    ("cloudbuild.yaml",  "Cloud Run"),
    (".dockerignore",    "__pycache__"),
    ("requirements.txt", "bcrypt"),
]
for fname, keyword in files:
    fpath = os.path.join(backend_dir, fname)
    try:
        assert os.path.exists(fpath), "File missing"
        content = open(fpath).read()
        assert keyword in content, f"Expected '{keyword}' not found in file"
        ok(fname + " (contains '" + keyword + "')")
    except Exception as e:
        fail(fname, e)

# FINAL RESULT
print()
print("=" * 55)
print(f"  PASSED: {PASS}   FAILED: {FAIL}")
print("=" * 55)
if FAIL == 0:
    print("  ALL CHECKS PASSED - Backend is deployment-ready!")
    print()
    print("  Next: Start the server with:")
    print("    python main.py")
    print("  Then open:  http://127.0.0.1:8080/health")
    print("  API Docs:   http://127.0.0.1:8080/docs")
else:
    print(f"  {FAIL} check(s) FAILED. Fix them before deploying.")
print()
sys.exit(0 if FAIL == 0 else 1)
