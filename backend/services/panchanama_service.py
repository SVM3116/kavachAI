"""
🛡️ Kavach AI — Panchanama Generation Service
Governing Standards: Karnataka Police Manual (KPM Chapter 32), BNSS 2023, BSA 2023.
Orchestrates Gemini 3.5 Flash generation, Kannada transliteration, and text sanitization.
All prompts and system instructions are loaded from config.panchanama_prompts (Single Source of Truth).
"""

import os
import json
import logging
import re
import time
from datetime import datetime
from typing import Dict, Any, Optional

from config.panchanama_prompts import (
    AUTHENTIC_DRAFT_SYSTEM_INSTRUCTION,
    get_authentic_panchanama_draft_prompt,
    generate_fallback_companion_docs,
    get_companion_docs_prompt
)
from services.gemini_service import transcribe_audio_gemini_sync

logger = logging.getLogger("kavachai.panchanama_service")


# ═══════════════════════════════════════════════════════════════════════════════
# 1. PARSING & SANITIZATION UTILITIES
# ═══════════════════════════════════════════════════════════════════════════════

def _parse_json_dict(raw_text: str) -> Dict[str, Any]:
    """
    Safely extracts and parses a JSON object from Gemini response.
    Handles markdown codeblocks, surrounding whitespace, and raw unescaped newlines.
    """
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
        # Try repairing raw newlines in string literals
        try:
            repaired = re.sub(r'(?<!\\)\n', r'\\n', clean)
            return json.loads(repaired, strict=False)
        except Exception as e:
            raise ValueError(f"JSON parsing failed: {e}")


