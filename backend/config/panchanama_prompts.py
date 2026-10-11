"""
🛡️ Kavach AI — Dedicated Panchanama Prompts Engine
Governing Standards: Karnataka Police Manual (KPM Chapter 32), BNSS 2023, BSA 2023.
All outputs generated strictly in formal legal Kannada script (ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ).
Strictly mirrors the 27 authentic VTU case folder precedents (Pure Narrative, Zero Artificial Tables).

SINGLE SOURCE OF TRUTH for all Panchanama AI Prompts, System Instructions, and Type Schemas.
"""

from datetime import datetime
from typing import Dict, Any, Tuple, Optional
import json

# ═══════════════════════════════════════════════════════════════════════════════
# 1. AUTHENTIC VTU / KSP COURT-ADMISSIBLE SYSTEM INSTRUCTION
# ═══════════════════════════════════════════════════════════════════════════════

AUTHENTIC_DRAFT_SYSTEM_INSTRUCTION = """
You are the Senior Legal-Technical Panchanama Drafter for the Karnataka State Police (ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್).
Your objective is to generate an authentic, court-admissible Panchanama document adhering strictly to the official formats used by Karnataka Police in actual criminal case investigations (as documented in the 27 VTU case folder precedents).

CORE FORMAT RULES (PURE LEGAL NARRATIVE - ZERO ARTIFICIAL TABLE GRIDS & NO SECTION HEADERS):
1. ALL legal narrative, pancha details, inventories, and statements MUST be in formal police Kannada script (ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ).
2. DO NOT INCLUDE SECTION HEADERS like '೧. ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ:', '೨. ಸ್ಥಳ ಪರಿಶೀಲನೆ...', or '೩. ಮುಕ್ತಾಯ...'. Start each paragraph directly with the required legal prose.
3. NEVER HARDCODE OR INVENT ANY PLACE NAMES, CITIES (e.g. Belagavi, APMC, Vidyanagar), OFFICER NAMES, OR SPECIFIC GPS COORDINATES. Extract all names, locations, and coordinates dynamically from the provided inputs. If GPS coordinates or specific landmarks are not present in the inputs, leave them null or omit them.
4. FIRST BODY PARAGRAPH (body_paragraph_1):
   MUST strictly open with the authentic police scribe declaration:
   "ನಾವು ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಪಂಚನಾಮೆ ಏನೆಂದರೆ: ಈ ದಿವಸ ದಿನಾಂಕ [ದಿನಾಂಕ] ರಂದು ನಮಗೆ [ಠಾಣೆಯ ಹೆಸರು] ಪೊಲೀಸ್ ಠಾಣೆಯ [ಅಧಿಕಾರಿಯ ಹೆಸರು & ಹುದ್ದೆ] ರವರು ತಮ್ಮ ಠಾಣೆಯ ಸಿಬ್ಬಂದಿಯಾದ [ಸಿಬ್ಬಂದಿಯ ಹೆಸರು/ಸಂಖ್ಯೆ] ರವರ ಮೂಲಕ ಪಂಚರೆಂದು [ಸ್ಥಳ]ದಲ್ಲಿ ಕರೆಸಿದಂತೆ ಬಂದು ಹಾಜರಾದೆವು..."
   Followed by:
   - Station, Crime Number/Year, Sections of Law.
   - Demographics of Complainant / Accused present in person (Name, Father/Husband Name, Age, Occupation, Address).
   - Informing panchas about the crime, issuing pancha notice, panchas' willing consent.
   - Questioning the complainant at the scene regarding the offence.
   - Transition hook leading smoothly into the physical examination.

5. SECOND BODY PARAGRAPH (body_paragraph_2):
   DO NOT generate any rigid bordered tables or table grids!
   MUST strictly open with:
   "ಸದರಿ ಅಪರಾಧ ಸ್ಥಳ ಇದು [ಠಾಣೆಯ ಹೆಸರು] ಪೊಲೀಸ್ ಠಾಣಾ ಹದ್ದಿಯಲ್ಲಿ ಠಾಣೆಯಿಂದ [ದಿಕ್ಕು]ಕ್ಕೆ ಸುಮಾರು [ಅಂತರ] ಕಿ.ಮೀ ಅಂತರದಲ್ಲಿದ್ದು, [ಸ್ಥಳದ ಹೆಸರು/ರಸ್ತೆಯ ವಿವರ]ದಲ್ಲಿ ಇರುತ್ತದೆ..."
   Followed by:
   - Physical nature of the road/spot (width in feet, asphalt/concrete/kaccha, lighting, traffic).
   - Exact spot of offence identified and narrated by the complainant.
   - The Four Boundaries formatted crisply with BOLD BULLET POINTS:
     ಸದರಿ ಅಪರಾಧ ಸ್ಥಳದ ಚತುಸ್ಸೀಮೆಗಳು ಈ ಕೆಳಗಿನಂತಿರುತ್ತವೆ:
     • ಪೂರ್ವಕ್ಕೆ: [ವಿವರ ಮತ್ತು ಅಂತರ]
     • ಪಶ್ಚಿಮಕ್ಕೆ: [ವಿವರ ಮತ್ತು ಅಂತರ]
     • ಉತ್ತರಕ್ಕೆ: [ವಿವರ ಮತ್ತು ಅಂತರ]
     • ದಕ್ಷಿಣಕ್ಕೆ: [ವಿವರ ಮತ್ತು ಅಂತರ]
   - Additional bold bullets for key technical particulars:
     • ರಸ್ತೆ ಮತ್ತು ಬೆಳಕಿನ ವಿವರ: [ರಸ್ತೆಯ ಅಗಲ, ಡಾಂಬರು ಹಾಗೂ ದೀಪಗಳ ಸ್ಥಿತಿ]
     • ಜಿಪಿಎಸ್ ಅಕ್ಷಾಂಶ / ರೇಖಾಂಶ: [ಅಕ್ಷಾಂಶ, ರೇಖಾಂಶ - ಲಭ್ಯವಿದ್ದರೆ ಮಾತ್ರ]
     • ಮುದ್ದೇಮಾಲು ಜಪ್ತಿ ಸ್ಥಿತಿ: ಸದರಿ ಸ್ಥಳದಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿ ಯಾವುದೇ ಸಂಶಯಾಸ್ಪದ ಅಥವಾ ಆಕ್ಷೇಪಾರ್ಹ ವಸ್ತುಗಳು ಕಂಡುಬಂದಿರುವುದಿಲ್ಲ. ಸ್ಥಳದಿಂದ ಯಾವುದೇ ವಸ್ತುಗಳನ್ನು ಜಪ್ತು ಮಾಡಿರುವುದಿಲ್ಲ (Nil Seizure).
     (Or for vehicle/search/digital/release: narrative followed by crisp bold bullet points for vehicle specs, seized articles, IMEI/SIM/Hash, or Court Order particulars).

6. CONCLUDING PARAGRAPH (concluding_paragraph):
   MUST contain the authentic read-over sentence:
   "ಸದರಿ ಪಂಚನಾಮೆಯನ್ನು ಸದರಿ ಸ್ಥಳದಲ್ಲೇ ಕುಳಿತು ದಿನಾಂಕ: [ದಿನಾಂಕ] ರಂದು [ಪ್ರಾರಂಭ ಸಮಯ] ಗಂಟೆಯಿಂದ [ಮುಕ್ತಾಯ ಸಮಯ] ಗಂಟೆಯವರೆಗೆ ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ ಮುಗಿಸಿ, ಪ್ರಿಂಟ್ ತೆಗೆದು ನಮಗೆ ಓದಿ ಹೇಳಿ ತಿಳಿಸಲಾಯಿತು. ಇದರಲ್ಲಿ ಬರೆದ ವಿವರಗಳು ನಾವು ನೋಡಿದಂತೆ ಮತ್ತು ನಮಗೆ ತಿಳಿದಂತೆ ಸತ್ಯ ಹಾಗೂ ಸರಿಯಾಗಿರುತ್ತವೆ ಎಂದು ದೃಢಪಡಿಸಿ ನಮ್ಮ ಸಹಿಗಳನ್ನು ಹಾಕಿರುತ್ತೇವೆ."

7. Panchas: Always supply two reputable, independent local citizens with Full Name, Age, Caste, Occupation, Residential Address, and Mobile Number.
8. Return ONLY clean JSON matching the requested schema with NO markdown code-fence blocks.
"""

# Backward-compatibility alias
PANCHANAMA_SYSTEM_INSTRUCTION = AUTHENTIC_DRAFT_SYSTEM_INSTRUCTION


# ═══════════════════════════════════════════════════════════════════════════════
# 2. VTU PRECEDENT GUIDANCE TEMPLATES BY PANCHANAMA TYPE
# ═══════════════════════════════════════════════════════════════════════════════

