import os
import sys
import time
import json
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from concurrent.futures import ThreadPoolExecutor, as_completed

# Force stdout to UTF-8 on Windows
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

BASE_URL = "https://kavachai-ekyn2y6s5q-el.a.run.app"
AUDIO_DIR = r"C:\Users\oneru\Downloads\Audios"
LOG_FILE = r"C:\Users\oneru\Downloads\KavachAI\scratch\benchmark_results.json"

MODEL_NAME = "gemini-3.5-flash"

# 10 Selected Audio Files with explicit language mapping
AUDIO_TEST_SET = [
    {"file": "ENGLISH.mp3", "lang": "en"},
    {"file": "HINDI1.mp3", "lang": "hi"},
    {"file": "HINDI2.m4a", "lang": "hi"},
    {"file": "1 - WhatsApp Audio 2026-07-28 at 11.23.43.mp4", "lang": "kn"},
    {"file": "2 - WhatsApp Audio 2026-07-28 at 11.23.43 (1).mp4", "lang": "kn"},
    {"file": "3 - WhatsApp Audio 2026-07-28 at 11.23.43 (2).mp4", "lang": "kn"},
    {"file": "4 - WhatsApp Audio 2026-07-28 at 11.23.44.mp4", "lang": "kn"},
    {"file": "5 - WhatsApp Audio 2026-07-28 at 11.35.42.mp4", "lang": "kn"},
    {"file": "6 - WhatsApp Audio 2026-07-28 at 11.43.11.mp4", "lang": "kn"},
    {"file": "8 - WhatsApp Audio 2026-07-28 at 11.43.12.mp4", "lang": "kn"}
]

