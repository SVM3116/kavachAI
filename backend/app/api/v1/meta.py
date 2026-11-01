from fastapi import APIRouter

router = APIRouter(prefix="/api/v1/meta", tags=["Metadata & Lookups"])

KARNATAKA_DISTRICTS = [
    "Bagalkote", "Ballari", "Belagavi", "Bengaluru Urban", "Bengaluru Rural", "Bidar", 
    "Chamarajanagara", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", 
    "Hubballi-Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", 
    "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru", "Udupi", 
    "Uttara Kannada", "Vijayanagara", "Vijayapura", "Yadgir"
]

POLICE_RANKS = [
    { "value": "Constable", "labelKn": "ಪೇದೆ (Constable)", "labelEn": "Constable" },
    { "value": "Head Constable", "labelKn": "ಮುಖ್ಯ ಪೇದೆ (Head Constable)", "labelEn": "Head Constable" },
    { "value": "Assistant Sub-Inspector", "labelKn": "ಎ.ಎಸ್.ಐ (Assistant Sub-Inspector)", "labelEn": "Assistant Sub-Inspector" },
    { "value": "Police Sub-Inspector", "labelKn": "ಪಿ.ಎಸ್.ಐ (Police Sub-Inspector)", "labelEn": "Police Sub-Inspector" }
]

SENIOR_DESIGNATIONS = [
    "Sub-Inspector", "Inspector", "DSP", "SP", "DIG", "IG", "ADG", "DGP", "system_admin", "developer"
]

INCIDENT_NATURES = [
    { "value": "theft", "label": "Theft / Burglary", "labelKn": "ಕಳ್ಳತನ / ಕನ್ನಗಳ್ಳತನ" },
    { "value": "assault", "label": "Assault / Physical Fight", "labelKn": "ಹಲ್ಲೆ / ದೈಹಿಕ ಜಗಳ" },
    { "value": "harassment", "label": "Harassment / Abuse", "labelKn": "ಕಿರುಕುಳ / ನಿಂದನೆ" },
    { "value": "property_dispute", "label": "Property Dispute", "labelKn": "ಆಸ್ತಿ ವಿವಾದ" },
    { "value": "missing_person", "label": "Missing Person", "labelKn": "ಕಾಣೆಯಾದ ವ್ಯಕ್ತಿ" },
    { "value": "cybercrime", "label": "Cybercrime / Financial Fraud", "labelKn": "ಸೈಬರ್ ಅಪರಾಧ / ಹಣಕಾಸು ವಂಚನೆ" },
    { "value": "fraud", "label": "Fraud / Cheating", "labelKn": "ವಂಚನೆ" },
    { "value": "accident", "label": "Road Accident", "labelKn": "ರಸ್ತೆ ಅಪಘಾತ" },
    { "value": "domestic_violence", "label": "Domestic Violence", "labelKn": "ಗೃಹ ಹಿಂಸಾಚಾರ" },
    { "value": "other", "label": "Other Incident", "labelKn": "ಇತರ ಘಟನೆ" }
]

@router.get("/lookup-data")
async def get_lookup_data():
    """Returns central lookup data for districts, officer ranks, senior designations, and incident natures."""
    return {
        "status": "success",
        "districts": KARNATAKA_DISTRICTS,
        "police_ranks": POLICE_RANKS,
        "senior_designations": SENIOR_DESIGNATIONS,
        "incident_natures": INCIDENT_NATURES
    }
