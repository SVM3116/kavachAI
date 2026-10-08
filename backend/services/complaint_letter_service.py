import os
import logging
import json
import re
from config.config import config
from app.core.json_utils import clean_json_wrapping

logger = logging.getLogger("kavachai.letter_service")
from config.prompts import (
    get_chronological_fact_list_prompt,
    get_name_alignment_prompt,
    get_extract_fields_prompt,
    get_complaint_letter_prompt,
    get_names_extraction_prompt
)

def strip_transcript_metadata(text: str) -> str:
    """
    Strips timestamps and speaker labels like '[00:16 - 00:46] Speaker 2:' or 'Speaker 1:'
    from the transcript text to supply only clean spoken content to the LLM.
    """
    if not text:
        return ""
    cleaned = re.sub(r'\[\s*\d+(?::\d+)?(?:\.\d+)?\s*(?:-|–|->)\s*\d+(?::\d+)?(?:\.\d+)?\s*\]', '', text)
    cleaned = re.sub(r'(?i)speaker\s*\d+\s*:', '', cleaned)
    cleaned = re.sub(r'(?i)speaker\s*\d+', '', cleaned)
    cleaned = re.sub(r'[ \t]+', ' ', cleaned)
    lines = [line.strip() for line in cleaned.split('\n') if line.strip()]
    return "\n".join(lines)

def call_gemini_api_vertex_fallback(prompt: str, model_name: str = "gemini-3.5-flash", json_mode: bool = False, log_metrics: bool = False, system_instruction: str = None) -> str:
    """
    Calls Gemini 3.5 Flash via Vertex AI SDK (GCP Application Default Credentials).
    Strictly and compulsorily uses gemini-3.5-flash across regional failover sequence:
      1. asia-south1 (Mumbai)
      2. asia-northeast1 (Tokyo)
      3. asia-southeast1 (Singapore)
    Supports static system_instruction for Vertex AI Implicit Prompt Caching.
    """
    import time
    import random
    from google import genai
    from google.genai import types

    # Compulsory: Gemini 3.5 Flash only
    model_name = "gemini-3.5-flash"

    gcp_project = (os.getenv("GCP_PROJECT_ID", "project-53514c28-0ee9-4581-a4a") or "").strip()
    cfg = types.GenerateContentConfig(temperature=0.0, max_output_tokens=65536)
    if system_instruction:
        cfg.system_instruction = system_instruction
    if json_mode:
        cfg.response_mime_type = "application/json"

    # Compulsory regional failover sequence: asia-south1 -> asia-northeast1 -> asia-southeast1
    regions = ["asia-south1", "asia-northeast1", "asia-southeast1"]

    max_attempts = 3
    last_err = None

    for attempt in range(max_attempts):
        for reg in regions:
            try:
                logger.info(f"Calling Vertex AI ({reg}) model={model_name} attempt={attempt+1}")
                client = genai.Client(vertexai=True, project=gcp_project, location=reg)
                res = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=cfg
                )
                txt = getattr(res, 'text', '') or ''
                if not txt and hasattr(res, 'candidates') and res.candidates:
                    cand = res.candidates[0]
                    if hasattr(cand, 'content') and cand.content and hasattr(cand.content, 'parts') and cand.content.parts:
                        txt = "".join([p.text for p in cand.content.parts if hasattr(p, 'text') and p.text])
                if txt and txt.strip():
                    return txt.strip()
            except Exception as reg_err:
                last_err = reg_err
                err_s = str(reg_err)
                if "429" in err_s or "RESOURCE_EXHAUSTED" in err_s:
                    logger.warning(f"Vertex AI region {reg} model {model_name} rate limited (429), trying next region...")
                elif "404" in err_s or "NOT_FOUND" in err_s:
                    logger.warning(f"Vertex AI region {reg} model {model_name} not available (404), skipping")
                else:
                    logger.warning(f"Vertex AI region {reg} model {model_name} error: {err_s[:150]}")

        if attempt < max_attempts - 1:
            backoff = 2.0 * (attempt + 1) + random.uniform(0.5, 1.5)
            logger.info(f"All Vertex AI regions busy for {model_name}, backing off {backoff:.2f}s (attempt {attempt+1}/{max_attempts})")
            time.sleep(backoff)

    # Fallback to direct Gemini API with GEMINI_API_KEY (strictly gemini-3.5-flash)
    direct_key = (os.getenv("GEMINI_API_KEY", "")).strip()
    if direct_key:
        try:
            logger.info(f"Attempting fallback to direct Gemini API with GEMINI_API_KEY model={model_name}")
            direct_client = genai.Client(api_key=direct_key)
            res = direct_client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=cfg
            )
            txt = getattr(res, 'text', '') or ''
            if not txt and hasattr(res, 'candidates') and res.candidates:
                cand = res.candidates[0]
                if hasattr(cand, 'content') and cand.content and hasattr(cand.content, 'parts') and cand.content.parts:
                    txt = "".join([p.text for p in cand.content.parts if hasattr(p, 'text') and p.text])
            if txt and txt.strip():
                return txt.strip()
        except Exception as direct_err:
            logger.warning(f"Direct Gemini API fallback ({model_name}) failed: {direct_err}")

    if last_err:
        raise last_err
    raise RuntimeError(f"Vertex AI unavailable for model {model_name} after regional retries (asia-south1, asia-northeast1, asia-southeast1)")




