import axios from 'axios';
import { API_BASE_URL } from '../config';

// Fallback lists in case API fails to connect initially
export const FALLBACK_DISTRICTS = [
  "Bagalkote", "Ballari", "Belagavi", "Bengaluru Urban", "Bengaluru Rural", "Bidar", 
  "Chamarajanagara", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", 
  "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", 
  "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru", "Udupi", 
  "Uttara Kannada", "Vijayanagara", "Vijayapura", "Yadgir"
];

export const FALLBACK_POLICE_RANKS = [
  { value: 'Constable', labelKn: 'ಪೇದೆ (Constable)', labelEn: 'Constable' },
  { value: 'Head Constable', labelKn: 'ಮುಖ್ಯ ಪೇದೆ (Head Constable)', labelEn: 'Head Constable' },
  { value: 'Assistant Sub-Inspector', labelKn: 'ಎ.ಎಸ್.ಐ (Assistant Sub-Inspector)', labelEn: 'Assistant Sub-Inspector' },
  { value: 'Police Sub-Inspector', labelKn: 'ಪಿ.ಎಸ್.ಐ (Police Sub-Inspector)', labelEn: 'Police Sub-Inspector' }
];

export const FALLBACK_SENIOR_DESIGNATIONS = [
  'Sub-Inspector', 'Inspector', 'DSP', 'SP', 'DIG', 'IG', 'ADG', 'DGP', 'system_admin', 'developer'
];

export const FALLBACK_INCIDENT_NATURES = [
  { value: "theft", label: "Theft / Burglary", labelKn: "ಕಳ್ಳತನ / ಕನ್ನಗಳ್ಳತನ" },
  { value: "assault", label: "Assault / Physical Fight", labelKn: "ಹಲ್ಲೆ / ದೈಹಿಕ ಜಗಳ" },
  { value: "harassment", label: "Harassment / Abuse", labelKn: "ಕಿರುಕುಳ / ನಿಂದನೆ" },
  { value: "property_dispute", label: "Property Dispute", labelKn: "ಆಸ್ತಿ ವಿವಾದ" },
  { value: "missing_person", label: "Missing Person", labelKn: "ಕಾಣೆಯಾದ ವ್ಯಕ್ತಿ" },
  { value: "cybercrime", label: "Cybercrime / Financial Fraud", labelKn: "ಸೈಬರ್ ಅಪರಾಧ / ಹಣಕಾಸು ವಂಚನೆ" },
  { value: "fraud", label: "Fraud / Cheating", labelKn: "ವಂಚನೆ" },
  { value: "accident", label: "Road Accident", labelKn: "ರಸ್ತೆ ಅಪಘಾತ" },
  { value: "domestic_violence", label: "Domestic Violence", labelKn: "ಗೃಹ ಹಿಂಸಾಚಾರ" },
  { value: "other", label: "Other Incident", labelKn: "ಇತರ ಘಟನೆ" }
];

let cachedMeta = null;

export const fetchMetaLookup = async () => {
  if (cachedMeta) return cachedMeta;
  try {
    const res = await axios.get(`${API_BASE_URL}/api/v1/meta/lookup-data`);
    if (res.data && res.data.status === 'success') {
      cachedMeta = {
        districts: res.data.districts || FALLBACK_DISTRICTS,
        policeRanks: res.data.police_ranks || FALLBACK_POLICE_RANKS,
        seniorDesignations: res.data.senior_designations || FALLBACK_SENIOR_DESIGNATIONS,
        incidentNatures: res.data.incident_natures || FALLBACK_INCIDENT_NATURES
      };
      return cachedMeta;
    }
  } catch (err) {
    console.warn("Could not fetch metadata lookup from API, using fallback defaults.", err);
  }
  return {
    districts: FALLBACK_DISTRICTS,
    policeRanks: FALLBACK_POLICE_RANKS,
    seniorDesignations: FALLBACK_SENIOR_DESIGNATIONS,
    incidentNatures: FALLBACK_INCIDENT_NATURES
  };
};