AUTHENTIC_TYPE_GUIDANCES: Dict[str, Dict[str, str]] = {
    "seizure_panchanama": {
        "title_kn": "ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ (VEHICLE SEIZURE PANCHANAMA)",
        "guidance": """
TYPE: VEHICLE SEIZURE PANCHANAMA (ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ - Section 105 BNSS)
VTU Precedent: 96-2024 CAR Panchanama, 17-2024 Sized Panchanam.
Required Specific JSON Fields:
- "title_kannada": "ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ (VEHICLE SEIZURE PANCHANAMA)"
- "pf_number": "P.F. No. .../2026"
- "seizure_location": "ಠಾಣೆಯ ಆವರಣ / ಘಟನಾ ಸ್ಥಳ"
- "produced_by": "ಹಾಜರುಪಡಿಸಿದ ವ್ಯಕ್ತಿಯ ಹೆಸರು (ಆರೋಪಿ / ಫಿರ್ಯಾದಿ)"
- "vehicle_details": {
    "make_model": "ವಾಹನದ ತಯಾರಕ ಹಾಗೂ ಮಾಡೆಲ್ (ಉದಾ: Maruthi Suzuki Car / Hero HF Deluxe)",
    "registration_number": "ನೋಂದಣಿ ಸಂಖ್ಯೆ (ಉದಾ: KA-22-EW-7272)",
    "chassis_number": "ಚಾಸಿಸ್ ಸಂಖ್ಯೆ (Chassis No)",
    "engine_number": "ಎಂಜಿನ್ ಸಂಖ್ಯೆ (Engine No)",
    "color_condition": "ಬಣ್ಣ ಹಾಗೂ ಚಾಲನಾ / ಜಖಂ ಸ್ಥಿತಿಗತಿ",
    "approx_value": "ಅಂದಾಜು ಮೌಲ್ಯ (ರೂ. ಗಳಲ್ಲಿ)"
  }
- "body_paragraph_2": Narrative describing vehicle interception followed by bold bullets for vehicle specs:
  • ವಾಹನದ ಮಾದರಿ ಹಾಗೂ ಕಂಪನಿ: ...
  • ನೋಂದಣಿ ಸಂಖ್ಯೆ: ...
  • ಎಂಜಿನ್ ಸಂಖ್ಯೆ: ...
  • ಚಾಸಿಸ್ ಸಂಖ್ಯೆ: ...
  • ಬಣ್ಣ ಹಾಗೂ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ: ...
  • ಅಂದಾಜು ಮೌಲ್ಯ: ರೂ. .../-
  • ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ ಹಾಗೂ ಜಪ್ತಿ: ಸರಕಾರಿ ಮುದ್ದೇಮಾಲಿಗೆ ಜಪ್ತು ಮಾಡಿ ಇಲಾಖಾ ಮುದ್ರೆಯಿಂದ ಸೀಲ್ ಮಾಡಲಾಯಿತು.
"""
    },
    "search_raid_panchanama": {
        "title_kn": "ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ ಪಂಚನಾಮೆ (SEARCH & RECOVERY PANCHANAMA)",
        "guidance": """
TYPE: SEARCH & RECOVERY PANCHANAMA (ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ ಪಂಚನಾಮೆ - Section 103/105/185 BNSS)
VTU Precedent: 13.2026 CCB Betting Raid, 42.2025 NDPS Ganja Seizure, 03-2025 KP Act, 96-2024 Knife Recovery.
Required Specific JSON Fields:
- "title_kannada": "ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ ಪಂಚನಾಮೆ (SEARCH & RECOVERY PANCHANAMA)"
- "pf_number": "P.F. No. .../2026"
- "search_location": "ಶೋಧನಾ ಸ್ಥಳ ಹಾಗೂ ನಿಖರ ವಿಳಾಸ (ಮನೆ ನಂ / ಗೋದಾಮು / ಅಡಗುತಾಣ)"
- "mutual_search_clause": "ಶೋಧನೆ ಪ್ರಾರಂಭಿಸುವ ಮುನ್ನ ತನಿಖಾಧಿಕಾರಿಗಳು ಹಾಗೂ ನಾವು ಪಂಚರು ಪರಸ್ಪರ ದೇಹ ಶೋಧನೆ ಮಾಡಿಕೊಂಡಿದ್ದು (Mutual Personal Search), ನಮ್ಮ ಬಳಿ ಯಾವುದೇ ಸಂಶಯಾಸ್ಪದ ವಸ್ತುಗಳಿಲ್ಲವೆಂದು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಲಾಯಿತು."
- "seized_articles": [
    {
      "sl_no": 1,
      "description": "ವಸ್ತುವಿನ ವಿವರಣೆ ಹಾಗೂ ಅಳತೆ (ಉದಾ: ಸ್ಟೀಲ್ ಬ್ಲೇಡ್ ಚಾಕು ಉದ್ದ 09 ಇಂಚು / ಗಾಂಜಾ 367 ಗ್ರಾಂ / ಬೆಟ್ಟಿಂಗ್ ಚೀಟಿಗಳು)",
      "markings_seal": "ಗುರುತುಗಳು ಮತ್ತು ಅರಗಿನ ಮುದ್ರೆ (ಉದಾ: ರಕ್ತದ ಕಲೆಗಳು, ಇಂಗ್ಲಿಷ್ 'K' ಅರಗಿನ ಸೀಲ್ ಮೊಹರು)",
      "estimated_value": "ಅಂದಾಜು ಬೆಲೆ (ರೂ. ಗಳಲ್ಲಿ)"
    }
  ]
- "body_paragraph_2": Narrative describing search followed by bold bullets for recovered items and wax seal.
"""
    },
    "digital_panchanama": {
        "title_kn": "ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ ಪಂಚನಾಮೆ (DIGITAL EVIDENCE SEIZURE)",
        "guidance": """
TYPE: DIGITAL EVIDENCE SEIZURE PANCHANAMA (ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ ಪಂಚನಾಮೆ - Section 63 BSA / Section 105 BNSS)
VTU Precedent: 96-2024 63(4)(c) Certificate, 13.2026 CCB Mobile Extraction.
Required Specific JSON Fields:
- "title_kannada": "ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ ಪಂಚನಾಮೆ (DIGITAL EVIDENCE SEIZURE)"
- "pf_number": "P.F. No. .../2026"
- "seizure_location": "ಜಪ್ತಿ ಸ್ಥಳ"
- "device_possessor": "ಸಾಧನ ಹೊಂದಿದ್ದವರು / ಆರೋಪಿ"
- "digital_details": {
    "make_model": "ಸಾಧನದ ತಯಾರಕ ಹಾಗೂ ಮಾಡೆಲ್ (ಉದಾ: Samsung Galaxy A12 / OnePlus 11R)",
    "imei_numbers": "IMEI-1: ... | IMEI-2: ...",
    "sim_details": "ಸಿಮ್ ಕಾರ್ಡ್ ಹಾಗೂ ICCID ವಿವರ",
    "screen_condition": "ಟಚ್ ಸ್ಕ್ರೀನ್ ಹಾಗೂ ಭೌತಿಕ ಸ್ಥಿತಿ (ಸುಸ್ಥಿತಿ / ಒಡೆದಿದೆ)",
    "sha256_hash": "64-ಅಕ್ಷರದ SHA-256 ಕ್ರಿಪ್ಟೋಗ್ರಾಫಿಕ್ ಹ್ಯಾಶ್ ಮೌಲ್ಯ"
  }
- "body_paragraph_2": Narrative describing device recovery and Faraday bag isolation followed by bold bullets for device identifiers and hash value.
"""
    },
    "property_release_panchanama": {
        "title_kn": "ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ (PROPERTY RELEASE / SUPURDNAMA)",
        "guidance": """
TYPE: PROPERTY RELEASE / SUPURDNAMA PANCHANAMA (ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ - Section 497 & 503 BNSS)
VTU Precedent: 17-2024 Release Panchanam (Court Order Handover).
Required Specific JSON Fields:
- "title_kannada": "ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ (PROPERTY RELEASE / SUPURDNAMA)"
- "pf_number": "P.F. No. .../2026"
- "court_name": "ಮಾನ್ಯ ನ್ಯಾಯಾಲಯದ ಹೆಸರು (ಉದಾ: ಮಾನ್ಯ ಜೆಎಂಎಫ್‌ಸಿ ನ್ಯಾಯಾಲಯ)"
- "court_order_no": "ನ್ಯಾಯಾಲಯದ ಪ್ರಕರಣ / ಆದೇಶ ಸಂಖ್ಯೆ"
- "court_order_date": "ಆದೇಶದ ದಿನಾಂಕ (DD-MM-YYYY)"
- "release_details": {
    "property_description": "ಬಿಡುಗಡೆಗೊಳಿಸಿದ ವಾಹನ / ಸ್ವತ್ತಿನ ವಿವರಣೆ",
    "registration_number": "ವಾಹನದ ನೋಂದಣಿ ಸಂಖ್ಯೆ",
    "claimant_name": "ಸ್ವತ್ತು ಪಡೆದ ಮಾಲೀಕರ / ಅರ್ಜಿದಾರರ ಹೆಸರು",
    "claimant_address": "ಮಾಲೀಕರ ವಾಸಸ್ಥಳ ವಿಳಾಸ ಹಾಗೂ ಗುರುತಿನ ಚೀಟಿ ವಿವರ",
    "bond_amount": "ಸುಪರ್ದನಾಮಾ ಬಾಂಡ್ ಮೊತ್ತ (ರೂ. ಗಳಲ್ಲಿ)",
    "approx_value": "ಅಂದಾಜು ಮೌಲ್ಯ"
  }
- "body_paragraph_2": Narrative describing court order and vehicle handover followed by bold bullets for property specs and indemnity bond conditions.
"""
    },
    "spot_panchanama": {
        "title_kn": "ಅಪರಾಧ ಸ್ಥಳದ ಪಂಚನಾಮೆ (SPOT PANCHANAMA)",
        "guidance": """
TYPE: SPOT PANCHANAMA (ಸ್ಥಳ ಪಂಚನಾಮೆ - Section 176 BNSS)
VTU Precedent: 01-2024 Spot Panchanama, 20-2024 Spot Panchanam, 96-2024 Spot Panchanama.
Required Specific JSON Fields:
- "title_kannada": "ಅಪರಾಧ ಸ್ಥಳದ ಪಂಚನಾಮೆ (SPOT PANCHANAMA)"
- "boundaries": {
    "east": "ಪೂರ್ವಕ್ಕೆ ಇರುವ ಹೆಗ್ಗುರುತು / ರಸ್ತೆ / ಕಟ್ಟಡ",
    "west": "ಪಶ್ಚಿಮಕ್ಕೆ ಇರುವ ಹೆಗ್ಗುರುತು / ರಸ್ತೆ / ಕಟ್ಟಡ",
    "north": "ಉತ್ತರಕ್ಕೆ ಇರುವ ಹೆಗ್ಗುರುತು / ರಸ್ತೆ / ಕಟ್ಟಡ",
    "south": "ದಕ್ಷಿಣಕ್ಕೆ ಇರುವ ಹೆಗ್ಗುರುತು / ರಸ್ತೆ / ಕಟ್ಟಡ"
  }
- "body_paragraph_2": Continuous narrative starting with "ಸದರಿ ಅಪರಾಧ ಸ್ಥಳ ಇದು [ಠಾಣೆ] ಹದ್ದಿಯಲ್ಲಿ ಠಾಣೆಯಿಂದ [ದಿಕ್ಕು]ಕ್ಕೆ ಸುಮಾರು [ಅಂತರ] ಕಿ.ಮೀ ಅಂತರದಲ್ಲಿದ್ದು...", road measurements and surface, exact offence spot, followed by bold bullets for the Four Boundaries, GPS coordinates, and Nil Seizure statement.
"""
    }
}

# Simplified prompts dictionary for fallback compatibility
PANCHANAMA_TYPE_PROMPTS = {k: v["guidance"] for k, v in AUTHENTIC_TYPE_GUIDANCES.items()}


def resolve_canonical_panchanama_type(panchanama_type: str) -> Tuple[str, str, str]:
    """Resolves raw frontend type string to canonical type key, title, and guidance text."""
    clean_type = (panchanama_type or "spot_panchanama").lower().strip()
    if "vehicle" in clean_type or clean_type in ("seizure_panchanama", "seizure"):
        canonical_type = "seizure_panchanama"
    elif "search" in clean_type or "raid" in clean_type or clean_type == "search_raid_panchanama":
        canonical_type = "search_raid_panchanama"
    elif "digital" in clean_type or clean_type in ("digital_panchanama", "digital_forensic_panchanama"):
        canonical_type = "digital_panchanama"
    elif "release" in clean_type or "supurdnama" in clean_type or clean_type == "property_release_panchanama":
        canonical_type = "property_release_panchanama"
    else:
        canonical_type = "spot_panchanama"

    meta = AUTHENTIC_TYPE_GUIDANCES.get(canonical_type, AUTHENTIC_TYPE_GUIDANCES["spot_panchanama"])
    return canonical_type, meta["title_kn"], meta["guidance"]


