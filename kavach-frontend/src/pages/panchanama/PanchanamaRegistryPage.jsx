import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  MapPin, Search, Plus, FileText, Printer, Eye, Trash2,
  Calendar, Clock, User, Shield, CheckCircle, AlertCircle,
  Car, Package, Smartphone, Key, X, Play,
  FolderLock, ArrowLeft, ExternalLink, ShieldCheck,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  ChevronDown, FolderCheck, Building, Users,
  Maximize2, Camera, Compass, Mic, Video
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { API_BASE_URL } from '../../config';
import { PoliceModal } from '../../components/common/PoliceModal';
import { CustomSelect } from '../../components/common/CustomSelect';
import { fmtIST, fmtISTDate } from '../../utils/istTime';
import { resolveAuthenticatedMediaUrl, openAuthenticatedPdf } from '../../utils/audioUtils';
import { ResponsiveDataTable } from '../../components/common/ResponsiveDataTable';

// ─── Statutory Panchanama Types Configuration (BNSS / BSA Canonical) ──────────
const PANCHANAMA_TYPE_CONFIG = {
  spot_panchanama: {
    labelKn: 'ಸ್ಥಳ ಪಂಚನಾಮೆ',
    labelEn: 'Spot Panchanama',
    section: 'Sec 176 BNSS',
    color: '#2563eb',
    bg: 'rgba(37, 99, 235, 0.08)',
    border: 'rgba(37, 99, 235, 0.25)',
    icon: MapPin
  },
  seizure_panchanama: {
    labelKn: 'ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ',
    labelEn: 'Vehicle Seizure',
    section: 'Sec 105 BNSS',
    color: '#059669',
    bg: 'rgba(5, 150, 105, 0.08)',
    border: 'rgba(5, 150, 105, 0.25)',
    icon: Car
  },
  search_raid_panchanama: {
    labelKn: 'ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ',
    labelEn: 'Search & Recovery',
    section: 'Sec 103/185 BNSS',
    color: '#d97706',
    bg: 'rgba(217, 119, 6, 0.08)',
    border: 'rgba(217, 119, 6, 0.25)',
    icon: Package
  },
  digital_panchanama: {
    labelKn: 'ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ',
    labelEn: 'Digital Evidence',
    section: 'Sec 63 BSA',
    color: '#7c3aed',
    bg: 'rgba(124, 58, 237, 0.08)',
    border: 'rgba(124, 58, 237, 0.25)',
    icon: Smartphone
  },
  property_release_panchanama: {
    labelKn: 'ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ',
    labelEn: 'Property Release',
    section: 'Sec 497/503 BNSS',
    color: '#0891b2',
    bg: 'rgba(8, 145, 178, 0.08)',
    border: 'rgba(8, 145, 178, 0.25)',
    icon: Key
  }
};

const isSenior = (user) => {
  if (!user) return false;
  const role = (user.role || '').toLowerCase();
  const desig = (user.designation || '').toLowerCase();
  if (['admin', 'developer', 'system_admin', 'station_officer'].includes(role)) return true;
  const seniorTitles = ['sub-inspector', 'sub inspector', 'psi', 'inspector', 'circle inspector', 'pi', 'dsp', 'sp', 'sho'];
  return seniorTitles.some(t => desig.includes(t) || role.includes(t));
};

// ─── Utility: Clean Complainant Parser (Extracts Name & Key Meta from Raw FIR Strings) ──
const parseComplainant = (raw) => {
  if (!raw || !raw.trim()) {
    return { name: '—', sub: '', full: '' };
  }
  const str = raw.trim();
  const parts = str.split(',').map(s => s.trim()).filter(Boolean);
  const name = parts[0] || str;
  const subParts = [];
  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    if (p.includes('ವಯಸ್ಸು') || p.toLowerCase().includes('age') || p.includes('ವರ್ಷ') || p.toLowerCase().includes('yrs')) {
      subParts.push(p);
    } else if (p.includes('ತಂದೆ') || p.includes('ಗಂಡ') || p.toLowerCase().includes('s/o') || p.toLowerCase().includes('w/o') || p.toLowerCase().includes('d/o')) {
      subParts.push(p);
    } else if (p.includes('ವೃತ್ತಿ') || p.toLowerCase().includes('teacher') || p.toLowerCase().includes('occ')) {
      subParts.push(p);
    }
  }
  const sub = subParts.length > 0 ? subParts.slice(0, 2).join(' • ') : (parts[1] || '');
  return { name, sub, full: str };
};

// ─── Utility: Resilient Boundary Extractor (Structured Keys with Text Fallback) ──
const parseBoundariesFromText = (text, existingBoundaries = {}) => {
  const b = {
    east: (existingBoundaries?.east || existingBoundaries?.East || '').trim(),
    west: (existingBoundaries?.west || existingBoundaries?.West || '').trim(),
    north: (existingBoundaries?.north || existingBoundaries?.North || '').trim(),
    south: (existingBoundaries?.south || existingBoundaries?.South || '').trim()
  };

  if (!text || typeof text !== 'string') return b;

  if (!b.east) {
    const m = text.match(/(?:[•\*\-]?)\s*(?:ಪೂರ್ವಕ್ಕೆ|ಪೂರ್ವ|East)\s*[:\-\u2013]\s*([^\n•\*\r]+)/i);
    if (m && m[1].trim()) b.east = m[1].trim();
  }
  if (!b.west) {
    const m = text.match(/(?:[•\*\-]?)\s*(?:ಪಶ್ಚಿಮಕ್ಕೆ|ಪಶ್ಚಿಮ|West)\s*[:\-\u2013]\s*([^\n•\*\r]+)/i);
    if (m && m[1].trim()) b.west = m[1].trim();
  }
  if (!b.north) {
    const m = text.match(/(?:[•\*\-]?)\s*(?:ಉತ್ತರಕ್ಕೆ|ಉತ್ತರ|North)\s*[:\-\u2013]\s*([^\n•\*\r]+)/i);
    if (m && m[1].trim()) b.north = m[1].trim();
  }
  if (!b.south) {
    const m = text.match(/(?:[•\*\-]?)\s*(?:ದಕ್ಷಿಣಕ್ಕೆ|ದಕ್ಷಿಣ|South)\s*[:\-\u2013]\s*([^\n•\*\r]+)/i);
    if (m && m[1].trim()) b.south = m[1].trim();
  }
  return b;
};

// ─── Utility: Scene Forensics, Road Features, GPS & Muddayemal Parser ──────────
const parseSceneForensicsFromText = (text) => {
  if (!text || typeof text !== 'string') return {};
  const res = {};
  const mRoad = text.match(/(?:[•\*\-]?)\s*(?:ರಸ್ತೆ\s*(?:ಮತ್ತು|ಹಾಗೂ)?\s*ಬೆಳಕಿನ\s*ವಿವರ|ರಸ್ತೆ\s*(?:ಮತ್ತು|ಹಾಗೂ)?\s*ಭೌತಿಕ\s*ಲಕ್ಷಣಗಳು?)\s*[:\-\u2013]\s*([^\n•\*\r]+)/i);
  if (mRoad && mRoad[1].trim()) res.roadFeatures = mRoad[1].trim();

  const mGps = text.match(/(?:[•\*\-]?)\s*(?:ಜಿಪಿಎಸ್\s*(?:ಅಕ್ಷಾಂಶ\s*\/\s*ರೇಖಾಂಶ|ನಿರ್ದೇಶಾಂಕ|ಸ್ಥಳ))\s*[:\-\u2013]\s*([^\n•\*\r]+)/i);
  if (mGps && mGps[1].trim()) res.gpsCoordinates = mGps[1].trim();

  const mSeizure = text.match(/(?:[•\*\-]?)\s*(?:ಮುದ್ದೇಮಾಲು\s*ಜಪ್ತಿ\s*ಸ್ಥಿತಿ|ಮುದ್ದೇಮಾಲು\s*ಜಪ್ತಿ|ಜಪ್ತಿ\s*ಸ್ಥಿತಿ)\s*[:\-\u2013]\s*([^\n•\*\r]+)/i);
  if (mSeizure && mSeizure[1].trim()) res.seizureStatus = mSeizure[1].trim();

  return res;
};

// ─── Government UI Building Blocks (Mirroring Complaint Registry) ─────────────

// ─── Safe Date Formatter ──────────────────────────────────────────────────────
const safeDate = (dt) => {
  if (!dt) return '—';
  try {
    return fmtISTDate(dt);
  } catch {
    return String(dt);
  }
};

/** Numbered FIR Section Card — navy header with number + title, white body (Switches with Language) */
const FirSectionCard = ({ num, titleKn, titleEn, badge, children, style = {} }) => {
  const { language } = useLanguage();
  const isKn = language === 'kn';
  const numKnMap = { '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6' };
  const displayNum = isKn ? (numKnMap[num] || num) : num;
  const displayTitle = isKn ? (titleKn || titleEn) : (titleEn || titleKn);

  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid #d1d5db',
      borderRadius: '10px',
      overflow: 'hidden',
      marginBottom: '16px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
      ...style
    }}>
      <div style={{
        background: 'linear-gradient(135deg, var(--color-navy) 0%, #1a3a5c 100%)',
        padding: '10px 18px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: '10px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {displayNum && (
            <span style={{
              background: 'rgba(255,255,255,0.18)', borderRadius: '6px', padding: '2px 10px',
              fontWeight: '800', fontSize: '13px', color: '#ffffff', minWidth: '24px', textAlign: 'center'
            }}>{displayNum}</span>
          )}
          <div>
            <span style={{ fontSize: '13.5px', color: '#ffffff', fontWeight: '700', letterSpacing: '0.02em' }}>
              {displayTitle}
            </span>
          </div>
        </div>
        {badge && <div>{badge}</div>}
      </div>
      <div style={{ padding: '16px 18px' }}>
        {children}
      </div>
    </div>
  );
};

/** System section card — lighter header for non-FIR / audit sections (Matches Complaint Registry) */
const SystemSectionCard = ({ icon, title, children, style = {} }) => (
  <div style={{
    background: '#ffffff', border: '1px solid #d1d5db', borderRadius: '10px',
    overflow: 'hidden', marginBottom: '16px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', ...style
  }}>
    <div style={{
      background: '#f1f5f9', borderBottom: '1px solid #d1d5db',
      padding: '10px 18px', display: 'flex', alignItems: 'center', gap: '8px'
    }}>
      {icon}
      <span style={{ fontWeight: '700', fontSize: '12.5px', letterSpacing: '0.04em', color: 'var(--color-navy)', textTransform: 'uppercase' }}>{title}</span>
    </div>
    <div style={{ padding: '16px 18px' }}>{children}</div>
  </div>
);

/** Structured Field Grid */
const FieldGrid = ({ cols = 2, children, mobileCols = 1, style = {} }) => (
  <div
    className="ksp-field-grid"
    style={{
      '--grid-cols': cols,
      '--grid-cols-mobile': mobileCols,
      ...style
    }}
  >
    {children}
  </div>
);

/** Read-only Field */
const Field = ({ label, value, fullWidth = false, isMono = false }) => (
  <div className={`ksp-field-item ${fullWidth ? 'full-width' : ''}`}>
    <div className="ksp-field-label">{label}</div>
    <div className={`ksp-field-value ${isMono ? 'ksp-field-value-mono' : ''}`}>{value || '—'}</div>
  </div>
);

/** Government Bordered Data Table with Mobile Card View */
const DataTable = ({ headers, rows, emptyText }) => (
  <ResponsiveDataTable headers={headers} rows={rows} emptyText={emptyText} />
);

