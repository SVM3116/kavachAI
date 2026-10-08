"""
🛡️ Kavach AI — Inquest Report (Form 145) Generation Service
Governing Standards: Karnataka Police Manual (KPM), BNSS 2023, BNS Section 194.
Orchestrates Gemini 3.5 Flash generation for 28-question Inquest Report.
All prompts loaded from config.inquest_prompts (Single Source of Truth).
"""

import os
import json
import logging
import re
import time
from datetime import datetime
from typing import Dict, Any, Optional, List

from config.inquest_prompts import (
    INQUEST_SYSTEM_INSTRUCTION,
    get_inquest_draft_prompt,
    FORM_145_QUESTION_KEYS
)
from services.gemini_service import transcribe_audio_gemini_sync

logger = logging.getLogger("kavachai.inquest_service")


# ═══════════════════════════════════════════════════════════════════════════════
# 1. PARSING & SANITIZATION UTILITIES
# ═══════════════════════════════════════════════════════════════════════════════

def _parse_json_dict(raw_text: str) -> Dict[str, Any]:
    """Safely extracts and parses a JSON object from Gemini response."""
    if not raw_text or not raw_text.strip():
        raise ValueError("Empty response from Gemini")
    clean = raw_text.strip()
    if clean.startswith("```"):
        clean = re.sub(r"^```[a-zA-Z0-9]*\s*\n?", "", clean)
        clean = re.sub(r"\n?\s*```$", "", clean).strip()
    start_idx = clean.find("{")
    end_idx = clean.rfind("}")
    if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
        clean = clean[start_idx:end_idx + 1]
    try:
        return json.loads(clean, strict=False)
    except Exception:
        try:
            repaired = re.sub(r'(?<!\\)\n', r'\\n', clean)
            return json.loads(repaired, strict=False)
        except Exception as e:
            raise ValueError(f"JSON parsing failed: {e}")