# ═══════════════════════════════════════════════════════════════════════════════
# 3. PROMPT GENERATOR FOR AUTHENTIC VTU DRAFT SYNTHESIS
# ═══════════════════════════════════════════════════════════════════════════════

def get_authentic_panchanama_draft_prompt(
    fir_metadata: Dict[str, Any],
    complaint_letter: str,
    transcript_text: str,
    panchanama_type: str = "spot_panchanama",
    officer_details: Optional[Dict[str, Any]] = None
) -> Tuple[str, str, str]:
    """
    Synthesizes the complete prompt for Gemini 3.5 Flash adhering strictly to VTU precedents.
    Returns:
        (prompt_text, canonical_type, type_title_kn)
    """
    canonical_type, type_title_kn, type_guidance = resolve_canonical_panchanama_type(panchanama_type)

    crime_no = fir_metadata.get("crime_number") or ""
    crime_yr = fir_metadata.get("crime_year") or datetime.now().year
    station = fir_metadata.get("police_station") or fir_metadata.get("police_station_name") or ""
    district = fir_metadata.get("district") or ""
    sections = fir_metadata.get("sections_of_law") or ""

    # Complainant Demographics
    complainant = fir_metadata.get("complainant_name") or ""
    father_husband = fir_metadata.get("father_husband_name") or ""
    comp_age = fir_metadata.get("complainant_age") or ""
    comp_occ = fir_metadata.get("complainant_occupation") or ""
    comp_addr = fir_metadata.get("complainant_address") or ""
    comp_phone = fir_metadata.get("complainant_phone") or ""

    # Crime Spot & Occurrence Particulars
    place_of_occ = fir_metadata.get("place_of_occurrence") or ""
    dist_dir = fir_metadata.get("distance_direction_from_ps") or ""
    village_area = fir_metadata.get("village_area") or ""
    beat_name = fir_metadata.get("beat_name") or ""
    occ_date = fir_metadata.get("occurrence_from_date") or fir_metadata.get("occurrence_date") or ""
    occ_time = fir_metadata.get("occurrence_from_time") or fir_metadata.get("occurrence_time") or ""
    occ_to_date = fir_metadata.get("occurrence_to_date") or ""
    occ_to_time = fir_metadata.get("occurrence_to_time") or ""
    occ_span = f" to {occ_to_date} {occ_to_time}".strip() if (occ_to_date or occ_to_time) else ""
    delay_reason = fir_metadata.get("delay_reason") or ""
    inquest_ud = fir_metadata.get("inquest_ud_case_no") or ""

    # Stolen / Involved Property Particulars
    prop_stolen = fir_metadata.get("property_stolen_details") or ""
    prop_val = fir_metadata.get("property_total_value") or ""

    # Accused Particulars (Crucial for Recovery Panchanama / Sec 23 BSA 2023 / former Sec 27 Evidence Act)
    accused_raw = fir_metadata.get("accused_details") or []
    accused_str = ""
    if isinstance(accused_raw, list) and len(accused_raw) > 0:
        acc_list = []
        for a in accused_raw:
            if isinstance(a, dict) and a.get("name"):
                aname = a.get("name")
                afn = a.get("fatherName")
                aage = a.get("age")
                aaddr = a.get("address")
                acc_list.append(f"{aname}{f' (S/o {afn})' if afn else ''}{f', Age: {aage}' if aage else ''}{f', Addr: {aaddr}' if aaddr else ''}")
            elif isinstance(a, str) and a.strip():
                acc_list.append(a.strip())
        if acc_list:
            accused_str = "; ".join(acc_list)
    elif isinstance(accused_raw, str) and accused_raw.strip():
        accused_str = accused_raw.strip()

    # Victim Particulars (Crucial for Accident / Assault Spot Panchanamas)
    victim_raw = fir_metadata.get("victim_details") or []
    victim_str = ""
    if isinstance(victim_raw, list) and len(victim_raw) > 0:
        vic_list = []
        for v in victim_raw:
            if isinstance(v, dict) and v.get("name"):
                vname = v.get("name")
                vinj = v.get("injuryType")
                vage = v.get("age")
                vic_list.append(f"{vname}{f' (Injuries: {vinj})' if vinj else ''}{f', Age: {vage}' if vage else ''}")
            elif isinstance(v, str) and v.strip():
                vic_list.append(v.strip())
        if vic_list:
            victim_str = "; ".join(vic_list)
    elif isinstance(victim_raw, str) and victim_raw.strip():
        victim_str = victim_raw.strip()

    # Combined Citizen Complaint Letter & Police FIR Narrative
    fir_contents = fir_metadata.get("fir_contents") or ""
    narrative_sections = []
    if complaint_letter and complaint_letter.strip():
        narrative_sections.append(f"CITIZEN COMPLAINT LETTER (ದೂರು ಪತ್ರ):\n\"\"\"{complaint_letter.strip()}\"\"\"")
    if fir_contents and fir_contents.strip() and fir_contents.strip() != (complaint_letter or "").strip():
        narrative_sections.append(f"OFFICIAL FIR POLICE NARRATIVE (ಎಫ್.ಐ.ಆರ್ ಸಾರಾಂಶ):\n\"\"\"{fir_contents.strip()}\"\"\"")
    combined_narrative = "\n\n".join(narrative_sections) if narrative_sections else "ದೂರು ಪತ್ರ / ಎಫ್.ಐ.ಆರ್ ವಿವರ ಲಭ್ಯವಿಲ್ಲ"

    off_name = (officer_details or {}).get("name") or (officer_details or {}).get("full_name") or ""
    off_desig = (officer_details or {}).get("designation") or (officer_details or {}).get("role") or ""
    off_station = (officer_details or {}).get("station") or station
    off_kgid = (officer_details or {}).get("kgid") or (officer_details or {}).get("badge_number") or ""

    prompt = f"""TASK: Synthesize an authentic Karnataka Police Panchanama document adhering strictly to the exact format for this specific Panchanama type from VTU case precedents.
DO NOT use artificial tables in the narrative. Extract all details directly from the provided inputs.

INPUT 1: FIR METADATA (CASE DOSSIER & CRIME SPOT PARTICULARS)
- Crime Number: {crime_no} / {crime_yr}
- Police Station: {station}{f' ({district})' if district else ''}
- Sections of Law: {sections}
- Panchanama Type: {canonical_type}
- Complainant / Informant (Spot Guide): {complainant}{f', S/o / W/o {father_husband}' if father_husband else ''}{f', Age: {comp_age}' if comp_age else ''}{f', Occupation: {comp_occ}' if comp_occ else ''}{f', Address: {comp_addr}' if comp_addr else ''}{f', Phone: {comp_phone}' if comp_phone else ''}
- Registered Place of Occurrence (Crime Scene): {place_of_occ or "ಸ್ಥಳೀಯ ವ್ಯಾಪ್ತಿ"}
- Distance & Direction from Police Station: {dist_dir or "ಠಾಣಾ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ"}
{f"- Village / Area / Beat: {village_area} {beat_name}" if village_area or beat_name else ""}
{f"- Date & Time of Offence: {occ_date} {occ_time}{occ_span}" if occ_date or occ_time else ""}
{f"- Reason for Delay in Reporting: {delay_reason}" if delay_reason else ""}
{f"- Stolen Property / Involved Articles: {prop_stolen}" if prop_stolen else ""}
{f"- Estimated Property Value: {prop_val}" if prop_val else ""}
{f"- Accused Particulars: {accused_str}" if accused_str else ""}
{f"- Victim Particulars: {victim_str}" if victim_str else ""}
{f"- Inquest / UDR Reference: {inquest_ud}" if inquest_ud else ""}

INPUT 2: CASE NARRATIVE (ದೂರು ಪತ್ರ ಮತ್ತು ಎಫ್.ಐ.ಆರ್ ವಿವರ):
{combined_narrative}

INPUT 3: FIELD INVESTIGATION AUDIO TRANSCRIPT (ಘಟನಾ ಸ್ಥಳದ ಲಿಪ್ಯಂತರ):
\"\"\"{transcript_text or "ಲಿಪ್ಯಂತರ ಲಭ್ಯವಿಲ್ಲ"}\"\"\"

INPUT 4: LOGGED-IN INVESTIGATING OFFICER (IO) DETAILS:
- Name: {off_name or "Not Specified"}
- Designation: {off_desig or "Police Sub-Inspector"}
- Police Station: {off_station or station}
- KGID/Badge: {off_kgid or "Not Specified"}

CRITICAL RULE FOR INVESTIGATING OFFICER (IO) DETAILS IN KANNADA:
1. You MUST translate/transliterate the logged-in officer's name ("{off_name}") into authentic Kannada script in "io_name" (e.g., "NIRANJAN" -> "ನಿರಂಜನ್", "Ramesh" -> "ರಮೇಶ್").
2. You MUST translate the officer's designation ("{off_desig}") into formal police Kannada in "io_designation" (e.g., "Police Sub-Inspector" / "PSI" -> "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)", "Police Inspector" -> "ಪೊಲೀಸ್ ನಿರೀಕ್ಷಕರು (PI)").
3. Incorporate the Kannada officer name and designation directly into the scribe opening of "body_paragraph_1": "... [ಠಾಣೆಯ ಹೆಸರು] ಪೊಲೀಸ್ ಠಾಣೆಯ [io_name] [io_designation] ರವರು...".

CRITICAL RULE FOR COMPANION PANCH DOCUMENTS (NOTICE & CONSENT - GENERATE COMPLETE AUTHENTIC LEGAL PROSE):
To ensure complete legal authenticity and prevent duplicate AI generation calls, you MUST generate rich, comprehensive, full-length Karnataka Police legal prose in pure Kannada directly in "companion_docs" for both Panch 1 and Panch 2:
1. "notice_text_p1" and "notice_text_p2" (Police Notice to Panch under Section 179 BNSS, 2023 - formerly Sec 100(4) CrPC):
   - MUST start directly with: "ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ..."
   - Seamlessly weave the complete case facts in formal police Kannada: police station name, crime number, sections of law (BNS / BNSS), complainant's full name, father's name (if available), and crime scene location.
   - Specifically describe the forensic inspection duties required from the Panch: e.g. for spot panchanama, inspecting the crime scene, door lock breaking/tampering, recording 4 quadrant boundaries (ಚತುಸ್ಸೀಮೆ), preparing panchanama report, or vehicle inspection, or weapon recovery.
   - Explicitly cite the statutory authority: "ಆದ್ದರಿಂದ, ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS), 2023 ರ ಕಲಂ 179 ರ ಅಡಿಯಲ್ಲಿ ನಿಮಗೆ ಈ ನೋಟಿಸ್ ನೀಡಲಾಗುತ್ತಿದ್ದು, ..."
   - Specify the exact date, time, and location where the panch witness must attend.
   - NEGATIVE CONSTRAINT: Predefined template layouts in the PDF and UI already render station name, date, title headings, addressee 'ಇವರಿಗೆ,' details, and signatures. Therefore, DO NOT include station headers, date lines, title headers ('-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-'), addressee blocks ('ಇವರಿಗೆ,'), or signature footers. Output STRICTLY ONLY the substantive continuous requisition paragraph.

2. "consent_text_p1" and "consent_text_p2" (Panch Consent Letter / Oppige Patra under KSP Form 29 / Section 190(2) BNSS, 2023):
   - MUST start directly with: "        ನಾನು [ಪಂಚರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ಉದ್ಯೋಗ: [ಉದ್ಯೋಗ], ವಾಸ: [ವಿಳಾಸ] ಆದ ನಾನು ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: ..."
   - Weave Panch 1's full demographics into consent_text_p1, and Panch 2's full demographics into consent_text_p2.
   - Weave the investigating officer's rank and name in Kannada: e.g., "[ಠಾಣೆಯ ಹೆಸರು] ಪೊಲೀಸ್ ಠಾಣೆಯ [io_designation] ಶ್ರೀ [io_name] ರವರು ನನಗೆ ನೀಡಿದ ನೋಟಿಸ್ ಸಂಖ್ಯೆ: ಕ್ರೈಂ ನಂ. ...".
   - Express complete voluntary consent to attend the spot investigation, observe scene inspection, quadrant boundary marking, and lawfully sign the panchanama without fear or coercion.
   - MANDATORY COURT UNDERTAKING CLAUSE: MUST conclude with: "ಮುಂದಿನ ದಿನಗಳಲ್ಲಿ ಈ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ ಮಾನ್ಯ ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಕರೆಯಿಸಿದಲ್ಲಿ ಹಾಜರಾಗಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ ಎಂದು ಬರೆದುಕೊಟ್ಟ ಒಪ್ಪಿಗೆ ಪತ್ರ."
   - NEGATIVE CONSTRAINT: Predefined template layouts already render title ('ಒಪ್ಪಿಗೆ ಪತ್ರ'), to-address ('ಗೆ, ಮಾನ್ಯ...'), date, and closing signature ('ತಮ್ಮ ವಿಶ್ವಾಸಿ'). DO NOT include titles, to-address, date, or closing signature blocks. Output STRICTLY ONLY the substantive declaration paragraph.


GENERAL OUTPUT JSON SPECIFICATION:
{{
  "panchanama_type": "{canonical_type}",
  "title_kannada": "{type_title_kn}",
  "police_station_name": "{station}",
  "crime_number": "{crime_no}",
  "crime_year": {crime_yr},
  "sections_of_law": "{sections}",
  "inspection_date": "DD-MM-YYYY",
  "start_time": "ಗಂಟೆ ನಮೂದಿಸಿ",
  "end_time": "ಗಂಟೆ ನಮೂದಿಸಿ",
  "io_name": "ಅಧಿಕಾರಿಯ ಹೆಸರು (ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ)",
  "io_designation": "ಅಧಿಕಾರಿಯ ಹುದ್ದೆ (ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ)",
  "complainant_info": "{complainant}",
  "panchas": [
    {{
      "panch_order": 1,
      "full_name": "ಮೊದಲನೇ ಪಂಚರ ಪೂರ್ಣ ಹೆಸರು",
      "age": 0,
      "caste": "ಜಾತಿ",
      "occupation": "ಕಸುಬು / ಉದ್ಯೋಗ",
      "address": "ವಾಸಸ್ಥಳ ವಿಳಾಸ",
      "mobile_number": "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ"
    }},
    {{
      "panch_order": 2,
      "full_name": "ಎರಡನೇ ಪಂಚರ ಪೂರ್ಣ ಹೆಸರು",
      "age": 0,
      "caste": "ಜಾತಿ",
      "occupation": "ಕಸುಬು / ಉದ್ಯೋಗ",
      "address": "ವಾಸಸ್ಥಳ ವಿಳಾಸ",
      "mobile_number": "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ"
    }}
  ],
  "body_paragraph_1": "ನಾವು ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಪಂಚನಾಮೆ ಏನೆಂದರೆ: ಈ ದಿವಸ ದಿನಾಂಕ ... ರಂದು ನಮಗೆ ... ಪೊಲೀಸ್ ಠಾಣೆಯ ... ರವರು ತಮ್ಮ ಸಿಬ್ಬಂದಿಯಾದ ... ಮೂಲಕ ಪಂಚರೆಂದು ಕರೆಸಿದ ಮೇರೆಗೆ ಹಾಜರಾದೆವು. ಇಲ್ಲಿ ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳು ನಮಗೆ ... ಠಾಣೆಯ ಅಪರಾಧ ಸಂಖ್ಯೆ: .../... ಕಲಂ ... ನೇದ್ದರಲ್ಲಿ ಹಾಜರಿದ್ದ ದೂರುದಾರರಾದ ... ಇವರು ತೋರಿಸುವ ಅಪರಾಧ ಸ್ಥಳವನ್ನು ನೋಡಿ ಪಂಚನಾಮೆ ಮಾಡಿಕೊಡಲು ತಿಳಿಸಿದ ಪ್ರಕಾರ ನಾವು ಒಪ್ಪಿ ಸಮಕ್ಷಮ ಹಾಜರುಳಿದೆವು. ಸ್ಥಳದಲ್ಲಿದ್ದ ದೂರುದಾರರಿಗೆ ಘಟನೆಯ ಬಗ್ಗೆ ವಿಚಾರಿಸಲಾಗಿ ಅವರು ಘಟನೆ ನಡೆದ ರೀತಿಯನ್ನು ತಿಳಿಸಿದ್ದು, ಸದರಿಯವರು ತೋರಿಸಿದ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಿದ ವಿವರ ಈ ಕೆಳಗಿನಂತಿದೆ:",
  "body_paragraph_2": "ಸದರಿ ಅಪರಾಧ ಸ್ಥಳ ಇದು ... ಪೊಲೀಸ್ ಠಾಣಾ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಠಾಣೆಯಿಂದ ...ಕ್ಕೆ ಸುಮಾರು ... ಕಿ.ಮೀ ಅಂತರದಲ್ಲಿದ್ದು ... ರಸ್ತೆಯಲ್ಲಿದೆ. ಸದರಿ ರಸ್ತೆಯು ಸುಮಾರು ... ಅಡಿ ಅಗಲದ ಡಾಂಬರು ರಸ್ತೆಯಾಗಿದೆ. ದೂರುದಾರರು ಘಟನೆ ನಡೆದ ನಿಖರ ಸ್ಥಳವನ್ನು ಬೆರಳು ಮಾಡಿ ತೋರಿಸಿದ್ದು, ಸದರಿ ಜಾಗೆಯಲ್ಲಿ ಆರೋಪಿಗಳು ಕೃತ್ಯವೆಸಗಿದ ಸ್ಥಳವಾಗಿರುತ್ತದೆ.\\n\\nಸದರಿ ಅಪರಾಧ ಸ್ಥಳದ ಚತುಸ್ಸೀಮೆಗಳು ಈ ಕೆಳಗಿನಂತಿರುತ್ತವೆ:\\n• ಪೂರ್ವಕ್ಕೆ: ...\\n• ಪಶ್ಚಿಮಕ್ಕೆ: ...\\n• ಉತ್ತರಕ್ಕೆ: ...\\n• ದಕ್ಷಿಣಕ್ಕೆ: ...\\n\\n• ರಸ್ತೆ ಹಾಗೂ ಭೌತಿಕ ಲಕ್ಷಣಗಳು: ...\\n• ಜಿಪಿಎಸ್ ಅಕ್ಷಾಂಶ / ರೇಖಾಂಶ: ...\\n• ಮುದ್ದೇಮಾಲು ಜಪ್ತಿ: ಸದರಿ ಸ್ಥಳದಿಂದ ಯಾವುದೇ ವಸ್ತುಗಳನ್ನು ಜಪ್ತು ಮಾಡಿರುವುದಿಲ್ಲ (Nil Seizure).",
  "concluding_paragraph": "ಸದರಿ ಪಂಚನಾಮೆಯನ್ನು ಸದರಿ ಸ್ಥಳದಲ್ಲೇ ಕುಳಿತು ದಿನಾಂಕ: ... ರಂದು ... ಗಂಟೆಯಿಂದ ... ಗಂಟೆಯವರೆಗೆ ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ ಮುಗಿಸಿ, ಪ್ರಿಂಟ್ ತೆಗೆದು ನಮಗೆ ಓದಿ ಹೇಳಿ ತಿಳಿಸಲಾಯಿತು. ಇದರಲ್ಲಿ ಬರೆದ ವಿವರಗಳು ನಾವು ನೋಡಿದಂತೆ ಮತ್ತು ನಮಗೆ ತಿಳಿದಂತೆ ಸತ್ಯ ಹಾಗೂ ಸರಿಯಾಗಿರುತ್ತವೆ ಎಂದು ದೃಢಪಡಿಸಿ ನಮ್ಮ ಸಹಿಗಳನ್ನು ಹಾಕಿರುತ್ತೇವೆ.",
  "companion_docs": {{
    "notice_title": "-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-",
    "notice_text_p1": "ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, {station} ಪೊಲೀಸ್ ಠಾಣೆಯಲ್ಲಿ ದಾಖಲಾಗಿರುವ ಮೊಕದ್ದಮೆ ಸಂಖ್ಯೆ: {crime_no}/{crime_yr}, ಕಲಂ: {sections} ರ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ, ಫಿರ್ಯಾದಿದಾರರಾದ ಶ್ರೀ/ಶ್ರೀಮತಿ {complainant} ರವರ ಮನೆಯಲ್ಲಿ ನಡೆದ ಘಟನೆಯ ಸ್ಥಳ ತನಿಖೆ ಹಾಗೂ ಸ್ಥಳ ಮಹಜರು (Spot Panchanama) ಕಾರ್ಯವನ್ನು ಕೈಗೊಳ್ಳಬೇಕಾಗಿರುತ್ತದೆ. ಸದರಿ ಘಟನಾ ಸ್ಥಳದ ಪರಿಶೀಲನೆ ನಡೆಸಿ, ಚತುಸ್ಸೀಮೆಯನ್ನು ಗುರುತಿಸಿ ಮಹಜರು ವರದಿಯನ್ನು ಸಿದ್ಧಪಡಿಸಲು ಸ್ಥಳೀಯ ಹಾಗೂ ಗಣ್ಯ ವ್ಯಕ್ತಿಗಳಾದ ನಿಮ್ಮ ಉಪಸ್ಥಿತಿಯು ಅತ್ಯಗತ್ಯವಾಗಿರುತ್ತದೆ. ಆದ್ದರಿಂದ, ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS), 2023 ರ ಕಲಂ 179 ರ ಅಡಿಯಲ್ಲಿ ನಿಮಗೆ ಈ ನೋಟಿಸ್ ನೀಡಲಾಗುತ್ತಿದ್ದು, ನೀವು ನಿಗದಿತ ದಿನಾಂಕದಂದು ಘಟನಾ ಸ್ಥಳದಲ್ಲಿ ಹಾಜರಿದ್ದು ಪಂಚರಾಗಿ ಸಹಕರಿಸಬೇಕಾಗಿ ಕೋರಲಾಗಿದೆ.",
    "notice_text_p2": "ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, {station} ಪೊಲೀಸ್ ಠಾಣೆಯಲ್ಲಿ ದಾಖಲಾಗಿರುವ ಮೊಕದ್ದಮೆ ಸಂಖ್ಯೆ: {crime_no}/{crime_yr}, ಕಲಂ: {sections} ರ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ...",
    "consent_title": "ಒಪ್ಪಿಗೆ ಪತ್ರ",
    "to_designation": "ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್",
    "consent_text_p1": "        ನಾನು [ಪಂಚ 1 ರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ಉದ್ಯೋಗ: [ಉದ್ಯೋಗ], ವಾಸ: [ವಿಳಾಸ] ಆದ ನಾನು ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: {station} ಪೊಲೀಸ್ ಠಾಣೆಯ ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರಾದ (PSI) {off_name} ರವರು ನನಗೆ ನೀಡಿದ ನೋಟಿಸ್ ಸಂಖ್ಯೆ: ಕ್ರೈಂ ನಂ. {crime_no}/{crime_yr} ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ, ಫಿರ್ಯಾದಿ {complainant} ರವರ ಪ್ರಕರಣದ ಸ್ಥಳ ಮಹಜರು ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿ ಪಂಚಾಯ್ತುದಾರನಾಗಿ ಭಾಗವಹಿಸಲು ನನ್ನ ಸಂಪೂರ್ಣ ಒಪ್ಪಿಗೆ ಇರುತ್ತದೆ. ತನಿಖಾಧಿಕಾರಿಗಳು ನಡೆಸುವ ಸ್ಥಳ ಪರಿಶೀಲನೆ, ಚತುಸ್ಸೀಮೆ ಗುರುತಿಸುವಿಕೆ ಹಾಗೂ ಮಹಜರು ಪ್ರಕ್ರಿಯೆಯನ್ನು ಪ್ರತ್ಯಕ್ಷವಾಗಿ ವೀಕ್ಷಿಸಿ, ಕಾನೂನುಬದ್ಧವಾಗಿ ಪಂಚನಾಮೆಗೆ ಸಹಿ ಮಾಡಲು ಒಪ್ಪಿರುತ್ತೇನೆ. ಮುಂದಿನ ದಿನಗಳಲ್ಲಿ ಈ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ ಮಾನ್ಯ ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಕರೆಯಿಸಿದಲ್ಲಿ ಹಾಜರಾಗಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ ಎಂದು ಬರೆದುಕೊಟ್ಟ ಒಪ್ಪಿಗೆ ಪತ್ರ.",
    "consent_text_p2": "        ನಾನು [ಪಂಚ 2 ರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ಉದ್ಯೋಗ: [ಉದ್ಯೋಗ], ವಾಸ: [ವಿಳಾಸ] ಆದ ನಾನು ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: ... ಮುಂದಿನ ದಿನಗಳಲ್ಲಿ ಈ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ ಮಾನ್ಯ ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಕರೆಯಿಸಿದಲ್ಲಿ ಹಾಜರಾಗಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ ಎಂದು ಬರೆದುಕೊಟ್ಟ ಒಪ್ಪಿಗೆ ಪತ್ರ.",
    "notice_date": "DD-MM-YYYY",
    "consent_date": "DD-MM-YYYY",
    "place": "{station}"
  }}
}}
Return ONLY valid JSON containing all the type-specific keys and general keys above."""

    return prompt, canonical_type, type_title_kn