def extract_chronological_fact_list(client, transcript: str, model_name: str = "gemini-3.5-flash", force_model: str = None, language: str = 'kn') -> str:
    """
    Extracts a complete, detailed, and chronological list of every distinct fact, event,
    and background context stated in the transcript using Google Gemini.
    language: 'kn' = Kannada (default), 'en' = English, 'hi' = Hindi
    """
    transcript = strip_transcript_metadata(transcript)
    prompt = get_chronological_fact_list_prompt(transcript, language=language)
    target_model = force_model if (force_model and "gemini" in force_model) else model_name
    return call_gemini_api_vertex_fallback(prompt=prompt, model_name=target_model)


def check_and_align_narrative_names(client, letter_text: str, incident_desc: str, fact_list: str, model_name: str = "gemini-3.5-flash", force_model: str = None) -> str:


    """
    Cross-checks proper names between the letter text and the incident description using Google Gemini.
    """
    for attempt in range(3):
        # Ground name extraction against the chronological fact list to prevent hallucination propagation
        letter_names = extract_names_from_narrative(client, narrative_text=fact_list, letter_text=letter_text, model_name=model_name, force_model=force_model)
        desc_names = extract_names_from_narrative(client, narrative_text=incident_desc, letter_text="", model_name=model_name, force_model=force_model)

        
        def normalize(name):
            if not name:
                return ""
            name_clean = name.strip()
            return re.sub(r'(ರವರು|ರವರ|ಗೆ|ನ|ನು|ರಲ್ಲಿ|ರಲ್ಲಿನ|ರ|ರವರನ್ನು|ರೊಂದಿಗೆ|ಗೆ)$', '', name_clean).strip()
            
        norm_letter_names = {normalize(n) for n in letter_names if n and normalize(n)}
        norm_desc_names = {normalize(n) for n in desc_names if n and normalize(n)}
        
        letter_words = set()
        for name in norm_letter_names:
            for word in name.split():
                if len(word) > 1:
                    letter_words.add(word)
        desc_words = set()
        for name in norm_desc_names:
            for word in name.split():
                if len(word) > 1:
                    desc_words.add(word)
                    
        missing_in_desc = []
        for ln in norm_letter_names:
            matched = False
            for dn in norm_desc_names:
                if ln in dn or dn in ln:
                    matched = True
                    break
            if not matched:
                ln_words = [w for w in ln.split() if len(w) > 1]
                if ln_words and all(w in desc_words for w in ln_words):
                    matched = True
            if not matched:
                missing_in_desc.append(ln)

        missing_in_letter = []
        for dn in norm_desc_names:
            matched = False
            for ln in norm_letter_names:
                if dn in ln or ln in dn:
                    matched = True
                    break
            if not matched:
                dn_words = [w for w in dn.split() if len(w) > 1]
                if dn_words and all(w in letter_words for w in dn_words):
                    matched = True
            if not matched:
                missing_in_letter.append(dn)
        
        if not missing_in_desc and not missing_in_letter:
            break

        
        all_required_names = list(norm_letter_names.union(norm_desc_names))
        prompt = get_name_alignment_prompt(fact_list, all_required_names)
        target_model = force_model if (force_model and "gemini" in force_model) else model_name
        new_desc = call_gemini_api_vertex_fallback(prompt=prompt, model_name=target_model)
        if new_desc.startswith("```"):
            new_desc = re.sub(r'^```[a-zA-Z]*\n|```$', '', new_desc).strip()
        incident_desc = new_desc
            
    return incident_desc

