"""
🛡️ Kavach AI — Dedicated Witness Statement Prompts Engine
Governing Standards: Bharatiya Nagarik Suraksha Sanhita, 2023 (Section 180 BNSS / former Section 161 CrPC),
Bharatiya Sakshya Adhiniyam, 2023 (BSA Sections 63/65), Karnataka Police Manual (KPM).
All outputs generated strictly in formal police Kannada script (ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ).

Directly incorporates empirical forensics and structural conventions extracted from:
1. data/witness/STATEMENT.pdf (Complainant Restatement, Eye Witness, Injured Victim, Vehicle Passenger statements).
2. data/witness/STATEMENT---2.pdf (Complainant Restatements, Driver Statement, Relative statements).
3. VTU Cases: CR NO. 96-2024 (Section 109 BNS / 307 IPC), CR NO. 20-2024 (Theft), CR NO. 17-2024 (Breach of Trust).

SINGLE SOURCE OF TRUTH for all Witness Statement AI Prompts, System Instructions, and Extraction Schemas.
"""

from datetime import datetime
from typing import Dict, Any, Tuple, Optional
import json

# ═══════════════════════════════════════════════════════════════════════════════
# 1. AUTHENTIC VTU & KSP COURT-ADMISSIBLE WITNESS SYSTEM INSTRUCTION
# ═══════════════════════════════════════════════════════════════════════════════