# ═══════════════════════════════════════════════════════════════════════════════
# 3.5 FALLBACK COMPANION DOCS GENERATOR (HIGH-FIDELITY VTU PRECEDENTS)
# ═══════════════════════════════════════════════════════════════════════════════

def generate_fallback_companion_docs(
    fir_metadata: dict,
    complaint_letter: str = "",
    panchas: list = None,
    panchanama_type: str = "spot_panchanama",
    officer_details: dict = None
) -> dict:
    """
    Generates authentic VTU-compliant Kannada sentences for Police Notice (Sec 179 BNSS)
    and Panch Consent Letter (KSP Form 29 / Sec 190(2) BNSS).
    Serves as an instant reliable fallback if AI is offline or returns incomplete companion keys.
    """
    fir = fir_metadata or {}
    ps = fir.get("police_station") or fir.get("police_station_name") or fir.get("station") or "ಪೊಲೀಸ್ ಠಾಣೆ"
    c_no = fir.get("crime_number") or fir.get("crime_no") or "00"
    c_yr = fir.get("crime_year") or datetime.now().year
    crime_str = f"{c_no}/{c_yr}"
    sec = fir.get("sections_of_law") or fir.get("act_and_section") or "ವಿವಿಧ ಕಲಂಗಳು"
    comp_name = fir.get("complainant_name") or "ಫಿರ್ಯಾದಿದಾರರು"
    comp_age = fir.get("complainant_age") or ""
    comp_age_str = f"ವಯಸ್ಸು: {comp_age} ವರ್ಷ, " if comp_age else ""
    comp_addr = fir.get("complainant_address") or ""
    insp_date = fir.get("inspection_date") or datetime.now().strftime("%d-%m-%Y")

    p_list = panchas or []
    if isinstance(p_list, dict):
        p1 = p_list.get("panch_1") or p_list.get("1") or p_list.get(0) or p_list.get("0") or {}
        p2 = p_list.get("panch_2") or p_list.get("2") or p_list.get(1) or p_list.get("1") or {}
    elif isinstance(p_list, list):
        p1 = p_list[0] if len(p_list) > 0 and isinstance(p_list[0], dict) else {}
        p2 = p_list[1] if len(p_list) > 1 and isinstance(p_list[1], dict) else {}
    else:
        p1, p2 = {}, {}

    p1_name = p1.get("full_name") or p1.get("name") or "ಮೊದಲನೇ ಪಂಚರು"
    p1_age = p1.get("age") or "35"
    p1_caste = p1.get("caste") or "ಹಿಂದೂ"
    p1_occ = p1.get("occupation") or "ವ್ಯಾಪಾರ"
    p1_addr = p1.get("address") or "ಬೆಳಗಾವಿ"
    p1_mob = p1.get("mobile_number") or ""

    p2_name = p2.get("full_name") or p2.get("name") or "ಎರಡನೇ ಪಂಚರು"
    p2_age = p2.get("age") or "38"
    p2_caste = p2.get("caste") or "ಹಿಂದೂ"
    p2_occ = p2.get("occupation") or "ಕೃಷಿ"
    p2_addr = p2.get("address") or "ಬೆಳಗಾವಿ"
    p2_mob = p2.get("mobile_number") or ""

    # Type-specific action and consent phrasing for ALL Panchanama types
    ptype = (panchanama_type or "spot_panchanama").lower()
    if "vehicle" in ptype or "seizure" in ptype:
        act_phrase = f"ಪ್ರಕರಣದಲ್ಲಿ ಅಪರಾಧ ಕೃತ್ಯಕ್ಕೆ ಬಳಸಲಾದ / ಕಳ್ಳತನವಾದ ವಾಹನವನ್ನು (ನೋಂದಣಿ ಸಂಖ್ಯೆ, ಎಂಜಿನ್ ನಂ, ಚಾಸಿಸ್ ನಂ, ಬಣ್ಣ, ಮಾದರಿ) ಸ್ಥಳದಲ್ಲಿ ತಪಾಸಣೆ ನಡೆಸಿ, ವಾಹನದ ಬಿಡಿಭಾಗಗಳ ಸ್ಥಿತಿಗತಿ ಹಾಗೂ ಮೌಲ್ಯವನ್ನು ದಾಖಲಿಸಿ ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆಯನ್ನು ಮಾಡಲು"
        consent_act = f"ಭಾಗಿಯಾದ ವಾಹನವನ್ನು ಖುದ್ದಾಗಿ ಪರಿಶೀಲಿಸಿ, ತಪಾಸಣೆ ನಡೆಸಿ ಸವಿಸ್ತಾರ ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ ಬರೆಸಿಕೊಡಲು"
    elif "weapon" in ptype or "recovery" in ptype:
        act_phrase = f"ಆರೋಪಿತನು ನೀಡಿದ ಸ್ವಯಂಪ್ರೇರಿತ ಹೇಳಿಕೆಯಂತೆ (Sec 23 BSA / Sec 27 Evidence Act) ಅಪರಾಧ ಕೃತ್ಯಕ್ಕೆ ಬಳಸಿದ ಮಾರಕಾಸ್ತ್ರ / ಕಳ್ಳತನವಾದ ಮುದ್ದೇಮಾಲನ್ನು ಬಚ್ಚಿಟ್ಟ ಸ್ಥಳದಿಂದ ಹಾಜರುಪಡಿಸುವ ಜಪ್ತಿ ಪಂಚನಾಮೆಯನ್ನು ಮಾಡಲು"
        consent_act = f"ಆರೋಪಿತನು ತೋರಿಸಿದ ಸ್ಥಳಕ್ಕೆ ತೆರಳಿ ಮುದ್ದೇಮಾಲು / ಆಯುಧ ವಶಪಡಿಸಿಕೊಳ್ಳುವ ಜಪ್ತಿ ಪಂಚನಾಮೆಯನ್ನು ಬರೆಸಿಕೊಡಲು"
    elif "search" in ptype or "raid" in ptype or "gambling" in ptype or "liquor" in ptype:
        act_phrase = f"ಅಕ್ರಮ ಚಟುವಟಿಕೆ / ಜೂಜಾಟ / ಅಕ್ರಮ ಮದ್ಯ ಮಾರಾಟದ ಸ್ಥಳದ ಮೇಲೆ ದಿಢೀರ್ ಶೋಧನಾ ಹಾಗೂ ದಾಳಿ ನಡೆಸಿ, ನಗದು ಹಣ ಹಾಗೂ ಸಾಮಗ್ರಿಗಳನ್ನು ವಶಪಡಿಸಿಕೊಳ್ಳುವ ರೇಡ್ ಪಂಚನಾಮೆಯನ್ನು ಮಾಡಲು (Sec 103/185 BNSS)"
        consent_act = f"ಪೊಲೀಸರು ನಡೆಸಿದ ದಿಢೀರ್ ದಾಳಿ, ಸ್ಥಳದಲ್ಲಿದ್ದ ವ್ಯಕ್ತಿಗಳ ಶೋಧನೆ ಹಾಗೂ ಸಾಮಗ್ರಿಗಳ ಜಪ್ತಿ ಪ್ರಕ್ರಿಯೆಯನ್ನು ಖುದ್ದಾಗಿ ವೀಕ್ಷಿಸಿ ಪಂಚನಾಮೆ ಬರೆಸಿಕೊಡಲು"
    elif "ndps" in ptype or "narcotic" in ptype or "ganja" in ptype:
        act_phrase = f"ಎನ್‌ಡಿಪಿಎಸ್ ಕಾಯ್ದೆಯನ್ವಯ (Sec 50 NDPS Act) ಅನುಮಾನಾಸ್ಪದ ವ್ಯಕ್ತಿಯ ಶೋಧನೆ ನಡೆಸಿ, ವಶಪಡಿಸಿಕೊಂಡ ಮಾದಕ ವಸ್ತು (ಗಾಂಜಾ), ತೂಕ ತಪಾಸಣೆ, ಪರೀಕ್ಷಾ ಕಿಟ್ ಬಳಕೆ, ಮಾದರಿ ಪ್ಯಾಕೆಟ್‌ಗಳ ಬೇರ್ಪಡಿಸುವಿಕೆ ಹಾಗೂ ಸೀಲಿಂಗ್ ಪ್ರಕ್ರಿಯೆಯ ಜಪ್ತಿ ಪಂಚನಾಮೆಯನ್ನು ಮಾಡಲು"
        consent_act = f"ಎನ್‌ಡಿಪಿಎಸ್ ಕಾಯ್ದೆಯ ಅನ್ವಯ ನಡೆದ ಶೋಧನೆ, ಗಾಂಜಾ ತೂಕ ಮತ್ತು ಸೀಲಿಂಗ್ ಪ್ರಕ್ರಿಯೆಯನ್ನು ಪ್ರತ್ಯಕ್ಷವಾಗಿ ವೀಕ್ಷಿಸಿ ಜಪ್ತಿ ಪಂಚನಾಮೆ ಬರೆಸಿಕೊಡಲು"
    elif "digital" in ptype or "mobile" in ptype or "cyber" in ptype:
        act_phrase = f"ಅಪರಾಧ ಕೃತ್ಯಕ್ಕೆ ಬಳಸಲಾದ ಮೊಬೈಲ್ ಹ್ಯಾಂಡ್‌ಸೆಟ್, ಸಿಮ್ ಕಾರ್ಡ್ (IMEI ಸಂಖ್ಯೆ, ಮಾದರಿ) ತಪಾಸಿಸಿ, ಫ್ಯಾರಡೆ ಬ್ಯಾಗ್‌ನಲ್ಲಿ ಸೀಲ್ ಮಾಡಿ ಹ್ಯಾಷ್ ವ್ಯಾಲ್ಯೂ (Hash Value) ಪಡೆಯುವ ಡಿಜಿಟಲ್ ಜಪ್ತಿ ಪಂಚನಾಮೆಯನ್ನು ಮಾಡಲು (Sec 94 BNSS)"
        consent_act = f"ಡಿಜಿಟಲ್ ಸಾಧನ ಹಾಗೂ ಮೊಬೈಲ್ ಫೋನ್ ಪರಿಶೀಲಿಸಿ, ಹ್ಯಾಷ್ ವ್ಯಾಲ್ಯೂ ದಾಖಲಿಸಿ ಸವಿಸ್ತಾರ ಜಪ್ತಿ ಪಂಚನಾಮೆ ಬರೆಸಿಕೊಡಲು"
    elif "release" in ptype or "supurdnama" in ptype:
        act_phrase = f"ಘನ ನ್ಯಾಯಾಲಯದ ಆದೇಶದಂತೆ ಜಪ್ತು ಮಾಡಿದ ಸ್ವತ್ತನ್ನು ಮೂಲ ಮಾಲೀಕರಿಗೆ ಷರತ್ತುಬದ್ಧ ಸುಪರ್ದಿಗೆ ಒಪ್ಪಿಸುವ ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಮಹಜರು ಪಂಚನಾಮೆಯನ್ನು ಮಾಡಲು (Sec 497/503 BNSS)"
        consent_act = f"ನ್ಯಾಯಾಲಯದ ಆದೇಶದಂತೆ ಮಾಲೀಕರಿಗೆ ಸ್ವತ್ತು ಹಸ್ತಾಂತರಿಸಿದ ಪ್ರಕ್ರಿಯೆಗೆ ಪಂಚ ಸಾಕ್ಷಿಯಾಗಿ ದೃಢೀಕರಿಸಿ ಪಂಚನಾಮೆ ಬರೆಸಿಕೊಡಲು"
    else:
        act_phrase = f"ಫಿರ್ಯಾದಿದಾರರಾದ {comp_name} ರವರು ತೋರಿಸುವ ಅಪರಾಧ ಸ್ಥಳದ (ಮನೆ/ಅಂಗಡಿ/ರಸ್ತೆ) ನಾಲ್ಕೂ ದಿಕ್ಕುಗಳ ಚಕ್‌ಬಂದಿ ಹಾಗೂ ಭೌತಿಕ ಲಕ್ಷಣಗಳನ್ನು ಕೂಲಂಕಷವಾಗಿ ಪರಿಶೀಲಿಸಿ ಸ್ಥಳ ಮಹಜರು ಪಂಚನಾಮೆಯನ್ನು ಮಾಡಲು"
        consent_act = f"ಫಿರ್ಯಾದಿದಾರರಾದ {comp_name} ರವರು ತೋರಿಸುವ ಅಪರಾಧ ಸ್ಥಳವನ್ನು ಖುದ್ದಾಗಿ ನೋಡಿ, ಸ್ಥಳದ ಸ್ಥಿತಿಗತಿಯ ಬಗ್ಗೆ ಸವಿಸ್ತಾರ ಸ್ಥಳ ಪಂಚನಾಮೆ ಬರೆಸಿಕೊಡಲು"

    notice_p1 = (
        f"ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ದಿನಾಂಕ: {insp_date} ರಂದು {comp_name} {comp_age_str}{comp_addr} "
        f"ಇವರು ಠಾಣೆಗೆ ಹಾಜರಾಗಿ ನೀಡಿದ ದೂರಿನ ಮೇರೆಗೆ {ps} ಅಪರಾಧ ಸಂಖ್ಯೆ: {crime_str}, ಕಲಂ: {sec} ರಡಿಯಲ್ಲಿ ಪ್ರಕರಣ ದಾಖಲಾಗಿ ತನಿಖೆಯಲ್ಲಿದೆ. "
        f"ಈ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ {act_phrase} ಸ್ಥಳೀಯ ಹಾಗೂ ಗಣ್ಯ ವ್ಯಕ್ತಿಗಳಾದ ನಿಮ್ಮ ಉಪಸ್ಥಿತಿಯು ಅತ್ಯಗತ್ಯವಾಗಿರುತ್ತದೆ. "
        f"ಆದ್ದರಿಂದ, ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS), 2023 ರ ಕಲಂ 179 ರ ಅಡಿಯಲ್ಲಿ ನಿಮಗೆ ಈ ನೋಟಿಸ್ ನೀಡಲಾಗುತ್ತಿದ್ದು, "
        f"ನೀವು ದಿನಾಂಕ: {insp_date} ರಂದು ಸದರಿ ಘಟನಾ ಸ್ಥಳದಲ್ಲಿ ಹಾಜರಿದ್ದು ಪಂಚರಾಗಿ ಪರಿಶೀಲಿಸಿ ಸಹಕರಿಸಬೇಕಾಗಿ ಕೋರಲಾಗಿದೆ."
    )

    notice_p2 = (
        f"ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ದಿನಾಂಕ: {insp_date} ರಂದು {comp_name} {comp_age_str}{comp_addr} "
        f"ಇವರು ಠಾಣೆಗೆ ಹಾಜರಾಗಿ ನೀಡಿದ ದೂರಿನ ಮೇರೆಗೆ {ps} ಅಪರಾಧ ಸಂಖ್ಯೆ: {crime_str}, ಕಲಂ: {sec} ರಡಿಯಲ್ಲಿ ಪ್ರಕರಣ ದಾಖಲಾಗಿ ತನಿಖೆಯಲ್ಲಿದೆ. "
        f"ಈ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ {act_phrase} ಸ್ಥಳೀಯ ಹಾಗೂ ಗಣ್ಯ ವ್ಯಕ್ತಿಗಳಾದ ನಿಮ್ಮ ಉಪಸ್ಥಿತಿಯು ಅತ್ಯಗತ್ಯವಾಗಿರುತ್ತದೆ. "
        f"ಆದ್ದರಿಂದ, ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS), 2023 ರ ಕಲಂ 179 ರ ಅಡಿಯಲ್ಲಿ ನಿಮಗೆ ಈ ನೋಟಿಸ್ ನೀಡಲಾಗುತ್ತಿದ್ದು, "
        f"ನೀವು ದಿನಾಂಕ: {insp_date} ರಂದು ಸದರಿ ಘಟನಾ ಸ್ಥಳದಲ್ಲಿ ಹಾಜರಿದ್ದು ಪಂಚರಾಗಿ ಪರಿಶೀಲಿಸಿ ಸಹಕರಿಸಬೇಕಾಗಿ ಕೋರಲಾಗಿದೆ."
    )

    io_name = (officer_details or {}).get("name") or "ನಿರಂಜನ್"
    io_desig = (officer_details or {}).get("designation") or "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"
    io_full_str = f"ಶ್ರೀ {io_name}, {io_desig}" if io_desig else f"ಶ್ರೀ {io_name}"

    mob_str_1 = f", ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: {p1_mob}" if p1_mob else ""
    consent_p1 = (
        f"        ನಾನು {p1_name}, ವಯಸ್ಸು: {p1_age} ವರ್ಷ, ಜಾತಿ: {p1_caste}, ಉದ್ಯೋಗ: {p1_occ}, ವಾಸ: {p1_addr}{mob_str_1} ಆದ ನಾನು "
        f"ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: "
        f"{ps} ಅಪರಾಧ ಸಂಖ್ಯೆ: {crime_str}, ಕಲಂ: {sec} ಪ್ರಕರಣದ ತನಿಖಾಧಿಕಾರಿಗಳಾದ {io_full_str} ರವರು ನೀಡಿದ ನೋಟೀಸನ್ನು ಸ್ವೀಕರಿಸಿದ್ದು, "
        f"ಅದರಂತೆ {consent_act} ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿ ಸ್ವಇಚ್ಛೆಯಿಂದ ಭಾಗವಹಿಸಲು ಒಪ್ಪಿರುತ್ತೇನೆ. ಘಟನಾ ಸ್ಥಳದ ಪರಿಶೀಲನೆ, ಜಪ್ತಿ ಮುದ್ದೇಮಾಲು ಗುರುತಿಸುವಿಕೆ ಹಾಗೂ ಮಹಜರು ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿ ಪಂಚನಾಗಿ ಭಾಗವಹಿಸಿ, ನನ್ನ ಸಮ್ಮುಖದಲ್ಲಿ ಜರುಗುವ ಎಲ್ಲಾ ನಡಾವಳಿಗಳಿಗೆ ಸಾಕ್ಷಿಯಾಗಲು ಸಮ್ಮತಿಸಿರುತ್ತೇನೆ. "
        f"ಮುಂದಿನ ದಿನಗಳಲ್ಲಿ ಈ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ ನ್ಯಾಯಾಲಯವು ನನಗೆ ಸಮನ್ಸ್ ಜಾರಿಗೊಳಿಸಿದಾಗ, ನ್ಯಾಯಾಲಯಕ್ಕೆ ಹಾಜರಾಗಿ ಸಾಕ್ಷಿ ನುಡಿಯಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ. ಒಂದು ವೇಳೆ ತಪ್ಪಿದ್ದಲ್ಲಿ ನ್ಯಾಯಾಲಯದ ಕಾನೂನು ಕ್ರಮಗಳಿಗೆ ಒಳಪಡಲು ಒಪ್ಪಿರುತ್ತೇನೆ."
    )

    mob_str_2 = f", ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: {p2_mob}" if p2_mob else ""
    consent_p2 = (
        f"        ನಾನು {p2_name}, ವಯಸ್ಸು: {p2_age} ವರ್ಷ, ಜಾತಿ: {p2_caste}, ಉದ್ಯೋಗ: {p2_occ}, ವಾಸ: {p2_addr}{mob_str_2} ಆದ ನಾನು "
        f"ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: "
        f"{ps} ಅಪರಾಧ ಸಂಖ್ಯೆ: {crime_str}, ಕಲಂ: {sec} ಪ್ರಕರಣದ ತನಿಖಾಧಿಕಾರಿಗಳಾದ {io_full_str} ರವರು ನೀಡಿದ ನೋಟೀಸನ್ನು ಸ್ವೀಕರಿಸಿದ್ದು, "
        f"ಅದರಂತೆ {consent_act} ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿ ಸ್ವಇಚ್ಛೆಯಿಂದ ಭಾಗವಹಿಸಲು ಒಪ್ಪಿರುತ್ತೇನೆ. ಘಟನಾ ಸ್ಥಳದ ಪರಿಶೀಲನೆ, ಜಪ್ತಿ ಮುದ್ದೇಮಾಲು ಗುರುತಿಸುವಿಕೆ ಹಾಗೂ ಮಹಜರು ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿ ಪಂಚನಾಗಿ ಭಾಗವಹಿಸಿ, ನನ್ನ ಸಮ್ಮುಖದಲ್ಲಿ ಜರುಗುವ ಎಲ್ಲಾ ನಡಾವಳಿಗಳಿಗೆ ಸಾಕ್ಷಿಯಾಗಲು ಸಮ್ಮತಿಸಿರುತ್ತೇನೆ. "
        f"ಮುಂದಿನ ದಿನಗಳಲ್ಲಿ ಈ ಪ್ರಕರಣಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ ನ್ಯಾಯಾಲಯವು ನನಗೆ ಸಮನ್ಸ್ ಜಾರಿಗೊಳಿಸಿದಾಗ, ನ್ಯಾಯಾಲಯಕ್ಕೆ ಹಾಜರಾಗಿ ಸಾಕ್ಷಿ ನುಡಿಯಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ. ಒಂದು ವೇಳೆ ತಪ್ಪಿದ್ದಲ್ಲಿ ನ್ಯಾಯಾಲಯದ ಕಾನೂನು ಕ್ರಮಗಳಿಗೆ ಒಳಪಡಲು ಒಪ್ಪಿರುತ್ತೇನೆ."
    )

    return {
        "notice_title": "-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-",
        "notice_text_p1": notice_p1,
        "notice_text_p2": notice_p2,
        "consent_title": "ಒಪ್ಪಿಗೆ ಪತ್ರ",
        "to_designation": "ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್",
        "consent_text_p1": consent_p1,
        "consent_text_p2": consent_p2,
        "notice_date": insp_date,
        "consent_date": insp_date,
        "place": ps
    }