def extract_complaint_fields(client, complaint_letter: str, model_name: str = "gemini-3.5-flash", force_model: str = None) -> dict:
    """
    Extracts structured metadata fields from an approved complaint letter using Google Gemini.
    Uses ONLY the complaint letter — transcript and fact_list are no longer used.
    """
    from datetime import datetime
    current_date_str = datetime.now().strftime("%Y-%m-%d")

    prompt = get_extract_fields_prompt(complaint_letter, current_date_str)
    target_model = force_model if (force_model and "gemini" in force_model) else model_name
    content = call_gemini_api_vertex_fallback(prompt=prompt, model_name=target_model, json_mode=True, log_metrics=True)


        
    result = None
    try:
        result = json.loads(content)
    except Exception:
        pass
        
    if not result and content.startswith("```"):
        content_cleaned = re.sub(r"^```[a-zA-Z0-9]*\s*\n", "", content)
        content_cleaned = re.sub(r"\n\s*```$", "", content_cleaned).strip()
        try:
            result = json.loads(content_cleaned)
        except Exception:
            pass
            
    if not result:
        start_idx = content.find('{')
        end_idx = content.rfind('}')
        if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
            json_candidate = content[start_idx:end_idx + 1].strip()
            try:
                result = json.loads(json_candidate)
            except Exception:
                cleaned = re.sub(r',\s*\}', '}', json_candidate)
                cleaned = re.sub(r',\s*\]', ']', cleaned)
                try:
                    result = json.loads(cleaned)
                except Exception:
                    pass
                    
    if not result:
        raise ValueError("Could not parse JSON from model response")

    # Ensure structured array fields are properly typed
    for arr_key in ("accusedDetails", "victimDetails"):
        val = result.get(arr_key)
        if val is None or val == "Not Available" or isinstance(val, str):
            result[arr_key] = []
        elif not isinstance(val, list):
            result[arr_key] = []

    return result

def translate_station_details_to_kannada(station_name: str, district_name: str):
    """
    Formats and sanitizes station name and district name dynamically for Kannada petitions.
    Converts English station/district names to formal Kannada script.
    """
    if not station_name:
        kn_station = "ಪೊಲೀಸ್ ಠಾಣೆ"
    else:
        kn_station = str(station_name).strip()

    if not district_name:
        kn_district = ""
    else:
        kn_district = str(district_name).strip()

    # Dictionary of standard Karnataka police stations, places, and terms
    dictionary = {
        "Udyambag": "ಉದ್ಯಮಬಾಗ",
        "Belagavi": "ಬೆಳಗಾವಿ",
        "Belgaum": "ಬೆಳಗಾವಿ",
        "Koramangala": "ಕೊರಮಂಗಲ",
        "Bengaluru": "ಬೆಂಗಳೂರು",
        "Bangalore": "ಬೆಂಗಳೂರು",
        "Mysuru": "ಮೈಸೂರು",
        "Mysore": "ಮೈಸೂರು",
        "Hubballi": "ಹುಬ್ಬಳ್ಳಿ",
        "Hubli": "ಹುಬ್ಬಳ್ಳಿ",
        "Dharwad": "ಧಾರವಾಡ",
        "Kalaburagi": "ಕಲಬುರಗಿ",
        "Gulbarga": "ಕಲಬುರಗಿ",
        "Mangaluru": "ಮಂಗಳೂರು",
        "Mangalore": "ಮಂಗಳೂರು",
        "Davangere": "ದಾವಣಗೆರೆ",
        "Davanagere": "ದಾವಣಗೆರೆ",
        "Ballari": "ಬಳ್ಳಾರಿ",
        "Bellary": "ಬಳ್ಳಾರಿ",
        "Vijayapura": "ವಿಜಯಪುರ",
        "Bijapur": "ವಿಜಯಪುರ",
        "Shivamogga": "ಶಿವಮೊಗ್ಗ",
        "Shimoga": "ಶಿವಮೊಗ್ಗ",
        "Tumakuru": "ತುಮಕೂರು",
        "Tumkur": "ತುಮಕೂರು",
        "Raichur": "ರಾಯಚೂರು",
        "Bidar": "ಬೀದರ್",
        "Hosapete": "ಹೊಸಪೇಟೆ",
        "Hospet": "ಹೊಸಪೇಟೆ",
        "Gadag": "ಗದಗ",
        "Haveri": "ಹಾವೇರಿ",
        "Yadgir": "ಯಾದಗಿರಿ",
        "Koppal": "ಕೊಪ್ಪಳ",
        "Bagalkote": "ಬಾಗಲಕೋಟೆ",
        "Bagalkot": "ಬಾಗಲಕೋಟೆ",
        "Chitradurga": "ಚಿತ್ರದುರ್ಗ",
        "Udupi": "ಉಡುಪಿ",
        "Hassan": "ಹಾಸನ",
        "Mandya": "ಮಂಡ್ಯ",
        "Chikkamagaluru": "ಚಿಕ್ಕಮಗಳೂರು",
        "Kolar": "ಕೋಲಾರ",
        "Chamarajanagara": "ಚಾಮರಾಜನಗರ",
        "Ramanagara": "ರಾಮನಗರ",
        "Kodagu": "ಕೊಡಗು",
        "Uttara Kannada": "ಉತ್ತರ ಕನ್ನಡ",
        "Dakshina Kannada": "ದಕ್ಷಿಣ ಕನ್ನಡ",
        "Vijayanagara": "ವಿಜಯನಗರ",
        "APMC": "ಎಪಿಎಂಸಿ",
        "Cybercrime": "ಸೈಬರ್ ಅಪರಾಧ",
        "Traffic": "ಸಂಚಾರಿ",
        "Central": "ಸೆಂಟ್ರಲ್",
        "North": "ಉತ್ತರ",
        "South": "ದಕ್ಷಿಣ",
        "East": "ಪೂರ್ವ",
        "West": "ಪಶ್ಚಿಮ",
        "Town": "ಟೌನ್",
        "City": "ಸಿಟಿ",
        "Urban": "ನಗರ",
        "Rural": "ಗ್ರಾಮಾಂತರ",
        "Police Station": "ಪೊಲೀಸ್ ಠಾಣೆ",
        "police station": "ಪೊಲೀಸ್ ಠಾಣೆ",
        "Station": "ಠಾಣೆ",
        "station": "ಠಾಣೆ"
    }

    for eng, kn in dictionary.items():
        kn_station = kn_station.replace(eng, kn)
        kn_district = kn_district.replace(eng, kn)

    return kn_station, kn_district