// ─── Main Panchanama Registry Component ───────────────────────────────────────
export const PanchanamaRegistryPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: urlId } = useParams();
  const { user, token: ctxToken } = useAuth();
  const { language } = useLanguage();

  // Resilient Auth Token (Guarantees kavach_token is never missed)
  const authToken = ctxToken || localStorage.getItem('kavach_token') || localStorage.getItem('token') || localStorage.getItem('ksp_token');

  const [loading, setLoading] = useState(true);
  const [allRecords, setAllRecords] = useState([]);
  const [stats, setStats] = useState({ total: 0, spot: 0, seizure_recovery: 0, draft: 0, finalized: 0 });

  // Navigation & Filtering
  const [activeTab, setActiveTab] = useState('finalized'); // 'finalized' | 'drafts'
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  // Selected Record (Dossier Detail Mode)
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Deletion & PoliceModal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ isOpen: false, title: '', message: '', variant: 'info' });

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Case Dossier Folder Collapsible State (Set of group keys that are collapsed)
  const [collapsedFolders, setCollapsedFolders] = useState(() => new Set());

  const toggleFolder = (key) => {
    setCollapsedFolders(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const expandAllFolders = () => setCollapsedFolders(new Set());
  const collapseAllFolders = (allKeys) => setCollapsedFolders(new Set(allKeys));

  // ── 1. Fetch Panchanama Registry Records ────────────────────────────────────
  const fetchRegistry = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE_URL}/api/v1/panchanama/registry`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });

      if (res.data?.status === 'success') {
        const items = res.data.items || [];
        setAllRecords(items);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to load panchanama registry:', err);
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    fetchRegistry();
  }, [fetchRegistry]);

  // ── 2. Handle Direct Deep Linking via URL parameter (:id) ───────────────────
  useEffect(() => {
    if (urlId) {
      const decodedId = decodeURIComponent(urlId);
      loadRecordDetails(decodedId);
    } else {
      setSelectedRecord(null);
    }
  }, [urlId, location.pathname]);

  const loadRecordDetails = async (idOrRef) => {
    try {
      setLoadingDetail(true);
      const res = await axios.get(`${API_BASE_URL}/api/v1/panchanama/${encodeURIComponent(idOrRef)}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      if (res.data) {
        setSelectedRecord(res.data);
        if (res.data.status !== 'finalized') {
          setActiveTab('drafts');
        }
      }
    } catch (err) {
      console.error('Failed to load panchanama record details:', err);
    } finally {
      setLoadingDetail(false);
    }
  };

  // ── 3. Categorize Finalized vs Drafts ────────────────────────────────────────
  const finalizedRecords = useMemo(() => {
    return allRecords.filter(r => r.status === 'finalized');
  }, [allRecords]);

  const draftRecords = useMemo(() => {
    return allRecords.filter(r => r.status !== 'finalized');
  }, [allRecords]);

  const currentTabRecords = activeTab === 'finalized' ? finalizedRecords : draftRecords;

  // ── 4. Apply Search and Type Filters ─────────────────────────────────────────
  const filteredRecords = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return currentTabRecords.filter(r => {
      const matchSearch = !q || (
        (r.panchanama_ref_no || '').toLowerCase().includes(q) ||
        (r.crime_number || '').toLowerCase().includes(q) ||
        (r.complainant_name || '').toLowerCase().includes(q) ||
        (r.io_name || '').toLowerCase().includes(q) ||
        (r.police_station_name || '').toLowerCase().includes(q) ||
        (r.sections_of_law || '').toLowerCase().includes(q) ||
        (Array.isArray(r.panchas_names) && r.panchas_names.some(pn => pn.toLowerCase().includes(q)))
      );

      const matchType = typeFilter === 'all' || r.panchanama_type === typeFilter;
      return matchSearch && matchType;
    });
  }, [currentTabRecords, searchQuery, typeFilter]);

  // Reset pagination on filter or tab change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, typeFilter]);

  // ── 4.5 Group Filtered Records Complaint / Crime-Wise ────────────────────────
  const groupedByCrime = useMemo(() => {
    const map = new Map();
    for (const r of filteredRecords) {
      const cNo = (r.crime_number || '').trim() || '0';
      const cYr = (r.crime_year || '').toString().trim() || '2026';
      const key = `${cNo}/${cYr}`;

      if (!map.has(key)) {
        map.set(key, {
          key,
          crime_number: cNo,
          crime_year: cYr,
          case_ref_no: r.case_ref_no || '',
          complainant_name: r.complainant_name || '',
          sections_of_law: r.sections_of_law || '',
          police_station_name: r.police_station_name || '',
          items: []
        });
      }
      const g = map.get(key);
      if (!g.complainant_name && r.complainant_name) g.complainant_name = r.complainant_name;
      if (!g.case_ref_no && r.case_ref_no) g.case_ref_no = r.case_ref_no;
      if (!g.sections_of_law && r.sections_of_law) g.sections_of_law = r.sections_of_law;
      if (!g.police_station_name && r.police_station_name) g.police_station_name = r.police_station_name;
      g.items.push(r);
    }

    map.forEach(g => {
      g.items.sort((a, b) => (a.panchanama_ref_no || '').localeCompare(b.panchanama_ref_no || ''));
    });

    return Array.from(map.values());
  }, [filteredRecords]);

  const totalPages = Math.max(1, Math.ceil(groupedByCrime.length / itemsPerPage));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const indexOfLastItem = validCurrentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const paginatedGroups = groupedByCrime.slice(indexOfFirstItem, Math.min(indexOfLastItem, groupedByCrime.length));
  const paginatedRecords = filteredRecords.slice(indexOfFirstItem, Math.min(indexOfLastItem, filteredRecords.length));

  // ── 5. Action Handlers ──────────────────────────────────────────────────────
  const openRecord = (r) => {
    if (r && r.id) {
      navigate(`/panchanama-registry/${encodeURIComponent(r.id)}`);
    } else {
      setSelectedRecord(r);
    }
  };

  const handleResumeDraft = (r) => {
    const step = Number(r.draft_step) || 1;
    const stepSlug = step === 2 ? 'audio' : (step === 3 ? 'transcription' : (step === 4 ? 'draft' : (step === 5 ? 'panch-docs' : (step === 6 ? 'evidence' : (step === 7 ? 'final' : 'new')))));
    navigate(`/panchanama/${stepSlug}/${encodeURIComponent(r.id)}`);
  };

  const handlePrintPdf = (id) => {
    const targetId = id || selectedRecord?.id;
    if (!targetId) return;
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/${targetId}`;
    openAuthenticatedPdf(pdfUrl, `Panchanama_${targetId}`);
  };

  const handlePrintNoticePdf = (id, panchOrder = 1) => {
    const targetId = id || selectedRecord?.id;
    if (!targetId) return;
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/notice/${targetId}/${panchOrder}`;
    openAuthenticatedPdf(pdfUrl, `Panchanama_Notice_${targetId}_Panch${panchOrder}`);
  };

  const handlePrintConsentPdf = (id, panchOrder = 1) => {
    const targetId = id || selectedRecord?.id;
    if (!targetId) return;
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/consent/${targetId}/${panchOrder}`;
    openAuthenticatedPdf(pdfUrl, `Panchanama_Consent_${targetId}_Panch${panchOrder}`);
  };

  const handleDeletePrompt = (r) => {
    setDeleteTarget(r);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    const targetRef = deleteTarget.panchanama_ref_no || deleteTarget.crime_number || targetId;
    setIsDeleting(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/v1/panchanama/${targetId}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });

      setShowDeleteModal(false);
      setDeleteTarget(null);

      if (selectedRecord && selectedRecord.id === targetId) {
        setSelectedRecord(null);
        navigate('/panchanama-registry');
      }

      await fetchRegistry();

      setAlertConfig({
        isOpen: true,
        title: language === 'kn' ? 'ದಾಖಲೆ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ' : 'Panchanama Record Deleted',
        message: language === 'kn'
          ? `ಪಂಚನಾಮೆ ದಾಖಲೆ ${targetRef} ಅನ್ನು ರಿಜಿಸ್ಟ್ರಿಯಿಂದ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.`
          : `Panchanama record ${targetRef} has been permanently deleted from registry.`,
        variant: 'success'
      });
    } catch (err) {
      console.error('Failed to delete panchanama record:', err);
      setAlertConfig({
        isOpen: true,
        title: language === 'kn' ? 'ದಾಖಲೆ ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ' : 'Deletion Failed',
        message: err?.response?.data?.detail || (language === 'kn' ? 'ಪಂಚನಾಮೆ ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Failed to delete the panchanama record. Please try again.'),
        variant: 'danger'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. DETAIL VIEW (Exact Complaint Registry Architecture & Styling)
  // ═══════════════════════════════════════════════════════════════════════════
  if (selectedRecord) {
    const p = selectedRecord;
    const typeCfg = PANCHANAMA_TYPE_CONFIG[p.panchanama_type] || PANCHANAMA_TYPE_CONFIG.spot_panchanama;
    const TypeIcon = typeCfg.icon || MapPin;
    const typeSpec = p.type_specific_data || {};
    const panchas = Array.isArray(p.panchas) ? p.panchas : [];
    const rawBoundaries = p.boundaries_data || p.boundaries || typeSpec.boundaries || {};
    const boundaries = parseBoundariesFromText(p.body_paragraph_2 || p.spot_observation || p.panchanama_text || '', rawBoundaries);
    const sceneForensics = parseSceneForensicsFromText(p.body_paragraph_2 || p.spot_observation || p.panchanama_text || '');
    const vehicle = typeSpec.vehicle_details || {};
    const seizedArticles = typeSpec.seized_articles || p.seizure_items || [];
    const digital = typeSpec.digital_details || {};
    const release = typeSpec.release_details || {};
    const rawAudio = (p.audio_path && !p.audio_path.startsWith('blob:'))
      ? p.audio_path
      : ((typeSpec.audio_url && !typeSpec.audio_url.startsWith('blob:'))
        ? typeSpec.audio_url
        : ((p.audio_url && !p.audio_url.startsWith('blob:')) ? p.audio_url : ''));

    let primaryAudioSrc = rawAudio ? resolveAuthenticatedMediaUrl(rawAudio, authToken) : '';
    const fallbackAudioSrc = p.id ? resolveAuthenticatedMediaUrl(`/api/v1/panchanama/${encodeURIComponent(p.id)}/audio`, authToken) : '';
    const audioUrl = primaryAudioSrc || fallbackAudioSrc;
    const hasAudio = !!primaryAudioSrc || !!p.audio_path || !!fallbackAudioSrc;

    // Supporting docs parsing with authenticated streaming URLs
    const rawDocs = Array.isArray(p.supporting_documents) ? p.supporting_documents
      : Array.isArray(p.files) ? p.files
      : Array.isArray(p.supportingDocs) ? p.supportingDocs : [];

    const docs = rawDocs.map(d => {
      if (typeof d === 'string') {
        const fname = d.split('/').pop() || d;
        const fileUrl = resolveAuthenticatedMediaUrl(d);
        return { name: fname, category: 'documents', url: fileUrl };
      }
      if (typeof d === 'object' && d !== null) {
        const fname = d.name || d.filename || (d.uri ? d.uri.split('/').pop() : '') || (d.path ? d.path.split('/').pop() : 'Evidence File');
        const cat = d.category || d.type || 'documents';
        const rawUri = d.url || d.file_url || d.path || d.uri || '';
        const fileUrl = rawUri ? resolveAuthenticatedMediaUrl(rawUri) : '';
        return { name: fname, size: d.size, category: cat, url: fileUrl, sha256_hash: d.sha256_hash };
      }
      return null;
    }).filter(Boolean);

    const compParsed = parseComplainant(p.complainant_name);

    return (
      <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>
        {/* ═══ Top Header & Action Toolbar (Exact Previous Format + Complaint Module Styling) ═══ */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: '12px', marginBottom: '20px',
          paddingBottom: '14px', borderBottom: '2px solid var(--color-navy)'
        }} className="mobile-action-dock">
          <button
            onClick={() => { setSelectedRecord(null); navigate('/panchanama-registry'); }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#ffffff',
              border: '1px solid var(--color-border)', borderRadius: '6px', padding: '7px 14px',
              cursor: 'pointer', fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)'
            }}
          >
            <ArrowLeft size={15} /> {language === 'kn' ? 'ಪಂಚನಾಮೆ ರಿಜಿಸ್ಟ್ರಿಗೆ ಹಿಂತಿರುಗಿ' : 'Back to Panchanama Registry'}
          </button>

          <div style={{ textAlign: 'center', flex: 1, minWidth: '240px' }}>
            <div style={{ fontSize: '10.5px', color: 'var(--color-text-secondary)', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: '700' }}>
              {language === 'kn' ? 'ಅಧಿಕೃತ ಶಾಸನಬದ್ಧ ಪಂಚನಾಮೆ ದಾಖಲೆ ಪುಸ್ತಕ' : 'OFFICIAL STATUTORY PANCHANAMA DOSSIER'}
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
              <span style={{ fontWeight: '800', fontSize: '18px', color: 'var(--color-navy)', letterSpacing: '0.02em' }}>
                {p.panchanama_ref_no || `PNCH/${p.crime_number}/${p.crime_year}/01`}
              </span>
              <span style={{
                background: p.status === 'finalized' ? '#ecfdf5' : '#fffbeb',
                color: p.status === 'finalized' ? '#059669' : '#d97706',
                border: `1px solid ${p.status === 'finalized' ? '#a7f3d0' : '#fde68a'}`,
                padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '700',
                display: 'inline-flex', alignItems: 'center', gap: '4px'
              }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: p.status === 'finalized' ? '#10b981' : '#f59e0b' }} />
                {p.status === 'finalized' ? (language === 'kn' ? 'ಅಂತಿಮಗೊಂಡಿದೆ (Finalized)' : 'Finalized') : (language === 'kn' ? 'ಕರಡು (Draft)' : 'Draft')}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }} className="mobile-action-group">
            <button
              onClick={() => handlePrintPdf(p.id)}
              style={{
                padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--color-navy)',
                background: 'var(--color-navy)', color: '#ffffff', cursor: 'pointer',
                fontSize: '13px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}
              title={language === 'kn' ? 'ಪೂರ್ಣ ಅಧಿಕೃತ ಪಂಚನಾಮೆ ಪ್ರತಿ (PDF)' : 'Print Official Panchanama PDF'}
            >
              <Printer size={14} /> {language === 'kn' ? 'ಅಧಿಕೃತ ಪಂಚನಾಮೆ ಪ್ರತಿ (PDF)' : 'Print Official Panchanama PDF'}
            </button>

            {/* Print Panch Notice (Panch 1 & 2) */}
            <div style={{ display: 'inline-flex', borderRadius: '6px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
              <button
                onClick={() => handlePrintNoticePdf(p.id, 1)}
                style={{
                  padding: '7px 10px', background: '#f8fafc', color: 'var(--color-navy)',
                  cursor: 'pointer', fontSize: '12px', fontWeight: '700', border: 'none',
                  borderRight: panchas.length > 1 ? '1px solid #cbd5e1' : 'none',
                  display: 'inline-flex', alignItems: 'center', gap: '5px'
                }}
                title={language === 'kn' ? 'ಪಂಚರು 1 ರ ನೋಟಿಸ್ (ಕಲಂ 179 BNSS)' : 'Panch #1 Notice PDF (Sec 179 BNSS)'}
              >
                <FileText size={13} style={{ color: 'var(--color-saffron)' }} />
                <span>{language === 'kn' ? 'ಪಂಚರು 1 ನೋಟಿಸ್' : 'Panch 1 Notice'}</span>
              </button>
              {panchas.length > 1 && (
                <button
                  onClick={() => handlePrintNoticePdf(p.id, 2)}
                  style={{
                    padding: '7px 10px', background: '#f8fafc', color: 'var(--color-navy)',
                    cursor: 'pointer', fontSize: '12px', fontWeight: '700', border: 'none',
                    display: 'inline-flex', alignItems: 'center', gap: '5px'
                  }}
                  title={language === 'kn' ? 'ಪಂಚರು 2 ರ ನೋಟಿಸ್ (ಕಲಂ 179 BNSS)' : 'Panch #2 Notice PDF (Sec 179 BNSS)'}
                >
                  <span>{language === 'kn' ? 'ಪಂಚರು 2' : 'Panch 2'}</span>
                </button>
              )}
            </div>

            {/* Print Panch Consent (Panch 1 & 2) */}
            <div style={{ display: 'inline-flex', borderRadius: '6px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
              <button
                onClick={() => handlePrintConsentPdf(p.id, 1)}
                style={{
                  padding: '7px 10px', background: '#f8fafc', color: 'var(--color-navy)',
                  cursor: 'pointer', fontSize: '12px', fontWeight: '700', border: 'none',
                  borderRight: panchas.length > 1 ? '1px solid #cbd5e1' : 'none',
                  display: 'inline-flex', alignItems: 'center', gap: '5px'
                }}
                title={language === 'kn' ? 'ಪಂಚರು 1 ರ ಒಪ್ಪಿಗೆ ಪತ್ರ (KSP Form 29)' : 'Panch #1 Consent PDF (KSP Form 29)'}
              >
                <CheckCircle size={13} style={{ color: '#059669' }} />
                <span>{language === 'kn' ? 'ಪಂಚರು 1 ಒಪ್ಪಿಗೆ' : 'Panch 1 Consent'}</span>
              </button>
              {panchas.length > 1 && (
                <button
                  onClick={() => handlePrintConsentPdf(p.id, 2)}
                  style={{
                    padding: '7px 10px', background: '#f8fafc', color: 'var(--color-navy)',
                    cursor: 'pointer', fontSize: '12px', fontWeight: '700', border: 'none',
                    display: 'inline-flex', alignItems: 'center', gap: '5px'
                  }}
                  title={language === 'kn' ? 'ಪಂಚರು 2 ರ ಒಪ್ಪಿಗೆ ಪತ್ರ (KSP Form 29)' : 'Panch #2 Consent PDF (KSP Form 29)'}
                >
                  <span>{language === 'kn' ? 'ಪಂಚರು 2' : 'Panch 2'}</span>
                </button>
              )}
            </div>


            {isSenior(user) && (
              <button
                onClick={() => handleDeletePrompt(p)}
                style={{
                  padding: '7px 14px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#ffffff',
                  color: '#dc2626', cursor: 'pointer', fontSize: '13px', fontWeight: '600',
                  display: 'inline-flex', alignItems: 'center', gap: '6px'
                }}
              >
                <Trash2 size={14} /> {language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}
              </button>
            )}
          </div>
        </div>

        {/* ═══ SECTION 1: Statutory Case Docket & Inspection Schedule ═══ */}
        <FirSectionCard
          num="1"
          titleKn="ಕಾನೂನುಬದ್ಧ ಪ್ರಕರಣ ವಿವರ ಹಾಗೂ ಸ್ಥಳ ಪರಿಶೀಲನಾ ವೇಳಾಪಟ್ಟಿ"
          titleEn="Statutory Case Docket & Inspection Schedule"
          badge={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span style={{
                background: 'rgba(255,255,255,0.15)', color: '#ffffff', fontWeight: '700',
                fontSize: '11.5px', padding: '3px 10px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '5px'
              }}>
                <TypeIcon size={12} /> {language === 'kn' ? typeCfg.labelKn : typeCfg.labelEn}
              </span>
              <span style={{
                background: '#ffffff', color: 'var(--color-navy)', fontWeight: '800',
                fontSize: '11px', padding: '3px 8px', borderRadius: '4px'
              }}>
                {typeCfg.section}
              </span>
            </div>
          }
        >
          {/* Row 1: Crime No & Year, Original Complaint Ref, Sections of Law */}
          <FieldGrid cols={3}>
            <Field label={language === 'kn' ? 'ಅಪರಾಧ ಸಂಖ್ಯೆ ಮತ್ತು ವರ್ಷ' : 'CRIME NUMBER & YEAR'} value={`${p.crime_number} / ${p.crime_year}`} />
            <Field label={language === 'kn' ? 'ಮೂಲ ದೂರು ಉಲ್ಲೇಖ' : 'ORIGINAL COMPLAINT REF'} value={p.case_ref_no || '-'} />
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
                {language === 'kn' ? 'ಕಾನೂನು ಕಲಂಗಳು' : 'SECTIONS OF LAW'}
              </div>
              <span style={{
                background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a',
                padding: '3px 8px', borderRadius: '4px', fontWeight: '700', fontSize: '12px', display: 'inline-block'
              }}>
                {p.sections_of_law || 'THE BHARATIYA NYAYA SANHITA (BNS), 2023'}
              </span>
            </div>
          </FieldGrid>

          {/* Row 2: Inspection Date, Inspection Duration, Spot Shown By (Informant) */}
          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '14px', paddingTop: '14px' }}>
            <FieldGrid cols={3}>
              <Field label={language === 'kn' ? 'ಪರಿಶೀಲನಾ ದಿನಾಂಕ' : 'INSPECTION DATE'} value={p.inspection_date || safeDate(p.created_at)} />
              <Field label={language === 'kn' ? 'ಪರಿಶೀಲನಾ ಅವಧಿ' : 'INSPECTION DURATION'} value={`${p.start_time || '10:00 AM'} to ${p.end_time || '12:30 PM'}`} />
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '3px' }}>
                  {language === 'kn' ? 'ಸ್ಥಳ ತೋರಿಸಿದವರು (ಮಾಹಿತಿದಾರರು)' : 'SPOT SHOWN BY (INFORMANT)'}
                </div>
                <div style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{compParsed.name}</div>
                {compParsed.sub && <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{compParsed.sub}</div>}
              </div>
            </FieldGrid>
          </div>

          {/* Row 3: Investigating Officer (IO), Police Station Jurisdiction */}
          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '14px', paddingTop: '14px' }}>
            <FieldGrid cols={2}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '3px' }}>
                  {language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ (IO)' : 'INVESTIGATING OFFICER (IO)'}
                </div>
                <div style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                  {p.io_name || user?.fullName || 'ನಿರಂಜನ್'} • {p.io_designation || user?.designation || (language === 'kn' ? 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)' : 'Sub-Inspector of Police (PSI)')}
                </div>
              </div>
              <Field label={language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ ಅಧಿಕಾರವ್ಯಾಪ್ತಿ' : 'POLICE STATION JURISDICTION'} value={p.police_station_name || user?.station || 'APMC'} />
            </FieldGrid>
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 2: Independent Panch Witnesses ═══ */}
        <FirSectionCard
          num="2"
          titleKn="ಸ್ವತಂತ್ರ ಪಂಚರುಗಳ ವಿವರ (ಕಲಂ 103 / 105 ಬಿಎನ್‌ಎಸ್‌ಎಸ್)"
          titleEn="Independent Panch Witnesses (Sec 103 / 105 BNSS)"
          badge={
            <span style={{
              background: 'rgba(255,255,255,0.2)', color: '#ffffff', fontWeight: '700',
              fontSize: '11.5px', padding: '3px 10px', borderRadius: '12px'
            }}>
              {panchas.length} {language === 'kn' ? 'ಸ್ವತಂತ್ರ ಪಂಚರುಗಳು' : 'Independent Panchas on Record'}
            </span>
          }
        >
          <DataTable
            headers={[
              language === 'kn' ? 'ಪಂಚರು #' : 'PANCH #',
              language === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು ಮತ್ತು ತಂದೆಯ ಹೆಸರು' : "FULL NAME & FATHER'S NAME",
              language === 'kn' ? 'ವಯಸ್ಸು ಮತ್ತು ಜಾತಿ' : 'AGE & CASTE',
              language === 'kn' ? 'ಉದ್ಯೋಗ' : 'OCCUPATION',
              language === 'kn' ? 'ವಿಳಾಸ' : 'RESIDENTIAL ADDRESS',
              language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'MOBILE NUMBER'
            ]}
            rows={panchas.map((pan, i) => [
              language === 'kn' ? `ಪಂಚರು ${pan.panch_order || i + 1}` : `Panch ${pan.panch_order || i + 1}`,
              `${pan.full_name || ''}${pan.father_name ? ` (${language === 'kn' ? 'ತಂದೆ' : 'S/o'} ${pan.father_name})` : ''}`,
              `${pan.age ? `${pan.age} ${language === 'kn' ? 'ವರ್ಷ' : 'Yrs'}` : ''}${pan.caste ? ` • ${pan.caste}` : ''}`,
              pan.occupation || '-',
              pan.address || '-',
              pan.mobile_number || (language === 'kn' ? 'ಲಭ್ಯವಿಲ್ಲ' : 'Not Available')
            ])}
            emptyText={language === 'kn' ? 'ಯಾವುದೇ ಸ್ವತಂತ್ರ ಪಂಚರ ವಿವರ ದಾಖಲಾಗಿಲ್ಲ.' : 'No independent panchas recorded.'}
          />
        </FirSectionCard>

        {/* ═══ SECTION 3: Statutory Scene Particulars & Seizures ═══ */}
        <FirSectionCard
          num="3"
          titleKn={`ಸ್ಥಳ ಪರಿಶೀಲನಾ ವಿವರ ಮತ್ತು ಜಪ್ತಿಮಾಡಿದ ಅಂಶಗಳು (${typeCfg.labelKn})`}
          titleEn={`Statutory Scene Particulars & Seizures (${typeCfg.labelEn})`}
          badge={
            <span style={{
              background: '#ffffff', color: 'var(--color-navy)', fontWeight: '800',
              fontSize: '11px', padding: '3px 8px', borderRadius: '4px'
            }}>
              {typeCfg.section}
            </span>
          }
        >
          {/* A. SPOT PANCHANAMA: Four Boundaries Side-by-Side Cards & Scene Particulars */}
          {p.panchanama_type === 'spot_panchanama' && (
            <div>
              {/* Four Quadrant Boundaries */}
              <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px' }}>
                {language === 'kn' ? 'ಸ್ಥಳದ ಚತುಸ್ಸೀಮೆಗಳು' : 'FOUR BOUNDARIES OF INSPECTION SPOT (CHATUSSEEME)'}
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '12px',
                marginBottom: '14px'
              }}>
                {/* East Box */}
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                      {language === 'kn' ? 'ಪೂರ್ವ (EAST)' : 'EAST'}
                    </span>
                    <span style={{ background: 'var(--color-navy)', color: '#ffffff', borderRadius: '4px', padding: '1px 6px', fontWeight: '800', fontSize: '10.5px' }}>E</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#1e293b', lineHeight: '1.6', fontWeight: '500' }}>
                    {boundaries.east || '-'}
                  </div>
                </div>

                {/* West Box */}
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                      {language === 'kn' ? 'ಪಶ್ಚಿಮ (WEST)' : 'WEST'}
                    </span>
                    <span style={{ background: 'var(--color-navy)', color: '#ffffff', borderRadius: '4px', padding: '1px 6px', fontWeight: '800', fontSize: '10.5px' }}>W</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#1e293b', lineHeight: '1.6', fontWeight: '500' }}>
                    {boundaries.west || '-'}
                  </div>
                </div>

                {/* North Box */}
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                      {language === 'kn' ? 'ಉತ್ತರ (NORTH)' : 'NORTH'}
                    </span>
                    <span style={{ background: 'var(--color-navy)', color: '#ffffff', borderRadius: '4px', padding: '1px 6px', fontWeight: '800', fontSize: '10.5px' }}>N</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#1e293b', lineHeight: '1.6', fontWeight: '500' }}>
                    {boundaries.north || '-'}
                  </div>
                </div>

                {/* South Box */}
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                      {language === 'kn' ? 'ದಕ್ಷಿಣ (SOUTH)' : 'SOUTH'}
                    </span>
                    <span style={{ background: 'var(--color-navy)', color: '#ffffff', borderRadius: '4px', padding: '1px 6px', fontWeight: '800', fontSize: '10.5px' }}>S</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#1e293b', lineHeight: '1.6', fontWeight: '500' }}>
                    {boundaries.south || '-'}
                  </div>
                </div>
              </div>

              {/* Scene Physical Features & Road / Lighting / GPS */}
              {(sceneForensics.roadFeatures || sceneForensics.gpsCoordinates) && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '12px',
                  marginBottom: '14px'
                }}>
                  {sceneForensics.roadFeatures && (
                    <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', marginBottom: '4px' }}>
                        {language === 'kn' ? 'ರಸ್ತೆ ಮತ್ತು ಬೆಳಕಿನ ವಿವರ' : 'Road & Lighting Features'}
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#1e293b', lineHeight: '1.5' }}>
                        {sceneForensics.roadFeatures}
                      </div>
                    </div>
                  )}
                  {sceneForensics.gpsCoordinates && (
                    <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', marginBottom: '4px' }}>
                        {language === 'kn' ? 'ಜಿಪಿಎಸ್ ನಿರ್ದೇಶಾಂಕ' : 'GPS Coordinates'}
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#1e293b', lineHeight: '1.5' }}>
                        {sceneForensics.gpsCoordinates}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Seizure & Muddayemal Particulars */}
              <div style={{ marginBottom: '14px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                  {language === 'kn' ? 'ಮುದ್ದೇಮಾಲು ಜಪ್ತಿ ಸ್ಥಿತಿ / ವಿವರ' : 'Seizure & Muddayemal Particulars'}
                </div>
                {seizedArticles && seizedArticles.length > 0 && seizedArticles.some(a => a && (a.item_name || a.name || a.description)) ? (
                  <DataTable
                    headers={[
                      language === 'kn' ? 'ಕ್ರ.ಸಂ' : 'Sl No',
                      language === 'kn' ? 'ವಸ್ತುವಿನ ಹೆಸರು' : 'Item Name',
                      language === 'kn' ? 'ವಿವರಣೆ' : 'Description',
                      language === 'kn' ? 'ಗುರುತು / ಸೀಲ್' : 'Seal Mark',
                      language === 'kn' ? 'ಅಂದಾಜು ಮೌಲ್ಯ' : 'Estimated Value'
                    ]}
                    rows={seizedArticles.map((art, i) => [
                      String(art.sl_no || (i + 1)),
                      art.item_name || art.name || '-',
                      art.description || '-',
                      art.mark_seal || art.marks || '-',
                      art.approx_value || art.value || '-'
                    ])}
                    emptyText={language === 'kn' ? 'ಯಾವುದೇ ಮುದ್ದೇಮಾಲು ವಿವರ ಲಭ್ಯವಿಲ್ಲ.' : 'No seized articles recorded.'}
                  />
                ) : (
                  <div style={{
                    background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px',
                    padding: '10px 14px', fontSize: '12.5px', color: '#166534', display: 'flex', alignItems: 'center', gap: '8px'
                  }}>
                    <CheckCircle size={15} style={{ color: '#16a34a', flexShrink: 0 }} />
                    <span>
                      {sceneForensics.seizureStatus || (language === 'kn'
                        ? 'ಸದರಿ ಸ್ಥಳದಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿ ಯಾವುದೇ ಸಂಶಯಾಸ್ಪದ ಅಥವಾ ಆಕ್ಷೇಪಾರ್ಹ ವಸ್ತುಗಳು ಕಂಡುಬಂದಿರುವುದಿಲ್ಲ. ಸ್ಥಳದಿಂದ ಯಾವುದೇ ವಸ್ತುಗಳನ್ನು ಜಪ್ತು ಮಾಡಿರುವುದಿಲ್ಲ (Nil Seizure).'
                        : 'No suspicious or incriminatory articles recovered from scene of crime (Nil Seizure).')}
                    </span>
                  </div>
                )}
              </div>

              {/* Mutual Search Note Banner */}
              <div style={{
                background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px',
                padding: '10px 14px', fontSize: '12.5px', color: '#1e40af'
              }}>
                <span style={{ fontWeight: '700', marginRight: '6px' }}>
                  {language === 'kn' ? 'ಪರಸ್ಪರ ಶೋಧನೆ ಟಿಪ್ಪಣಿ:' : 'Mutual Search Note:'}
                </span>
                <span>
                  {typeSpec.mutual_search_note || (language === 'kn'
                    ? 'ಪಂಚರ ಮತ್ತು ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳ ಪರಸ್ಪರ ಅಂಗಶೋಧನೆ ಮಾಡಲಾಗಿ ಯಾವುದೇ ಸಂಶಯಾಸ್ಪದ ವಸ್ತುಗಳು ಕಂಡುಬಂದಿಲ್ಲವೆಂದು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಲಾಯಿತು.'
                    : 'Mutual personal search conducted between panchas and police officers before inspection, confirming no suspicious items found.')}
                </span>
              </div>
            </div>
          )}

          {/* B. VEHICLE SEIZURE: RTO Specs Grid */}
          {p.panchanama_type === 'seizure_panchanama' && (
            <div>
              <FieldGrid cols={3}>
                <Field label={language === 'kn' ? 'ನೋಂದಣಿ ಸಂಖ್ಯೆ' : 'Registration No.'} value={vehicle.registration_number || vehicle.reg_no} />
                <Field label={language === 'kn' ? 'ಚಾಸಿಸ್ ಸಂಖ್ಯೆ' : 'Chassis No.'} value={vehicle.chassis_number} />
                <Field label={language === 'kn' ? 'ಎಂಜಿನ್ ಸಂಖ್ಯೆ' : 'Engine No.'} value={vehicle.engine_number} />
              </FieldGrid>
              <div style={{ height: '10px' }} />
              <FieldGrid cols={3}>
                <Field label={language === 'kn' ? 'ವಾಹನದ ಮಾದರಿ / ಕಂಪನಿ' : 'Make & Model'} value={vehicle.make_model} />
                <Field label={language === 'kn' ? 'ಬಣ್ಣ' : 'Color'} value={vehicle.color} />
                <Field label={language === 'kn' ? 'ಮಾಲೀಕರ ಹೆಸರು' : 'Registered Owner'} value={vehicle.owner_name} />
              </FieldGrid>
              <div style={{ height: '10px' }} />
              <Field label={language === 'kn' ? 'ಕಂಡುಬಂದ ಹಾನಿ / ಸ್ಥಿತಿ' : 'Visible Condition / Damage Observed'} value={vehicle.condition_damages || vehicle.condition} fullWidth />
            </div>
          )}

          {/* C. SEARCH & RECOVERY: Seized Articles Table */}
          {p.panchanama_type === 'search_raid_panchanama' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                  {language === 'kn' ? 'ಜಪ್ತಿ ಪಡಿಸಿದ ಮುದ್ದೇಮಾಲುಗಳು' : 'Seized Material Objects & Property List'}
                </span>
                <span style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--color-saffron)' }}>
                  {language === 'kn' ? 'ಪಿ.ಎಫ್ ಸಂಖ್ಯೆ:' : 'PF No:'} {typeSpec.pf_number || p.panchanama_ref_no || 'PF Assigned'}
                </span>
              </div>
              <DataTable
                headers={[
                  language === 'kn' ? 'ಕ್ರ.ಸಂ' : 'Sl No',
                  language === 'kn' ? 'ವಸ್ತುವಿನ ವಿವರಣೆ' : 'Item Description',
                  language === 'kn' ? 'ಪ್ರಮಾಣ' : 'Quantity',
                  language === 'kn' ? 'ಪತ್ತೆಯಾದ ಸ್ಥಳ' : 'Place of Concealment / Recovery',
                  language === 'kn' ? 'ಗುರುತಿನ ಚಿಹ್ನೆಗಳು' : 'Distinguishing Marks',
                  language === 'kn' ? 'ಅಂದಾಜು ಮೌಲ್ಯ' : 'Estimated Value'
                ]}
                rows={seizedArticles.map((art, i) => [
                  String(i + 1),
                  art.name || art.item_name || art.description || '',
                  art.quantity ? `${art.quantity} ${art.unit || ''}` : '1',
                  art.location || art.place_of_recovery || '-',
                  art.marks || art.distinguishing_marks || '-',
                  art.value ? `₹${art.value}` : '-'
                ])}
                emptyText={language === 'kn' ? 'ಯಾವುದೇ ಮುದ್ದೇಮಾಲು ವಿವರ ಲಭ್ಯವಿಲ್ಲ.' : 'No seized articles recorded.'}
              />
              <div style={{ marginTop: '12px' }}>
                <Field label={language === 'kn' ? 'ಬಳಸಿದ ಮೊಹರು ಮುದ್ರೆ' : 'Seal Mark / Impression Used'} value={typeSpec.seal_impression || 'KSP-SEAL-APMC'} />
              </div>
            </div>
          )}

          {/* D. DIGITAL EVIDENCE: Forensic Specs */}
          {p.panchanama_type === 'digital_panchanama' && (
            <div>
              <FieldGrid cols={3}>
                <Field label={language === 'kn' ? 'ಸಾಧನದ ಪ್ರಕಾರ' : 'Device Type'} value={digital.device_type || 'Smartphone'} />
                <Field label={language === 'kn' ? 'ಕಂಪನಿ / ಬ್ರ್ಯಾಂಡ್' : 'Brand / Make'} value={digital.make} />
                <Field label={language === 'kn' ? 'ಮಾದರಿ ಹೆಸರು' : 'Model Name'} value={digital.model} />
              </FieldGrid>
              <div style={{ height: '10px' }} />
              <FieldGrid cols={3}>
                <Field label={language === 'kn' ? 'ಐಎಂಇಐ 1 / ಸೀರಿಯಲ್' : 'IMEI 1 / Serial No.'} value={digital.imei_1 || digital.serial_number} />
                <Field label={language === 'kn' ? 'ಐಎಂಇಐ 2' : 'IMEI 2'} value={digital.imei_2} />
                <Field label={language === 'kn' ? 'ಆಪರೇಟಿಂಗ್ ಸಿಸ್ಟಮ್' : 'OS & Storage'} value={digital.operating_system} />
              </FieldGrid>
              <div style={{ height: '10px' }} />
              <FieldGrid cols={3}>
                <Field label={language === 'kn' ? 'ಸಾಧನದ ಸ್ಥಿತಿ' : 'Device State'} value={digital.power_state || 'Powered OFF / Flight Mode'} />
                <Field label={language === 'kn' ? 'ಹ್ಯಾಶ್ ಮೌಲ್ಯ (SHA-256)' : 'SHA-256 Hash'} value={digital.hash_value || 'Generated upon acquisition'} />
                <Field label={language === 'kn' ? 'ಫ್ಯಾರಡೆ ಬ್ಯಾಗ್ ಸಂಖ್ಯೆ' : 'Faraday / Tamper-evident Bag No.'} value={digital.bag_number || 'KSP-EVD-001'} />
              </FieldGrid>
            </div>
          )}

          {/* E. PROPERTY RELEASE: Supurdnama */}
          {p.panchanama_type === 'property_release_panchanama' && (
            <div>
              <FieldGrid cols={3}>
                <Field label={language === 'kn' ? 'ಘನ ನ್ಯಾಯಾಲಯದ ಹೆಸರು' : "Hon'ble Court Name"} value={release.court_name} />
                <Field label={language === 'kn' ? 'ನ್ಯಾಯಾಲಯದ ಆದೇಶ ಸಂಖ್ಯೆ' : 'Court Order No.'} value={release.order_number} />
                <Field label={language === 'kn' ? 'ಆದೇಶ ದಿನಾಂಕ' : 'Order Date'} value={release.order_date} />
              </FieldGrid>
              <div style={{ height: '10px' }} />
              <FieldGrid cols={3}>
                <Field label={language === 'kn' ? 'ಮಧ್ಯಂತರ ಪಾಲಕರ ಹೆಸರು' : 'Interim Custodian Name'} value={release.custodian_name} />
                <Field label={language === 'kn' ? 'ಮುಚ್ಚಳಿಕೆ ಮೌಲ್ಯ' : 'Bond / Surety Value'} value={release.bond_value ? `₹${release.bond_value}` : '-'} />
                <Field label={language === 'kn' ? 'ಜಾಮೀನ್ದಾರರ ಹೆಸರು' : 'Surety Person Name'} value={release.surety_name} />
              </FieldGrid>
              <div style={{ height: '10px' }} />
              <Field label={language === 'kn' ? 'ಶರತ್ತುಗಳು ಮತ್ತು ಮುಚ್ಚಳಿಕೆ' : 'Conditions & Undertaking (Supurdnama)'} value={release.conditions || 'Undertakes to produce property whenever ordered by Court/IO'} fullWidth />
            </div>
          )}
        </FirSectionCard>

        {/* ═══ SECTION 4: Certified Panchanama Narrative & Legal Attestation ═══ */}
        <FirSectionCard
          num="4"
          titleKn="ಅಧಿಕೃತ ಪಂಚನಾಮೆ ವರದಿ ಮತ್ತು ಕಾನೂನುಬದ್ಧ ದೃಢೀಕರಣ"
          titleEn="Certified Panchanama Narrative & Legal Attestation"
          badge={
            <span style={{
              background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0',
              padding: '2px 8px', borderRadius: '4px', fontWeight: '700', fontSize: '11px'
            }}>
              {language === 'kn' ? 'ಅಧಿಕೃತ 3-ಹಂತದ ವರದಿ' : 'Authentic 3-Paragraph Standard'}
            </span>
          }
        >
          {p.body_paragraph_1 || p.body_paragraph_2 || p.concluding_paragraph ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Paragraph 1 */}
              {p.body_paragraph_1 && (
                <div style={{
                  background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px',
                  padding: '14px 16px', fontSize: '13px', lineHeight: '1.8', color: '#1e293b'
                }}>
                  <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                    {language === 'kn' ? 'ಭಾಗ 1: ಸ್ಥಳಾಗಮನ ಹಾಗೂ ಪಂಚರ ಸಮ್ಮುಖ' : 'PARAGRAPH 1: SPOT ARRIVAL & CALLING OF PANCH WITNESSES'}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{p.body_paragraph_1}</div>
                </div>
              )}

              {/* Paragraph 2 */}
              {p.body_paragraph_2 && (
                <div style={{
                  background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px',
                  padding: '14px 16px', fontSize: '13px', lineHeight: '1.8', color: '#1e293b'
                }}>
                  <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                    {language === 'kn' ? 'ಭಾಗ 2: ಸ್ಥಳ ಪರಿಶೀಲನೆ ಹಾಗೂ ಸಾಕ್ಷ್ಯ ಸಂಗ್ರಹ' : 'PARAGRAPH 2: SPOT INSPECTION & SCENE OBSERVATIONS'}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{p.body_paragraph_2}</div>
                </div>
              )}

              {/* Paragraph 3 */}
              {p.concluding_paragraph && (
                <div style={{
                  background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px',
                  padding: '14px 16px', fontSize: '13px', lineHeight: '1.8', color: '#1e293b'
                }}>
                  <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                    {language === 'kn' ? 'ಭಾಗ 3: ವಾಚನ, ಸಮ್ಮತಿ ಹಾಗೂ ಮುಕ್ತಾಯ' : 'PARAGRAPH 3: READING OVER, ATTESTATION & CONCLUSION'}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{p.concluding_paragraph}</div>
                </div>
              )}
            </div>
          ) : (
            <div style={{
              background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px',
              padding: '14px', fontSize: '13px', lineHeight: '1.7', color: '#1e293b',
              whiteSpace: 'pre-wrap', minHeight: '60px', maxHeight: '350px', overflowY: 'auto'
            }}>
              {p.panchanama_text || p.scene_description || (language === 'kn' ? 'ಯಾವುದೇ ವಿವರಣೆ ಲಭ್ಯವಿಲ್ಲ.' : 'No detailed narrative recorded.')}
            </div>
          )}
        </FirSectionCard>

        {/* ═══ SECTION 5: Statutory Panch Notice & Consent Documents ═══ */}
        <FirSectionCard
          num="5"
          titleKn="ಶಾಸನಬದ್ಧ ಪಂಚರ ನೋಟಿಸ್ & ಒಪ್ಪಿಗೆ ಪತ್ರಗಳು (ಕಲಂ 179 & ಕಲಂ 190(2) ಬಿಎನ್‌ಎಸ್‌ಎಸ್)"
          titleEn="Statutory Panch Notice & Consent Documents (Sec 179 & Sec 190(2) BNSS / KSP Form 29)"
          badge={
            <span style={{
              background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0',
              padding: '2px 8px', borderRadius: '4px', fontWeight: '700', fontSize: '11px'
            }}>
              {panchas.length} {language === 'kn' ? 'ದಾಖಲೆ ಸೆಟ್‌ಗಳು' : 'Sets Available'}
            </span>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
            {/* Panch 1 Card */}
            <div style={{
              background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                  {language === 'kn' ? 'ಪಂಚರು 1 ಶಾಸನಬದ್ಧ ಕಡತ' : 'Panch #1 Statutory Documents'}
                </span>
                <span style={{ fontSize: '11px', background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>
                  {panchas[0]?.full_name || (language === 'kn' ? 'ಪಂಚರು 1' : 'Panch 1')}
                </span>
              </div>
              <p style={{ fontSize: '12.5px', color: '#475569', margin: '0 0 14px 0', lineHeight: '1.5' }}>
                {language === 'kn'
                  ? 'ಕಲಂ 179 ಬಿಎನ್‌ಎಸ್‌ಎಸ್ ಪೊಲೀಸ್ ನೋಟಿಸ್ ಮತ್ತು ಕೆಎಸ್‌ಪಿ ನಮೂನೆ 29 ರ ಅನ್ವಯ ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರ / ಮುಚ್ಚಳಿಕೆ.'
                  : 'Notice to Panch Witness u/s 179 BNSS and Consent / Undertaking Letter under KSP Form 29 / Sec 190(2) BNSS.'}
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => handlePrintNoticePdf(p.id, 1)}
                  style={{
                    flex: 1, padding: '7px 12px', borderRadius: '6px', background: '#ffffff',
                    border: '1px solid var(--color-border)', color: 'var(--color-navy)',
                    fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                  }}
                >
                  <Printer size={13} style={{ color: 'var(--color-saffron)' }} />
                  {language === 'kn' ? 'ನೋಟಿಸ್ PDF ಮುದ್ರಿಸಿ' : 'Print Notice PDF'}
                </button>
                <button
                  onClick={() => handlePrintConsentPdf(p.id, 1)}
                  style={{
                    flex: 1, padding: '7px 12px', borderRadius: '6px', background: '#ffffff',
                    border: '1px solid var(--color-border)', color: 'var(--color-navy)',
                    fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                  }}
                >
                  <Printer size={13} style={{ color: '#059669' }} />
                  {language === 'kn' ? 'ಒಪ್ಪಿಗೆ ಪತ್ರ PDF' : 'Print Consent PDF'}
                </button>
              </div>
            </div>

            {/* Panch 2 Card */}
            {panchas.length > 1 && (
              <div style={{
                background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '16px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                    {language === 'kn' ? 'ಪಂಚರು 2 ಶಾಸನಬದ್ಧ ಕಡತ' : 'Panch #2 Statutory Documents'}
                  </span>
                  <span style={{ fontSize: '11px', background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>
                    {panchas[1]?.full_name || (language === 'kn' ? 'ಪಂಚರು 2' : 'Panch 2')}
                  </span>
                </div>
                <p style={{ fontSize: '12.5px', color: '#475569', margin: '0 0 14px 0', lineHeight: '1.5' }}>
                  {language === 'kn'
                    ? 'ಕಲಂ 179 ಬಿಎನ್‌ಎಸ್‌ಎಸ್ ಪೊಲೀಸ್ ನೋಟಿಸ್ ಮತ್ತು ಕೆಎಸ್‌ಪಿ ನಮೂನೆ 29 ರ ಅನ್ವಯ ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರ / ಮುಚ್ಚಳಿಕೆ.'
                    : 'Notice to Panch Witness u/s 179 BNSS and Consent / Undertaking Letter under KSP Form 29 / Sec 190(2) BNSS.'}
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => handlePrintNoticePdf(p.id, 2)}
                    style={{
                      flex: 1, padding: '7px 12px', borderRadius: '6px', background: '#ffffff',
                      border: '1px solid var(--color-border)', color: 'var(--color-navy)',
                      fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                    }}
                  >
                    <Printer size={13} style={{ color: 'var(--color-saffron)' }} />
                    {language === 'kn' ? 'ನೋಟಿಸ್ PDF ಮುದ್ರಿಸಿ' : 'Print Notice PDF'}
                  </button>
                  <button
                    onClick={() => handlePrintConsentPdf(p.id, 2)}
                    style={{
                      flex: 1, padding: '7px 12px', borderRadius: '6px', background: '#ffffff',
                      border: '1px solid var(--color-border)', color: 'var(--color-navy)',
                      fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                    }}
                  >
                    <Printer size={13} style={{ color: '#059669' }} />
                    {language === 'kn' ? 'ಒಪ್ಪಿಗೆ ಪತ್ರ PDF' : 'Print Consent PDF'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </FirSectionCard>

        {/* ═══ Audio Statement Recording (Matching Complaint Registry) ═══ */}
        <SystemSectionCard icon={<Mic size={16} style={{ color: 'var(--color-navy)' }} />} title={language === 'kn' ? 'ಸ್ಥಳದಲ್ಲಿ ದಾಖಲಾದ ಅಧಿಕೃತ ಧ್ವನಿ ಮುದ್ರಣ' : 'Official On-Scene Audio Statement Recording'}>
          <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '6px', border: '1px solid var(--color-border)' }}>
            {hasAudio ? (
              <>
                <audio
                  key={audioUrl}
                  controls
                  preload="metadata"
                  style={{ width: '100%', outline: 'none' }}
                  src={audioUrl}
                  onError={(e) => {
                    const tried = e.target.dataset.triedFallback === "true";
                    if (fallbackAudioSrc && !tried) {
                      e.target.dataset.triedFallback = "true";
                      e.target.src = fallbackAudioSrc;
                      try { e.target.load(); } catch (_) {}
                    } else {
                      e.target.onerror = null;
                      const errEl = e.target.parentElement?.querySelector('[data-audio-err]');
                      if (errEl) errEl.style.display = 'block';
                    }
                  }}
                />
                <div data-audio-err style={{ display: 'none', color: '#b91c1c', fontSize: '12px', marginTop: '6px', fontStyle: 'italic' }}>
                  ⚠️ {language === 'kn' ? 'ಧ್ವನಿ ಮುದ್ರಣ ಕಡತವು ಸರ್ವರ್‌ನಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ.' : 'Official audio recording file is unavailable on storage server.'}
                </div>
                <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end' }}>
                  <a href={audioUrl} target="_blank" rel="noreferrer"
                    style={{ fontSize: '11.5px', fontWeight: '600', color: 'var(--color-navy)', textDecoration: 'none' }}>
                    🔊 {language === 'kn' ? 'ಧ್ವನಿ ಮುದ್ರಣವನ್ನು ತೆರೆಯಿರಿ / ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ↗' : 'Open / Download Official Audio Statement ↗'}
                  </a>
                </div>
              </>
            ) : (
              <div style={{ color: '#94a3b8', fontSize: '13px', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Mic size={15} /> {language === 'kn' ? 'ಯಾವುದೇ ಅಧಿಕೃತ ಧ್ವನಿ ಮುದ್ರಣ ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.' : 'No official audio statement attached to this panchanama record.'}
              </div>
            )}
          </div>
        </SystemSectionCard>

        {/* ═══ Supporting Scene Evidence & Media Attachments ═══ */}
        <SystemSectionCard
          icon={<FileText size={16} style={{ color: 'var(--color-navy)' }} />}
          title={`${language === 'kn' ? 'ಸ್ಥಳ ಪರಿಶೀಲನಾ ಸಾಕ್ಷ್ಯಗಳು & ಮಾಧ್ಯಮ ಕಡತಗಳು' : 'Supporting Scene Evidence & Media Attachments'} (${docs.length})`}
        >
          {docs.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {docs.map((doc, i) => {
                const cat = doc.category || 'documents';
                let badgeBg = '#e0f2fe';
                let badgeText = '#0369a1';
                let IconComp = FileText;

                if (cat === 'images' || cat === 'photos') { badgeBg = '#dcfce7'; badgeText = '#15803d'; IconComp = Camera; }
                else if (cat === 'videos' || cat === 'cctv') { badgeBg = '#fee2e2'; badgeText = '#b91c1c'; IconComp = Video; }
                else if (cat === 'audio') { badgeBg = '#f3e8ff'; badgeText = '#7e22ce'; IconComp = Mic; }

                return (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    backgroundColor: '#f8fafc', border: '1px solid var(--color-border)',
                    padding: '0.65rem 0.95rem', borderRadius: '8px', fontSize: '12.5px',
                    flexWrap: 'wrap', gap: '10px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <span style={{ backgroundColor: badgeBg, color: badgeText, padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <IconComp size={13} /> {cat.toUpperCase()}
                      </span>
                      <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>{doc.name}</span>
                      {doc.size && <span style={{ color: '#64748b', fontSize: '11px' }}>({(doc.size / 1024).toFixed(1)} KB)</span>}
                      {doc.sha256_hash && (
                        <span style={{
                          fontSize: '10px',
                          fontFamily: 'monospace',
                          background: '#f1f5f9',
                          color: '#475569',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          border: '1px solid #e2e8f0',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }} title={`SHA-256 Hash: ${doc.sha256_hash}`}>
                          <ShieldCheck size={11} style={{ color: '#059669' }} />
                          <span>SHA-256: {doc.sha256_hash.slice(0, 8)}...{doc.sha256_hash.slice(-6)}</span>
                        </span>
                      )}
                    </div>
                    {doc.url ? (
                      <a href={doc.url} target="_blank" rel="noreferrer" className="btn btn-outline" style={{ fontSize: '11.5px', padding: '0.35rem 0.75rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '4px', color: 'var(--color-navy)', fontWeight: '600' }}>
                        <span>{language === 'kn' ? 'ವೀಕ್ಷಿಸಿ / ಡೌನ್‌ಲೋಡ್' : 'View / Download'}</span> ↗
                      </a>
                    ) : (
                      <span style={{ fontSize: '11px', color: '#64748b', fontStyle: 'italic' }}>
                        {language === 'kn' ? 'ಪ್ರಕರಣದಲ್ಲಿ ದಾಖಲಾಗಿದೆ' : 'Recorded in Case Record'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', fontStyle: 'italic', margin: 0 }}>
              {language === 'kn'
                ? 'ಈ ಪಂಚನಾಮೆಗೆ ಯಾವುದೇ ಸಾಕ್ಷ್ಯಾಧಾರ ಅಥವಾ ಮಾಧ್ಯಮ ಕಡತಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.'
                : 'No supporting documents or evidence files were attached to this panchanama.'}
            </p>
          )}
        </SystemSectionCard>


        {/* Professional Police Delete Confirmation Modal */}
        <PoliceModal
          isOpen={showDeleteModal}
          onClose={() => { if (!isDeleting) setShowDeleteModal(false); }}
          onConfirm={confirmDelete}
          title={{
            en: 'Permanently Delete Panchanama Record?',
            kn: 'ಪಂಚನಾಮೆ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?'
          }}
          message={{
            en: `Are you sure you want to permanently purge Panchanama record ${deleteTarget?.panchanama_ref_no || deleteTarget?.crime_number}? This operation cannot be undone.`,
            kn: `ಪಂಚನಾಮೆ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ${deleteTarget?.panchanama_ref_no || deleteTarget?.crime_number} ಅನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?`
          }}
          confirmText={{
            en: 'Permanently Delete',
            kn: 'ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಿ'
          }}
          variant="danger"
          loading={isDeleting}
        />

        {/* Police Alert Modal */}
        <PoliceModal
          isOpen={alertConfig.isOpen}
          onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
          title={alertConfig.title}
          message={alertConfig.message}
          variant={alertConfig.variant || 'info'}
          isAlert={true}
        />
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. REGISTRY LIST VIEW (Exact Complaint Registry Layout)
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>
      {/* ── Page Header ────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '14px',
        marginBottom: '20px'
      }}>
        <div>
          <div className="ksp-registry-title-row">
            <FolderLock size={26} style={{ color: 'var(--color-saffron)', flexShrink: 0, marginTop: '3px' }} />
            <h1 style={{ fontSize: '22px', fontWeight: '800', color: 'var(--color-navy)', margin: 0, wordBreak: 'break-word' }}>
              {language === 'kn' ? 'ಪಂಚನಾಮೆ ಶಾಸನಬದ್ಧ ನೋಂದಣಿ ಪುಸ್ತಕ' : 'Official Panchanama Statutory Registry'}
            </h1>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: 0 }}>
            {language === 'kn'
              ? 'ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS) ಅಡಿಯಲ್ಲಿನ ಸ್ಥಳ ಪರಿಶೀಲನೆ, ವಾಹನ ಜಪ್ತಿ, ಶೋಧನಾ ಹಾಗೂ ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆಗಳ ಅಧಿಕೃತ ದಾಖಲೆ ಪುಸ್ತಕ.'
              : 'Authorized state repository of spot inspections, vehicle seizures, search & recovery, digital evidence, and property release panchanamas.'}
          </p>
        </div>

        {/* Right Action: New Panchanama */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={() => navigate('/panchanama')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '6px',
              background: 'linear-gradient(135deg, var(--color-saffron) 0%, #b87308 100%)',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: '700',
              border: 'none',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(214, 115, 16, 0.35)',
              transition: 'all 0.15s ease'
            }}
          >
            <Plus size={16} />
            <span>{language === 'kn' ? 'ಹೊಸ ಪಂಚನಾಮೆ ರಚಿಸಿ' : 'New Panchanama'}</span>
          </button>
        </div>
      </div>

      {/* ── Top Executive KPI Bar ────────────────────────────────────────── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '14px',
        marginBottom: '20px'
      }}>
        {/* Card 1: Total Finalized */}
        <div
          onClick={() => { setActiveTab('finalized'); setTypeFilter('all'); }}
          style={{
            background: activeTab === 'finalized' && typeFilter === 'all' ? '#f8fafc' : '#ffffff',
            border: `1.5px solid ${activeTab === 'finalized' && typeFilter === 'all' ? 'var(--color-navy)' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            transition: 'all 0.15s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {language === 'kn' ? 'ಅಂತಿಮಗೊಂಡ ಪಂಚನಾಮೆಗಳು' : 'Finalized Panchanamas'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--color-navy)', marginTop: '4px' }}>
              {stats.finalized || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', marginTop: '2px' }}>
              {language === 'kn' ? 'ಕಾನೂನುಬದ್ಧ ದಾಖಲೆಗಳು' : 'Statutory Valid Records'}
            </div>
          </div>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'rgba(15, 23, 42, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-navy)'
          }}>
            <ShieldCheck size={22} />
          </div>
        </div>

        {/* Card 2: Spot Inspections (Sec 176 BNSS) */}
        <div
          onClick={() => { setActiveTab('finalized'); setTypeFilter('spot_panchanama'); }}
          style={{
            background: typeFilter === 'spot_panchanama' ? '#eff6ff' : '#ffffff',
            border: `1.5px solid ${typeFilter === 'spot_panchanama' ? '#2563eb' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            transition: 'all 0.15s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ' : 'Spot Inspections'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#2563eb', marginTop: '4px' }}>
              {stats.spot || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              Sec 176 BNSS
            </div>
          </div>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'rgba(37, 99, 235, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#2563eb'
          }}>
            <MapPin size={22} />
          </div>
        </div>

        {/* Card 3: Seizures & Recoveries (Sec 105 / 103) */}
        <div
          onClick={() => { setActiveTab('finalized'); setTypeFilter('seizure_panchanama'); }}
          style={{
            background: typeFilter === 'seizure_panchanama' ? '#f0fdf4' : '#ffffff',
            border: `1.5px solid ${typeFilter === 'seizure_panchanama' ? '#059669' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            transition: 'all 0.15s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {language === 'kn' ? 'ಜಪ್ತಿ ಮತ್ತು ಶೋಧನಾ' : 'Seizures & Recoveries'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#059669', marginTop: '4px' }}>
              {stats.seizure_recovery || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              Sec 105 / 103 BNSS
            </div>
          </div>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'rgba(5, 150, 105, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#059669'
          }}>
            <Package size={22} />
          </div>
        </div>

        {/* Card 4: Drafts & Pending */}
        <div
          onClick={() => { setActiveTab('drafts'); setTypeFilter('all'); }}
          style={{
            background: activeTab === 'drafts' ? '#fffbeb' : '#ffffff',
            border: `1.5px solid ${activeTab === 'drafts' ? 'var(--color-saffron)' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            transition: 'all 0.15s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {language === 'kn' ? 'ಕರಡು ಮತ್ತು ಬಾಕಿ' : 'Drafts & Pending'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--color-saffron)', marginTop: '4px' }}>
              {stats.draft || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#b45309', fontWeight: '600', marginTop: '2px' }}>
              {language === 'kn' ? 'ಅಂತಿಮಗೊಳಿಸಬೇಕಾದ ದಾಖಲೆಗಳು' : 'Action Required'}
            </div>
          </div>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'rgba(214, 115, 16, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-saffron)'
          }}>
            <Clock size={22} />
          </div>
        </div>
      </div>

      {/* ── Search & Filter Bar (KSP Workstation Styled Toolbar) ──────────── */}
      <div style={{
        display: 'flex',
        gap: '14px',
        flexWrap: 'wrap',
        alignItems: 'center',
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '14px 18px',
        marginBottom: '20px',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        {/* Search Input Box */}
        <div className="ksp-search-wrapper" style={{ flex: '2 1 280px' }}>
          <Search size={18} style={{ color: 'var(--color-navy)', flexShrink: 0 }} />
          <input
            type="text"
            className="ksp-search-input"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={language === 'kn' ? 'ಅಪರಾಧ ಸಂಖ್ಯೆ, ಪಂಚನಾಮೆ ಉಲ್ಲೇಖ, ಸ್ಥಳ ತೋರಿಸಿದವರು, ಪಂಚರು ಅಥವಾ ಫಿರ್ಯಾದಿದಾರರ ಮೂಲಕ ಹುಡುಕಿ...' : 'Search by Crime No, Ref No, Complainant, Spot Shown By, Panch Witness...'}
          />
          {searchQuery && (
            <button
              type="button"
              className="ksp-search-clear-btn"
              onClick={() => setSearchQuery('')}
              title={language === 'kn' ? 'ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ' : 'Clear search'}
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Panchanama Type Filter Dropdown */}
        <div style={{ flex: '1 1 240px' }}>
          <CustomSelect
            value={typeFilter}
            onChange={val => setTypeFilter(val)}
            options={[
              { value: 'all', label: language === 'kn' ? '— ಎಲ್ಲಾ ಪಂಚನಾಮೆ ಪ್ರಕಾರಗಳು —' : '— All Panchanama Types —' },
              { value: 'spot_panchanama', label: language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ (Spot Panchanama - Sec 176 BNSS)' : 'Spot Panchanama (Sec 176 BNSS)' },
              { value: 'seizure_panchanama', label: language === 'kn' ? 'ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ (Vehicle Seizure - Sec 105 BNSS)' : 'Vehicle Seizure (Sec 105 BNSS)' },
              { value: 'search_raid_panchanama', label: language === 'kn' ? 'ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ (Search & Recovery - Sec 103/185 BNSS)' : 'Search & Recovery (Sec 103/185 BNSS)' },
              { value: 'digital_panchanama', label: language === 'kn' ? 'ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ (Digital Evidence - Sec 63 BSA)' : 'Digital Evidence (Sec 63 BSA)' },
              { value: 'property_release_panchanama', label: language === 'kn' ? 'ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ (Property Release - Sec 497/503 BNSS)' : 'Property Release (Sec 497/503 BNSS)' },
            ]}
            placeholder={language === 'kn' ? '— ಎಲ್ಲಾ ಪ್ರಕಾರಗಳು —' : '— All Panchanama Types —'}
          />
        </div>
      </div>

      {/* ── Tabs & Dossier Controls Toolbar ───────────────────────────────── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '20px'
      }}>
        {/* Left: Finalized vs Draft Tabs */}
        <div style={{ display: 'flex', gap: '8px' }}>
          {[
            { key: 'finalized', label: `${language === 'kn' ? 'ಅಂತಿಮಗೊಂಡ ಪಂಚನಾಮೆಗಳು' : 'Finalized Panchanamas'} (${finalizedRecords.length})` },
            { key: 'drafts', label: `${language === 'kn' ? 'ಕರಡು ಮತ್ತು ಬಾಕಿ' : 'Drafts & Pending'} (${draftRecords.length})` }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.2s',
                background: activeTab === tab.key ? 'var(--color-saffron)' : 'var(--color-white)',
                color: activeTab === tab.key ? '#fff' : 'var(--color-text)',
                boxShadow: activeTab === tab.key ? '0 2px 8px rgba(214,115,16,0.35)' : '0 1px 3px rgba(0,0,0,0.08)',
                border: activeTab === tab.key ? 'none' : '1px solid var(--color-border)'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Right: Crime Dossier Count & Folders Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{
            background: 'rgba(15, 23, 42, 0.06)',
            color: 'var(--color-navy)',
            padding: '5px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            border: '1px solid var(--color-border)'
          }}>
            {groupedByCrime.length} {language === 'kn' ? 'ಅಪರಾಧ ಪ್ರಕರಣಗಳು' : 'Crime Cases'} ({filteredRecords.length} {language === 'kn' ? 'ಪಂಚನಾಮೆಗಳು' : 'Panchanamas'})
          </span>

          <button
            onClick={() => {
              if (collapsedFolders.size === 0) {
                collapseAllFolders(groupedByCrime.map(g => g.key));
              } else {
                expandAllFolders();
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid var(--color-border)',
              background: '#ffffff',
              color: 'var(--color-navy)',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            {collapsedFolders.size === 0
              ? (language === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ಮಡಚಿ' : 'Collapse All')
              : (language === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ವಿಸ್ತರಿಸಿ' : 'Expand All')}
          </button>
        </div>
      </div>

      {/* ── Case Dossier Folders List (Hierarchical Police Case Architecture) ─── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', marginBottom: '20px' }}>
        {paginatedGroups.length > 0 ? (
          paginatedGroups.map((group) => {
            const isCollapsed = collapsedFolders.has(group.key);
            const parsedComp = parseComplainant(group.complainant_name);

            return (
              <div
                key={group.key}
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)',
                  transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
                }}
              >
                {/* Dossier Header Banner (Clickable Accordion Bar) */}
                <div
                  onClick={() => toggleFolder(group.key)}
                  style={{
                    background: '#f8fafc',
                    borderBottom: isCollapsed ? 'none' : '1px solid #e2e8f0',
                    padding: '12px 18px',
                    cursor: 'pointer',
                    userSelect: 'none',
                    transition: 'background-color 0.15s ease'
                  }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                >
                  {/* Top Line: Crime Identifier, Police Station, Complaint Ref & Right Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                    {/* Left: Identifiers */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{
                        background: 'var(--color-navy)',
                        color: '#ffffff',
                        fontWeight: '800',
                        fontSize: '12.5px',
                        padding: '4px 11px',
                        borderRadius: '6px',
                        letterSpacing: '0.03em',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <Shield size={14} style={{ color: 'var(--color-saffron)' }} />
                        <span>{language === 'kn' ? 'ಅಪರಾಧ ಸಂಖ್ಯೆ' : 'CRIME NO'}: {group.crime_number}/{group.crime_year}</span>
                      </span>

                      {group.case_ref_no && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12px',
                          fontFamily: 'monospace',
                          color: 'var(--color-navy)',
                          background: '#ffffff',
                          border: '1px solid #cbd5e1',
                          padding: '4px 10px',
                          borderRadius: '6px'
                        }}>
                          <FileText size={13} style={{ color: '#64748b' }} />
                          <span style={{ fontWeight: '600', color: '#64748b' }}>{language === 'kn' ? 'ದೂರು ಉಲ್ಲೇಖ' : 'Complaint Ref'}:</span>
                          <span style={{ fontWeight: '800', color: 'var(--color-navy)' }}>{group.case_ref_no}</span>
                        </span>
                      )}
                    </div>

                    {/* Right: Attached Count + Add Panchanama + Chevron */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, marginLeft: 'auto' }}>
                      <span style={{
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        border: '1px solid #bfdbfe',
                        padding: '3px 9px',
                        borderRadius: '12px',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        flexShrink: 0,
                        whiteSpace: 'nowrap'
                      }}>
                        <FolderCheck size={13} />
                        <span>
                          {group.items.length} {group.items.length === 1
                            ? (language === 'kn' ? 'ಪಂಚನಾಮೆ' : 'Panchanama')
                            : (language === 'kn' ? 'ಪಂಚನಾಮೆಗಳು' : 'Panchanamas')}
                        </span>
                      </span>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate('/panchanama', {
                            state: {
                              prefillCrimeNumber: group.crime_number,
                              prefillCrimeYear: group.crime_year,
                              prefillCaseRefNo: group.case_ref_no,
                              prefillComplainant: group.complainant_name,
                              prefillSections: group.sections_of_law,
                              prefillStation: group.police_station_name
                            }
                          });
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          background: 'var(--color-saffron)',
                          border: 'none',
                          color: '#ffffff',
                          fontSize: '11.5px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          boxShadow: '0 1px 3px rgba(214, 115, 16, 0.25)',
                          flexShrink: 0,
                          whiteSpace: 'nowrap'
                        }}
                        title={language === 'kn' ? 'ಈ ಅಪರಾಧಕ್ಕೆ ಹೊಸ ಪಂಚನಾಮೆ ಸೇರಿಸಿ' : 'Add Inspection to this Crime Case'}
                      >
                        <Plus size={13} />
                        <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ ಸೇರಿಸಿ' : 'Add Panchanama'}</span>
                      </button>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '26px',
                          height: '26px',
                          borderRadius: '5px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: 'var(--color-navy)',
                          transition: 'transform 0.2s ease',
                          transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)'
                        }}
                      >
                        <ChevronDown size={15} />
                      </div>
                    </div>
                  </div>

                  {/* Sub-line: Clean Complainant Info & Legal Sections */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    marginTop: '9px',
                    paddingTop: '8px',
                    borderTop: '1px solid #e2e8f0',
                    fontSize: '12px'
                  }}>
                    {/* Complainant */}
                    {parsedComp.name && (
                      <div
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}
                        title={parsedComp.full}
                      >
                        <User size={13} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
                        <span style={{ color: 'var(--color-text-secondary)', fontWeight: '600' }}>
                          {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು:' : 'Complainant:'}
                        </span>
                        <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>
                          {parsedComp.name}
                        </span>
                        {parsedComp.sub && (
                          <span style={{ color: '#64748b', fontSize: '11.5px' }}>
                            ({parsedComp.sub})
                          </span>
                        )}
                      </div>
                    )}

                    {/* Sections */}
                    {group.sections_of_law && group.sections_of_law !== 'Under Investigation' && (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ color: 'var(--color-text-secondary)', fontWeight: '600' }}>
                          {language === 'kn' ? 'ಕಾನೂನು ಕಲಂಗಳು:' : 'Sections of Law:'}
                        </span>
                        <span style={{
                          background: '#fef3c7',
                          color: '#92400e',
                          border: '1px solid #fde68a',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: '700'
                        }}>
                          {group.sections_of_law}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Dossier Content: Child Panchanamas Ledger (Expanded) */}
                {!isCollapsed && (
                  <>
                    <div className="desktop-only-table" style={{ overflowX: 'auto', background: '#ffffff', padding: '0' }}>
                      <table className="panchanama-table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: '760px' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                          <th style={{ backgroundColor: '#f8fafc', color: 'var(--color-navy)', padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '2px solid #cbd5e1' }}>
                            {language === 'kn' ? 'ಅನುಕ್ರಮ / ಪಂಚನಾಮೆ ಸಂಖ್ಯೆ' : 'Seq & Reference No'}
                          </th>
                          <th style={{ backgroundColor: '#f8fafc', color: 'var(--color-navy)', padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '2px solid #cbd5e1' }}>
                            {language === 'kn' ? 'ಶಾಸನಬದ್ಧ ಪ್ರಕಾರ ಮತ್ತು ಕಲಂ' : 'Statutory Type & Law'}
                          </th>
                          <th style={{ backgroundColor: '#f8fafc', color: 'var(--color-navy)', padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '2px solid #cbd5e1' }}>
                            {language === 'kn' ? 'ಪರಿಶೀಲನಾ ದಿನಾಂಕ / ಸಮಯ' : 'Inspection Date & Time'}
                          </th>
                          <th style={{ backgroundColor: '#f8fafc', color: 'var(--color-navy)', padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '2px solid #cbd5e1' }}>
                            {language === 'kn' ? 'ಸ್ವತಂತ್ರ ಪಂಚರುಗಳು' : 'Independent Panch Witnesses'}
                          </th>
                          <th style={{ backgroundColor: '#f8fafc', color: 'var(--color-navy)', padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '2px solid #cbd5e1' }}>
                            {language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ' : 'Duty Officer'}
                          </th>
                          <th style={{ backgroundColor: '#f8fafc', color: 'var(--color-navy)', padding: '9px 14px', textAlign: 'right', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '2px solid #cbd5e1' }}>
                            {language === 'kn' ? 'ಕ್ರಮಗಳು' : 'Actions'}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((r, itemIdx) => {
                          const cfg = PANCHANAMA_TYPE_CONFIG[r.panchanama_type] || PANCHANAMA_TYPE_CONFIG.spot_panchanama;
                          const TypeIcon = cfg.icon || MapPin;
                          const isDraft = r.status !== 'finalized';

                          return (
                            <tr
                              key={r.id || itemIdx}
                              style={{
                                background: itemIdx % 2 === 0 ? '#ffffff' : '#f8fafc',
                                borderBottom: '1px solid #e2e8f0',
                                transition: 'background-color 0.15s ease'
                              }}
                              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                              onMouseLeave={e => e.currentTarget.style.backgroundColor = itemIdx % 2 === 0 ? '#ffffff' : '#f8fafc'}
                            >
                              {/* Seq & Ref No */}
                              <td style={{ padding: '11px 14px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{
                                    color: '#475569',
                                    fontSize: '11px',
                                    fontFamily: 'monospace',
                                    fontWeight: '800',
                                    background: '#f1f5f9',
                                    border: '1px solid #cbd5e1',
                                    padding: '2px 6px',
                                    borderRadius: '4px'
                                  }}>
                                    #{itemIdx + 1}
                                  </span>
                                  <div>
                                    <div style={{
                                      fontWeight: '800',
                                      fontSize: '13px',
                                      color: 'var(--color-navy)',
                                      letterSpacing: '0.02em',
                                      fontFamily: 'monospace'
                                    }}>
                                      {r.panchanama_ref_no || `PNCH-${r.crime_number}/${r.crime_year}`}
                                    </div>
                                    <div style={{ marginTop: '2px' }}>
                                      <span style={{
                                        display: 'inline-block',
                                        fontSize: '10px',
                                        fontWeight: '700',
                                        padding: '1px 6px',
                                        borderRadius: '3px',
                                        background: isDraft ? '#fffbeb' : '#ecfdf5',
                                        color: isDraft ? '#b45309' : '#15803d',
                                        border: isDraft ? '1px solid #fde68a' : '1px solid #bbf7d0',
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.04em'
                                      }}>
                                        {isDraft ? (language === 'kn' ? 'ಕರಡು ಹಂತ' : `Draft (Step ${r.draft_step || 1})`) : (language === 'kn' ? 'ಅಂತಿಮಗೊಂಡಿದೆ' : 'Official Finalized')}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Statutory Type & Section */}
                              <td style={{ padding: '11px 14px' }}>
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  background: cfg.bg,
                                  color: cfg.color,
                                  border: `1px solid ${cfg.border}`,
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11.5px',
                                  fontWeight: '700'
                                }}>
                                  <TypeIcon size={12} />
                                  <span>{language === 'kn' ? cfg.labelKn : cfg.labelEn}</span>
                                </span>
                                <div style={{ fontSize: '10.5px', color: 'var(--color-text-secondary)', marginTop: '2px', fontWeight: '500' }}>
                                  {cfg.section}
                                </div>
                              </td>

                              {/* Inspection Date & Time */}
                              <td style={{ padding: '11px 14px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '600', color: 'var(--color-text)' }}>
                                  <Calendar size={13} style={{ color: 'var(--color-text-secondary)', flexShrink: 0 }} />
                                  <span>{r.inspection_date || fmtISTDate(r.created_at)}</span>
                                </div>
                                {(r.start_time || r.end_time) && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                                    <Clock size={11} style={{ flexShrink: 0 }} />
                                    <span>{r.start_time}{r.end_time ? ` – ${r.end_time}` : ''}</span>
                                  </div>
                                )}
                              </td>

                              {/* Independent Panch Witnesses (NO AI AVATARS) */}
                              <td style={{ padding: '11px 14px' }}>
                                {r.panchas_names && r.panchas_names.length > 0 ? (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '600', color: '#1e293b' }}>
                                      <Users size={13} style={{ color: '#64748b', flexShrink: 0 }} />
                                      <span>{r.panchas_names.slice(0, 2).join(' • ')}</span>
                                    </div>
                                    {r.panchas_names.length > 2 && (
                                      <div style={{ fontSize: '10.5px', color: 'var(--color-text-secondary)', paddingLeft: '18px' }}>
                                        +{r.panchas_names.length - 2} {language === 'kn' ? 'ಇತರ ಪಂಚರುಗಳು' : 'more witnesses'}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>—</span>
                                )}
                              </td>

                              {/* Duty Officer */}
                              <td style={{ padding: '11px 14px' }}>
                                <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text)' }}>
                                  {r.io_name || '—'}
                                </div>
                                <div style={{ fontSize: '10.5px', color: 'var(--color-text-secondary)' }}>
                                  {r.io_designation || 'Investigating Officer'}
                                </div>
                              </td>

                              {/* Actions */}
                              <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end' }}>
                                  {isDraft ? (
                                    <button
                                      onClick={() => handleResumeDraft(r)}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        height: '28px',
                                        padding: '0 10px',
                                        fontSize: '11.5px',
                                        fontWeight: '700',
                                        backgroundColor: 'var(--color-saffron)',
                                        color: '#fff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      <Play size={11} />
                                      <span>{language === 'kn' ? 'ಕರಡು ಮುಂದುವರಿಸಿ' : 'Resume Draft'}</span>
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        onClick={() => openRecord(r)}
                                        className="ksp-table-btn-view"
                                        title={language === 'kn' ? 'ವಿವರಗಳನ್ನು ವೀಕ್ಷಿಸಿ' : 'View Full Details'}
                                      >
                                        <Eye size={12} />
                                        <span>{language === 'kn' ? 'ವಿವರಗಳು' : 'Details'}</span>
                                      </button>
                                      <button
                                        onClick={() => handlePrintPdf(r.id)}
                                        className="ksp-table-btn-pdf"
                                        title={language === 'kn' ? 'ಅಧಿಕೃತ PDF ಮುದ್ರಿಸಿ' : 'Print Official PDF'}
                                      >
                                        <Printer size={12} />
                                        <span>PDF</span>
                                      </button>
                                    </>
                                  )}

                                  {isSenior(user) && (
                                    <button
                                      onClick={() => handleDeletePrompt(r)}
                                      className="ksp-table-btn-delete"
                                      title={language === 'kn' ? 'ಪಂಚನಾಮೆ ಅಳಿಸಿ' : 'Delete Panchanama Record'}
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile View (<= 768px): Structured Record Cards — NO HORIZONTAL SCROLL */}
                  <div className="mobile-only-cards" style={{ padding: '10px 8px', background: '#f8fafc' }}>
                    {group.items.map((r, itemIdx) => {
                      const cfg = PANCHANAMA_TYPE_CONFIG[r.panchanama_type] || PANCHANAMA_TYPE_CONFIG.spot_panchanama;
                      const TypeIcon = cfg.icon || MapPin;
                      const isDraft = r.status !== 'finalized';

                      return (
                        <div key={r.id || itemIdx} className="ksp-dossier-mobile-record-card">
                          {/* Card Top: Seq + Ref No + Status Badge */}
                          <div className="ksp-dossier-mobile-card-top">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <span style={{
                                color: '#475569',
                                fontSize: '11px',
                                fontFamily: 'monospace',
                                fontWeight: '800',
                                background: '#f1f5f9',
                                border: '1px solid #cbd5e1',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                flexShrink: 0
                              }}>
                                #{itemIdx + 1}
                              </span>
                              <span className="ksp-dossier-mobile-ref">
                                {r.panchanama_ref_no || `PNCH-${r.crime_number}/${r.crime_year}`}
                              </span>
                            </div>
                            <span style={{
                              display: 'inline-block',
                              fontSize: '10px',
                              fontWeight: '700',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              background: isDraft ? '#fffbeb' : '#ecfdf5',
                              color: isDraft ? '#b45309' : '#15803d',
                              border: isDraft ? '1px solid #fde68a' : '1px solid #bbf7d0',
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                              flexShrink: 0
                            }}>
                              {isDraft ? (language === 'kn' ? 'ಕರಡು ಹಂತ' : `Draft (Step ${r.draft_step || 1})`) : (language === 'kn' ? 'ಅಂತಿಮಗೊಂಡಿದೆ' : 'Official Finalized')}
                            </span>
                          </div>

                          {/* Statutory Type & Section */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              background: cfg.bg,
                              color: cfg.color,
                              border: `1px solid ${cfg.border}`,
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: '700'
                            }}>
                              <TypeIcon size={12} />
                              <span>{language === 'kn' ? cfg.labelKn : cfg.labelEn}</span>
                            </span>
                            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '600' }}>
                              {cfg.section}
                            </span>
                          </div>

                          {/* Meta Grid: Date/Time, Witnesses, Officer */}
                          <div className="ksp-dossier-mobile-meta-grid">
                            <div className="ksp-dossier-mobile-meta-item">
                              <span className="ksp-field-label">{language === 'kn' ? 'ಪರಿಶೀಲನಾ ದಿನಾಂಕ / ಸಮಯ' : 'Inspection Date & Time'}</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '600', color: 'var(--color-navy)' }}>
                                <Calendar size={13} style={{ color: '#64748b', flexShrink: 0 }} />
                                <span>{r.inspection_date || fmtISTDate(r.created_at)}</span>
                                {(r.start_time || r.end_time) && (
                                  <span style={{ color: '#64748b', fontSize: '11px', fontWeight: '500' }}>
                                    • {r.start_time}{r.end_time ? `–${r.end_time}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="ksp-dossier-mobile-meta-item">
                              <span className="ksp-field-label">{language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ' : 'Duty Officer'}</span>
                              <div style={{ fontSize: '12.5px', fontWeight: '600', color: 'var(--color-navy)' }}>
                                {r.io_name || '—'} {r.io_designation ? `(${r.io_designation})` : ''}
                              </div>
                            </div>

                            {r.panchas_names && r.panchas_names.length > 0 && (
                              <div className="ksp-dossier-mobile-meta-item" style={{ gridColumn: '1 / -1' }}>
                                <span className="ksp-field-label">{language === 'kn' ? 'ಸ್ವತಂತ್ರ ಪಂಚರುಗಳು' : 'Independent Panch Witnesses'}</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '600', color: '#1e293b' }}>
                                  <Users size={13} style={{ color: '#64748b', flexShrink: 0 }} />
                                  <span>{r.panchas_names.join(' • ')}</span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Mobile Actions: Touch-friendly full-width or balanced button group */}
                          <div className="ksp-dossier-mobile-actions">
                            {isDraft ? (
                              <button
                                type="button"
                                onClick={() => handleResumeDraft(r)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  height: '34px',
                                  padding: '0 14px',
                                  fontSize: '12px',
                                  fontWeight: '700',
                                  backgroundColor: 'var(--color-saffron)',
                                  color: '#fff',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  flex: '1 1 100%'
                                }}
                              >
                                <Play size={13} />
                                <span>{language === 'kn' ? 'ಕರಡು ಮುಂದುವರಿಸಿ' : 'Resume Draft'}</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openRecord(r)}
                                  className="ksp-table-btn-view"
                                  style={{ height: '34px', fontSize: '12px' }}
                                >
                                  <Eye size={13} />
                                  <span>{language === 'kn' ? 'ವಿವರಗಳು' : 'Details'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrintPdf(r.id)}
                                  className="ksp-table-btn-pdf"
                                  style={{ height: '34px', fontSize: '12px' }}
                                >
                                  <Printer size={13} />
                                  <span>{language === 'kn' ? 'ಪಿಡಿಎಫ್' : 'Print PDF'}</span>
                                </button>
                              </>
                            )}

                            {isSenior(user) && (
                              <button
                                type="button"
                                onClick={() => handleDeletePrompt(r)}
                                className="ksp-table-btn-delete"
                                style={{ height: '34px', fontSize: '12px' }}
                                title={language === 'kn' ? 'ಪಂಚನಾಮೆ ಅಳಿಸಿ' : 'Delete Panchanama Record'}
                              >
                                <Trash2 size={13} />
                                <span>{language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
              </div>
            );
          })
        ) : (
          /* Clean Government Empty State */
          <div style={{
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: '12px',
            padding: '48px 24px',
            textAlign: 'center',
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
          }}>
            <FolderLock size={40} style={{ color: '#94a3b8', margin: '0 auto 12px', display: 'block' }} />
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 6px 0' }}>
              {language === 'kn' ? 'ಯಾವುದೇ ಪಂಚನಾಮೆ ಪ್ರಕರಣಗಳು ಕಂಡುಬಂದಿಲ್ಲ' : 'No Panchanama Crime Dossiers Found'}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: '0 0 18px 0' }}>
              {language === 'kn'
                ? 'ನೀವು ನಮೂದಿಸಿದ ಫಿಲ್ಟರ್‌ಗಳಿಗೆ ಯಾವುದೇ ಪಂಚನಾಮೆ ದಾಖಲೆಗಳು ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ.'
                : 'No inspection records match your current search and category filters.'}
            </p>
            <button
              onClick={() => navigate('/panchanama')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 18px',
                borderRadius: '6px',
                background: 'var(--color-navy)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: '700',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              <Plus size={15} />
              <span>{language === 'kn' ? 'ಹೊಸ ಪಂಚನಾಮೆ ಆರಂಭಿಸಿ' : 'Initiate New Panchanama'}</span>
            </button>
          </div>
        )}
      </div>

        {/* ── Pagination Controls Bar (Exact Match with Complaint Registry) ──────── */}
        {filteredRecords.length > 0 && (
          <div className="ksp-pagination-bar">
            {/* Left: Info & Rows Per Page */}
            <div className="ksp-pagination-left">
              <div className="ksp-pagination-info">
                {language === 'kn'
                  ? `${groupedByCrime.length} ಅಪರಾಧ ಪ್ರಕರಣಗಳಲ್ಲಿ ${indexOfFirstItem + 1}–${Math.min(indexOfLastItem, groupedByCrime.length)} ತೋರಿಸಲಾಗುತ್ತಿದೆ (${filteredRecords.length} ಪಂಚನಾಮೆಗಳು)`
                  : `Showing ${indexOfFirstItem + 1}–${Math.min(indexOfLastItem, groupedByCrime.length)} of ${groupedByCrime.length} Crime Cases (${filteredRecords.length} panchanamas)`
                }
              </div>

              <div className="ksp-pagination-perpage">
                <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: '600', whiteSpace: 'nowrap' }}>
                  {language === 'kn' ? 'ಪ್ರತಿ ಪುಟಕ್ಕೆ:' : 'Per page:'}
                </span>
                <div style={{ width: '68px', flexShrink: 0 }}>
                  <CustomSelect
                    value={itemsPerPage}
                    onChange={val => setItemsPerPage(Number(val))}
                    options={[
                      { value: 5, label: '5' },
                      { value: 10, label: '10' },
                      { value: 25, label: '25' },
                      { value: 50, label: '50' }
                    ]}
                    dropUp={true}
                    buttonStyle={{
                      height: '32px',
                      minHeight: '32px',
                      padding: '0 0.45rem',
                      fontSize: '12px',
                      fontWeight: '700'
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Right: Page Navigation Buttons */}
            <div className="ksp-pagination-right">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={validCurrentPage === 1}
                title={language === 'kn' ? 'ಮೊದಲ ಪುಟ' : 'First Page'}
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: '32px', height: '32px', borderRadius: '6px',
                  border: '1px solid var(--color-border)', background: '#ffffff',
                  color: validCurrentPage === 1 ? '#cbd5e1' : 'var(--color-navy)',
                  cursor: validCurrentPage === 1 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                <ChevronsLeft size={16} />
              </button>

              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={validCurrentPage === 1}
                title={language === 'kn' ? 'ಹಿಂದಿನ ಪುಟ' : 'Previous Page'}
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: '32px', height: '32px', borderRadius: '6px',
                  border: '1px solid var(--color-border)', background: '#ffffff',
                  color: validCurrentPage === 1 ? '#cbd5e1' : 'var(--color-navy)',
                  cursor: validCurrentPage === 1 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                <ChevronLeft size={16} />
              </button>

              {/* Page Number Buttons */}
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - validCurrentPage) <= 1)
                .map((pageNum, i, arr) => {
                  const showEllipsis = i > 0 && pageNum - arr[i - 1] > 1;
                  return (
                    <React.Fragment key={pageNum}>
                      {showEllipsis && <span style={{ padding: '0 4px', color: '#94a3b8', fontSize: '12px' }}>...</span>}
                      <button
                        onClick={() => setCurrentPage(pageNum)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          minWidth: '32px', height: '32px', padding: '0 8px', borderRadius: '6px',
                          border: pageNum === validCurrentPage ? 'none' : '1px solid var(--color-border)',
                          background: pageNum === validCurrentPage ? 'var(--color-saffron)' : '#ffffff',
                          color: pageNum === validCurrentPage ? '#ffffff' : 'var(--color-navy)',
                          fontWeight: pageNum === validCurrentPage ? '800' : '600',
                          fontSize: '12.5px', cursor: 'pointer',
                          boxShadow: pageNum === validCurrentPage ? '0 2px 6px rgba(214,115,16,0.35)' : 'none',
                          transition: 'all 0.15s'
                        }}
                      >
                        {pageNum}
                      </button>
                    </React.Fragment>
                  );
                })}

              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={validCurrentPage === totalPages}
                title={language === 'kn' ? 'ಮುಂದಿನ ಪುಟ' : 'Next Page'}
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: '32px', height: '32px', borderRadius: '6px',
                  border: '1px solid var(--color-border)', background: '#ffffff',
                  color: validCurrentPage === totalPages ? '#cbd5e1' : 'var(--color-navy)',
                  cursor: validCurrentPage === totalPages ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                <ChevronRight size={16} />
              </button>

              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={validCurrentPage === totalPages}
                title={language === 'kn' ? 'ಕೊನೆಯ ಪುಟ' : 'Last Page'}
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: '32px', height: '32px', borderRadius: '6px',
                  border: '1px solid var(--color-border)', background: '#ffffff',
                  color: validCurrentPage === totalPages ? '#cbd5e1' : 'var(--color-navy)',
                  cursor: validCurrentPage === totalPages ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                <ChevronsRight size={16} />
              </button>
            </div>
          </div>
        )}

      {/* Professional Police Delete Confirmation Modal */}
      <PoliceModal
        isOpen={showDeleteModal}
        onClose={() => { if (!isDeleting) setShowDeleteModal(false); }}
        onConfirm={confirmDelete}
        title={{
          en: 'Permanently Delete Panchanama Record?',
          kn: 'ಪಂಚನಾಮೆ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?'
        }}
        message={{
          en: `Are you sure you want to permanently delete Panchanama record ${deleteTarget?.panchanama_ref_no || deleteTarget?.crime_number}? This operation cannot be undone.`,
          kn: `ಪಂಚನಾಮೆ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ${deleteTarget?.panchanama_ref_no || deleteTarget?.crime_number} ಅನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?`
        }}
        confirmText={{
          en: 'Permanently Delete',
          kn: 'ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಿ'
        }}
        variant="danger"
        loading={isDeleting}
      />

      {/* Professional Police Alert Modal */}
      <PoliceModal
        isOpen={alertConfig.isOpen}
        onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant || 'info'}
        isAlert={true}
      />
    </div>
  );
};

export default PanchanamaRegistryPage;