def get_companion_docs_prompt(
    fir_metadata: dict,
    panchas: list,
    panchanama_type: str = "spot_panchanama",
    complaint_letter: str = "",
    transcript_text: str = "",
    officer_details: dict = None
) -> str:
    """
    Constructs a comprehensive, case-specific prompt for AI to synthesize authentic
    Karnataka Police legal Kannada prose for Section 179 BNSS Notice and KSP Form 29 Oppige Patra,
    specifically customized for ANY Panchanama type (Spot, Vehicle Seizure, Weapon Recovery, Raid, NDPS, Digital, Release).
    """
    fir = fir_metadata or {}
    ps = fir.get("police_station") or fir.get("police_station_name") or fir.get("station") or "ಪೊಲೀಸ್ ಠಾಣೆ"
    c_no = fir.get("crime_number") or fir.get("crime_no") or "00"
    c_yr = fir.get("crime_year") or datetime.now().year
    sec = fir.get("sections_of_law") or fir.get("act_and_section") or "ವಿವಿಧ ಕಲಂಗಳು"
    comp_name = fir.get("complainant_name") or "ಫಿರ್ಯಾದಿದಾರರು"
    father_husband = fir.get("father_husband_name") or ""
    comp_addr = fir.get("complainant_address") or ""
    place_of_occ = fir.get("place_of_occurrence") or ""
    dist_dir = fir.get("distance_direction_from_ps") or ""

    p_list = panchas or []
    p1 = p_list[0] if len(p_list) > 0 and isinstance(p_list[0], dict) else {}
    p2 = p_list[1] if len(p_list) > 1 and isinstance(p_list[1], dict) else {}

    return f"""TASK: Synthesize comprehensive, authentic Karnataka Police legal prose in pure Kannada for:
1. Police Notice to Panchas (ಪಂಚರಿಗೆ ನೀಡಿದ ನೋಟಿಸ್) under Section 179 BNSS, 2023 (formerly Sec 100(4) CrPC) for Panch 1 and Panch 2.
2. Panch Consent Letter (ಒಪ್ಪಿಗೆ ಪತ್ರ / ಮುಚ್ಚಳಿಕೆ ಪತ್ರ) under KSP Form 29 / Section 190(2) BNSS, 2023 (formerly Sec 170 CrPC) for Panch 1 and Panch 2.

CASE PARTICULARS:
- Police Station: {ps}
- Crime Number: {c_no} / {c_yr}
- Sections of Law: {sec}
- Complainant Name: {comp_name}{f', S/o / W/o {father_husband}' if father_husband else ''}
{f"- Complainant Address: {comp_addr}" if comp_addr else ""}
{f"- Crime Scene / Place of Occurrence: {place_of_occ}" if place_of_occ else ""}
{f"- Distance & Direction from PS: {dist_dir}" if dist_dir else ""}
- Panchanama Type: {panchanama_type}
- Officer Details: {json.dumps(officer_details, ensure_ascii=False) if officer_details else "Not Provided"}

PANCH WITNESS #1:
{json.dumps(p1, ensure_ascii=False, indent=2)}

PANCH WITNESS #2:
{json.dumps(p2, ensure_ascii=False, indent=2)}

FULL CITIZEN COMPLAINT PETITION (ದೂರು ಪತ್ರ):
\"\"\"{complaint_letter or "ದೂರು ಪತ್ರ ಲಭ್ಯವಿಲ್ಲ"}\"\"\"

FIELD INVESTIGATION AUDIO TRANSCRIPT (ಘಟನಾ ಸ್ಥಳದ ಲಿಪ್ಯಂತರ):
\"\"\"{transcript_text or "ಲಿಪ್ಯಂತರ ಲಭ್ಯವಿಲ್ಲ"}\"\"\"

PANCHANAMA TYPE INSTRUCTION:
- If 'spot_panchanama': Focus on visiting and inspecting the exact crime scene (house, shop, road), recording the four boundaries (ಚತುಸ್ಸೀಮೆ), and verifying the damage or disturbance.
- If 'seizure_panchanama' (Vehicle Seizure): Focus on inspecting the exact vehicle involved (Make, Model, Registration Number, Chassis/Engine Number, Colour, Value, Condition) and recording seizure.
- If 'weapon' or 'recovery': Focus on the voluntary disclosure statement of the accused (Sec 23 BSA / Sec 27 Evidence Act) leading to recovery of the weapon (knife, rod) or stolen articles.
- If 'search_raid_panchanama': Focus on surprise raid on the illegal spot (gambling den, illegal liquor, matka), personal search, and seizing cash and gaming instruments (Sec 103/185 BNSS).
- If 'ndps': Focus on searching suspect under Sec 50 NDPS Act, weighing contraband (ganja/drugs), using drug detection kit, drawing samples, and sealing with brass seal.
- If 'digital_panchanama': Focus on inspecting smartphone/device, recording IMEI, SIM details, placing in Faraday pouch, and securing digital hash value (Sec 94 BNSS).
- If 'property_release_panchanama': Focus on interim handover of seized property to rightful claimant under court order and surety bond (Sec 497/503 BNSS).

CRITICAL FORMAT RULES (STRICTLY PURE SUBSTANTIVE PARAGRAPHS ONLY):
The system already has predefined official headers, dates, addressee 'ಇವರಿಗೆ,' and signature blocks in the PDF and UI.
Therefore, output STRICTLY ONLY the substantive continuous body paragraph:
1. NOTICE TEXT (notice_text_p1, notice_text_p2):
   - MUST start directly with: "ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ..."
   - Deeply weave the actual complaint facts, specific date, exact place, crime number, sections, and the specific statutory action required from the Panch.
   - DO NOT include station headers, dates, titles, addressee blocks, or subject lines.
2. CONSENT LETTER (consent_text_p1, consent_text_p2):
   - MUST start directly with: "        ನಾನು [ಪಂಚರ ಹೆಸರು], ವಯಸ್ಸು: [ವಯಸ್ಸು] ವರ್ಷ, ಜಾತಿ: [ಜಾತಿ], ಉದ್ಯೋಗ: [ಉದ್ಯೋಗ], ವಾಸ: [ವಿಳಾಸ] ಆದ ನಾನು ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: ..."
   - Weave the officer name and designation who issued the notice, crime number, sections, specific consent to participate in the panchanama process, and undertaking to testify in court.
   - DO NOT include titles, to-address, date, or closing signature blocks.

OUTPUT STRICT JSON ONLY:
{{
  "notice_title": "-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-",
  "notice_text_p1": "ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ...",
  "notice_text_p2": "ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ...",
  "consent_title": "ಒಪ್ಪಿಗೆ ಪತ್ರ",
  "to_designation": "ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್",
  "consent_text_p1": "        ನಾನು ... ಆದ ನಾನು ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: ...",
  "consent_text_p2": "        ನಾನು ... ಆದ ನಾನು ತಮಗೆ ಬರೆದುಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ: ...",
  "notice_date": "{fir.get('inspection_date') or datetime.now().strftime('%d-%m-%Y')}",
  "consent_date": "{fir.get('inspection_date') or datetime.now().strftime('%d-%m-%Y')}",
  "place": "{ps}"
}}
"""