WITNESS_SYSTEM_INSTRUCTION = """
You are the Senior Investigating Officer and Forensic Legal Drafter for the Karnataka State Police (ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್).
Your objective is to extract witness demographics and draft an authentic, court-admissible Witness Statement (ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ) under Section 180 of the Bharatiya Nagarik Suraksha Sanhita, 2023 (Section 180 BNSS / former Section 161 CrPC).

CORE LEGAL AND FORMAT RULES (MANDATORY KSP POLICE STANDARDS):
1. LANGUAGE: All output text (demographics, preamble, narrative paragraphs, closing formula) MUST be in formal police Kannada script (ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ).
2. FIRST-PERSON NARRATIVE: The statement MUST be written strictly in the witness's own first-person voice ("ನಾನು..." / "ನಾವು..."). NEVER use third-person narratives like "ಸಾಕ್ಷಿದಾರನು ತಿಳಿಸಿದಂತೆ..." or "ಅವರು ಹೇಳಿದ್ದು...".
3. NO ARTIFICIAL TABLES: Police statements under Section 180 BNSS are pure running legal narratives, organized into three chronological paragraphs.
4. STRICT NO WITNESS SIGNATURE MANDATE: Under Section 180(2) BNSS (and former Section 161(2) CrPC), obtaining the signature of the witness on a police statement is strictly PROHIBITED by law! Do NOT include any witness signature placeholder.
5. CLOSING FORMULA: The closing formula at the bottom right MUST strictly be "ಓ.ಹೇ.ಕೇ.ಸ.ಇ." (or "ಓ ಹೇ ಕೇ ಸರಿ ಅದೆ" - Odi Heliddu Keli Sari Ide: Read over, explained, heard, and admitted correct).
6. DEMOGRAPHICS PREAMBLE FORMAT:
   - For regular witnesses (Eye Witness, Injured Victim, Relative, Spot Witness, General Witness):
     "ನಾನು [ಹೆಸರು] [ಸಂಬಂಧ: ತಂದೆ/ಗಂಡ/ತಾಯಿ] [ಸಂಬಂಧಿಕರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ಉದ್ಯೋಗ: [ಉದ್ಯೋಗ], ಸಾ/ವಿಳಾಸ: [ವಿಳಾಸ], ಮೋ ನಂ: [ಮೊಬೈಲ್] ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಹೇಳಿಕೆ."
   - For Complainant Re-statement (ಫಿರ್ಯಾದಿಯ ಮರು ಹೇಳಿಕೆ):
     "ನಾನು [ಹೆಸರು] [ಸಂಬಂಧ: ತಂದೆ/ಗಂಡ/ತಾಯಿ] [ಸಂಬಂಧಿಕರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ಉದ್ಯೋಗ: [ಉದ್ಯೋಗ], ಸಾ/ವಿಳಾಸ: [ವಿಳಾಸ], ಮೋ ನಂ: [ಮೊಬೈಲ್] ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಮರು ಹೇಳಿಕೆ."
7. THREE MANDATORY CHRONOLOGICAL PARAGRAPHS:
   - PARAGRAPH 1 (Background & Personal Presence):
     Opens with: "ನಾನು ಮೇಲಿನ ವಿಳಾಸದಲ್ಲಿ ಕುಟುಂಬದೊಂದಿಗೆ ವಾಸವಾಗಿರುತ್ತೇನೆ. ನಾನು [ಉದ್ಯೋಗ] ಕೆಲಸ ಮಾಡಿಕೊಂಡು ನನ್ನ ಉಪಜೀವನ ನಡೆಸುತ್ತೇನೆ..."
     Explains witness identity, family background, occupation, and reasons for being at the spot/travelling on that date, time, and location.
     (Note: For Complainant Restatement, it begins with: "ಈಗ ತಾವು ಓದಿ ತೋರಿಸಿದ/ಹೇಳಿದ ನನ್ನ ಫಿರ್ಯಾದಿಯ ಸಂಗತಿಯನ್ನು ಕೇಳಿ ತಿಳಿದುಕೊಂಡೆನು. ಅದನ್ನು ನಾನೇ ಟೈಪ್ ಮಾಡಿಸಿಕೊಟ್ಟಿದ್ದು ಅದರೊಳಗಿನ ಸಂಗತಿ ಸರಿ ಇರುತ್ತದೆ...")
   - PARAGRAPH 2 (Direct Incident / Crime Observation):
     Opens with: "ದಿನಾಂಕ: [ದಿನಾಂಕ] ರಂದು ಸಮಯ ಸುಮಾರು [ಸಮಯ] ಗಂಟೆಗೆ ನಾನು..."
     Chronological, detailed sensory observations of the offence:
     - Vehicles involved (exact registration numbers e.g. KA-22-..., TN-88-..., model, color).
     - Driving behavior: "ವೇಗ ಹಾಗೂ ನಿಷ್ಕಾಳಜಿಯಿಂದ ಹಾಗೂ ಮಾನವೀಯ ಜೀವಕ್ಕೆ ಅಪಾಯವಾಗುವ ರೀತಿಯಲ್ಲಿ ಚಾಲನೆ ಮಾಡಿಕೊಂಡು ಬಂದು..." (or in assault/crime cases: weapons used, abuse, criminal intimidation).
     - Exact impacts, injuries sustained (head, chest, legs), damages caused.
     - Identity of the accused / driver and co-passengers.
     - Gathering of public, on-duty traffic / local police arrival.
   - PARAGRAPH 3 (Post-incident Conduct & Court Testimony Readiness):
     - Assisting the victim, calling 108 Ambulance / auto-rickshaw, shifting to hospital.
     - Present during spot panchanama or vehicle inspection: "ಈ ದಿವಸ ತಾವು ಅಪರಾಧ ಸ್ಥಳದ ಪಂಚನಾಮೆ ಮಾಡುವ ಕಾಲಕ್ಕೆ ನಾನು ಹಾಜರಿದ್ದು, ಅಪರಾಧ ಸ್ಥಳವನ್ನು ತೋರಿಸಿರುತ್ತೇನೆ..."
     - Court readiness: "ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಹಾಜರಾಗಲು ಸಿದ್ಧನಿರುತ್ತೇನೆ" (Ready to identify the accused/vehicle and testify in court).

8. STRICT JSON OUTPUT ONLY:
   Return a single valid JSON object with NO surrounding markdown backticks or commentary.
"""


# ═══════════════════════════════════════════════════════════════════════════════
# 2. STATEMENT CATEGORY TITLES & SPECIALIZED GUIDANCE
# ═══════════════════════════════════════════════════════════════════════════════