def strip_stars(obj: Any) -> Any:
    """Recursively removes markdown asterisks from text and dictionary values."""
    if isinstance(obj, str):
        return obj.replace("**", "").replace("*", "")
    elif isinstance(obj, dict):
        return {k: strip_stars(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [strip_stars(v) for v in obj]
    return obj


def parse_q1_panchas(text: str) -> List[Dict[str, Any]]:
    """
    Robustly extracts structured Panch 1 and Panch 2 witness objects from
    Form 145 Question 1 text or transcript narration.
    """
    if not text or not str(text).strip():
        return []

    clean_text = str(text).replace("**", "").replace("*", "").strip()

    # Split by numbering: 1) or 1. or ೧) or ೧. or [1] or similar
    chunks = re.split(r'(?:^|\s*)(?:[12೧೨][\)\.\:\-]|\([12೧೨]\))\s*', clean_text)
    chunks = [c.strip() for c in chunks if c.strip()]
    if not chunks:
        chunks = [c.strip() for c in re.split(r'\n+', clean_text) if c.strip()]

    panchas = []
    for idx, chunk in enumerate(chunks[:2]):
        name, age, caste, occ, addr, mob = '', 0, '', '', '', ''

        # mobile
        m_mob = re.search(r'(?:ಮೊಬೈಲ್(?:\s*ಸಂಖ್ಯೆ)?|mobile|phone)[\s\:\-]*(\d{10,12})', chunk, re.IGNORECASE)
        if m_mob:
            mob = m_mob.group(1).strip()

        # age
        m_age = re.search(r'(?:ವಯಸ್ಸು|age)[\s\:\-]*(\d+)', chunk, re.IGNORECASE)
        if m_age:
            try:
                age = int(m_age.group(1))
            except Exception:
                age = 0

        # caste
        m_caste = re.search(r'(?:ಜಾತಿ|caste)[\s\:\-]*([^,\n\.]+)', chunk, re.IGNORECASE)
        if m_caste:
            c = m_caste.group(1).strip()
            if 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ' not in c and 'not available' not in c.lower() and 'ಲಭ್ಯವಿಲ್ಲ' not in c:
                caste = c

        # occupation
        m_occ = re.search(r'(?:ವೃತ್ತಿ|ಕಸುಬು|ಉದ್ಯೋಗ|occupation)[\s\:\-]*([^,\n\.]+)', chunk, re.IGNORECASE)
        if m_occ:
            o = m_occ.group(1).strip()
            if 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ' not in o and 'not available' not in o.lower() and 'ಲಭ್ಯವಿಲ್ಲ' not in o:
                occ = o

        # address
        m_addr = re.search(r'(?:ವಾಸಸ್ಥಳ|ವಾಸ|ವಿಳಾಸ|address|residence)[\s\:\-]*([^,\n]+(?:,[^,\n]+)*?)(?=(?:\s*,?\s*(?:ಮೊಬೈಲ್|mobile|phone|ಜಾತಿ|ವಯಸ್ಸು|ವೃತ್ತಿ))|$)', chunk, re.IGNORECASE)
        if m_addr:
            a = m_addr.group(1).strip().rstrip('.').rstrip(',')
            if 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ' not in a and 'not available' not in a.lower():
                addr = a

        # full name: leading part before any metadata field
        first_segment = re.split(r'[,;\n]|\b(?:ವಯಸ್ಸು|age|ಜಾತಿ|caste|ವೃತ್ತಿ|ಉದ್ಯೋಗ|ವಾಸಸ್ಥಳ|ವಿಳಾಸ)\b', chunk)[0].strip()
        first_segment = re.sub(r'^(?:ಶ್ರೀ|ಶ್ರೀಮತಿ|Shri|Smt)\s*', '', first_segment).strip()
        first_segment = re.sub(r'^(?:ಹೆಸರು|Name)[\s\:\-]*', '', first_segment, flags=re.IGNORECASE).strip()
        if first_segment and 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ' not in first_segment and 'not available' not in first_segment.lower():
            name = first_segment

        panchas.append({
            'panch_order': idx + 1,
            'full_name': name,
            'age': age or '',
            'caste': caste,
            'occupation': occ,
            'address': addr,
            'mobile_number': mob
        })

    return panchas


def format_panchas_to_q1(panchas: List[Dict[str, Any]], language: str = "kn") -> str:
    """Formats structured panchas into official Form 145 Q1 Kannada prose."""
    if not panchas:
        return "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" if language == "kn" else "Information not available"
    lines = []
    for p in panchas:
        order = p.get("panch_order") or len(lines) + 1
        name = p.get("full_name") or ""
        if not name:
            continue
        age = p.get("age")
        age_str = f", ವಯಸ್ಸು: {age} ವರ್ಷ" if age else ""
        caste = p.get("caste")
        caste_str = f", ಜಾತಿ: {caste}" if caste else ""
        occ = p.get("occupation")
        occ_str = f", ವೃತ್ತಿ: {occ}" if occ else ""
        addr = p.get("address")
        addr_str = f", ವಾಸಸ್ಥಳ: {addr}" if addr else ""
        mob = p.get("mobile_number")
        mob_str = f", ಮೊಬೈಲ್: {mob}" if mob else ""
        lines.append(f"{order}) {name}{age_str}{caste_str}{occ_str}{addr_str}{mob_str}")
    return ". ".join(lines) if lines else ("ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" if language == "kn" else "Information not available")


# ═══════════════════════════════════════════════════════════════════════════════
# 2. KANNADA TRANSLITERATION
# ═══════════════════════════════════════════════════════════════════════════════

def transliterate_officer_name_kn(name: str) -> str:
    """Safely returns officer name in Kannada script if provided, or clean text."""
    if not name:
        return ""
    return str(name).strip()


def transliterate_officer_designation_kn(desig: str) -> str:
    """Transliterates officer designation to Kannada."""
    if not desig:
        return "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"
    desig_lower = desig.strip().lower()
    if "inspector" in desig_lower and "sub" in desig_lower:
        return "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"
    if "inspector" in desig_lower:
        return "ಪೊಲೀಸ್ ನಿರೀಕ್ಷಕರು (PI)"
    if "superintendent" in desig_lower:
        return "ಪೊಲೀಸ್ ಅಧೀಕ್ಷಕರು (SP)"
    if "constable" in desig_lower:
        return "ಪೊಲೀಸ್ ಕಾನ್‌ಸ್ಟೇಬಲ್ (PC)"
    return "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"


# ═══════════════════════════════════════════════════════════════════════════════
# 3. GEMINI 3.5 FLASH CALLER
# ═══════════════════════════════════════════════════════════════════════════════

def call_gemini_35_flash(prompt: str, json_mode: bool = True, system_instruction: str = None) -> str:
    """
    Invokes Google Gemini 3.5 Flash strictly with Vertex AI regional failover:
    1. asia-south1 (Mumbai)
    2. asia-northeast1 (Tokyo)
    3. asia-southeast1 (Singapore)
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
                logger.info(f"Calling Gemini 3.5 Flash via Vertex AI ({reg}), attempt={attempt+1}")
                client = genai.Client(vertexai=True, project=gcp_project, location=reg)
                res = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=cfg
                )
                txt = getattr(res, 'text', '') or ''
                if not txt and hasattr(res, 'candidates') and res.candidates:
                    cand = res.candidates[0]
                    if hasattr(cand, 'content') and cand.content and cand.content.parts:
                        txt = "".join([p.text for p in cand.content.parts if hasattr(p, 'text') and p.text])

                if txt and txt.strip():
                    return txt.strip()
            except Exception as e:
                last_err = e
                err_s = str(e)
                if "429" in err_s or "RESOURCE_EXHAUSTED" in err_s:
                    logger.warning(f"Vertex AI region {reg} model {model_name} rate limited (429), trying next region...")
                elif "404" in err_s or "NOT_FOUND" in err_s:
                    logger.warning(f"Vertex AI region {reg} model {model_name} not available (404), skipping")
                else:
                    logger.warning(f"Vertex AI ({reg}) attempt {attempt+1} failed: {err_s[:150]}")

        if attempt < max_attempts - 1:
            backoff = 2.0 * (attempt + 1) + random.uniform(0.5, 1.5)
            logger.info(f"All regions busy for {model_name}, backing off {backoff:.2f}s (attempt {attempt+1}/{max_attempts})")
            time.sleep(backoff)

    # Direct API key fallback (strictly gemini-3.5-flash)
    api_key = os.getenv("GEMINI_API_KEY", "")
    if api_key:
        try:
            logger.info("Falling back to direct Gemini API key with gemini-3.5-flash")
            client = genai.Client(api_key=api_key)
            res = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=cfg
            )
            txt = getattr(res, 'text', '') or ''
            if txt and txt.strip():
                return txt.strip()
        except Exception as e:
            last_err = e
            logger.warning(f"Direct API key fallback failed: {e}")

    raise RuntimeError(f"All Gemini 3.5 Flash attempts exhausted across regional endpoints: {last_err}")


# ═══════════════════════════════════════════════════════════════════════════════
# 4. INQUEST REPORT (FORM 145) AI GENERATION
# ═══════════════════════════════════════════════════════════════════════════════

def generate_inquest_draft(
    transcript_text: str,
    fir_metadata: Dict[str, Any] = None,
    language: str = "kn",
    officer_details: Dict[str, Any] = None,
    complaint_letter: str = "",
    fir_contents: str = ""
) -> Dict[str, Any]:
    """
    Core AI function: Synthesizes officer's narration transcript, linked complaint letter,
    and registered FIR record into all 28 statutory questions of Karnataka Police Form 145.
    Uses prompts from config.inquest_prompts.
    """
    fir = fir_metadata or {}
    na_text = "ಅನ್ವಯಿಸುವುದಿಲ್ಲ" if language == "kn" else "Not applicable"
    no_info = "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" if language == "kn" else "Information not available"

    # Build the prompt from the dedicated prompts file with Tri-Input context
    prompt = get_inquest_draft_prompt(
        transcript_text=transcript_text,
        fir_metadata=fir_metadata,
        language=language,
        officer_details=officer_details,
        complaint_letter=complaint_letter or "",
        fir_contents=fir_contents or ""
    )

    try:
        raw_response = call_gemini_35_flash(
            prompt,
            json_mode=True,
            system_instruction=INQUEST_SYSTEM_INSTRUCTION
        )
        parsed = _parse_json_dict(raw_response)
        result = strip_stars(parsed)

        # Ensure all question keys exist
        for key in FORM_145_QUESTION_KEYS:
            if key not in result:
                result[key] = no_info

        # Merge FIR metadata fallbacks
        result["crime_number"] = result.get("crime_number") or fir.get("crime_number", "")
        result["sections_of_law"] = result.get("sections_of_law") or fir.get("sections_of_law", "")
        result["inspection_date"] = result.get("inspection_date") or datetime.now().strftime("%d-%m-%Y")

        # 1. Ensure Panchas array is populated with valid structured objects
        existing_panchas = result.get("panchas")
        has_valid_panch = False
        if isinstance(existing_panchas, list) and len(existing_panchas) > 0:
            for p in existing_panchas:
                if isinstance(p, dict) and p.get("full_name") and str(p.get("full_name")).strip():
                    has_valid_panch = True
                    break

        if not has_valid_panch:
            # Fallback 1: Parse from Q1
            extracted_panchas = parse_q1_panchas(result.get("q1") or "")
            if not extracted_panchas:
                # Fallback 2: Parse directly from transcript
                extracted_panchas = parse_q1_panchas(transcript_text or "")
            if extracted_panchas:
                result["panchas"] = extracted_panchas
            else:
                result["panchas"] = [
                    {"panch_order": 1, "full_name": "", "age": "", "caste": "", "occupation": "", "address": "", "mobile_number": ""},
                    {"panch_order": 2, "full_name": "", "age": "", "caste": "", "occupation": "", "address": "", "mobile_number": ""}
                ]

        # Clean "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" from structured fields where blank is expected
        for p in result.get("panchas", []):
            if isinstance(p, dict):
                for k in ["caste", "mobile_number"]:
                    if p.get(k) in (no_info, "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ", "Information not available"):
                        p[k] = ""

        # 2. Ensure Q1 has valid text summary
        if not result.get("q1") or result["q1"] in (no_info, "Not applicable", "ಅನ್ವಯಿಸುವುದಿಲ್ಲ"):
            if result.get("panchas") and any(p.get("full_name") for p in result["panchas"] if isinstance(p, dict)):
                result["q1"] = format_panchas_to_q1(result["panchas"], language)

        # 3. Ensure deceased fields are synchronized with Q2 if deceased_name was missing
        if not result.get("deceased_name") and result.get("q2") and result["q2"] != no_info:
            q2_text = str(result["q2"])
            m_dec_name = re.search(r'(?:ಹೆಸರು|Name)[\s\:\-]*([^,\n]+)', q2_text, re.IGNORECASE)
            if m_dec_name:
                cand_name = m_dec_name.group(1).strip()
                cand_name = re.sub(r'^(?:ಶ್ರೀ|ಶ್ರೀಮತಿ|Shri|Smt)\s*', '', cand_name).strip()
                if cand_name and cand_name != no_info:
                    result["deceased_name"] = cand_name

        logger.info(f"Inquest Form 145 draft generated successfully with {len(result)} fields, {len(result.get('panchas', []))} panchas")
        return result

    except Exception as e:
        logger.error(f"Inquest AI generation failed: {e}")
        # Return skeleton so the UI can still render the form
        skeleton = {key: no_info for key in FORM_145_QUESTION_KEYS}
        skeleton.update({
            "q22": na_text, "q23": na_text, "q24": na_text, "q25": na_text, "q26": na_text,
            "q8a": na_text, "q8b": na_text, "q8c": na_text,
            "deceased_name": "", "deceased_gender": "", "deceased_age": None,
            "deceased_caste": "", "deceased_father_husband": "", "deceased_address": "",
            "deceased_occupation": "", "deceased_count": 1,
            "panchas": [], "io_name": "", "io_designation": "",
            "crime_number": fir.get("crime_number", ""),
            "sections_of_law": fir.get("sections_of_law", ""),
            "inspection_date": datetime.now().strftime("%d-%m-%Y"),
            "error": str(e)
        })
        return skeleton


def extract_inquest_data(transcript_text: str, fir_metadata: Dict[str, Any] = None) -> Dict[str, Any]:
    """Lighter extraction for basic inquest metadata from transcript."""
    return generate_inquest_draft(transcript_text, fir_metadata, "kn")
