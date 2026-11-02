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
        "section": "",
        "question_kn": "ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು, ಜಾತಿ, ವೃತ್ತಿ, ಮತ್ತು ವಾಸ ಸ್ಥಳ:",
        "question_en": "Names, caste, occupation, and residence of panch witnesses",
        "data_type": "structured",
        "ai_fillable": True
    },
    "q2": {
        "number": 2,
        "section": "",
        "question_kn": "ಮೃತನ/ಳ ಹೆಸರು, ಪುರುಷ/ಸ್ತ್ರೀ, ವಯಸ್ಸು, ಜಾತಿ, ವ್ಯಕ್ತಿಯ ತಂದೆಯ/ಗಂಡನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ:",
        "question_en": "Deceased's name, gender, age, caste, father/husband's name, and address",
        "data_type": "structured",
        "ai_fillable": True
    },
    "q3": {
        "number": 3,
        "section": "",
        "question_kn": "ಹೆಣವನ್ನು ಮೊದಲು ಕಂಡವರು ಯಾರು, ಯಾವಾಗ ಮತ್ತು ಎಲ್ಲಿ?",
        "question_en": "Who first found the body, when and where?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q4": {
        "number": 4,
        "section": "",
        "question_kn": "ಜೀವಂತ ಇದ್ದಾಗ ಅಂತಿಮವಾಗಿ ಕಂಡವರು ಯಾರು, ಎಲ್ಲಿ, ಮತ್ತು ಯಾವಾಗ ಮತ್ತು ಯಾರ ಜೊತೆಯಲ್ಲಿ?",
        "question_en": "Who last saw the person alive, where, when, and with whom?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q5": {
        "number": 5,
        "section": "",
        "question_kn": "ಎತ್ತರ, ಬಣ್ಣ, ಮತ್ತು ಚಹರೆ ಗುರುತುಗಳು:",
        "question_en": "Height, complexion, and identification marks",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q6": {
        "number": 6,
        "section": "",
        "question_kn": "ವಿವಾಹಿತರೆ ಅಥವಾ ಅವಿವಾಹಿತರೆ? ಹೆಂಗಸಾಗಿದ್ದರೆ ಅವಳೊಬ್ಬಳೆ ಹೆಂಡತಿಯೇ?",
        "question_en": "Married or unmarried? If female, is she the only wife?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q7": {
        "number": 7,
        "section": "",
        "question_kn": "ಶವವು ಯಾವ ಸ್ಥಿತಿಯಲ್ಲಿದೆ? ದೇಹದ ಮೇಲೆ ಗಾಯಗಳೇನಾದರೂ ಇವೆಯೇ? ಅದರ ವಿವರ ಮತ್ತು ಹೆಣದ ಮೈಮೇಲೆ ಸಿಕ್ಕ ವಸ್ತುಗಳ ಪಟ್ಟಿ:",
        "question_en": "Body condition — any injuries? Their details, and list of articles found on body",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q8": {
        "number": 8,
        "section": "",
        "question_kn": "ಹೆಣ ದೊರೆತ ಖಚಿತ ಸ್ಥಳ, ನೀರಿನಲ್ಲಾಗಿದ್ದರೆ ನೀರಿನ ಆಳ ಎಷ್ಟು? ಬಾವಿಯಾಗಿದ್ದ ಪಕ್ಷದಲ್ಲಿ:\nಅ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ಬಾವಿಯೇ ಅಥವಾ ಖಾಸಗಿ ಸ್ವತ್ತೇ, ಖಾಸಗಿ ಆಗಿದ್ದರೆ ಯಾರಿಗೆ ಸೇರಿದ್ದು?\nಬ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ರಸ್ತೆಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ? ಅಥವಾ ಕಾಲುದಾರಿಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ?\nಕ) ಬಾವಿಗೆ ಕೈಪಿಡಿ ಗೋಡೆ ಅಥವಾ ಗಾಡಿ ಇದೆಯೇ?",
        "question_en": "Exact location where body was found; if in water, depth of water? If in a well: (a) Is the well public or private property? If private, who owns it? (b) Is the well near a public road or footpath? (c) Does the well have a parapet wall or cover?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q9": {
        "number": 9,
        "section": "",
        "question_kn": "ಮೃತ ದೇಹವನ್ನು ಯಾವ ಸಂಬಂಧಿಗಳು ಗುರುತಿಸಿದರು ಮತ್ತು ಅವರ ಹೇಳಿಕೆ, ರಕ್ತ ಸಂಬಂಧಿಗಳು ಯಾರಾದರೂ ಇದ್ದರೆ ಅವರ ವಿಚಾರಣೆಯನ್ನು ಅಗತ್ಯವಾಗಿ ಮಾಡಬೇಕು:",
        "question_en": "Which relatives identified the body and their statement; blood relatives must be questioned",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q10": {
        "number": 10,
        "section": "",
        "question_kn": "ಸಾಕ್ಷಿ ನೀಡಬಹುದಾದ ಅಥವಾ ಮಾಹಿತಿ ನೀಡಲು ಅರ್ಹರೆಂದು ಕಂಡುಬರಬಹುದಾದ ಇತರ ಎಲ್ಲ ವ್ಯಕ್ತಿಗಳ ಹೇಳಿಕೆಗಳು:",
        "question_en": "Statements of all other persons qualified or likely to give evidence",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q11": {
        "number": 11,
        "section": "",
        "question_kn": "ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣಗಳು:",
        "question_en": "Apparent/clear cause of death",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q12": {
        "number": 12,
        "section": "",
        "question_kn": "ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದೆಂದು ಕಂಡು ಬಂದರೆ ಬಳಸಿದ ಆಯುಧ ಯಾವುದು?",
        "question_en": "If death by violence, weapon used?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q13": {
        "number": 13,
        "section": "",
        "question_kn": "ಎ) ಯಾರೇ ವ್ಯಕ್ತಿಗಳ ಮೇಲೆ ಸಂದೇಹವಿದ್ದರೆ, ಆ ವ್ಯಕ್ತಿಗಳು ಯಾರು? ಮತ್ತು ಆ ಬಗೆಯ ಸಂದೇಹಕ್ಕೆ ಕಾರಣವೇನು?\nಬಿ) ಮೃತ ವ್ಯಕ್ತಿಯು ಯಾವುದೇ ವಿಮಾ ಕಂಪನಿಯಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ್ದಾರೆಯೇ?",
        "question_en": "(a) If there is suspicion on any persons, who are they and what is the reason for such suspicion? (b) Did the deceased take life insurance with any insurance company?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q14": {
        "number": 14,
        "section": "",
        "question_kn": "ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸದೇ ಇದ್ದಲ್ಲಿ, ಅದಕ್ಕೆ ಕಾರಣವೇನು?",
        "question_en": "If body not sent for medical examination, reason thereof?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q15": {
        "number": 15,
        "section": "",
        "question_kn": "ಮೃತ ದೇಹವನ್ನು ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲಾಗಿದ್ದರೆ, ಯಾವ ಉದ್ದೇಶಕ್ಕಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ ಮತ್ತು ಯಾರ ಆದೇಶದ ಮೇಲೆ ಕಳಿಸಲಾಗಿದೆ, ಮೃತ ದೇಹದ ಜೊತೆಗೆ ಕಳಿಸಲಾದ ಕಾನ್‌ಸ್ಟೇಬಲ್‌ಗಳ ಸಂಖ್ಯೆ (ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸಿದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಸಹ ಇಲ್ಲಿ ನಮೂದಿಸಬೇಕು):",
        "question_en": "If body sent for post-mortem, purpose, whose order, escorting constables count, dispatch date and time",
        "data_type": "long_text",
        "ai_fillable": False
    },
    "q16": {
        "number": 16,
        "section": "",
        "question_kn": "ಯಾರ ಆದೇಶದ ಮೇಲೆ ಮೃತ ದೇಹವನ್ನು ಹೂಳಲಾಯಿತು ಅಥವಾ ದಫನ ಮಾಡಲಾಯಿತು?",
        "question_en": "On whose order was the dead body buried or cremated?",
        "data_type": "short_text",
        "ai_fillable": False
    },
    "q17": {
        "number": 17,
        "section": "",
        "question_kn": "ಸಾವಿನ ಕಾರಣ ಮತ್ತು ಸಾವಿನ ರೀತಿಯ ಸಂಬಂಧದಲ್ಲಿ ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ:",
        "question_en": "Panch witnesses' opinion regarding cause and manner of death",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q18": {
        "number": 18,
        "section": "",
        "question_kn": "ಈ ಮೇಲಿನ ಅಭಿಪ್ರಾಯವನ್ನು ಅನುಮೋದಿಸಿದ ಪಂಚಾಯಿತಿದಾರರ ಸಹಿ:",
        "question_en": "Signatures of panch witnesses approving the above opinion",
        "data_type": "signature",
        "ai_fillable": False
    },
    "q19": {
        "number": 19,
        "section": "",
        "question_kn": "ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ:",
        "question_en": "Investigating Officer's Signature:",
        "data_type": "signature",
        "ai_fillable": False
    },
    "q20": {
        "number": 20,
        "section": "",
        "question_kn": "ಮೃತನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ ಗೊತ್ತಾಗದಿದ್ದಲ್ಲಿ, ಮೃತ ದೇಹವನ್ನು ಇಂಥವನದೇ ಎಂದು ನಿರ್ಧರಿಸಲು ಕೈಗೊಂಡ ಕ್ರಮಗಳೇನು? ಅದಕ್ಕಾಗಿ ಯಾವ ಯಾವ ಠಾಣೆಗಳಿಗೆ ಸಮಾಚಾರ ಕಳಿಸಲಾಯಿತು?",
        "question_en": "If identity unknown, steps taken to ascertain identity and police stations notified?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q21": {
        "number": 21,
        "section": "",
        "question_kn": "ಮೃತ ದೇಹವನ್ನು ಮೊದಲು ಕಂಡಾಗ ಆ ಮೃತ ದೇಹ ಬಿಸಿಯಿತ್ತೇ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೇ?",
        "question_en": "When the body was first found, was it warm or cold?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q22": {
        "number": 22,
        "section": "",
        "question_kn": "ರೈಲಿನ ವಿವರ (ರೈಲು ಸಂಖ್ಯೆ, ಹೆಸರು, ಹೊರಟ ಸ್ಥಳ, ತಲುಪುವ ಸ್ಥಳ, ಸಮಯ):",
        "question_en": "Details of train involved (number, name, origin, destination, time)",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q23": {
        "number": 23,
        "section": "",
        "question_kn": "ಹೆಣ ದೊರೆತ ಸ್ಥಳ (ಹಳಿಯ ಮೇಲೆ / ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ / ಲೆವೆಲ್ ಕ್ರಾಸಿಂಗ್ / ಕಿ.ಮೀ ಗುರುತು):",
        "question_en": "Exact location where body found (track, platform, level crossing, km marker)",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q24": {
        "number": 24,
        "section": "",
        "question_kn": "ರೈಲು ಸಂಚರಿಸಿದ ದಿಕ್ಕು (ಹೊರಟ ದಿಕ್ಕು ಮತ್ತು ಬಂದ ದಿಕ್ಕು):",
        "question_en": "Direction the train was moving (originating and bound direction)",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q25": {
        "number": 25,
        "section": "",
        "question_kn": "ಮೃತ ವ್ಯಕ್ತಿಯು ಹಳಿಯ ಮೇಲೆ ಇದ್ದನೇ / ಕ್ರಾಸಿಂಗ್ ದಾಟುತ್ತಿದ್ದನೇ / ಪ್ರಯಾಣಿಕನೇ?",
        "question_en": "Was deceased on tracks, crossing tracks, or a passenger?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q26": {
        "number": 26,
        "section": "",
        "question_kn": "ಯಾವುದೇ ಸಿಗ್ನಲ್ ಅಥವಾ ಗೇಟ್ ದೋಷ ವರದಿಯಾಗಿದೆಯೇ?",
        "question_en": "Any signal or level crossing gate defect reported?",
        "data_type": "short_text",
        "ai_fillable": True
    },
    "q27": {
        "number": 27,
        "section": "",
        "question_kn": "ದುಷ್ಕೃತ್ಯ ನಡೆಯಿತೆಂದು ಶಂಕಿಸಲು ಇನ್ನೂ ಏನಾದರೂ ಕಾರಣಗಳು ಇವೆಯೇ?",
        "question_en": "Any other reasons to suspect foul play?",
        "data_type": "long_text",
        "ai_fillable": True
    },
    "q28_start": {
        "number": "28a",
        "section": "",
        "question_kn": "ತನಿಖೆ ಆರಂಭಿಸಿದ್ದು (ದಿನಾಂಕ & ಸಮಯ)",
        "question_en": "Investigation started at (date & time)",
        "data_type": "datetime",
        "ai_fillable": False
    },
    "q28_end": {
        "number": "28b",
        "section": "",
        "question_kn": "ತನಿಖೆ ಪೂರ್ತಿಗೊಳಿಸಿದ್ದು (ದಿನಾಂಕ & ಸಮಯ)",
        "question_en": "Investigation completed at (date & time)",
        "data_type": "datetime",
        "ai_fillable": False
    },
}

# All question keys in order for iteration
FORM_145_QUESTION_KEYS = [
    "q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8",
    "q9", "q10", "q11", "q12", "q13",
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

Governing Standards: Karnataka Police Manual (KPM Orders 1379(1) & 1396), Bharatiya Nagarik Suraksha Sanhita (BNSS 2023 Section 194).

You will receive:
1. Audio transcript of the Investigating Officer's scene narration & inquiries at the death spot (PRIMARY SOURCE OF TRUTH FOR SCENE FINDINGS)
2. Registered FIR & Original Complaint Letter details (when an existing complaint/case is linked)
3. FIR/Case metadata (crime number, sections, station details) and officer details
4. Target language (Kannada or English)

You must extract answers for ALL 28 questions of Form 145 by carefully synthesizing these inputs:
- Use the FIR & Complaint Letter for background context: deceased's full identity, age, family relations, history, loan/debt harassment or motive, and previous circumstances.
- Use the Audio Scene Narration Transcript as the strict authority for spot observations: body condition, position, ligature marks, injuries, measurements, articles seized, and panchas' identities.

MANDATORY RULES & ANTI-HALLUCINATION DIRECTIVES:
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
- For Q8 (location & well details): Provide exact location with landmarks, depth of water if in water, and well details (public/private ownership, distance to road/path, parapet wall) all together in a single unified answer under "q8".
- For Q13 (suspicion & insurance): Provide details of any suspected persons and grounds for suspicion, together with life insurance details of the deceased, all together in a single unified answer under "q13".
- For Q18-Q19 (signatures), always output "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ" since signatures are manual.
- For Q28 (timestamps), extract from transcript or use metadata times.

FORM 145 STATUTORY QUESTION DEFINITIONS (ALL 28 QUESTIONS):
Q1: Names, caste, occupation, and residence of panch witnesses (ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು, ಜಾತಿ, ವೃತ್ತಿ, ಮತ್ತು ವಾಸಸ್ಥಳ)
Q2: Deceased's name, gender, age, caste, father/husband's name, and address (ಮೃತನ ಹೆಸರು, ಗಂಡು/ಹೆಣ್ಣು, ವಯಸ್ಸು, ಜಾತಿ, ತಂದೆಯ/ಗಂಡನ ಹೆಸರು ಮತ್ತು ವಿಳಾಸ)
Q3: Who first found the body, when and where? (ಮೊದಲು ಮೃತ ದೇಹವನ್ನು ಯಾರು, ಯಾವಾಗ ಮತ್ತು ಎಲ್ಲಿ ನೋಡಿದರು?)
Q4: Who last saw the deceased alive, when and where? (ಮೃತನು ಬದುಕಿದ್ದಾಗ ಕೊನೆಯದಾಗಿ ನೋಡಿದ ವ್ಯಕ್ತಿಗಳು ಯಾರು?)
Q5: Physical features: height, complexion, distinctive marks (ಮೃತನ ಎತ್ತರ, ಮೈಬಣ್ಣ, ಶರೀರದ ಗುರುತುಗಳು)
Q6: Marital status of the deceased (ಮೃತನ ವಿವಾಹದ ಸ್ಥಿತಿ)
Q7: Dead body physical condition, marks of injury, signs of struggle, articles found (ಮೃತ ದೇಹದ ಸ್ಥಿತಿ, ಗಾಯದ ಗುರುತುಗಳು, ಹೆಣಗಾಟದ ಲಕ್ಷಣಗಳು)
Q8: Scene of occurrence description: exact spot, landmarks, water/well details (ಘಟನಾ ಸ್ಥಳದ ವಿವರ: ನದಿ/ಭಾವಿ ವಿವರ)
Q9: Witnesses who identified the dead body (ಮೃತ ದೇಹವನ್ನು ಗುರುತಿಸಿದ ಸಾಕ್ಷಿಗಳು)
Q10: Statements of relatives or connected persons regarding cause of death (ಮೃತನ ಸಂಬಂಧಿಕರ ಹೇಳಿಕೆಗಳು)
Q11: Apparent or obvious cause of death (ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣಗಳು)
Q12: Weapon or instrument used if death was by violence (ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದರೆ ಬಳಸಿದ ಆಯುಧ)
Q13: Suspicion on any persons and life insurance particulars (ಸಂದೇಹವಿರುವ ವ್ಯಕ್ತಿಗಳು ಮತ್ತು ಜೀವ ವಿಮೆ ವಿವರ)
Q14: Reason if post-mortem examination is not conducted (ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸದೇ ಇದ್ದರೆ ಕಾರಣ)
Q15: Post-mortem dispatch details: constable details, date and time (ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಿದ ವಿವರ)
Q16: Authority for disposal/burial of the body (ಮೃತ ದೇಹವನ್ನು ಹೂಳಲು ಆದೇಶಿಸಿದವರು)
Q17: Opinion of the Panchas regarding the cause and manner of death (ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ)
Q18: Signature of Panchas on the opinion (ಪಂಚರ ಸಹಿ - manual)
Q19: Signature of Investigating Officer (ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ - manual)
Q20: Measures taken to establish the identity if unknown (ಗುರುತು ತಿಳಿಯದೇ ಇದ್ದರೆ ಕೈಗೊಂಡ ಕ್ರಮಗಳು)
Q21: Temperature of body: warm or cold at inspection (ಮೃತ ದೇಹ ಬಿಸಿಯಾಗಿದೆಯೇ ಅಥವಾ ತಣ್ಣಗಾಗಿದೆಯೇ?)
Q22: Railway: Name and number of train, speed, engine particulars (ರೈಲ್ವೆ: ರೈಲಿನ ವಿವರ)
Q23: Railway: Exact distance from signal, telegraph post, milepost (ರೈಲ್ವೆ: ಕಂಬ/ಮೈಲುಗಲ್ಲಿನ ಅಂತರ)
Q24: Railway: Direction in which train was moving (ರೈಲ್ವೆ: ರೈಲು ಚಲಿಸುತ್ತಿದ್ದ ದಿಕ್ಕು)
Q25: Railway: Whether victim was trespassing, crossing, or fell from train (ರೈಲ್ವೆ: ವ್ಯಕ್ತಿಯ ಸ್ಥಿತಿ)
Q26: Railway: Defect in signal, engine lights, warning apparatus (ರೈಲ್ವೆ: ಸಿಗ್ನಲ್/ದೀಪದ ನ್ಯೂನತೆ)
Q27: Any other suspicion, foul play, or evidence (ಇತರ ಯಾವುದೇ ಸಂಶಯಗಳು)
Q28: Time of starting and closing the inquest proceedings (ಪಂಚನಾಮೆ ಪ್ರಾರಂಭಿಸಿದ ಮತ್ತು ಮುಕ್ತಾಯಗೊಳಿಸಿದ ಸಮಯ)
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
  "q8": "Unified answer for Q8: Exact location where body was found, water depth if in water; if in a well: public/private, near public road/path, parapet wall details",
  "q9": "Relatives who identified the body",
  "q10": "Statements of other witnesses",
  "q11": "Apparent reasons for death",
  "q12": "Weapon used if violence",
  "q13": "Unified answer for Q13: (a) Any suspects and reasons for suspicion, (b) Life insurance details on deceased",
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