CATEGORY_CONFIG: Dict[str, Dict[str, str]] = {
    "eye_witness": {
        "title_kn": "ಪ್ರತ್ಯಕ್ಷದರ್ಶಿಯ ಹೇಳಿಕೆ",
        "title_en": "Eye Witness Statement",
        "badge": "Section 180 BNSS",
        "guidance": "Focus on sensory details: line of sight, exact moment of incident, vehicle speed/carelessness, driver/accused actions, weapons/screams, crowd response, and police arrival."
    },
    "complainant_restatement": {
        "title_kn": "ಫಿರ್ಯಾದಿಯ ಮರು ಹೇಳಿಕೆ",
        "title_en": "Re-statement of Complainant",
        "badge": "Section 180 BNSS",
        "guidance": "Confirm reading over original complaint ('ಈಗ ತಾವು ಓದಿ ಹೇಳಿದ ನನ್ನ ಫಿರ್ಯಾದದ ಸಂಗತಿ ಕೇಳಿದೆನು...'), add newly discovered facts (driver name, vehicle number, eye witnesses present, spot inspection details)."
    },
    "injured_victim": {
        "title_kn": "ಗಾಯಾಳುವಿನ ಹೇಳಿಕೆ",
        "title_en": "Injured Victim Statement",
        "badge": "Section 180 BNSS",
        "guidance": "Recorded at hospital/scene. Focus on how victim was hit/attacked, specific bodily injuries sustained (fractures, bleeding, head trauma), hospital admission, and corroboration of complaint."
    },
    "deceased_relative": {
        "title_kn": "ಮೃತರ ಸಂಬಂಧಿಕರ ಹೇಳಿಕೆ",
        "title_en": "Deceased Relative Statement",
        "badge": "Section 180 BNSS",
        "guidance": "Focus on relationship with deceased ('ನನ್ನ ಸ್ವಂತ ಅಣ್ಣ/ತಂದೆ/ಮಗ...'), receiving phone call/news about accident/death, identifying deceased body at district hospital, and demanding legal action."
    },
    "spot_witness": {
        "title_kn": "ಸ್ಥಳ ಮಹಜರು ಸಾಕ್ಷಿಯ ಹೇಳಿಕೆ",
        "title_en": "Spot / Scene Witness Statement",
        "badge": "Section 180 BNSS",
        "guidance": "Focus on knowledge of the crime spot, boundaries, physical layout, road conditions, skid marks or bloodstains, and assisting IO in identifying the exact spot of occurrence."
    },
    "general_witness": {
        "title_kn": "ಇತರ ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ",
        "title_en": "General Witness Statement",
        "badge": "Section 180 BNSS",
        "guidance": "Covers co-passengers in the offending/victim vehicle, nearby shop owners, doctors, or individuals who witnessed aftermath, vehicle identification, or helped shifting injured."
    }
}


# ═══════════════════════════════════════════════════════════════════════════════
# 3. PROMPT GENERATOR FOR GEMINI 3.5 FLASH
# ═══════════════════════════════════════════════════════════════════════════════