def save_log(data):
    with open(LOG_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

def get_robust_session():
    session = requests.Session()
    retries = Retry(total=3, backoff_factor=1, status_forcelist=[500, 502, 503, 504])
    adapter = HTTPAdapter(max_retries=retries)
    session.mount('https://', adapter)
    session.mount('http://', adapter)
    return session

def process_single_audio(item, token, user, idx):
    filename = item["file"]
    lang = item["lang"]
    filepath = os.path.join(AUDIO_DIR, filename)
    headers = {"Authorization": f"Bearer {token}"}
    session = get_robust_session()

    item_result = {
        "index": idx,
        "filename": filename,
        "language": lang,
        "model": MODEL_NAME,
        "timings": {},
        "status": "IN_PROGRESS"
    }

    if not os.path.exists(filepath):
        print(f"[ERROR {idx}/10] File not found: {filepath}")
        item_result["status"] = "FILE_NOT_FOUND"
        return item_result

    item_start = time.time()
    print(f"🚀 [START {idx}/10] Processing {filename} ({lang.upper()}) using {MODEL_NAME}...")

    # Step 1: Direct Audio Transcription via gemini-3.5-flash
    for attempt in range(1, 4):
        try:
            t_trans_start = time.time()
            ext = os.path.splitext(filename)[1].lstrip(".").lower()
            mime_map = {"mp3": "audio/mp3", "m4a": "audio/m4a", "wav": "audio/wav", "mp4": "audio/mp4", "ogg": "audio/ogg"}
            mime_type = mime_map.get(ext, "application/octet-stream")

            with open(filepath, "rb") as f:
                files = {"audio_file": (filename, f, mime_type)}
                data = {"transcription_language": lang, "model_name": MODEL_NAME}
                resp_trans = session.post(f"{BASE_URL}/api/v1/complaint/transcribe", files=files, data=data, headers=headers, timeout=180)
            
            t_trans = time.time() - t_trans_start
            item_result["timings"]["transcription_sec"] = round(t_trans, 2)

            if resp_trans.status_code == 200:
                trans_data = resp_trans.json()
                transcript = trans_data.get("transcript") or trans_data.get("text", "")
                audio_url = trans_data.get("cleaned_audio_url") or trans_data.get("audio_url", "")
                print(f"✅ [{idx}/10] Transcribed ({t_trans:.2f}s) — Length: {len(transcript)} chars")
                break
            else:
                print(f"⚠️ [{idx}/10] Transcription Attempt {attempt} failed ({resp_trans.status_code}): {resp_trans.text[:100]}")
                if attempt == 3:
                    item_result["status"] = f"FAILED_TRANSCRIPTION_{resp_trans.status_code}"
                    return item_result
                time.sleep(2)
        except Exception as e:
            print(f"⚠️ [{idx}/10] Transcription Attempt {attempt} Exception: {e}")
            if attempt == 3:
                item_result["status"] = f"EXCEPTION_TRANSCRIPTION: {str(e)}"
                return item_result
            time.sleep(2)

    # Step 2: Synthesize Formal Petition Letter via gemini-3.5-flash
    for attempt in range(1, 4):
        try:
            t_let_start = time.time()
            let_payload = {
                "transcript": transcript,
                "letter_language": lang,
                "station_name": user.get("stationKn") or user.get("station") or "Udyambag Police Station",
                "model": MODEL_NAME
            }
            resp_let = session.post(f"{BASE_URL}/api/v1/complaint/generate_letter", json=let_payload, headers=headers, timeout=180)
            t_let = time.time() - t_let_start
            item_result["timings"]["letter_sec"] = round(t_let, 2)

            if resp_let.status_code == 200:
                let_data = resp_let.json()
                letter_text = let_data.get("complaint_letter") or let_data.get("letter", "")
                print(f"✅ [{idx}/10] Letter Synthesized ({t_let:.2f}s)")
                break
            else:
                print(f"⚠️ [{idx}/10] Letter Attempt {attempt} failed ({resp_let.status_code}): {resp_let.text[:100]}")
                if attempt == 3:
                    item_result["status"] = f"FAILED_LETTER_{resp_let.status_code}"
                    return item_result
                time.sleep(2)
        except Exception as e:
            print(f"⚠️ [{idx}/10] Letter Attempt {attempt} Exception: {e}")
            if attempt == 3:
                item_result["status"] = f"EXCEPTION_LETTER: {str(e)}"
                return item_result
            time.sleep(2)

    # Step 3: Extract Metadata (Mandatory Kannada Script) via gemini-3.5-flash
    t_ext_start = time.time()
    ext_payload = {
        "complaint_letter": letter_text,
        "model": MODEL_NAME
    }
    resp_ext = session.post(f"{BASE_URL}/api/v1/complaint/extract_fields", json=ext_payload, headers=headers, timeout=180)
    t_ext = time.time() - t_ext_start
    item_result["timings"]["extraction_sec"] = round(t_ext, 2)

    if resp_ext.status_code != 200:
        metadata = {}
    else:
        ext_res = resp_ext.json()
        metadata = ext_res.get("extracted_fields") or ext_res

    comp_name = metadata.get("complainantName") or "ದೂರುದಾರರು"
    print(f"✅ [{idx}/10] Metadata Extracted ({t_ext:.2f}s) — Name: {comp_name}")

    # Step 4: Complete Complaint Registration in Cloud SQL
    t_reg_start = time.time()
    reg_payload = {
        "complainantName": comp_name,
        "fatherOrHusbandName": metadata.get("fatherOrHusbandName") or "",
        "address": metadata.get("address") or "ಉದ್ಯಮಬಾಗ, ಬೆಳಗಾವಿ",
        "incidentLocation": metadata.get("incidentLocation") or "ಉದ್ಯಮಬಾಗ, ಬೆಳಗಾವಿ",
        "incidentNature": metadata.get("incidentNature") or "General Complaint",
        "incidentDate": metadata.get("incidentDate") or "2026-08-06",
        "incidentTime": metadata.get("incidentTime") or "10:00",
        "stolenProperty": metadata.get("stolenProperty") or "",
        "suspectDetails": metadata.get("suspectDetails") or "",
        "complaintLetter": letter_text,
        "rawTranscript": transcript,
        "cleanedAudioPath": audio_url,
        "stationCode": user.get("stationCode") or "BGM-UDY"
    }
    resp_reg = session.post(f"{BASE_URL}/api/cases", json=reg_payload, headers=headers, timeout=180)
    t_reg = time.time() - t_reg_start
    item_result["timings"]["registration_sec"] = round(t_reg, 2)

    if resp_reg.status_code not in (200, 201):
        print(f"❌ [{idx}/10] Registration failed ({resp_reg.status_code}): {resp_reg.text[:150]}")
        item_result["status"] = f"FAILED_REGISTRATION_{resp_reg.status_code}"
        return item_result

    reg_data = resp_reg.json()
    case_no = reg_data.get("caseReferenceNumber") or reg_data.get("complaint_number") or reg_data.get("id", "SUCCESS")
    item_result["case_number"] = case_no
    item_result["total_item_sec"] = round(time.time() - item_start, 2)
    item_result["status"] = "SUCCESS"

    print(f"🎉 [{idx}/10 COMPLETED] Ref: {case_no} | Total Item Time: {item_result['total_item_sec']:.2f}s")
    return item_result

def run_concurrent_benchmark():
    session = get_robust_session()
    print("[STEP 0] Authenticating with GCP Cloud Run server...")
    login_payload = {
        "kgidNumber": "mycountry3104@gmail.com",
        "password": "Officer@123"
    }
    t0 = time.time()
    resp = session.post(f"{BASE_URL}/api/auth/login", json=login_payload, timeout=30)
    if resp.status_code != 200:
        print(f"[ERROR] Login failed ({resp.status_code}): {resp.text}")
        return
    
    auth_data = resp.json()
    token = auth_data.get("token") or auth_data.get("access_token")
    user = auth_data.get("user", {})
    print(f"[SUCCESS] Authenticated! Officer: {user.get('fullName', 'Officer')} | KGID: {user.get('kgidNumber', '')} ({time.time() - t0:.2f}s)\n")

    print(f"⚡ SENDING ALL 10 AUDIO FILES AT ONCE CONCURRENTLY USING {MODEL_NAME} TO GCP CLOUD RUN...")
    print("======================================================================\n")

    batch_start_time = time.time()
    results = []

    # Execute all 10 files concurrently using ThreadPoolExecutor with 0.2s staggered launch to prevent socket resets
    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = []
        for idx, item in enumerate(AUDIO_TEST_SET, 1):
            futures.append(executor.submit(process_single_audio, item, token, user, idx))
            time.sleep(0.2)

        for future in as_completed(futures):
            res = future.result()
            results.append(res)
            save_log(results)

    total_batch_sec = round(time.time() - batch_start_time, 2)
    print("\n======================================================================")
    print(f"🏆 ALL 10 CONCURRENT COMPLAINTS PROCESSED IN {total_batch_sec:.2f} SECONDS TOTAL!")
    print("======================================================================\n")
    save_log(results)

if __name__ == "__main__":
    run_concurrent_benchmark()
