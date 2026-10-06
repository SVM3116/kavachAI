"""
🛡️ Kavach AI — Dedicated Inquest Report (Form 145) Prompts Engine
Governing Standards: Karnataka Police Manual (KPM), BNSS 2023, BNS Section 194.
Form 145 — ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ (Dead Body Inquest Report)
Order References: ಆದೇಶ ಸಂಖ್ಯೆ -1379(1) & 1396

SINGLE SOURCE OF TRUTH for all Inquest AI Prompts, System Instructions, and Question Schemas.
"""

from datetime import datetime
from typing import Dict, Any, Optional
import json


# ═══════════════════════════════════════════════════════════════════════════════
# 1. FORM 145 — COMPLETE 28-QUESTION SCHEMA
# ═══════════════════════════════════════════════════════════════════════════════

FORM_145_QUESTIONS = {
    "q1": {
        "number": 1,
        "section": "A",
        "question_kn": "ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು, ಜಾತಿ, ವೃತ್ತಿ, ಮತ್ತು ವಾಸ ಸ್ಥಳ",
        "question_en": "Names, caste, occupation, and residence of panch witnesses",
        "data_type": "structured",
        "ai_fillable": True
    },
    "q2": {
        "number": 2,
        "section": "A",
        "question_kn": "ಮೃತನ/ಳ ಹೆಸರು, ಪುರುಷ/ಸ್ತ್ರೀ, ವಯಸ್ಸು, ಜಾತಿ, ವ್ಯಕ್ತಿಯ ತಂದೆಯ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ",
        "question_en": "Deceased's name, gender, age, caste, father's name, and address",
        "data_type": "structured",
        "ai_fillable": True
    },
    "q3": {
        "number": 3,
        "section": "A",
        "question_kn": "ಹೆಣವನ್ನು ಮೊದಲು ಕಂಡವರು ಯಾರು, ಯಾವಾಗ ಮತ್ತು ಎಲ್ಲಿ?",
        "question_en": "Who first found the body, when and where?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q4": {
        "number": 4,
        "section": "A",
        "question_kn": "ಜೀವಂತ ಇದ್ದಾಗ ಅಂತಿಮವಾಗಿ ಕಂಡವರು ಯಾರು, ಎಲ್ಲಿ, ಮತ್ತು ಯಾವಾಗ ಮತ್ತು ಯಾರ ಜೊತೆಯಲ್ಲಿ?",
        "question_en": "Who last saw the person alive, where, when, and with whom?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q5": {
        "number": 5,
        "section": "A",
        "question_kn": "ಎತ್ತರ, ಬಣ್ಣ, ಮತ್ತು ಚಹರೆ ಗುರ್ತುಗಳು",
        "question_en": "Height, complexion, and identification marks",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q6": {
        "number": 6,
        "section": "B",
        "question_kn": "ವಿವಾಹಿತರೆ ಅಥವಾ ಅವಿವಾಹಿತರೆ? ಹೆಂಗಸಾಗಿದ್ದರೆ ಅವಳೋಟ್ಟಲ ಹೆಂಡತಿಯೇ?",
        "question_en": "Married or unmarried? If female, whose wife?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q7": {
        "number": 7,
        "section": "C",
        "question_kn": "ಶವವು ಯಾವ ಸ್ಥಿತಿಯಲ್ಲಿದೆ? ದೇಹದ ಮೇಲೆ ಗಾಯಗಳೇನಾದರೂ ಇವೆಯೇ? ಅದರ ವಿವರ ಮತ್ತು ಹೆಣದ ಮೈಮೇಲೆ ಸಿಕ್ಕ ವಸ್ತುಗಳ ಪಟ್ಟಿ",
        "question_en": "Body condition — any injuries? Their details, and list of objects found on body",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q8": {
        "number": 8,
        "section": "C",
        "question_kn": "ಹೆಣ ದೊರೆತ ಖಚಿತ ಸ್ಥಳ, ನೀರಿನಲ್ಲಾಗಿದ್ದರೆ ನೀರಿನ ಆಳ ಎಷ್ಟು?",
        "question_en": "Exact location where body was found. If in water, depth?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q8a": {
        "number": "8a",
        "section": "C",
        "question_kn": "ಆ ಭಾವಿಯು ಸಾರ್ವಜನಿಕ ಭಾವಿಯೇ ಅಥವಾ ಖಾನಗಿ?",
        "question_en": "Is the well public or private? If private, who owns it?",
        "data_type": "short_text",
        "ai_fillable": True,
        "conditional": True
    },
    "q8b": {
        "number": "8b",
        "section": "C",
        "question_kn": "ಆ ಭಾವಿಯು ಸಾರ್ವಜನಿಕ ರಸ್ತೆಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ?",
        "question_en": "Is the well near a public road or footpath?",
        "data_type": "short_text",
        "ai_fillable": True,
        "conditional": True
    },
    "q8c": {
        "number": "8c",
        "section": "C",
        "question_kn": "ಭಾವಿಗೆ ಕೈಪಿಡಿ ಗೋಡೆ ಅಥವಾ ಗಾಡಿ ಇದೆಯೇ?",
        "question_en": "Does the well have a parapet wall or cover?",
        "data_type": "short_text",
        "ai_fillable": True,
        "conditional": True
    },
    "q9": {
        "number": 9,
        "section": "D",
        "question_kn": "ಮೃತ ದೇಹವನ್ನು ಯಾವ ಸಂಬಂಧಿಗಳು ಗುರುತಿಸಿದರು. ರಕ್ತ ಸಂಬಂಧಿಗಳು ಇದ್ದರೆ ಅವರ ವಿಚಾರಣೆಯನ್ನು ಅಗತ್ಯವಾಗಿ ಮಾಡಬೇಕು",
        "question_en": "Which relatives identified the body? Blood relatives must be questioned.",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q10": {
        "number": 10,
        "section": "D",
        "question_kn": "ಸಾಕ್ಷಿ ನೀಡಬಹುದಾದ ಅಥವಾ ಮಾಹಿತಿ ನೀಡಲು ಅರ್ಹರೆಂದು ಕಂಡುಬರಬಹುದಾದ ಇತರ ಎಲ್ಲ ವ್ಯಕ್ತಿಗಳ ಹೇಳಿಕೆಗಳು",
        "question_en": "Statements of all other witnesses who can give evidence",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q11": {
        "number": 11,
        "section": "D",
        "question_kn": "ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣಗಳು",
        "question_en": "Clear/apparent reasons for death",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q12": {
        "number": 12,
        "section": "E",
        "question_kn": "ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದೆಂದು ಕಂಡು ಬಂದರೆ ಬಳಸಿದ ಆಯುಧ ಯಾವುದು?",
        "question_en": "If death by violence, what weapon was used?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q13a": {
        "number": "13a",
        "section": "E",
        "question_kn": "ಯಾರೇ ವ್ಯಕ್ತಿಗಳ ಮೇಲೆ ಸಂದೇಹವಿದ್ದರೆ, ಆ ವ್ಯಕ್ತಿಗಳು ಯಾರು? ಸಂದೇಹಕ್ಕೆ ಕಾರಣವೇನು?",
        "question_en": "If suspicion on anyone, who? Reason for suspicion?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q13b": {
        "number": "13b",
        "section": "E",
        "question_kn": "ಮೃತ ವ್ಯಕ್ತಿಯ ಯಾವುದೇ ವಿಮಾ ಕಂಪನಿಯಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ್ದರೆ?",
        "question_en": "Did the deceased have any insurance?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q14": {
        "number": 14,
        "section": "F",
        "question_kn": "ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸಿದರೂ ಇದ್ದಲ್ಲಿ, ಕಾರಣವೇನು?",
        "question_en": "If body sent for medical examination, reason?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q15": {
        "number": 15,
        "section": "F",
        "question_kn": "ಮೃತ ದೇಹವನ್ನು ವೈದ್ಯೋಕೀಯ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲಾಗಿದ್ದರೆ, ಯಾವ ಉದ್ದೇಶಕ್ಕಾಗಿ, ಯಾರ ಆದೇಶದ ಮೇಲೆ, ಕಾನ್‌ಸ್ಟೇಬಲಗಳ ಸಂಖ್ಯೆ, ದಿನಾಂಕ ಮತ್ತು ಸಮಯ",
        "question_en": "PM details: purpose, whose order, constable count, date/time of body dispatch",
        "data_type": "long_text",
        "ai_fillable": False
    },
    "q16": {
        "number": 16,
        "section": "F",
        "question_kn": "ಯಾರ ಆದೇಶದ ಮೇಲೆ ಮೃತ ದೇಹವನ್ನು ಹೂಳಲಾಯಿತು ಅಥವಾ ದಹನ ಮಾಡಲಾಯಿತು?",
        "question_en": "On whose order was the body buried or cremated?",
        "data_type": "short_text",
        "ai_fillable": False
    },
    "q17": {
        "number": 17,
        "section": "G",
        "question_kn": "ಸಾವಿನ ಕಾರಣ ಮತ್ತು ಸಾವಿನ ರೀತಿಯ ಸಂಬಂಧದಲ್ಲಿ ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ",
        "question_en": "Panch witnesses' opinion on cause and manner of death",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q18": {
        "number": 18,
        "section": "G",
        "question_kn": "ಈ ಮೇಲಿನ ಅಭಿಪ್ರಾಯವನ್ನು ಅನುಮೋದಿಸಿದ ಪಂಚಾಯಿತಿದಾರರ ಸಹಿ",
        "question_en": "Signatures of panch witnesses who approved above",
        "data_type": "signature",
        "ai_fillable": False
    },
    "q19": {
        "number": 19,
        "section": "G",
        "question_kn": "ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ",
        "question_en": "Investigating Officer's signature",
        "data_type": "signature",
        "ai_fillable": False
    },
    "q20": {
        "number": 20,
        "section": "H",
        "question_kn": "ಮೃತನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ ಗೊತ್ತಾಗಿದ್ದಲ್ಲಿ, ಮೃತ ದೇಹವನ್ನು ಇಂಥವನದೇ ಎಂದು ನಿರ್ಧರಿಸಲು ಕೈಗೊಂಡ ಕ್ರಮಗಳೇನು? ಯಾವ ಶಾಖೆಗಳಿಗೆ ಸಮಾಚಾರ ಕಳಸಲಾಯಿತು?",
        "question_en": "Steps taken to confirm identity. Which branches informed?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q21": {
        "number": 21,
        "section": "H",
        "question_kn": "ಮೃತ ದೇಹವನ್ನು ಮೊದಲು ಕಂಡಾಗ ಆ ಮೃತ ದೇಹ ಬಿಸಿಯುತ್ತ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೆ?",
        "question_en": "When body first found, was it warm or cold?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q22": {
        "number": 22,
        "section": "I",
        "question_kn": "ಸಂಬಂಧಿಸಿದ ರೈಲಿನ ವಿವರ (ರೈಲು ಸಂಖ್ಯೆ, ಹೆಸರು, ಹೊರಟ ಸ್ಥಳ, ತಲುಪುವ ಸ್ಥಳ, ಸಮಯ)",
        "question_en": "Details of the train involved (train number, name, origin, destination, time)",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q23": {
        "number": 23,
        "section": "I",
        "question_kn": "ಹೆಣ ದೊರೆತ ನಿಖರ ಸ್ಥಳ (ಹಳಿಯ ಮೇಲೆ / ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ / ಲೆವೆಲ್ ಕ್ರಾಸಿಂಗ್ / ಕಿ.ಮೀ ಗುರುತು)",
        "question_en": "Exact location on track/platform/level crossing/km mark where body found",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q24": {
        "number": 24,
        "section": "I",
        "question_kn": "ರೈಲು ಹೊರಟ ದಿಕ್ಕು ಮತ್ತು ಬಂದ ದಿಕ್ಕು",
        "question_en": "Direction the train was heading and came from",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q25": {
        "number": 25,
        "section": "I",
        "question_kn": "ಮೃತ ವ್ಯಕ್ತಿಯು ಹಳಿಯ ಮೇಲೆ ಇದ್ದನೇ / ಕ್ರಾಸಿಂಗ್ ದಾಟುತ್ತಿದ್ದನೇ / ಪ್ರಯಾಣಿಕನೇ?",
        "question_en": "Was the person on the track/crossing the track/a passenger?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q26": {
        "number": 26,
        "section": "I",
        "question_kn": "ಯಾವುದೇ ಸಿಗ್ನಲ್ / ಗೇಟ್ ದೋಷ ವರದಿಯಾಗಿದೆಯೇ?",
        "question_en": "Any signal/gate malfunction reported?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q27": {
        "number": 27,
        "section": "J",
        "question_kn": "ದುಷ್ಕೃತ್ಯ ನಡೆಯಿತೆಂದು ಶಂಕಿಸಲು ಇನ್ನೂ ಏನಾದರೂ ಕಾರಣಗಳು ಇವೆಯೇ?",
        "question_en": "Any other reasons to suspect foul play?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q28_start": {
        "number": "28a",
        "section": "J",
        "question_kn": "ತನಿಖೆ ಆರಂಭಿಸಿದ್ದು",
        "question_en": "Investigation started at",
        "data_type": "datetime",
        "ai_fillable": False
    },
    "q28_end": {
        "number": "28b",
        "section": "J",
        "question_kn": "ತನಿಖೆ ಪೂರ್ತಿಗೊಳಿಸಿದ್ದು",
        "question_en": "Investigation completed at",
        "data_type": "datetime",
        "ai_fillable": False
    },
}

# All question keys in order for iteration
FORM_145_QUESTION_KEYS = [
    "q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8",
    "q8a", "q8b", "q8c",
    "q9", "q10", "q11", "q12", "q13a", "q13b",
    "q14", "q15", "q16", "q17", "q18", "q19",
    "q20", "q21",
    "q22", "q23", "q24", "q25", "q26",
    "q27", "q28_start", "q28_end"
]


# ═══════════════════════════════════════════════════════════════════════════════
# 2. AI SYSTEM INSTRUCTION FOR INQUEST REPORT GENERATION
# ═══════════════════════════════════════════════════════════════════════════════

INQUEST_SYSTEM_INSTRUCTION = """You are an expert Karnataka State Police AI assistant trained to generate 
Inquest Reports (ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ) in the official Form 145 format under BNS Section 194.

You will receive:
1. Audio transcript of the Investigating Officer's scene narration & inquiries at the death spot (PRIMARY SOURCE OF TRUTH FOR SCENE FINDINGS)
2. Registered FIR & Original Complaint Letter details (when an existing complaint/case is linked)
3. FIR/Case metadata (crime number, sections, station details) and officer details
4. Target language (Kannada or English)

You must extract answers for ALL 28 questions of Form 145 by carefully synthesizing these inputs:
- Use the FIR & Complaint Letter for background context: deceased's full identity, age, family relations, history, loan/debt harassment or motive, and previous circumstances.
- Use the Audio Scene Narration Transcript as the strict authority for spot observations: body condition, position, ligature marks, injuries, measurements, articles seized, and panchas' identities.

RULES:
- Extract ONLY facts stated in the provided transcript, FIR, and complaint letter. NEVER hallucinate or fabricate any details.
- If a question's answer is NOT mentioned in either the transcript or complaint/FIR, answer with "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" (for Kannada) or "Information not available" (for English).
- For Q22-26 (Railway questions), if the case is not a railway death, output "ಅನ್ವಯಿಸುವುದಿಲ್ಲ" (NA) for Kannada, or "Not applicable" for English.
- Output must be valid JSON only. No markdown code fences.
- Do NOT use markdown asterisks (**) in any value. Pure text only.
- Keep answers factual, detailed, and in the language specified.
- For Q1 & PANCHAS: You MUST extract both independent panch witnesses mentioned in the transcript into BOTH:
  (a) The "panchas" JSON array as structured objects with full_name, age, caste, occupation, address, and mobile_number.
  (b) The "q1" string key as a full formal summary of both panchas.
  NEVER leave full_name empty if panch witnesses were introduced or interviewed in the narration!
- For Q2 (deceased), extract all demographic details: name, gender, age, caste, father/husband, address, occupation.
- For Q7 (body condition), provide maximum detail about injuries, clothing, objects on body.
- For Q8 (location), provide precise location with landmarks.
- For Q18-Q19 (signatures), always output "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" since signatures are manual.
- For Q28 (timestamps), extract from transcript or use metadata times.
"""


# ═══════════════════════════════════════════════════════════════════════════════
# 3. PROMPT GENERATOR FUNCTION
# ═══════════════════════════════════════════════════════════════════════════════

def get_inquest_draft_prompt(
    transcript_text: str,
    fir_metadata: Dict[str, Any] = None,
    language: str = "kn",
    officer_details: Dict[str, Any] = None,
    complaint_letter: str = "",
    fir_contents: str = ""
) -> str:
    """
    Generates the complete Gemini prompt for Form 145 Inquest Report generation.
    Supports Tri-Input synthesis: Audio Transcript + Complaint Letter + Registered FIR Copy.
    Returns a structured prompt that instructs the AI to extract 28 Q&A answers.
    """
    fir = fir_metadata or {}
    officer = officer_details or {}
    na_text = "ಅನ್ವಯಿಸುವುದಿಲ್ಲ" if language == "kn" else "Not applicable"
    no_info = "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" if language == "kn" else "Information not available"

    complaint_section = ""
    c_clean = str(complaint_letter or "").strip()
    f_clean = str(fir_contents or "").strip()

    if c_clean or f_clean:
        complaint_blocks = []
        if c_clean:
            complaint_blocks.append(f"ORIGINAL COMPLAINT LETTER / STATEMENT:\n{c_clean}")
        if f_clean and f_clean != c_clean:
            complaint_blocks.append(f"REGISTERED FIR LEGAL RECORD / COPIES:\n{f_clean}")
        complaint_section = f"""
═══════════════════════════════════════════════════
LINKED COMPLAINT LETTER & REGISTERED FIR DETAILS:
═══════════════════════════════════════════════════
{chr(10).join(complaint_blocks)}
"""

    return f"""
TASK: Generate an Inquest Report (Form 145 / ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ) by synthesizing answers from the audio transcript, linked complaint letter, and FIR details below.
Legal Authority: BNS Section 194, Karnataka Police Manual Order 1379(1) & 1396.

═══════════════════════════════════════════════════
AUDIO TRANSCRIPT (IO's Scene Narration & Inquiries):
═══════════════════════════════════════════════════
{transcript_text}
{complaint_section}
═══════════════════════════════════════════════════
FIR / CASE METADATA:
═══════════════════════════════════════════════════
Crime Number: {fir.get('crime_number', '')}
Crime Year: {fir.get('crime_year', '')}
Police Station: {fir.get('police_station', '')}
District: {fir.get('district', '')}
Sections of Law: {fir.get('sections_of_law', '')}
Complainant: {fir.get('complainant_name', '')}

═══════════════════════════════════════════════════
INVESTIGATING OFFICER:
═══════════════════════════════════════════════════
Name: {officer.get('name', '')}
Designation: {officer.get('designation', '')}
Station: {officer.get('station', '')}
KGID: {officer.get('kgid', '')}

═══════════════════════════════════════════════════
OUTPUT LANGUAGE: {"Kannada (ಕನ್ನಡ)" if language == "kn" else "English"}
═══════════════════════════════════════════════════

MANDATORY PANCH WITNESS EXTRACTION REQUIREMENT (FORM 145 Q1 & PANCHAS LIST):
In Karnataka Police Form 145 Inquest Panchanama, two respectable local witnesses (ಪಂಚರು / ಪಂಚಾಯಿತಿದಾರರು) are questioned at the scene under Question 1.
In the audio transcript above, the Investigating Officer directly asks the panchas for their names, age, caste, occupation, address, and contact number (e.g., "ಒಂದನೇ ಪ್ರಶ್ನೆ ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು...", "ಒಂದನೇ ಪಂಚರು ನಿಮ್ಮ ಹೆಸರು ಹೇಳಿ", "ಇನ್ನೊಬ್ಬರ ಪಂಚರ ಹೆಸರು...").
You MUST extract BOTH panch witnesses into the "panchas" JSON array AND into "q1":
- panchas[0]: First panch witness (full_name, age, caste, occupation, address, mobile_number)
- panchas[1]: Second panch witness (full_name, age, caste, occupation, address, mobile_number)
- "q1": Full textual summary formatted as: "1) [ಪಂಚ 1 ರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ವೃತ್ತಿ: [ವೃತ್ತಿ], ವಾಸಸ್ಥಳ: [ವಿಳಾಸ], ಮೊಬೈಲ್: [ಸಂಖ್ಯೆ]. 2) [ಪಂಚ 2 ರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ವೃತ್ತಿ: [ವೃತ್ತಿ], ವಾಸಸ್ಥಳ: [ವಿಳಾಸ], ಮೊಬೈಲ್: [ಸಂಖ್ಯೆ]."
DO NOT return empty strings for "full_name" when panch witnesses are stated in the transcript!

Extract answers for ALL 28 questions of Form 145. Return a SINGLE valid JSON object with these exact keys:

{{
  "deceased_name": "extracted deceased name",
  "deceased_gender": "{'ಪುರುಷ/ಮಹಿಳೆ' if language == 'kn' else 'Male/Female'}",
  "deceased_age": 0,
  "deceased_caste": "extracted caste",
  "deceased_father_husband": "father/husband name",
  "deceased_address": "full address",
  "deceased_occupation": "occupation",
  "deceased_count": 1,
  "crime_number": "{fir.get('crime_number', '')}",
  "sections_of_law": "{fir.get('sections_of_law', '')}",
  "inspection_date": "DD-MM-YYYY",
  "start_time": "HH:MM AM/PM",
  "end_time": "HH:MM AM/PM",
  "panchas": [
    {{
      "panch_order": 1,
      "full_name": "ಮೊದಲನೇ ಪಂಚರ ಪೂರ್ಣ ಹೆಸರು (Panch 1 Full Name)",
      "age": 0,
      "caste": "ಜಾತಿ",
      "occupation": "ವೃತ್ತಿ / ಕಸುಬು",
      "address": "ವಾಸಸ್ಥಳ ವಿಳಾಸ",
      "mobile_number": "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ"
    }},
    {{
      "panch_order": 2,
      "full_name": "ಎರಡನೇ ಪಂಚರ ಪೂರ್ಣ ಹೆಸರು (Panch 2 Full Name)",
      "age": 0,
      "caste": "ಜಾತಿ",
      "occupation": "ವೃತ್ತಿ / ಕಸುಬು",
      "address": "ವಾಸಸ್ಥಳ ವಿಳಾಸ",
      "mobile_number": "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ"
    }}
  ],
  "q1": "Panch 1 & Panch 2 full demographic details summary",
  "q2": "Deceased details — name, gender, age, caste, father name, address",
  "q3": "Who first found the body, when and where?",
  "q4": "Who last saw the person alive?",
  "q5": "Height, complexion, identification marks",
  "q6": "Married or unmarried?",
  "q7": "Body condition, injuries, objects found",
  "q8": "Exact location of body, water depth if applicable",
  "q8a": "Well public/private? (or '{na_text}')",
  "q8b": "Well near public road? (or '{na_text}')",
  "q8c": "Well has parapet wall? (or '{na_text}')",
  "q9": "Relatives who identified the body",
  "q10": "Statements of other witnesses",
  "q11": "Apparent reasons for death",
  "q12": "Weapon used if violence",
  "q13a": "Suspicion on anyone?",
  "q13b": "Insurance details",
  "q14": "Body sent for medical examination?",
  "q15": "PM dispatch details",
  "q16": "Body burial/cremation order",
  "q17": "Panch opinion on cause of death",
  "q18": "{no_info}",
  "q19": "{no_info}",
  "q20": "Steps to confirm identity",
  "q21": "Body warm or cold?",
  "q22": "Railway: train details (or '{na_text}')",
  "q23": "Railway: exact track location (or '{na_text}')",
  "q24": "Railway: train direction (or '{na_text}')",
  "q25": "Railway: person on track/crossing/passenger (or '{na_text}')",
  "q26": "Railway: signal/gate malfunction (or '{na_text}')",
  "q27": "Other reasons to suspect foul play",
  "q28_start": "Investigation start datetime",
  "q28_end": "Investigation end datetime",
  "io_name": "IO name in {'Kannada' if language == 'kn' else 'English'}",
  "io_designation": "IO designation in {'Kannada' if language == 'kn' else 'English'}"
}}

CRITICAL RULES:
1. Extract ONLY from the transcript. Do NOT fabricate.
2. Extract all Panch witness details (Q1) into BOTH the "panchas" list AND "q1".
3. If not mentioned in transcript, use "{no_info}".
4. For Q22-26, if not railway case, use "{na_text}".
5. For Q18-Q19 (signatures), always use "{no_info}".
6. No markdown formatting. Pure JSON text values only.
7. deceased_age must be an integer or null.
"""


def get_form_145_question(key: str, language: str = "kn") -> Dict[str, Any]:
    """Returns the question metadata for a given Form 145 question key."""
    q = FORM_145_QUESTIONS.get(key)
    if not q:
        return {"number": key, "question_kn": "", "question_en": "", "data_type": "text"}
    return q


def get_all_form_145_questions(language: str = "kn") -> list:
    """Returns all 28 questions in order for frontend rendering."""
    result = []
    for key in FORM_145_QUESTION_KEYS:
        q = FORM_145_QUESTIONS.get(key, {})
        result.append({
            "key": key,
            "number": q.get("number", key),
            "section": q.get("section", ""),
            "question": q.get("question_kn", "") if language == "kn" else q.get("question_en", ""),
            "question_kn": q.get("question_kn", ""),
            "question_en": q.get("question_en", ""),
            "data_type": q.get("data_type", "text"),
            "ai_fillable": q.get("ai_fillable", False),
            "conditional": q.get("conditional", False)
        })
    return result