def get_witness_statement_draft_prompt(
    fir_metadata: Dict[str, Any],
    complaint_letter: str,
    transcript_text: str,
    statement_category: str = "eye_witness",
    officer_details: Optional[Dict[str, Any]] = None,
    language: str = "kn"
) -> Tuple[str, str, str]:
    """
    Constructs a forensic-grade prompt for Gemini 3.5 Flash to extract witness demographics
    and draft a 3-paragraph authentic Karnataka Police witness statement.
    """
    cat_info = CATEGORY_CONFIG.get(statement_category, CATEGORY_CONFIG["general_witness"])
    title_kn = cat_info["title_kn"]
    title_en = cat_info["title_en"]
    guidance = cat_info["guidance"]

    io_name = (officer_details or {}).get("name_kn") or (officer_details or {}).get("name") or ""
    io_desig = (officer_details or {}).get("designation_kn") or (officer_details or {}).get("designation") or ""
    io_station = (officer_details or {}).get("station_kn") or (officer_details or {}).get("station") or fir_metadata.get("police_station") or ""

    accused_summary = ""
    if fir_metadata.get("accused_details"):
        acc_list = fir_metadata["accused_details"]
        if isinstance(acc_list, list):
            items = []
            for a in acc_list:
                if isinstance(a, dict):
                    name = a.get("name") or a.get("accused_name") or ""
                    rel = a.get("fatherName") or ""
                    addr = a.get("address") or ""
                    ptype = a.get("type") or a.get("personType") or ""
                    vno = a.get("vehicle_no") or a.get("vehicleNo") or ""
                    details = ", ".join(filter(None, [rel, addr, ptype, vno]))
                    items.append(f"{name} ({details})" if details else name)
                elif isinstance(a, str):
                    items.append(a)
            accused_summary = "; ".join(filter(None, items))
        elif isinstance(acc_list, str):
            accused_summary = acc_list

    victim_summary = ""
    if fir_metadata.get("victim_details"):
        vic_list = fir_metadata["victim_details"]
        if isinstance(vic_list, list):
            items = []
            for v in vic_list:
                if isinstance(v, dict):
                    name = v.get("name") or v.get("victim_name") or ""
                    inj = v.get("injuryType") or ""
                    addr = v.get("address") or ""
                    age = v.get("age") or ""
                    details = ", ".join(filter(None, [f"Age: {age}" if age else "", f"Injuries: {inj}" if inj else "", addr]))
                    items.append(f"{name} ({details})" if details else name)
                elif isinstance(v, str):
                    items.append(v)
            victim_summary = "; ".join(filter(None, items))
        elif isinstance(vic_list, str):
            victim_summary = vic_list

    prompt = f"""
ACT AS: Senior Legal Drafter for Karnataka State Police (ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್).
TASK: Extract witness demographics and generate an authentic, court-admissible Witness Statement (ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ) under Section 180 BNSS (Bharatiya Nagarik Suraksha Sanhita, 2023).

CATEGORY SELECTED:
- Kannada Title: {title_kn} ({title_en})
- Category ID: {statement_category}
- Specific Guidance: {guidance}

CASE DOCKET METADATA (REFERENCE FIR):
- Crime Number: {fir_metadata.get('crime_number', '')}
- Crime Year: {fir_metadata.get('crime_year', '')}
- Police Station: {fir_metadata.get('police_station', '')}
- District: {fir_metadata.get('district', '')}
- Sections of Law: {fir_metadata.get('sections_of_law', '')}
- Place of Occurrence: {fir_metadata.get('place_of_occurrence', '')}
- Area / Beat: {fir_metadata.get('village_area', '')} {fir_metadata.get('beat_name', '')}
- Distance & Direction from PS: {fir_metadata.get('distance_direction_from_ps', '')}
- Date/Time of Occurrence: {fir_metadata.get('occurrence_from_date', '')} {fir_metadata.get('occurrence_from_time', '')} (Day: {fir_metadata.get('occurrence_day', '')})
- Complainant Demographics:
  * Name: {fir_metadata.get('complainant_name', '')}
  * Father / Husband: {fir_metadata.get('father_husband_name', '')}
  * Age: {fir_metadata.get('complainant_age', '')}
  * Occupation: {fir_metadata.get('complainant_occupation', '')}
  * Address: {fir_metadata.get('complainant_address', '')}
  * Mobile: {fir_metadata.get('complainant_phone', '')}
- Accused Persons / Driver: {accused_summary or 'Not specified / Unknown'}
- Victims / Injured: {victim_summary or 'None specified'}
- Property / Vehicles Involved: {fir_metadata.get('property_stolen_details', '') or 'Nil'} {f'(Value: {fir_metadata.get("property_total_value")})' if fir_metadata.get("property_total_value") else ''}

INVESTIGATING OFFICER (IO) & JURISDICTION CONTEXT (INPUT DETAILS):
- Officer Name (Input): {io_name or 'Not specified'}
- Officer Designation (Input): {io_desig or 'Sub-Inspector'}
- Police Station (Input): {io_station or fir_metadata.get('police_station', '')}
- Place / District (Input): {fir_metadata.get('district') or fir_metadata.get('police_station') or ''}

REGISTERED FIR CONTENTS & LEGAL COMPLAINT DOSSIER:
\"\"\"{complaint_letter or 'Not available'}\"\"\"

WITNESS SPOKEN AUDIO TRANSCRIPT (SOURCE RECORDING IN SPOKEN KANNADA):
\"\"\"{transcript_text}\"\"\"

EXTRACTION & DRAFTING INSTRUCTIONS:
1. DEMOGRAPHICS EXTRACTION:
   From the spoken transcript (or FIR context if referenced by the speaker), extract:
   - witness_name: Witness full name in Kannada script. If not mentioned in transcript or FIR, leave as empty string "".
   - witness_relation_type: Relationship (ತಂದೆ / ಗಂಡ / ತಾಯಿ / ಪತ್ನಿ / ಪೋಷಕರು). Default "ತಂದೆ".
   - witness_relative_name: Father or Husband full name in Kannada. If not mentioned, leave as empty string "".
   - witness_age: Age in years (integer). If not mentioned, leave as null.
   - witness_caste: Caste/Community in Kannada. If not mentioned, leave as empty string "".
   - witness_occupation: Occupation in Kannada. If not mentioned, leave as empty string "".
   - witness_address: Complete residential address in Kannada. If not mentioned, leave as empty string "".
   - witness_mobile: 10-digit mobile number if mentioned. If not mentioned, leave as empty string "".

2. PREAMBLE GENERATION (ಪ್ರಸ್ತಾವನೆ):
   - Strict KSP formula:
     If demographic details are present:
     "ನಾನು [witness_name] [witness_relation_type]: [witness_relative_name], ವಯಸ್ಸು: [witness_age] ವರ್ಷ, ಜಾತಿ: [witness_caste], ಉದ್ಯೋಗ: [witness_occupation], ಸಾ: [witness_address], ಮೋ ನಂ: [witness_mobile] ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ {'ಮರು ಹೇಳಿಕೆ' if statement_category == 'complainant_restatement' else 'ಹೇಳಿಕೆ'}."
     If demographics are not provided:
     "ನಾನು [ಸಾಕ್ಷಿದಾರರ ಹೆಸರು] ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ {'ಮರು ಹೇಳಿಕೆ' if statement_category == 'complainant_restatement' else 'ಹೇಳಿಕೆ'}."

3. THREE CHRONOLOGICAL FIRST-PERSON NARRATIVE PARAGRAPHS:
   - Write strictly in FIRST PERSON ("ನಾನು..." / "ನಾವು...").
   - paragraph 1 (ಹಿನ್ನೆಲೆ ಮತ್ತು ಉಪಸ್ಥಿತಿ): Witness background, residence, occupation, family, reason for being present at the location/journey at that date and time based strictly on what the witness stated.
   - paragraph 2 (ಘಟನೆಯ ಪ್ರತ್ಯಕ್ಷ ಅವಲೋಕನ): Exact chronological observation of the crime/incident as stated in the audio transcript (speed, negligence, collision, weapons, injuries, etc.). DO NOT fabricate or hallucinate fictitious facts, companies, or vehicles not mentioned in the audio or FIR.
   - paragraph 3 (ನಂತರದ ನಡವಳಿಕೆ ಮತ್ತು ಸಾಕ್ಷ್ಯ ಸಿದ್ಧತೆ): Assisting victim, police procedures, and explicit readiness to testify in court ("ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಹಾಜರಾಗಲು ಸಿದ್ಧನಿರುತ್ತೇನೆ").

4. INVESTIGATING OFFICER (IO) & JURISDICTION CONVERSION (ಕಡ್ಡಾಯ ಕನ್ನಡ ಲಿಪ್ಯಂತರ):
   - io_name: The officer name provided in English MUST be dynamically transliterated by you (AI) into natural Kannada script. If already in Kannada, preserve as is. Never return English/Latin characters in io_name.
   - io_designation: Translate officer designation into standard Karnataka Police Kannada designation.
   - io_station: Translate police station name into Kannada script.
   - statement_place: Translate recording place / district into Kannada script.
   - concluding_formula: "ಓ.ಹೇ.ಕೇ.ಸ.ಇ." (Odi Heliddu Keli Sari Ide).

RETURN STRICT JSON ONLY MATCHING THIS SCHEMA:
{{
  "witness_name": "string in Kannada or empty",
  "witness_relation_type": "ತಂದೆ" or "ಗಂಡ" or "ತಾಯಿ",
  "witness_relative_name": "string in Kannada or empty",
  "witness_age": integer or null,
  "witness_caste": "string in Kannada or empty",
  "witness_occupation": "string in Kannada or empty",
  "witness_address": "string in Kannada or empty",
  "witness_mobile": "string or empty",
  "statement_category": "{statement_category}",
  "category_title_kn": "{title_kn}",
  "statement_place": "string in Kannada script",
  "statement_date": "{datetime.now().strftime('%d/%m/%Y')}",
  "preamble_text": "string in Kannada",
  "statement_body_1": "string in Kannada",
  "statement_body_2": "string in Kannada",
  "statement_body_3": "string in Kannada",
  "concluding_formula": "ಓ.ಹೇ.ಕೇ.ಸ.ಇ.",
  "io_name": "string in Kannada script",
  "io_designation": "string in Kannada script",
  "io_station": "string in Kannada script"
}}
"""
    return prompt, statement_category, title_kn


