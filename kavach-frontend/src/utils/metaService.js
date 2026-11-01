import axios from 'axios';
import { API_BASE_URL } from '../config';

// Fallback lists in case API fails to connect initially
export const FALLBACK_DISTRICTS = [
  "Bagalkote", "Ballari", "Belagavi", "Bengaluru Urban", "Bengaluru Rural", "Bidar", 
  "Chamarajanagara", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", 
  "Hubballi-Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", 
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

/**
 * Global Multilingual Formatter for Incident Nature / Category
 * Translates DB values (e.g. 'theft', 'accident', 'assault', 'property_damage', 'missing_person', 'fraud', 'other')
 * into clean English or Kannada strings based on active top navbar language.
 */
export const formatIncidentNature = (natureStr, language = 'en') => {
  if (!natureStr) return language === 'kn' ? 'ಇತರ' : 'Other';

  const raw = String(natureStr).trim();
  const cleanVal = raw.toLowerCase().replace(/[\s_-]+/g, '_');

  const translations = {
    'theft': { en: 'Theft / Burglary', kn: 'ಕಳ್ಳತನ' },
    'burglary': { en: 'Burglary', kn: 'ಕನ್ನಗಳ್ಳತನ' },
    'theft_burglary': { en: 'Theft / Burglary', kn: 'ಕಳ್ಳತನ / ಕನ್ನಗಳ್ಳತನ' },
    'assault': { en: 'Assault', kn: 'ಹಲ್ಲೆ' },
    'assault_physical_fight': { en: 'Assault', kn: 'ಹಲ್ಲೆ / ದೈಹಿಕ ಜಗಳ' },
    'harassment': { en: 'Harassment', kn: 'ಕಿರುಕುಳ' },
    'harassment_abuse': { en: 'Harassment', kn: 'ಕಿರುಕುಳ / ನಿಂದನೆ' },
    'property_dispute': { en: 'Property Dispute', kn: 'ಆಸ್ತಿ ವಿವಾದ' },
    'property_damage': { en: 'Property Damage', kn: 'ಆಸ್ತಿ ಹಾನಿ' },
    'property': { en: 'Property', kn: 'ಆಸ್ತಿ' },
    'missing_person': { en: 'Missing Person', kn: 'ಕಾಣೆಯಾದ ವ್ಯಕ್ತಿ' },
    'missing': { en: 'Missing Person', kn: 'ಕಾಣೆಯಾದ ವ್ಯಕ್ತಿ' },
    'cybercrime': { en: 'Cybercrime', kn: 'ಸೈಬರ್ ಅಪರಾಧ' },
    'cybercrime_financial_fraud': { en: 'Cybercrime', kn: 'ಸೈಬರ್ ಅಪರಾಧ / ಹಣಕಾಸು ವಂಚನೆ' },
    'fraud': { en: 'Fraud / Cheating', kn: 'ವಂಚನೆ' },
    'cheating': { en: 'Cheating', kn: 'ವಂಚನೆ' },
    'fraud_cheating': { en: 'Fraud / Cheating', kn: 'ವಂಚನೆ' },
    'accident': { en: 'Road Accident', kn: 'ಅಪಘಾತ' },
    'road_accident': { en: 'Road Accident', kn: 'ರಸ್ತೆ ಅಪಘಾತ' },
    'domestic_violence': { en: 'Domestic Violence', kn: 'ಗೃಹ ಹಿಂಸಾಚಾರ' },
    'other': { en: 'Other', kn: 'ಇತರ' },
    'other_incident': { en: 'Other Incident', kn: 'ಇತರ ಘಟನೆ' }
  };

  if (translations[cleanVal]) {
    return language === 'kn' ? translations[cleanVal].kn : translations[cleanVal].en;
  }

  // Fallback pattern matching
  if (cleanVal.includes('theft') || cleanVal.includes('burgla')) return language === 'kn' ? 'ಕಳ್ಳತನ' : 'Theft';
  if (cleanVal.includes('accident')) return language === 'kn' ? 'ಅಪಘಾತ' : 'Accident';
  if (cleanVal.includes('assault') || cleanVal.includes('fight')) return language === 'kn' ? 'ಹಲ್ಲೆ' : 'Assault';
  if (cleanVal.includes('fraud') || cleanVal.includes('cheat')) return language === 'kn' ? 'ವಂಚನೆ' : 'Fraud';
  if (cleanVal.includes('property')) return language === 'kn' ? 'ಆಸ್ತಿ' : 'Property';
  if (cleanVal.includes('cyber')) return language === 'kn' ? 'ಸೈಬರ್ ಅಪರಾಧ' : 'Cybercrime';
  if (cleanVal.includes('missing')) return language === 'kn' ? 'ಕಾಣೆಯಾದ ವ್ಯಕ್ತಿ' : 'Missing Person';
  if (cleanVal.includes('harass')) return language === 'kn' ? 'ಕಿರುಕುಳ' : 'Harassment';

  return raw;
};

export const DISTRICT_KN_MAP = {
  "Bagalkote": "ಬಾಗಲಕೋಟೆ",
  "Ballari": "ಬಳ್ಳಾರಿ",
  "Belagavi": "ಬೆಳಗಾವಿ",
  "Belagavi City": "ಬೆಳಗಾವಿ ನಗರ",
  "Bengaluru Urban": "ಬೆಂಗಳೂರು ನಗರ",
  "Bengaluru Rural": "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ",
  "Bengaluru City": "ಬೆಂಗಳೂರು ನಗರ",
  "Bidar": "ಬೀದರ್",
  "Chamarajanagara": "ಚಾಮರಾಜನಗರ",
  "Chikkamagaluru": "ಚಿಕ್ಕಮಗಳೂರು",
  "Chitradurga": "ಚಿತ್ರದುರ್ಗ",
  "Dakshina Kannada": "ದಕ್ಷಿಣ ಕನ್ನಡ",
  "Davanagere": "ದಾವಣಗೆರೆ",
  "Hubballi-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
  "Hubbali-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
  "Dharwad": "ಧಾರವಾಡ",
  "Gadag": "ಗದಗ",
  "Hassan": "ಹಾಸನ",
  "Haveri": "ಹಾವೇರಿ",
  "Kalaburagi": "ಕಲಬುರಗಿ",
  "Kodagu": "ಕೊಡಗು",
  "Kolar": "ಕೋಲಾರ",
  "Koppal": "ಕೊಪ್ಪಳ",
  "Mandya": "ಮಂಡ್ಯ",
  "Mysuru": "ಮೈಸೂರು",
  "Mysuru City": "ಮೈಸೂರು ನಗರ",
  "Raichur": "ರಾಯಚೂರು",
  "Ramanagara": "ರಾಮನಗರ",
  "Shivamogga": "ಶಿವಮೊಗ್ಗ",
  "Tumakuru": "ತುಮಕೂರು",
  "Udupi": "ಉಡುಪಿ",
  "Uttara Kannada": "ಉತ್ತರ ಕನ್ನಡ",
  "Vijayanagara": "ವಿಜಯನಗರ",
  "Vijayapura": "ವಿಜಯಪುರ",
  "Yadgir": "ಯಾದಗಿರಿ"
};

export const resolveDistrictKn = (dist) => {
  if (!dist) return '';
  const trimmed = String(dist).trim();
  return DISTRICT_KN_MAP[trimmed] || trimmed;
};