def generate_complaint_letter(client, transcript: str, extracted_fields: dict = None, station_name: str = "", district_name: str = "", model_name: str = "gemini-3.5-flash", force_model: str = None, fact_list: str = None, letter_language: str = 'kn') -> tuple[str, str]:

    """
    Generates a formal complaint letter using Google Gemini.
    letter_language: 'kn' = Kannada (default), 'en' = English, 'hi' = Hindi
    Station and district names are passed in English from the logged-in officer's DB record.
    The AI prompt instructs the model to translate/render them in the target language.
    """
    # Language-specific NA fallback labels
    if letter_language == 'en':
        NA = "Not Available"
    elif letter_language == 'hi':
        NA = "जानकारी उपलब्ध नहीं"
    else:  # 'kn' default
        NA = "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ"

    # Always use English station/district names directly from the DB.
    # The AI model will translate them to the target language as instructed in the prompt.
    station = str(station_name).strip() if station_name else ""
    district = str(district_name).strip() if district_name else ""
    place_clean = station.replace("Police Station", "").replace("police station", "").strip() or "Station Area"
    transcript = strip_transcript_metadata(transcript)

    complainant_name = NA
    father_husband = NA
    age_str = NA
    address_str = NA
    mobile_str = NA
    occupation = NA
    aadhaar_str = NA

    if extracted_fields:
        complainant_name = extracted_fields.get('complainantName') or complainant_name
        father_husband = extracted_fields.get('fatherOrHusbandName') or father_husband
        age_str = str(extracted_fields.get('age') or age_str)
        address_str = extracted_fields.get('address') or address_str
        mobile_str = extracted_fields.get('mobileNumber') or mobile_str
        occupation = extracted_fields.get('occupation') or occupation
        aadhaar_str = extracted_fields.get('aadhaarNumber') or aadhaar_str

    c_name = complainant_name if complainant_name != NA else "[Complainant Name, extract from transcript]"
    c_age = age_str if age_str != NA else "[Age, extract from transcript]"
    c_address = address_str if address_str != NA else "[Complainant Address, extract from transcript]"

    if not fact_list:
        fact_list = extract_chronological_fact_list(client, transcript, model_name=model_name, force_model=force_model, language=letter_language)

    caste_val = None
    caste_match = re.search(r'ಜಾತಿ\s*(?:ಯು|ಯೂ)?\s*(?::|-)?\s*([^\s.,;:!]+)', transcript)
    if caste_match:
        caste_candidate = caste_match.group(1).strip()
        if caste_candidate not in ["ಯಾವುದು", "ಮಾಹಿತಿ", "ಲಭ್ಯವಿಲ್ಲ", "not", "available"]:
            caste_val = caste_candidate

    # Build complainant identification line in target language
    if letter_language == 'en':
        c_id_parts = [f"Complainant: {c_name}"]
        if c_age and c_age not in [NA, "[Age, extract from transcript]", "Not Available", "null"]:
            c_id_parts.append(f"Age: {c_age} years")
        if occupation and occupation not in [NA, "Not Available", "null"]:
            c_id_parts.append(f"Occupation: {occupation}")
        if c_address and c_address not in [NA, "[Complainant Address, extract from transcript]", "Not Available", "null"]:
            c_id_parts.append(f"(Residence / Address): {c_address}")
        if mobile_str and mobile_str not in [NA, "Not Available", "null", ""]:
            c_id_parts.append(f"Mobile: {mobile_str}")
    elif letter_language == 'hi':
        c_id_parts = [f"फरियादी: {c_name}"]
        if c_age and c_age not in [NA, "[Age, extract from transcript]", "Not Available", "null"]:
            c_id_parts.append(f"आयु: {c_age} वर्ष")
        if occupation and occupation not in [NA, "Not Available", "null"]:
            c_id_parts.append(f"व्यवसाय: {occupation}")
        if c_address and c_address not in [NA, "[Complainant Address, extract from transcript]", "Not Available", "null"]:
            c_id_parts.append(f"(निवास / पता): {c_address}")
        if mobile_str and mobile_str not in [NA, "Not Available", "null", ""]:
            c_id_parts.append(f"मोबाइल नंबर: {mobile_str}")
    else:  # Kannada default
        c_id_parts = [f"ಫಿರ್ಯಾದಿದಾರರು: {c_name}"]
        if c_age and c_age not in [NA, "[Age, extract from transcript]", "Not Available", "null"]:
            c_id_parts.append(f"ವಯಸ್ಸು: {c_age} ವರ್ಷ")
        if occupation and occupation not in [NA, "Not Available", "null"]:
            c_id_parts.append(f"ಉದ್ಯೋಗ: {occupation}")
        if caste_val:
            c_id_parts.append(f"ಜಾತಿ: {caste_val}")
        if c_address and c_address not in [NA, "[Complainant Address, extract from transcript]", "Not Available", "null"]:
            c_id_parts.append(f"(ವಾಸಸ್ಥಳ / ವಿಳಾಸ): {c_address}")
        if mobile_str and mobile_str not in [NA, "Not Available", "null", ""]:
            c_id_parts.append(f"ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: {mobile_str}")
    c_id_line = ", ".join(c_id_parts) + "."

    fields_ref = ""
    if extracted_fields:
        fields_ref = f"""
Verified Case Metadata:
- Complainant Name: {complainant_name}
- Father/Husband Name: {father_husband}
- Age: {age_str}
- Occupation: {occupation}
- Address: {address_str}
- Mobile Number: {mobile_str}
- Aadhaar Number: {aadhaar_str}
- Incident Date: {extracted_fields.get('incidentDate', 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')}
- Incident Time: {extracted_fields.get('incidentTime', 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')}
- Incident Location: {extracted_fields.get('incidentLocation', 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')}
- Accused Names: {extracted_fields.get('accusedNames', 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')}
- Witness Names: {extracted_fields.get('witnessNames', 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')}
- Incident Description: {extracted_fields.get('incidentDescription', '')}
"""

    from datetime import datetime
    current_date_str = datetime.now().strftime("%d/%m/%Y")

    prompt = get_complaint_letter_prompt(
        fact_list, fields_ref, current_date_str, place_clean,
        district, station, c_id_line, c_name, transcript,
        language=letter_language
    )
    target_model = force_model if (force_model and "gemini" in force_model) else model_name
    raw_text = call_gemini_api_vertex_fallback(prompt=prompt, model_name=target_model, log_metrics=True)
    cleaned_letter = clean_json_wrapping(raw_text)
    letter_out = cleaned_letter or raw_text.strip()
    letter_out = re.sub(r'\*\*', '', letter_out)
    return letter_out, fact_list


def extract_names_from_narrative(client, narrative_text: str, letter_text: str = "", model_name: str = "gemini-3.5-flash", force_model: str = None) -> list:
    """
    Extracts all proper names of individual people mentioned in the Kannada narrative or letter using Google Gemini.
    """
    combined_text = f"{narrative_text}\n{letter_text}"
    prompt = get_names_extraction_prompt(combined_text)
    target_model = force_model if (force_model and "gemini" in force_model) else model_name
    content = call_gemini_api_vertex_fallback(prompt=prompt, model_name=target_model, json_mode=True)
    try:
        data = json.loads(content)
        return data.get("names", [])
    except Exception:
        pass
            
    return []