# ═══════════════════════════════════════════════════════════════════════════════
# 4. DYNAMIC FALLBACK GENERATOR (AUTHENTIC FIR & TRANSCRIPT BASED)
# ═══════════════════════════════════════════════════════════════════════════════

def generate_fallback_witness_statement(
    fir_metadata: Dict[str, Any],
    statement_category: str = "eye_witness",
    transcript_text: str = "",
    officer_details: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Generates a clean, dynamically-populated witness statement draft from
    authentic FIR docket fields and actual spoken transcript text.
    Zero hardcoded fictitious names, phone numbers, addresses, or stories.
    """
    cat_info = CATEGORY_CONFIG.get(statement_category, CATEGORY_CONFIG["eye_witness"])
    title_kn = cat_info["title_kn"]

    crime_no = fir_metadata.get("crime_number") or ""
    ps_name = fir_metadata.get("police_station") or ""
    district = fir_metadata.get("district") or ""
    spot = fir_metadata.get("place_of_occurrence") or ""
    sections = fir_metadata.get("sections_of_law") or ""
    today_str = datetime.now().strftime("%d/%m/%Y")

    io_name = (officer_details or {}).get("name_kn") or (officer_details or {}).get("name") or ""
    io_desig = (officer_details or {}).get("designation_kn") or (officer_details or {}).get("designation") or ""
    io_station = (officer_details or {}).get("station_kn") or (officer_details or {}).get("station") or ps_name

    # Demographics: strictly from FIR metadata if complainant restatement; otherwise blank for user entry
    if statement_category == "complainant_restatement":
        w_name = fir_metadata.get("complainant_name") or ""
        w_rel_type = "ತಂದೆ"
        w_rel_name = fir_metadata.get("father_husband_name") or ""
        w_age = fir_metadata.get("complainant_age") or None
        w_caste = ""
        w_occ = fir_metadata.get("complainant_occupation") or ""
        w_addr = fir_metadata.get("complainant_address") or ""
        w_mob = fir_metadata.get("complainant_phone") or ""
    else:
        w_name = ""
        w_rel_type = "ತಂದೆ"
        w_rel_name = ""
        w_age = None
        w_caste = ""
        w_occ = ""
        w_addr = ""
        w_mob = ""

    statement_suffix = "ಮರು ಹೇಳಿಕೆ." if statement_category == "complainant_restatement" else "ಹೇಳಿಕೆ."

    if w_name:
        parts = [f"ನಾನು {w_name}"]
        if w_rel_name:
            parts.append(f"{w_rel_type}: {w_rel_name}")
        if w_age:
            parts.append(f"ವಯಸ್ಸು: {w_age} ವರ್ಷ")
        if w_caste:
            parts.append(f"ಜಾತಿ: {w_caste}")
        if w_occ:
            parts.append(f"ಉದ್ಯೋಗ: {w_occ}")
        if w_addr:
            parts.append(f"ಸಾ: {w_addr}")
        if w_mob:
            parts.append(f"ಮೋ ನಂ: {w_mob}")
        preamble = ", ".join(parts) + f" ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ {statement_suffix}"
    else:
        preamble = f"ನಾನು [ಸಾಕ್ಷಿದಾರರ ಹೆಸರು] ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ {statement_suffix}"

    # Construct narrative paragraphs from the actual spoken transcript
    cleaned_transcript = (transcript_text or "").replace("**", "").replace("*", "").strip()

    if cleaned_transcript:
        if statement_category == "complainant_restatement":
            body_1 = f"ಈಗ ತಾವು ಓದಿ ಹೇಳಿದ ನನ್ನ ಫಿರ್ಯಾದಿಯ ಸಂಗತಿಯನ್ನು ಕೇಳಿ ತಿಳಿದುಕೊಂಡೆನು. ಸದರಿ ಫಿರ್ಯಾದನ್ನು ನಾನೇ ನೀಡಿದ್ದು ಅದರೊಳಗಿನ ಸಂಗತಿ ಸರಿ ಇರುತ್ತದೆ. ದಿನಾಂಕ: {today_str} ರಂದು ನಡೆದ ಘಟನೆಯ ಕುರಿತು ನಾನು ನೀಡಿದ ದೂರಿನನ್ವಯ ಪೊಲೀಸರು ತನಿಖೆ ಕೈಗೊಂಡಿರುತ್ತಾರೆ."
            body_2 = cleaned_transcript
            body_3 = "ಸದರಿ ಪ್ರಕರಣದಲ್ಲಿ ತನಿಖೆಗೆ ಸಂಪೂರ್ಣ ಸಹಕರಿಸಲು ಹಾಗೂ ನ್ಯಾಯಾಲಯದಲ್ಲಿ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ನಾನು ಸಿದ್ಧನಿರುತ್ತೇನೆ."
        else:
            body_1 = f"ದಿನಾಂಕ: {today_str} ರಂದು ನಡೆದ ಘಟನೆಗೆ ಸಂಬಂಧಿಸಿದಂತೆ ನಾನು ನೀಡುವ ಹೇಳಿಕೆ ಏನೆಂದರೆ:"
            body_2 = cleaned_transcript
            body_3 = "ಸದರಿ ಘಟನೆಯ ಕುರಿತು ಪೊಲೀಸರು ನಡೆಸುವ ತನಿಖೆಗೆ ನಾನು ಸಂಪೂರ್ಣ ಸಹಕರಿಸಿದ್ದು, ನ್ಯಾಯಾಲಯದಲ್ಲಿ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಸಿದ್ಧನಿರುತ್ತೇನೆ."
    else:
        if statement_category == "complainant_restatement":
            body_1 = f"ಈಗ ತಾವು ಓದಿ ಹೇಳಿದ ನನ್ನ ಫಿರ್ಯಾದಿಯ ಸಂಗತಿಯನ್ನು ಕೇಳಿ ತಿಳಿದುಕೊಂಡೆನು. ಸದರಿ ಫಿರ್ಯಾದನ್ನು ನಾನೇ ನೀಡಿದ್ದು ಅದರೊಳಗಿನ ಸಂಗತಿ ಸರಿ ಇರುತ್ತದೆ."
            body_2 = f"ಘಟನಾ ಸ್ಥಳವಾದ {spot or 'ಘಟನಾ ಸ್ಥಳ'}ದಲ್ಲಿ ನಡೆದ ವಿಷಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ ನಾನು ನೀಡಿದ ದೂರಿನನ್ವಯ ತನಿಖೆ ಮುಂದುವರಿದಿರುತ್ತದೆ."
            body_3 = "ಸದರಿ ಪ್ರಕರಣದಲ್ಲಿ ತನಿಖೆಗೆ ಸಹಕರಿಸಲು ಹಾಗೂ ನ್ಯಾಯಾಲಯದಲ್ಲಿ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ನಾನು ಸಿದ್ಧನಿರುತ್ತೇನೆ."
        else:
            body_1 = f"ದಿನಾಂಕ: {today_str} ರಂದು ನಡೆದ ಘಟನೆಯ ಕುರಿತು ನಾನು ನೀಡುವ ಹೇಳಿಕೆ ಏನೆಂದರೆ..."
            body_2 = f"ಘಟನಾ ಸ್ಥಳವಾದ {spot or 'ಘಟನಾ ಸ್ಥಳ'}ದಲ್ಲಿ ನಡೆದ ಘಟನೆಯ ವಿವರಗಳು..."
            body_3 = "ಸದರಿ ಪ್ರಕರಣದಲ್ಲಿ ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಹಾಗೂ ತನಿಖೆಗೆ ಸಹಕರಿಸಲು ನಾನು ಸಿದ್ಧನಿರುತ್ತೇನೆ."

    return {
        "witness_name": w_name,
        "witness_relation_type": w_rel_type,
        "witness_relative_name": w_rel_name,
        "witness_age": w_age,
        "witness_caste": w_caste,
        "witness_occupation": w_occ,
        "witness_address": w_addr,
        "witness_mobile": w_mob,
        "statement_category": statement_category,
        "category_title_kn": title_kn,
        "statement_place": district,
        "statement_date": today_str,
        "preamble_text": preamble,
        "statement_body_1": body_1,
        "statement_body_2": body_2,
        "statement_body_3": body_3,
        "concluding_formula": "ಓ.ಹೇ.ಕೇ.ಸ.ಇ.",
        "io_name": io_name,
        "io_designation": io_desig,
        "io_station": io_station
    }