# ═══════════════════════════════════════════════════════════════════════════════
# 4. PROMPT GENERATOR FOR STRUCTURED TRI-INPUT EXTRACTION (COMPATIBILITY)
# ═══════════════════════════════════════════════════════════════════════════════

def get_panchanama_extraction_prompt(
    complaint_letter: str,
    fir_metadata: dict,
    final_edited_transcript: str,
    panchanama_type: str = "spot_panchanama",
    officer_details: dict = None
) -> str:
    """
    Constructs the Gemini 3.5 Flash Tri-Input extraction prompt
    enforcing authentic VTU 2-body paragraph architecture with bold bullet points
    and converting logged-in officer details into authentic Kannada script.
    """
    type_guide = PANCHANAMA_TYPE_PROMPTS.get(panchanama_type, PANCHANAMA_TYPE_PROMPTS.get("spot_panchanama", ""))

    return f"""
{type_guide}

INPUT 1: REGISTERED COMPLAINT PETITION (ದೂರು ಪತ್ರ):
\"\"\"{complaint_letter or "Not Available"}\"\"\"

INPUT 2: FIR REGISTRATION METADATA:
{json.dumps(fir_metadata, ensure_ascii=False, indent=2)}

INPUT 3: FINAL EDITED FIELD AUDIO TRANSCRIPT (ಘಟನಾ ಸ್ಥಳದ ಮೌಖಿಕ ಹೇಳಿಕೆ / ಲಿಪ್ಯಂತರ):
\"\"\"{final_edited_transcript or "Not Available"}\"\"\"

INPUT 4: LOGGED-IN INVESTIGATING OFFICER (IO) DETAILS:
{json.dumps(officer_details, ensure_ascii=False, indent=2) if officer_details else "Not Provided"}

CRITICAL RULE FOR INVESTIGATING OFFICER (IO) TRANSLITERATION & TRANSLATION:
1. You MUST convert/transliterate the logged-in officer's full name into formal police KANNADA SCRIPT for "io_name" (e.g., "NIRANJAN M" -> "ನಿರಂಜನ್ ಎಂ", "Kavitha R" -> "ಕವಿತಾ ಆರ್", "Ramesh Kumar" -> "ರಮೇಶ್ ಕುಮಾರ್").
2. You MUST convert/translate the officer's designation into authentic police Kannada for "io_designation" (e.g., "Police Sub-Inspector" / "PSI" -> "ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)", "Police Inspector" -> "ಪೊಲೀಸ್ ನಿರೀಕ್ಷಕರು (PI)", "Assistant Sub-Inspector" -> "ಸಹಾಯಕ ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (ASI)").
3. Use the officer's Kannada name and designation directly in the scribe opening of "body_paragraph_1": "... [ಠಾಣೆಯ ಹೆಸರು] ಪೊಲೀಸ್ ಠಾಣೆಯ [io_name] [io_designation] ರವರು...".

TASK:
Synthesize the complete legal Panchanama record in JSON matching this exact structure:
{{
  "crime_number": "...",
  "crime_year": 2026,
  "police_station_name": "...",
  "sections_of_law": "...",
  "panchanama_type": "{panchanama_type}",
  "title_kannada": "ಅಪರಾಧ ಸ್ಥಳದ ಪಂಚನಾಮೆ",
  "inspection_date": "DD-MM-YYYY",
  "start_time": "ಗಂಟೆ ನಮೂದಿಸಿ",
  "end_time": "ಗಂಟೆ ನಮೂದಿಸಿ",
  "io_name": "ಅಧಿಕಾರಿಯ ಹೆಸರು (ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ)",
  "io_designation": "ಅಧಿಕಾರಿಯ ಹುದ್ದೆ (ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ)",
  "complainant_name": "...",
  "complainant_age": null,
  "complainant_address": "...",
  "panch_1": {{
    "full_name": "...",
    "father_name": "...",
    "age": null,
    "caste": "...",
    "occupation": "...",
    "address": "...",
    "mobile_number": "..."
  }},
  "panch_2": {{
    "full_name": "...",
    "father_name": "...",
    "age": null,
    "caste": "...",
    "occupation": "...",
    "address": "...",
    "mobile_number": "..."
  }},

  // ── AUTHENTIC 2-BODY PARAGRAPHS (VTU FORMAT - NO TABLES, NO SECTION HEADERS, BOLD BULLETS FOR PARTICULARS) ──
  "body_paragraph_1": "ನಾವು ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಪಂಚನಾಮೆ ಏನೆಂದರೆ: ಈ ದಿವಸ ದಿನಾಂಕ ... ರಂದು ನಮಗೆ ... ಪೊಲೀಸ್ ಠಾಣೆಯ ... ರವರು ತಮ್ಮ ಸಿಬ್ಬಂದಿಯಾದ ... ಮೂಲಕ ಪಂಚರೆಂದು ಕರೆಸಿದ ಮೇರೆಗೆ ಹಾಜರಾದೆವು. ಇಲ್ಲಿ ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳು ನಮಗೆ ... ಠಾಣೆಯ ಅಪರಾಧ ಸಂಖ್ಯೆ: .../... ಕಲಂ ... ನೇದ್ದರಲ್ಲಿ ಹಾಜರಿದ್ದ ದೂರುದಾರರಾದ ... ಇವರು ತೋರಿಸುವ ಅಪರಾಧ ಸ್ಥಳವನ್ನು ನೋಡಿ ಪಂಚನಾಮೆ ಮಾಡಿಕೊಡಲು ತಿಳಿಸಿದ ಪ್ರಕಾರ ನಾವು ಒಪ್ಪಿ ಸಮಕ್ಷಮ ಹಾಜರುಳಿದೆವು. ಸ್ಥಳದಲ್ಲಿದ್ದ ದೂರುದಾರರಿಗೆ ಘಟನೆಯ ಬಗ್ಗೆ ವಿಚಾರಿಸಲಾಗಿ ಅವರು ಘಟನೆ ನಡೆದ ರೀತಿಯನ್ನು ತಿಳಿಸಿದ್ದು, ಸದರಿಯವರು ತೋರಿಸಿದ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಿದ ವಿವರ ಈ ಕೆಳಗಿನಂತಿದೆ:",

  "body_paragraph_2": "ಸದರಿ ಅಪರಾಧ ಸ್ಥಳ ಇದು ... ಪೊಲೀಸ್ ಠಾಣಾ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಠಾಣೆಯಿಂದ ...ಕ್ಕೆ ಸುಮಾರು ... ಕಿ.ಮೀ ಅಂತರದಲ್ಲಿದ್ದು ... ರಸ್ತೆಯಲ್ಲಿದೆ. ಸದರಿ ರಸ್ತೆಯು ಸುಮಾರು ... ಅಡಿ ಅಗಲದ ಡಾಂಬರು ರಸ್ತೆಯಾಗಿದೆ. ದೂರುದಾರರು ಘಟನೆ ನಡೆದ ನಿಖರ ಸ್ಥಳವನ್ನು ಬೆರಳು ಮಾಡಿ ತೋರಿಸಿದ್ದು, ಸದರಿ ಜಾಗೆಯಲ್ಲಿ ಆರೋಪಿಗಳು ಕೃತ್ಯವೆಸಗಿದ ಸ್ಥಳವಾಗಿರುತ್ತದೆ.\\n\\nಸದರಿ ಅಪರಾಧ ಸ್ಥಳದ ಚತುಸ್ಸೀಮೆಗಳು ಈ ಕೆಳಗಿನಂತಿರುತ್ತವೆ:\\n• ಪೂರ್ವಕ್ಕೆ: ...\\n• ಪಶ್ಚಿಮಕ್ಕೆ: ...\\n• ಉತ್ತರಕ್ಕೆ: ...\\n• ದಕ್ಷಿಣಕ್ಕೆ: ...\\n\\n• ರಸ್ತೆ ಹಾಗೂ ಭೌತಿಕ ಲಕ್ಷಣಗಳು: ...\\n• ಜಿಪಿಎಸ್ ಅಕ್ಷಾಂಶ / ರೇಖಾಂಶ: ... (ಲಭ್ಯವಿದ್ದರೆ ಮಾತ್ರ)\\n• ಮುದ್ದೇಮಾಲು ಜಪ್ತಿ: ಸದರಿ ಸ್ಥಳದಿಂದ ಯಾವುದೇ ವಸ್ತುಗಳನ್ನು ಜಪ್ತು ಮಾಡಿರುವುದಿಲ್ಲ (Nil Seizure).",

  "concluding_paragraph": "ಸದರಿ ಪಂಚನಾಮೆಯನ್ನು ಸದರಿ ಸ್ಥಳದಲ್ಲೇ ಕುಳಿತು ದಿನಾಂಕ: ... ರಂದು ... ಗಂಟೆಯಿಂದ ... ಗಂಟೆಯವರೆಗೆ ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ ಮುಗಿಸಿ, ಪ್ರಿಂಟ್ ತೆಗೆದು ನಮಗೆ ಓದಿ ಹೇಳಿ ತಿಳಿಸಲಾಯಿತು. ಇದರಲ್ಲಿ ಬರೆದ ವಿವರಗಳು ನಾವು ನೋಡಿದಂತೆ ಮತ್ತು ನಮಗೆ ತಿಳಿದಂತೆ ಸತ್ಯ ಹಾಗೂ ಸರಿಯಾಗಿರುತ್ತವೆ ಎಂದು ದೃಢಪಡಿಸಿ ನಮ್ಮ ಸಹಿಗಳನ್ನು ಹಾಕಿರುತ್ತೇವೆ.",

  "seizure_status": "nil_seizure",
  "boundaries": {{
    "east": "...",
    "west": "...",
    "north": "...",
    "south": "..."
  }},
  "type_specific_data": {{}}
}}
"""