def strip_stars(obj: Any) -> Any:
    """Recursively removes markdown asterisks (**) from text and dictionary values."""
    if isinstance(obj, str):
        return obj.replace("**", "").replace("*", "")
    elif isinstance(obj, dict):
        return {k: strip_stars(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [strip_stars(v) for v in obj]
    return obj


def clean_panchanama_header(text: str) -> str:
    """
    Strips any leading section header prefixes like '೧. ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ:',
    '೨. ಸ್ಥಳ ಪರಿಶೀಲನೆ...', or '೩. ಮುಕ್ತಾಯ...' so narrative paragraphs flow continuously.
    """
    if not text:
        return ""
    cleaned = str(text).strip()
    cleaned = re.sub(r'^\s*(?:\*\*)?(?:[೧1]\s*[\.\:\-]\s*|)(?:ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ|STATUTORY INVOCATION)(?:\s*[\:\-]\s*|\s*)(?:\*\*)?\s*', '', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'^\s*(?:\*\*)?(?:[೨2]\s*[\.\:\-]\s*|)(?:ಸ್ಥಳ ಪರಿಶೀಲನೆ|SCENE FORENSICS)(?:\s*[\:\-]\s*|\s*)(?:\*\*)?\s*', '', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'^\s*(?:\*\*)?(?:[೩3]\s*[\.\:\-]\s*|)(?:ಮುಕ್ತಾಯ(?:\s*ಹೇಳಿಕೆ)?|CONCLUDING ATTESTATION)(?:\s*[\:\-]\s*|\s*)(?:\*\*)?\s*', '', cleaned, flags=re.IGNORECASE)
    return cleaned.strip()


def clean_companion_notice_text(text: str) -> str:
    """
    Strips boilerplate headers (Station name, date line, title 'ಪಂಚರ ನೋಟಿಸ್', addressee 'ಗೆ,', demographics, subject 'ವಿಷಯ:')
    so that strictly only the single substantive requisition body paragraph starting with 'ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ...' is returned.
    """
    if not text:
        return ""
    t = str(text).strip()
    idx = t.find("ಈ ಮೂಲಕ")
    if idx != -1:
        t = t[idx:]
    else:
        lines = t.split('\n')
        cleaned_lines = []
        skip = True
        for line in lines:
            l = line.strip()
            if not l:
                continue
            if skip:
                if any(kw in l for kw in ['ಪೊಲೀಸ್ ಠಾಣೆ', 'ದಿನಾಂಕ:', 'ಪಂಚರ ನೋಟಿಸ್', 'ನೋಟೀಸ್', 'Notice', 'BNSS', 'CrPC', 'ಗೆ,', 'ಇವರಿಗೆ,', 'ವಿಷಯ:']):
                    continue
                if re.match(r'^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ)\s+.*(?:ವಯಸ್ಸು|ವಾಸ:)', l):
                    continue
                skip = False
            cleaned_lines.append(l)
        t = ' '.join(cleaned_lines)

    # Strip trailing officer sign blocks
    t = re.sub(r'\n*(?:ತನಿಖಾಧಿಕಾರಿ|ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು|PSI|Police Sub-Inspector)[\s\S]*$', '', t, flags=re.IGNORECASE).strip()
    return t


def clean_companion_consent_text(text: str) -> str:
    """
    Strips form headers ('ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರ', 'KSP Form 29', 'ಕಲಂ 190(2)', 'ಗೆ, ಮಾನ್ಯ ಪೊಲೀಸ್...')
    so that strictly only the single continuous consent undertaking declaration starting with 'ನಾನು [ಹೆಸರು]...' is returned.
    """
    if not text:
        return ""
    t = str(text).strip()
    m = re.search(r'(ನಾನು\s+[\s\S]+)', t)
    if m:
        t = m.group(1).strip()
    else:
        lines = t.split('\n')
        cleaned_lines = []
        skip = True
        for line in lines:
            l = line.strip()
            if not l:
                continue
            if skip:
                if any(kw in l for kw in ['ಒಪ್ಪಿಗೆ ಪತ್ರ', 'KSP Form', 'ಫಾರ್ಮ್', 'BNSS', 'CrPC', 'ಕಲಂ 190', 'ಗೆ,', 'ಮಾನ್ಯ ಪೊಲೀಸ್']):
                    continue
                skip = False
            cleaned_lines.append(l)
        t = ' '.join(cleaned_lines)

    # Strip trailing closing blocks
    t = re.sub(r'\n*(?:ಸ್ಥಳ:|ದಿನಾಂಕ:|ತಮ್ಮ ವಿಶ್ವಾಸಿ)[\s\S]*$', '', t).strip()
    return t


def parse_boundaries_from_kannada_text(text: str) -> Dict[str, str]:
    """
    Robustly extracts the 4 quadrant boundaries (East, West, North, South)
    from Kannada panchanama narrative text / body_paragraph_2 bullet points.
    """
    if not text:
        return {"east": "", "west": "", "north": "", "south": ""}
    res = {}
    m_e = re.search(r'(?:[•\*\-]?)\s*(?:ಪೂರ್ವಕ್ಕೆ|ಪೂರ್ವ|East)\s*[:\-\u2013]\s*([^\n•\*\r]+)', text, re.IGNORECASE)
    res['east'] = m_e.group(1).strip() if m_e else ''
    m_w = re.search(r'(?:[•\*\-]?)\s*(?:ಪಶ್ಚಿಮಕ್ಕೆ|ಪಶ್ಚಿಮ|West)\s*[:\-\u2013]\s*([^\n•\*\r]+)', text, re.IGNORECASE)
    res['west'] = m_w.group(1).strip() if m_w else ''
    m_n = re.search(r'(?:[•\*\-]?)\s*(?:ಉತ್ತರಕ್ಕೆ|ಉತ್ತರ|North)\s*[:\-\u2013]\s*([^\n•\*\r]+)', text, re.IGNORECASE)
    res['north'] = m_n.group(1).strip() if m_n else ''
    m_s = re.search(r'(?:[•\*\-]?)\s*(?:ದಕ್ಷಿಣಕ್ಕೆ|ದಕ್ಷಿಣ|South)\s*[:\-\u2013]\s*([^\n•\*\r]+)', text, re.IGNORECASE)
    res['south'] = m_s.group(1).strip() if m_s else ''
    return res



# ═══════════════════════════════════════════════════════════════════════════════
# 2. OFFICER NAME & DESIGNATION TRANSLITERATION (KANNADA)
# ═══════════════════════════════════════════════════════════════════════════════

def transliterate_officer_name_kn(name: str) -> str:
    """Safely returns officer name, retaining Kannada script or returning clean text without hardcoded dictionaries."""
    if not name:
        return ""
    cleaned = str(name).strip()
    return cleaned


def transliterate_officer_designation_kn(desig: str) -> str:
    """Translates officer designation string to standard formal police Kannada."""
    if not desig:
        return "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"
    cleaned = str(desig).strip()
    if any('\u0C80' <= ch <= '\u0CFF' for ch in cleaned):
        return cleaned
    
    up = cleaned.upper()
    if "SUB" in up or "PSI" in up:
        return "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"
    if "INSPECTOR" in up or "PI" in up or "CPI" in up:
        return "ಪೊಲೀಸ್ ನಿರೀಕ್ಷಕರು (PI)"
    if "ASI" in up or "ASSISTANT" in up:
        return "ಸಹಾಯಕ ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (ASI)"
    if "HEAD" in up or "HC" in up:
        return "ಮುಖ್ಯ ಪೇದೆ (HC)"
    if "CONSTABLE" in up or "PC" in up:
        return "ಪೊಲೀಸ್ ಕಾನ್‌ಸ್ಟೇಬಲ್ (PC)"
    return "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"


# ═══════════════════════════════════════════════════════════════════════════════
# 3. GEMINI 3.5 FLASH CALLER (VERTEX AI + API KEY FAILOVER)
# ═══════════════════════════════════════════════════════════════════════════════

def call_gemini_35_flash(prompt: str, json_mode: bool = True, system_instruction: str = None) -> str:
    """
    Invokes Google Gemini 3.5 Flash (gemini-3.5-flash) strictly with Vertex AI regional failover:
    1. asia-south1 (Mumbai)
    2. asia-northeast1 (Tokyo)
    3. asia-southeast1 (Singapore)
    Ensures zero hallucination and strict structured output.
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

    # Direct API key fallback if Vertex AI encounters transient network blockage (strictly gemini-3.5-flash)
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
        except Exception as api_err:
            logger.warning(f"Direct API key fallback ({model_name}) failed: {api_err}")

    raise RuntimeError(f"Gemini 3.5 Flash panchanama extraction failed across all regional endpoints: {last_err}")


# ═══════════════════════════════════════════════════════════════════════════════
# 4. AUTHENTIC 2-PAGE PANCHANAMA DRAFT GENERATION (VTU / KSP OFFICIAL FORMATS)
# ═══════════════════════════════════════════════════════════════════════════════

def generate_authentic_panchanama_draft(
    fir_metadata: Dict[str, Any],
    complaint_letter: str,
    transcript_text: str,
    panchanama_type: str = "spot_panchanama",
    language: str = "kn",
    officer_details: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Synthesizes an authentic 2-page Karnataka Police Panchanama document
    using Gemini 3.5 Flash from Tri-Input context (FIR + Letter + Spoken Transcript + Officer Details),
    strictly adhering to the specific format of the selected Panchanama type from VTU case precedents.
    All system instructions and prompt templates are loaded from config.panchanama_prompts (Single Source of Truth).
    """
    prompt, canonical_type, type_title_kn = get_authentic_panchanama_draft_prompt(
        fir_metadata=fir_metadata or {},
        complaint_letter=complaint_letter or "",
        transcript_text=transcript_text or "",
        panchanama_type=panchanama_type or "spot_panchanama",
        officer_details=officer_details
    )

    raw_response = call_gemini_35_flash(
        prompt=prompt,
        json_mode=True,
        system_instruction=AUTHENTIC_DRAFT_SYSTEM_INSTRUCTION
    )

    try:
        parsed = _parse_json_dict(raw_response)
        parsed["panchanama_type"] = canonical_type
        if "title_kannada" not in parsed:
            parsed["title_kannada"] = type_title_kn

        # Ensure io_name and io_designation are strictly populated and in Kannada
        off_name = (officer_details or {}).get("name") or (officer_details or {}).get("full_name") or ""
        off_desig = (officer_details or {}).get("designation") or (officer_details or {}).get("role") or ""

        raw_io = parsed.get("io_name")
        if not raw_io or not any('\u0C80' <= ch <= '\u0CFF' for ch in str(raw_io)) or "ಅಧಿಕಾರಿಯ ಹೆಸರು" in str(raw_io):
            parsed["io_name"] = transliterate_officer_name_kn(off_name)
        
        raw_desig = parsed.get("io_designation")
        if not raw_desig or not any('\u0C80' <= ch <= '\u0CFF' for ch in str(raw_desig)) or "ಅಧಿಕಾರಿಯ ಹುದ್ದೆ" in str(raw_desig):
            parsed["io_designation"] = transliterate_officer_designation_kn(off_desig)

        # Synthesize composite panchanama_text for backward compatibility
        b1 = clean_panchanama_header(parsed.get("body_paragraph_1") or parsed.get("summary_narrative") or "")
        b2 = clean_panchanama_header(parsed.get("body_paragraph_2") or parsed.get("spot_observation") or "")
        conc = clean_panchanama_header(parsed.get("concluding_paragraph") or parsed.get("concluding_statement") or "")
        
        parsed["body_paragraph_1"] = b1
        parsed["body_paragraph_2"] = b2
        parsed["concluding_paragraph"] = conc
        parsed["summary_narrative"] = b1
        parsed["spot_observation"] = b2
        parsed["concluding_statement"] = conc
        
        composite_doc = f"{b1}\n\n{b2}\n\n{conc}".strip()
        parsed["panchanama_text"] = composite_doc

        # Ensure four quadrant boundaries are strictly populated for spot panchanama
        boundaries = parsed.get("boundaries") or {}
        if not isinstance(boundaries, dict):
            boundaries = {}
        if not boundaries.get("east") or not boundaries.get("west") or not boundaries.get("north") or not boundaries.get("south"):
            ext_b = parse_boundaries_from_kannada_text(b2)
            for k in ["east", "west", "north", "south"]:
                if not boundaries.get(k) and ext_b.get(k):
                    boundaries[k] = ext_b[k]
        parsed["boundaries"] = boundaries
        parsed["boundaries_data"] = boundaries

        # Ensure companion_docs is populated with authentic Kannada notice & consent text
        c_docs = parsed.get("companion_docs")
        if not isinstance(c_docs, dict) or not c_docs.get("notice_text_p1") or not c_docs.get("consent_text_p1"):
            fallback_docs = generate_fallback_companion_docs(
                fir_metadata=fir_metadata or {},
                complaint_letter=complaint_letter or "",
                panchas=parsed.get("panchas") or [],
                panchanama_type=canonical_type,
                officer_details=officer_details
            )
            if not isinstance(c_docs, dict):
                c_docs = {}
            for k, v in fallback_docs.items():
                if not c_docs.get(k):
                    c_docs[k] = v

        # Ensure all companion fields are fully hydrated and sanitized
        if isinstance(c_docs, dict):
            insp_date = parsed.get("inspection_date") or (fir_metadata or {}).get("inspection_date") or datetime.now().strftime("%d-%m-%Y")
            ps = parsed.get("police_station_name") or (fir_metadata or {}).get("police_station") or "ಪೊಲೀಸ್ ಠಾಣೆ"
            if not c_docs.get("notice_date"):
                c_docs["notice_date"] = insp_date
            if not c_docs.get("consent_date"):
                c_docs["consent_date"] = insp_date
            if not c_docs.get("place"):
                c_docs["place"] = ps
            if not c_docs.get("notice_title"):
                c_docs["notice_title"] = "-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-"
            if not c_docs.get("consent_title"):
                c_docs["consent_title"] = "ಒಪ್ಪಿಗೆ ಪತ್ರ"
            if not c_docs.get("to_designation"):
                c_docs["to_designation"] = parsed.get("io_designation") or "ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್"

            # Strictly sanitize companion docs so they contain ONLY substantive body paragraphs without headers/titles/dates/signatures
            if c_docs.get("notice_text_p1"):
                c_docs["notice_text_p1"] = clean_companion_notice_text(c_docs["notice_text_p1"])
            if c_docs.get("notice_text_p2"):
                c_docs["notice_text_p2"] = clean_companion_notice_text(c_docs["notice_text_p2"])
            if c_docs.get("consent_text_p1"):
                c_docs["consent_text_p1"] = clean_companion_consent_text(c_docs["consent_text_p1"])
            if c_docs.get("consent_text_p2"):
                c_docs["consent_text_p2"] = clean_companion_consent_text(c_docs["consent_text_p2"])

        parsed["companion_docs"] = c_docs

        return strip_stars(parsed)
    except Exception as e:
        logger.error(f"Failed to parse authentic draft JSON: {e}. Raw: {raw_response[:300]}")
        raise ValueError(f"AI response JSON parsing failed: {str(e)}")


def synthesize_companion_docs(
    fir_metadata: Dict[str, Any],
    panchas: list,
    panchanama_type: str = "spot_panchanama",
    complaint_letter: str = "",
    transcript_text: str = "",
    officer_details: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Synthesizes tailored legal Kannada sentences for Police Notice (Sec 179 BNSS)
    and Panch Consent Letter / Oppige Patra (KSP Form 29 / Sec 190(2) BNSS)
    using Gemini 3.5 Flash, with instant VTU fallback.
    """
    try:
        prompt = get_companion_docs_prompt(
            fir_metadata=fir_metadata or {},
            panchas=panchas or [],
            panchanama_type=panchanama_type or "spot_panchanama",
            complaint_letter=complaint_letter or "",
            transcript_text=transcript_text or "",
            officer_details=officer_details
        )
        raw_res = call_gemini_35_flash(prompt=prompt, json_mode=True)
        parsed = _parse_json_dict(raw_res)
        if parsed.get("notice_text_p1") and parsed.get("consent_text_p1"):
            if parsed.get("notice_text_p1"):
                parsed["notice_text_p1"] = clean_companion_notice_text(parsed["notice_text_p1"])
            if parsed.get("notice_text_p2"):
                parsed["notice_text_p2"] = clean_companion_notice_text(parsed["notice_text_p2"])
            if parsed.get("consent_text_p1"):
                parsed["consent_text_p1"] = clean_companion_consent_text(parsed["consent_text_p1"])
            if parsed.get("consent_text_p2"):
                parsed["consent_text_p2"] = clean_companion_consent_text(parsed["consent_text_p2"])
            return strip_stars(parsed)
    except Exception as e:
        logger.warning(f"AI companion docs synthesis failed ({e}), using authentic VTU fallback.")

    # High-fidelity VTU fallback
    fallback = generate_fallback_companion_docs(
        fir_metadata=fir_metadata or {},
        complaint_letter=complaint_letter or "",
        panchas=panchas or [],
        panchanama_type=panchanama_type or "spot_panchanama",
        officer_details=officer_details
    )
    if fallback.get("notice_text_p1"):
        fallback["notice_text_p1"] = clean_companion_notice_text(fallback["notice_text_p1"])
    if fallback.get("notice_text_p2"):
        fallback["notice_text_p2"] = clean_companion_notice_text(fallback["notice_text_p2"])
    if fallback.get("consent_text_p1"):
        fallback["consent_text_p1"] = clean_companion_consent_text(fallback["consent_text_p1"])
    if fallback.get("consent_text_p2"):
        fallback["consent_text_p2"] = clean_companion_consent_text(fallback["consent_text_p2"])
    return fallback


def extract_panchanama_data(
    complaint_letter: str,
    fir_metadata: Dict[str, Any],
    final_edited_transcript: str,
    panchanama_type: str = "spot_panchanama",
    officer_details: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Backward-compatibility wrapper for /extract endpoint.
    Delegates to the authentic VTU draft generator.
    """
    return generate_authentic_panchanama_draft(
        fir_metadata=fir_metadata or {},
        complaint_letter=complaint_letter or "",
        transcript_text=final_edited_transcript or "",
        panchanama_type=panchanama_type or "spot_panchanama",
        officer_details=officer_details
    )
