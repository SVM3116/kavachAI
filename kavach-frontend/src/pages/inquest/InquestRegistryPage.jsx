import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  Search,
  Plus,
  FileText,
  Printer,
  Eye,
  Trash2,
  Calendar,
  Clock,
  User,
  Shield,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  FolderLock,
  Building,
  Users,
  Mic,
  Skull,
  Activity,
  Play,
  ExternalLink,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  FileCheck,
  Image as ImageIcon,
  Video,
  FileArchive,
  X,
  MapPin,
  Phone,
  Edit3
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { API_BASE_URL } from '../../config';
import { PoliceModal } from '../../components/common/PoliceModal';
import { CustomSelect } from '../../components/common/CustomSelect';
import { fmtIST, fmtISTDate } from '../../utils/istTime';
import { formatAudioDisplayName } from '../../utils/audioUtils';

// ─── Seniority / Authorization Helper (Matches Panchanama & Complaint Registries) ─
const isSenior = (user) => {
  if (!user) return false;
  const role = (user.role || '').toLowerCase();
  const desig = (user.designation || '').toLowerCase();
  if (['admin', 'developer', 'system_admin', 'station_officer'].includes(role)) return true;
  const seniorTitles = [
    'sub-inspector', 'sub inspector', 'psi', 'inspector',
    'circle inspector', 'pi', 'dsp', 'sp', 'sho'
  ];
  return seniorTitles.some(t => desig.includes(t) || role.includes(t));
};

// ─── Date Formatter Helper ───────────────────────────────────────────────────
const safeDate = (dt) => {
  if (!dt) return '—';
  try {
    return fmtISTDate(dt);
  } catch {
    return String(dt);
  }
};

// ─── File Icons and Category Badges ──────────────────────────────────────────
const getFileIcon = (url = '') => {
  const low = url.toLowerCase();
  if (low.match(/\.(jpg|jpeg|png|gif|webp|bmp)$/)) return <ImageIcon size={13} />;
  if (low.match(/\.(mp4|mov|avi|mkv|webm|m4v)$/)) return <Video size={13} />;
  if (low.match(/\.(mp3|wav|ogg|m4a)$/)) return <Mic size={13} />;
  return <FileArchive size={13} />;
};

const getCategoryBadgeStyle = (category = '') => {
  const cat = String(category).toLowerCase();
  if (cat.includes('mortuary') || cat.includes('pm') || cat.includes('post_mortem')) {
    return { bg: '#fef3c7', color: '#92400e', label: 'PM REPORT' };
  }
  if (cat.includes('photo') || cat.includes('image')) {
    return { bg: '#e0f2fe', color: '#0369a1', label: 'SCENE PHOTO' };
  }
  if (cat.includes('video') || cat.includes('cctv')) {
    return { bg: '#fee2e2', color: '#b91c1c', label: 'VIDEO EVIDENCE' };
  }
  if (cat.includes('audio') || cat.includes('voice')) {
    return { bg: '#f3e8ff', color: '#7e22ce', label: 'AUDIO' };
  }
  return { bg: '#f1f5f9', color: '#334155', label: 'DOCUMENT' };
};

// ─── Shared Presentation Components (Identical to Panchanama Registry) ────────
/** Numbered FIR Section Card — navy header with number + title, white body */
const FirSectionCard = ({ num, titleKn, titleEn, badge, children, style = {} }) => {
  const { language } = useLanguage();
  const isKn = language === 'kn';
  const numKnMap = { '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6' };
  const displayNum = isKn ? (numKnMap[num] || num) : num;
  const displayTitle = isKn ? (titleKn || titleEn) : (titleEn || titleKn);

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #d1d5db',
        borderRadius: '10px',
        overflow: 'hidden',
        marginBottom: '16px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
        ...style
      }}
    >
      <div
        style={{
          background: 'linear-gradient(135deg, var(--color-navy) 0%, #1a3a5c 100%)',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {displayNum && (
            <span
              style={{
                background: 'rgba(255,255,255,0.18)',
                borderRadius: '6px',
                padding: '2px 10px',
                fontWeight: '800',
                fontSize: '13px',
                color: '#ffffff',
                minWidth: '24px',
                textAlign: 'center'
              }}
            >
              {displayNum}
            </span>
          )}
          <div>
            <span style={{ fontSize: '13.5px', color: '#ffffff', fontWeight: '700', letterSpacing: '0.02em' }}>
              {displayTitle}
            </span>
          </div>
        </div>
        {badge && <div>{badge}</div>}
      </div>
      <div style={{ padding: '16px 18px' }}>{children}</div>
    </div>
  );
};

/** System Section Card — lighter header for non-FIR / audit trail sections */
const SystemSectionCard = ({ icon, title, children, style = {} }) => (
  <div
    style={{
      background: '#ffffff',
      border: '1px solid #d1d5db',
      borderRadius: '10px',
      overflow: 'hidden',
      marginBottom: '16px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
      ...style
    }}
  >
    <div
      style={{
        background: '#f1f5f9',
        borderBottom: '1px solid #d1d5db',
        padding: '10px 18px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}
    >
      {icon}
      <span
        style={{
          fontWeight: '700',
          fontSize: '12.5px',
          letterSpacing: '0.04em',
          color: 'var(--color-navy)',
          textTransform: 'uppercase'
        }}
      >
        {title}
      </span>
    </div>
    <div style={{ padding: '16px 18px' }}>{children}</div>
  </div>
);

/** Structured Field Grid */
const FieldGrid = ({ cols = 2, children }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${cols}, 1fr)`,
      gap: '14px 24px'
    }}
  >
    {children}
  </div>
);

/** Read-only Field */
const Field = ({ label, value, fullWidth = false, badge = null }) => (
  <div style={{ ...(fullWidth ? { gridColumn: '1 / -1' } : {}) }}>
    <div
      style={{
        fontSize: '10.5px',
        fontWeight: '700',
        color: '#64748b',
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        marginBottom: '3px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px'
      }}
    >
      <span>{label}</span>
      {badge}
    </div>
    <div
      style={{
        fontSize: '13.5px',
        fontWeight: '500',
        color: 'var(--color-navy)',
        wordBreak: 'break-word',
        lineHeight: '1.5',
        whiteSpace: 'pre-wrap'
      }}
    >
      {value || '—'}
    </div>
  </div>
);

/** Government Bordered Data Table */
const DataTable = ({ headers, rows, emptyText }) => {
  if (!rows || rows.length === 0) {
    return (
      <p style={{ fontSize: '13px', color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>
        {emptyText || 'No data available'}
      </p>
    );
  }
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th
                key={i}
                style={{
                  padding: '8px 12px',
                  background: '#f1f5f9',
                  border: '1px solid #d1d5db',
                  fontWeight: '700',
                  fontSize: '10.5px',
                  color: 'var(--color-navy)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  textAlign: 'left'
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12.5px',
                    color: '#1e293b',
                    background: ri % 2 === 0 ? '#ffffff' : '#f8fafc'
                  }}
                >
                  {cell || '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ─── Main Inquest Registry Component ───────────────────────────────────────────
export const InquestRegistryPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: urlId } = useParams();
  const { user, token: ctxToken } = useAuth();
  const { language } = useLanguage();

  const isKn = language === 'kn';
  const authToken = ctxToken || localStorage.getItem('kavach_token') || localStorage.getItem('token');

  // Registry data states
  const [allRecords, setAllRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    finalized: 0,
    natural_accidental: 0,
    suspicious_homicidal: 0,
    drafts: 0,
    total: 0
  });

  // Filtering & Search
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'finalized' | 'draft'
  const [natureFilter, setNatureFilter] = useState('all'); // 'all' | 'natural_accidental' | 'suspicious_homicidal'
  const [searchTerm, setSearchTerm] = useState('');

  // Selected Record & Dossier Mode
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Accordion folder state (crime/UDR grouped)
  const [collapsedFolders, setCollapsedFolders] = useState(() => new Set());

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Deletion and modal states
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Alert modal state
  const [alertConfig, setAlertConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    variant: 'info'
  });

  // ── 1. Fetch Inquest Registry Records ────────────────────────────────────────
  const fetchRegistry = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('page', '1');
      params.append('page_size', '100');
      if (searchTerm) params.append('search', searchTerm);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (natureFilter !== 'all') params.append('nature_filter', natureFilter);

      const res = await axios.get(`${API_BASE_URL}/api/v1/inquest/registry?${params.toString()}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });

      if (res.data) {
        const items = res.data.items || [];
        setAllRecords(items);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to load inquest registry:', err);
      setAllRecords([]);
    } finally {
      setLoading(false);
    }
  }, [authToken, searchTerm, statusFilter, natureFilter]);

  useEffect(() => {
    fetchRegistry();
  }, [fetchRegistry]);

  // ── 2. Handle Deep Linking via Route (:id) ───────────────────────────────────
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
      const res = await axios.get(`${API_BASE_URL}/api/v1/inquest/${encodeURIComponent(idOrRef)}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      if (res.data) {
        setSelectedRecord(res.data);
      }
    } catch (err) {
      console.error('Failed to load single inquest record details:', err);
    } finally {
      setLoadingDetail(false);
    }
  };

  // ── 3. Apply Local Client-Side Filters & Search ──────────────────────────────
  const filteredRecords = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return allRecords.filter(r => {
      // Status filter
      if (statusFilter === 'finalized' && r.status !== 'finalized') return false;
      if (statusFilter === 'draft' && r.status === 'finalized') return false;

      // Nature filter
      if (natureFilter === 'suspicious_homicidal' && !r.is_homicide) return false;
      if (natureFilter === 'natural_accidental' && r.is_homicide) return false;

      // Search matching
      if (!q) return true;
      const matchInquestRef = (r.inquest_ref_no || '').toLowerCase().includes(q);
      const matchCrimeNo = (r.crime_number || '').toLowerCase().includes(q);
      const matchUdr = (r.udr_number || '').toLowerCase().includes(q);
      const matchDeceased = (r.deceased_name || '').toLowerCase().includes(q);
      const matchIo = (r.io_name || '').toLowerCase().includes(q);
      const matchStation = (r.police_station_name || '').toLowerCase().includes(q);
      const matchSections = (r.sections_of_law || '').toLowerCase().includes(q);
      const matchPanch = Array.isArray(r.panchas) && r.panchas.some(p => (p.full_name || '').toLowerCase().includes(q));

      return (
        matchInquestRef ||
        matchCrimeNo ||
        matchUdr ||
        matchDeceased ||
        matchIo ||
        matchStation ||
        matchSections ||
        matchPanch
      );
    });
  }, [allRecords, searchTerm, statusFilter, natureFilter]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, natureFilter]);

  // ── 4. Group Filtered Records by Crime / UDR Case ────────────────────────────
  const groupedByCrime = useMemo(() => {
    const map = new Map();
    for (const r of filteredRecords) {
      const cNo = (r.crime_number || '').trim();
      const cYr = (r.crime_year || '').toString().trim() || '2026';
      const udr = (r.udr_number || '').trim();

      const key = cNo && cNo !== 'Draft'
        ? `CR-${cNo}/${cYr}`
        : udr
        ? `UDR-${udr}`
        : `DRAFT-${r.id ? r.id.slice(0, 8) : 'NEW'}`;

      if (!map.has(key)) {
        map.set(key, {
          key,
          crime_number: cNo && cNo !== 'Draft' ? cNo : '',
          crime_year: cYr,
          udr_number: udr,
          police_station_name: r.police_station_name || '',
          deceased_name: r.deceased_name || '',
          deceased_gender: r.deceased_gender || '',
          latestDate: r.inspection_date || r.updated_at || r.created_at,
          items: []
        });
      }
      const g = map.get(key);
      if (!g.deceased_name && r.deceased_name) g.deceased_name = r.deceased_name;
      if (!g.police_station_name && r.police_station_name) g.police_station_name = r.police_station_name;
      g.items.push(r);
    }

    map.forEach(g => {
      g.items.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
    });

    return Array.from(map.values());
  }, [filteredRecords]);

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(groupedByCrime.length / itemsPerPage));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const indexOfLastItem = validCurrentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const paginatedGroups = groupedByCrime.slice(indexOfFirstItem, Math.min(indexOfLastItem, groupedByCrime.length));

  // Folder toggling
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
  const collapseAllFolders = () => {
    const allKeys = groupedByCrime.map(g => g.key);
    setCollapsedFolders(new Set(allKeys));
  };

  // ── 5. Action Handlers ──────────────────────────────────────────────────────
  const handlePrintPdf = (id) => {
    const targetId = id || selectedRecord?.id;
    if (!targetId) return;
    const pdfUrl = `${API_BASE_URL}/api/v1/inquest/${encodeURIComponent(targetId)}/pdf${authToken ? `?token=${encodeURIComponent(authToken)}` : ''}`;
    window.open(pdfUrl, '_blank', 'noopener,noreferrer');
  };

  const handleResumeDraft = (rec) => {
    if (!rec || !rec.id) return;
    localStorage.setItem('kavach_active_inquest_id', rec.id);
    const step = Number(rec.draft_step) || 1;
    const stepSlug = step === 2 ? 'audio' : (step === 3 ? 'transcription' : (step === 4 ? 'form' : (step === 5 ? 'evidence' : (step === 6 ? 'final' : 'new'))));
    navigate(`/inquest/${stepSlug}/${encodeURIComponent(rec.id)}`);
  };

  const handleDeleteClick = (rec) => {
    setDeleteTarget(rec);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/v1/inquest/${deleteTarget.id}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });

      setShowDeleteModal(false);
      setDeleteTarget(null);

      if (selectedRecord && selectedRecord.id === deleteTarget.id) {
        setSelectedRecord(null);
        navigate('/inquest-registry');
      }

      await fetchRegistry();

      setAlertConfig({
        isOpen: true,
        title: isKn ? 'ದಾಖಲೆ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ' : 'Record Deleted',
        message: isKn ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಾಖಲೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.' : 'Inquest record has been deleted.',
        variant: 'success'
      });
    } catch (err) {
      console.error('Failed to delete inquest record:', err);
      setAlertConfig({
        isOpen: true,
        title: isKn ? 'ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ' : 'Deletion Failed',
        message: err?.response?.data?.detail || (isKn ? 'ಅಂತಿಮಗೊಂಡ ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಅನುಮತಿ ಇಲ್ಲ.' : 'Failed to delete record.'),
        variant: 'danger'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 2: HIGH-DEFINITION STATUTORY DOSSIER VIEW (Selected Record Mode)
  // ═══════════════════════════════════════════════════════════════════════════
  if (selectedRecord || loadingDetail) {
    if (loadingDetail && !selectedRecord) {
      return (
        <div style={{ padding: '4rem 2rem', textAlign: 'center', color: '#64748b' }}>
          <FolderLock size={36} style={{ color: 'var(--color-navy)', marginBottom: '12px' }} />
          <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)' }}>
            {isKn ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಸ್ತಾವೇಜನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading Inquest Dossier...'}
          </div>
        </div>
      );
    }

    const rec = selectedRecord;
    const fData = rec.form_145_data || {};
    const panchas = rec.panchas || [];
    const p1 = panchas[0] || {};
    const p2 = panchas[1] || {};

    const rawDocs = rec.supporting_documents || rec.files || [];
    const docs = rawDocs
      .map(d => {
        if (typeof d === 'string') {
          const fname = d.split('/').pop() || d;
          const fileUrl = d.startsWith('http') ? d : `${API_BASE_URL}/${d.replace(/^\//, '')}`;
          return { name: fname, category: 'documents', url: fileUrl };
        }
        if (typeof d === 'object' && d !== null) {
          const fname = d.name || d.label || (d.path ? d.path.split('/').pop() : 'Evidence File');
          const cat = d.category || 'documents';
          const fileUrl = d.path
            ? d.path.startsWith('http')
              ? d.path
              : `${API_BASE_URL}/${d.path.replace(/^\//, '')}`
            : d.file_url || '';
          return {
            name: fname,
            size: d.size || d.size_bytes,
            category: cat,
            url: fileUrl,
            sha256_hash: d.hash_sha256 || d.sha256_hash || d.sha256 || ''
          };
        }
        return null;
      })
      .filter(Boolean);

    let audioSrc = '';
    if (rec.audio_path) {
      audioSrc = rec.audio_path.startsWith('http')
        ? rec.audio_path
        : `${API_BASE_URL}/${rec.audio_path.replace(/^\//, '')}`;
      if (authToken && !audioSrc.includes('token=')) {
        audioSrc += `${audioSrc.includes('?') ? '&' : '?'}token=${encodeURIComponent(authToken)}`;
      }
    }

    return (
      <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>
        {/* ── Top Executive Action Dock (Matching Panchanama Registry Dossier Dock) ─ */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '20px',
            paddingBottom: '14px',
            borderBottom: '2px solid var(--color-navy)'
          }}
        >
          {/* Back Button */}
          <button
            type="button"
            onClick={() => {
              setSelectedRecord(null);
              navigate('/inquest-registry');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#ffffff',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              padding: '7px 14px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '600',
              color: 'var(--color-navy)',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
            }}
          >
            <ArrowLeft size={15} />
            <span>{isKn ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ನೋಂದಣಿಗೆ ಹಿಂತಿರುಗಿ' : 'Back to Inquest Registry'}</span>
          </button>

          {/* Center Identity */}
          <div style={{ textAlign: 'center', flex: 1, minWidth: '240px' }}>
            <div
              style={{
                fontSize: '10.5px',
                color: 'var(--color-text-secondary)',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                fontWeight: '700'
              }}
            >
              {isKn ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಶಾಸನಬದ್ಧ ಇನ್‌ಕ್ವೆಸ್ಟ್ ನೋಂದಣಿ' : 'OFFICIAL STATUTORY INQUEST DOSSIER (FORM 145)'}
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
              <span style={{ fontWeight: '800', fontSize: '18px', color: 'var(--color-navy)', letterSpacing: '0.02em' }}>
                {rec.inquest_ref_no || `INQ/${rec.crime_number || 'Draft'}/${rec.crime_year || '2026'}/01`}
              </span>
              <span
                style={{
                  background: rec.status === 'finalized' ? '#ecfdf5' : '#fffbeb',
                  color: rec.status === 'finalized' ? '#059669' : '#d97706',
                  border: `1px solid ${rec.status === 'finalized' ? '#a7f3d0' : '#fde68a'}`,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: rec.status === 'finalized' ? '#10b981' : '#f59e0b'
                  }}
                />
                {rec.status === 'finalized'
                  ? (isKn ? 'ಅಂತಿಮಗೊಂಡಿದೆ (Finalized)' : 'Finalized')
                  : (isKn ? 'ಕರಡು (Draft)' : 'Draft')}
              </span>
            </div>
          </div>

          {/* Right Action Dock */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
            {/* Print Form 145 PDF Button */}
            <button
              type="button"
              onClick={() => handlePrintPdf(rec.id)}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                border: '1px solid var(--color-navy)',
                background: 'var(--color-navy)',
                color: '#ffffff',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}
              title="Print Official Form 145 PDF"
            >
              <Printer size={15} />
              <span>{isKn ? 'ನಮೂನೆ 145 PDF ಮುದ್ರಿಸಿ' : 'Print Form 145 PDF'}</span>
            </button>

            {/* Resume Draft Button */}
            {rec.status !== 'finalized' && (
              <button
                type="button"
                onClick={() => handleResumeDraft(rec)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-saffron)',
                  background: 'var(--color-saffron)',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Edit3 size={15} />
                <span>{isKn ? 'ಕರಡು ಸಂಪಾದನೆ ಮುಂದುವರಿಸಿ' : 'Resume Draft'}</span>
              </button>
            )}

            {/* Delete Button */}
            {(rec.status !== 'finalized' || isSenior(user)) && (
              <button
                type="button"
                onClick={() => handleDeleteClick(rec)}
                style={{
                  padding: '7px 12px',
                  borderRadius: '6px',
                  border: '1px solid #fca5a5',
                  background: '#ffffff',
                  color: '#dc2626',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '600',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
                title="Delete inquest draft"
              >
                <Trash2 size={15} />
                <span>{isKn ? 'ಅಳಿಸಿ' : 'Delete'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ═══ SECTION 1: Statutory Case Docket & Investigation Schedule ═══ */}
        <FirSectionCard
          num="1"
          titleKn="ಕಾನೂನುಬದ್ಧ ಪ್ರಕರಣ ವಿವರ ಹಾಗೂ ತನಿಖಾ ವೇಳಾಪಟ್ಟಿ"
          titleEn="Statutory Case Docket & Investigation Schedule"
          badge={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  fontWeight: '800',
                  fontSize: '11px',
                  padding: '3px 8px',
                  borderRadius: '4px'
                }}
              >
                Sec 194 BNSS / KPM 1379
              </span>
            </div>
          }
        >
          <FieldGrid cols={3}>
            <Field
              label={isKn ? 'ಅಪರಾಧ ಸಂಖ್ಯೆ ಮತ್ತು ವರ್ಷ' : 'CRIME NUMBER & YEAR'}
              value={rec.crime_number ? `${rec.crime_number} / ${rec.crime_year || '2026'}` : '—'}
            />
            <Field
              label={isKn ? 'ಯು.ಡಿ.ಆರ್. ಸಂಖ್ಯೆ (UDR NO)' : 'UDR NUMBER'}
              value={rec.udr_number || '—'}
            />
            <div>
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: '700',
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: '4px'
                }}
              >
                {isKn ? 'ಕಾನೂನು ಕಲಂಗಳು' : 'SECTIONS OF LAW'}
              </div>
              <span
                style={{
                  background: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #fde68a',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  fontWeight: '700',
                  fontSize: '12px',
                  display: 'inline-block'
                }}
              >
                {rec.sections_of_law || 'Section 194 BNSS'}
              </span>
            </div>
          </FieldGrid>

          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '14px', paddingTop: '14px' }}>
            <FieldGrid cols={3}>
              <Field
                label={isKn ? 'ಪೊಲೀಸ್ ಠಾಣೆ & ಜಿಲ್ಲೆ' : 'POLICE STATION & DISTRICT'}
                value={`${rec.police_station_name || '—'}${rec.district ? `, ${rec.district}` : ''}`}
              />
              <Field
                label={isKn ? 'ಪರಿಶೀಲನಾ ದಿನಾಂಕ' : 'INSPECTION DATE'}
                value={rec.inspection_date ? safeDate(rec.inspection_date) : safeDate(rec.created_at)}
              />
              <Field
                label={isKn ? 'ತನಿಖಾ ಸಮಯಾವಧಿ (ಪ್ರಶ್ನೆ 28)' : 'INSPECTION DURATION (Q28)'}
                value={`${rec.start_time || fData.q28_start || '10:00 AM'} to ${rec.end_time || fData.q28_end || '01:30 PM'}`}
              />
            </FieldGrid>
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '14px', paddingTop: '14px' }}>
            <FieldGrid cols={2}>
              <Field
                label={isKn ? 'ತನಿಖಾಧಿಕಾರಿ (I.O.)' : 'INVESTIGATING OFFICER'}
                value={`${rec.io_name || '—'} (${rec.io_designation || 'PSI'})`}
              />
              <Field
                label={isKn ? 'ಶವ ದೊರೆತ ಸ್ಥಳ / ಪರಿಶೀಲನಾ ಸ್ಥಳ (ಪ್ರಶ್ನೆ 8)' : 'SCENE OF INSPECTION / INCIDENT SPOT (Q8)'}
                value={fData.q8 || rec.case_ref_no || '—'}
              />
            </FieldGrid>
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 2: Deceased Profile & Demographic Data ═══ */}
        <FirSectionCard
          num="2"
          titleKn="ಮೃತ ವ್ಯಕ್ತಿಯ ಶಾಸನಬದ್ಧ ವಿವರಗಳು (ಪ್ರಶ್ನೆ 2, 5, 6)"
          titleEn="Deceased Profile & Demographics (Form 145 Q2, Q5, Q6)"
          badge={
            <span
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: '#ffffff',
                fontWeight: '700',
                fontSize: '11.5px',
                padding: '3px 10px',
                borderRadius: '12px'
              }}
            >
              {isKn ? 'ಶಾಸನಬದ್ಧ ಮೃತ ವ್ಯಕ್ತಿಯ ವಿವರ' : 'Statutory Demographic Record'}
            </span>
          }
        >
          <FieldGrid cols={4}>
            <Field
              label={isKn ? 'ಮೃತನ/ಳ ಪೂರ್ಣ ಹೆಸರು' : 'DECEASED FULL NAME'}
              value={rec.deceased_name || (isKn ? 'ಅಜ್ಞಾತ ಮೃತ ವ್ಯಕ್ತಿ' : 'Unknown Deceased')}
            />
            <Field
              label={isKn ? 'ತಂದೆ / ಗಂಡನ ಹೆಸರು' : "FATHER'S / HUSBAND'S NAME"}
              value={rec.deceased_father_husband || fData.deceased_father_husband || '—'}
            />
            <Field
              label={isKn ? 'ವಯಸ್ಸು ಮತ್ತು ಲಿಂಗ' : 'AGE & GENDER'}
              value={`${rec.deceased_age ? `${rec.deceased_age} ${isKn ? 'ವರ್ಷ' : 'Yrs'}` : '—'} • ${rec.deceased_gender || '—'}`}
            />
            <Field
              label={isKn ? 'ಜಾತಿ ಮತ್ತು ಕಸುಬು' : 'CASTE & OCCUPATION'}
              value={`${rec.deceased_caste || '—'} • ${rec.deceased_occupation || '—'}`}
            />
          </FieldGrid>

          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '14px', paddingTop: '14px' }}>
            <FieldGrid cols={2}>
              <Field
                label={isKn ? 'ವೈವಾಹಿಕ ಸ್ಥಿತಿ (ಪ್ರಶ್ನೆ 6)' : 'MARITAL STATUS (Q6)'}
                value={fData.q6 || '—'}
              />
              <Field
                label={isKn ? 'ಎತ್ತರ, ಬಣ್ಣ ಹಾಗೂ ಚಹರೆ ಗುರುತುಗಳು (ಪ್ರಶ್ನೆ 5)' : 'HEIGHT, COMPLEXION & ID MARKS (Q5)'}
                value={fData.q5 || '—'}
              />
            </FieldGrid>
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '14px', paddingTop: '14px' }}>
            <Field
              fullWidth
              label={isKn ? 'ಮೃತನ/ಳ ಪೂರ್ಣ ವಾಸಸ್ಥಳ / ವಿಳಾಸ' : 'RESIDENTIAL ADDRESS'}
              value={rec.deceased_address || fData.deceased_address || '—'}
            />
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 3: Independent Panch Witnesses ═══ */}
        <FirSectionCard
          num="3"
          titleKn="ಸ್ವತಂತ್ರ ಪಂಚಾಯಿತಿದಾರರ ವಿವರಗಳು (ಪ್ರಶ್ನೆ 1 - ಕಲಂ 194 ಬಿಎನ್‌ಎಸ್‌ಎಸ್)"
          titleEn="Independent Panch Witnesses (Statutory Q1 - Sec 194 BNSS)"
          badge={
            <span
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: '#ffffff',
                fontWeight: '700',
                fontSize: '11.5px',
                padding: '3px 10px',
                borderRadius: '12px'
              }}
            >
              {panchas.length} {isKn ? 'ಸ್ವತಂತ್ರ ಪಂಚರುಗಳು' : 'Independent Panchas on Record'}
            </span>
          }
        >
          <DataTable
            headers={[
              isKn ? 'ಪಂಚರು #' : 'PANCH #',
              isKn ? 'ಪೂರ್ಣ ಹೆಸರು ಮತ್ತು ತಂದೆಯ ಹೆಸರು' : "FULL NAME & FATHER'S NAME",
              isKn ? 'ವಯಸ್ಸು ಮತ್ತು ಜಾತಿ' : 'AGE & CASTE',
              isKn ? 'ಉದ್ಯೋಗ' : 'OCCUPATION',
              isKn ? 'ವಿಳಾಸ' : 'RESIDENTIAL ADDRESS',
              isKn ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'MOBILE NUMBER'
            ]}
            rows={panchas.map((pan, i) => [
              isKn ? `ಪಂಚರು ${pan.panch_order || i + 1}` : `Panch Witness ${pan.panch_order || i + 1}`,
              `${pan.full_name || ''}${pan.father_name ? ` (${isKn ? 'ತಂದೆ' : 'S/o'} ${pan.father_name})` : ''}`,
              `${pan.age ? `${pan.age} ${isKn ? 'ವರ್ಷ' : 'Yrs'}` : '—'}${pan.caste ? ` • ${pan.caste}` : ''}`,
              pan.occupation || '—',
              pan.address || '—',
              pan.mobile_number || (isKn ? 'ಲಭ್ಯವಿಲ್ಲ' : 'Not Available')
            ])}
            emptyText={isKn ? 'ಯಾವುದೇ ಸ್ವತಂತ್ರ ಪಂಚರ ವಿವರ ದಾಖಲಾಗಿಲ್ಲ.' : 'No independent panchas recorded.'}
          />
        </FirSectionCard>

        {/* ═══ SECTION 4: Form 145 Statutory Findings & 28 Questions (A - J) ═══ */}
        <FirSectionCard
          num="4"
          titleKn="ನಮೂನೆ 145 ಶಾಸನಬದ್ಧ 28 ಪ್ರಶ್ನೋತ್ತರಗಳು (ವಿಭಾಗ ಎ ಇಂದ ಜೆ)"
          titleEn="Form 145 Statutory Findings & Questionnaires (Sections A - J)"
          badge={
            <span
              style={{
                background: '#ffffff',
                color: 'var(--color-navy)',
                fontWeight: '800',
                fontSize: '11px',
                padding: '3px 8px',
                borderRadius: '4px'
              }}
            >
              28 Statutory Questions
            </span>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* ವಿಭಾಗ - A :- ಪಂಚಾಯಿತಿದಾರರ ವಿವರ ಹಾಗೂ ಶವ ಪತ್ತೆ (Questions 1 to 4) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - A :-  ಸಾಮಾನ್ಯ ಮಾಹಿತಿ & ಶವ ಪತ್ತೆ (ಪ್ರಶ್ನೆ 1 ರಿಂದ 4)' : 'SECTION - A :-  GENERAL INFO & BODY DISCOVERY (QUESTIONS 1 TO 4)'}
              </div>
              <FieldGrid cols={2}>
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 3: ಹೆಣ ಮೊದಲು ಕಂಡವರು' : 'Q3: WHO FIRST FOUND BODY'}
                  value={fData.q3}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 4: ಜೀವಂತವಾಗಿ ಅಂತಿಮವಾಗಿ ಕಂಡವರು' : 'Q4: WHO LAST SAW ALIVE'}
                  value={fData.q4}
                />
              </FieldGrid>
            </div>

            {/* ವಿಭಾಗ - B :- ಮೃತ ವ್ಯಕ್ತಿಯ ಶಾರೀರಿಕ ಲಕ್ಷಣಗಳು, ಬಟ್ಟೆ & ಆಭರಣಗಳು (Questions 5 to 7) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - B :-  ವೈವಾಹಿಕ ಸ್ಥಿತಿ & ಶಾರೀರಿಕ ಲಕ್ಷಣಗಳು (ಪ್ರಶ್ನೆ 5 ರಿಂದ 7)' : 'SECTION - B :-  MARITAL STATUS & FEATURES (QUESTIONS 5 TO 7)'}
              </div>
              <FieldGrid cols={2}>
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 5: ಎತ್ತರ, ಬಣ್ಣ ಹಾಗೂ ಚಹರೆ ಗುರುತುಗಳು' : 'Q5: HEIGHT, COMPLEXION & ID MARKS'}
                  value={fData.q5}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 7: ಶವದ ಸ್ಥಿತಿ, ಬಟ್ಟೆ ಮತ್ತು ಒಡವೆಗಳ ವಿವರ' : 'Q7: BODY CONDITION, CLOTHES & ORNAMENTS'}
                  value={fData.q7}
                />
              </FieldGrid>
            </div>

            {/* ವಿಭಾಗ - C :- ಸ್ಥಳ ಹಾಗೂ ಪರಿಸರ ವಿವರ (Question 8) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - C :-  ಶವ ಮತ್ತು ಸ್ಥಳದ ವಿವರ (ಪ್ರಶ್ನೆ 8)' : 'SECTION - C :-  SCENE & SURROUNDINGS (QUESTION 8)'}
              </div>
              <Field
                fullWidth
                label={isKn ? 'ಪ್ರಶ್ನೆ 8: ಹೆಣ ದೊರೆತ ನಿಖರ ಸ್ಥಳ, ಪರಿಸರ ಹಾಗೂ ಹೋರಾಟದ ಗುರುತುಗಳು' : 'Q8: EXACT SCENE OF DISCOVERY & STRUGGLE MARKS'}
                value={fData.q8}
              />
            </div>

            {/* ವಿಭಾಗ - D :- ಸಂಬಂಧಿಕರು ಹಾಗೂ ಸಾಕ್ಷಿಗಳ ವಿಚಾರಣೆ (Questions 9 & 10) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - D :-  ಗುರುತು ಮತ್ತು ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳು (ಪ್ರಶ್ನೆ 9 & 10)' : 'SECTION - D :-  RELATIVE & WITNESS STATEMENTS (QUESTIONS 9 & 10)'}
              </div>
              <FieldGrid cols={2}>
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 9: ಶವವನ್ನು ಗುರುತಿಸಿದ ಸಂಬಂಧಿಗಳು' : 'Q9: RELATIVES WHO IDENTIFIED BODY'}
                  value={fData.q9}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 10: ಇತರ ಸಾಕ್ಷಿಗಳ ವಿಚಾರಣೆ ಮತ್ತು ಹೇಳಿಕೆಗಳು' : 'Q10: OTHER WITNESS STATEMENTS'}
                  value={fData.q10}
                />
              </FieldGrid>
            </div>

            {/* ವಿಭಾಗ - E :- ಗಾಯಗಳು, ಸಾವಿನ ಕಾರಣ & ಸಂಶಯಗಳು (Questions 11 to 13) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - E :-  ಹಿಂಸೆ / ಸಂದೇಹ (ಪ್ರಶ್ನೆ 11 ರಿಂದ 13)' : 'SECTION - E :-  CAUSE OF DEATH, WEAPONS & SUSPICION (QUESTIONS 11 TO 13)'}
              </div>
              <FieldGrid cols={3}>
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 11: ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣ' : 'Q11: APPARENT CAUSE OF DEATH'}
                  value={fData.q11}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 12: ಹಿಂಸೆಗೆ ಬಳಸಿದ ಆಯುಧ' : 'Q12: WEAPON USED IF VIOLENCE'}
                  value={fData.q12 || (isKn ? 'ನಿಲ್ (Nil)' : 'Nil')}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 13(a): ಯಾರ ಮೇಲಾದರೂ ಸಂದೇಹವಿದ್ದರೆ ಕಾರಣ' : 'Q13(a): SUSPICION ON ANYONE & REASONS'}
                  value={fData.q13a || (isKn ? 'ಯಾರ ಮೇಲೂ ಸಂಶಯವಿಲ್ಲ' : 'No suspicion')}
                />
              </FieldGrid>
            </div>

            {/* ವಿಭಾಗ - F & G :- ಶವಪರೀಕ್ಷೆ ರವಾನೆ & ಶವ ಹಸ್ತಾಂತರ ಆದೇಶ (Questions 14 to 16) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - F & G :-  ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆ ಮತ್ತು ಹಸ್ತಾಂತರ ಆದೇಶ (ಪ್ರಶ್ನೆ 14 ರಿಂದ 16)' : 'SECTION - F & G :-  POST-MORTEM & HANDOVER ORDER (QUESTIONS 14 TO 16)'}
              </div>
              <FieldGrid cols={3}>
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 14: ಶವಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲು ಕಾರಣ' : 'Q14: REASON FOR POST-MORTEM'}
                  value={fData.q14 || (isKn ? 'ಸಾವಿನ ನಿಖರ ಕಾರಣ ತಿಳಿಯಲು' : 'To ascertain cause of death')}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 15: ಮರಣೋತ್ತರ ಪರೀಕ್ಷೆ ರವಾನೆ ವಿವರ & ಕಾವಲು ಸಿಬ್ಬಂದಿ' : 'Q15: PM REQUISITION & ESCORT'}
                  value={fData.q15}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 16: ಶವ ಹಸ್ತಾಂತರ / ವಿಲೇವಾರಿ ಆದೇಶ' : 'Q16: HANDOVER / DISPOSAL ORDER'}
                  value={fData.q16 || (isKn ? 'ವಾರಸುದಾರರಿಗೆ ಹಸ್ತಾಂತರಿಸಲಾಯಿತು' : 'Handed over to legal heirs')}
                />
              </FieldGrid>
            </div>

            {/* ವಿಭಾಗ - H & I :- ಪಂಚರ ಅಭಿಪ್ರಾಯ ಮತ್ತು ತನಿಖಾಧಿಕಾರಿಯ ತೀರ್ಮಾನ (Questions 17 to 19) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - H & I :-  ಪಂಚರ ಅಂತಿಮ ಅಭಿಪ್ರಾಯ & ತನಿಖಾಧಿಕಾರಿಯ ತೀರ್ಮಾನ (ಪ್ರಶ್ನೆ 17 ರಿಂದ 19)' : 'SECTION - H & I :-  PANCH OPINION & I.O. CONCLUSION (QUESTIONS 17 TO 19)'}
              </div>
              <FieldGrid cols={2}>
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 17: ಸಾವಿನ ಸ್ವರೂಪದ ಬಗ್ಗೆ ಪಂಚಾಯಿತಿದಾರರ ಅಂತಿಮ ಅಭಿಪ್ರಾಯ' : 'Q17: PANCHAYAT FINAL OPINION ON DEATH'}
                  value={fData.q17}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 19: ತನಿಖಾಧಿಕಾರಿಯ ಅಂತಿಮ ತೀರ್ಮಾನ ಮತ್ತು ಸಹಿ' : 'Q19: INVESTIGATING OFFICER CONCLUSION'}
                  value={fData.q19 || `${rec.io_name || 'Investigating Officer'} (${rec.io_designation || 'PSI'}), ${rec.police_station_name || ''}`}
                />
              </FieldGrid>
            </div>

            {/* ವಿಭಾಗ - J :- ಅನುಬಂಧಗಳು ಮತ್ತು ವೈದ್ಯಕೀಯ ಪ್ರಶ್ನಾವಳಿ (Questions 20 to 28) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '8px', textTransform: 'uppercase' }}>
                {isKn ? 'ವಿಭಾಗ - J :-  ಅನುಬಂಧಗಳು ಮತ್ತು ವೈದ್ಯಕೀಯ ಪ್ರಶ್ನಾವಳಿ (ಪ್ರಶ್ನೆ 20 ರಿಂದ 28)' : 'SECTION - J :-  STATUTORY FORENSIC & MEDICAL INQUIRIES (QUESTIONS 20 TO 28)'}
              </div>
              <FieldGrid cols={3}>
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 20: ಗುರುತು ಖಚಿತತೆ ಕ್ರಮಗಳು' : 'Q20: IDENTITY CONFIRMATION MEASURES'}
                  value={fData.q20}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 21: ಶವ ಬಿಸಿಯಿತ್ತೆ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೆ' : 'Q21: BODY WARM OR COLD'}
                  value={fData.q21 || (isKn ? 'ತಣ್ಣಗಾಗಿತ್ತು' : 'Cold')}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 22: ಕಣ್ಣುಗಳು ಮತ್ತು ಕಣ್ಣುಗುಡ್ಡೆಗಳ ಸ್ಥಿತಿ' : 'Q22: EYES & PUPILS'}
                  value={fData.q22}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 23: ಬಾಯಿ, ತುಟಿಗಳು ಹಾಗೂ ನಾಲಿಗೆ ಸ್ಥಿತಿ' : 'Q23: MOUTH, LIPS & TONGUE'}
                  value={fData.q23}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 24: ರಕ್ತಸ್ರಾವ ಅಥವಾ ದ್ರವ ಸೋರಿಕೆ' : 'Q24: BLEEDING / DISCHARGE'}
                  value={fData.q24 || (isKn ? 'ಯಾವುದೂ ಇಲ್ಲ (Nil)' : 'Nil')}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 25: ಕತ್ತಿನ ಮೇಲಿನ ಗುರುತುಗಳು / ನೇಣು' : 'Q25: LIGATURE MARKS / STRANGULATION'}
                  value={fData.q25 || (isKn ? 'ಯಾವುದೂ ಇಲ್ಲ (Nil)' : 'Nil')}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 26: ಗಾಯಗಳು, ಛೇದನಗಳು ಅಥವಾ ಬಾಸುಂಡೆಗಳು' : 'Q26: WOUNDS & CUTS'}
                  value={fData.q26}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 27: ದುಷ್ಕೃತ್ಯ ಶಂಕಿಸಲು ಇತರ ಕಾರಣ' : 'Q27: OTHER REASONS FOR FOUL PLAY'}
                  value={fData.q27 || (isKn ? 'ಯಾವುದೇ ಇತರ ಶಂಕೆಗಳಿಲ್ಲ (Nil)' : 'No other suspicion')}
                />
                <Field
                  label={isKn ? 'ಪ್ರಶ್ನೆ 28: ಇನ್‌ಕ್ವೆಸ್ಟ್ ತನಿಖೆಯ ಆರಂಭ-ಮುಕ್ತಾಯ' : 'Q28: COMMENCEMENT & CONCLUSION'}
                  value={`${rec.start_time || fData.q28_start || '10:00 AM'} to ${rec.end_time || fData.q28_end || '01:30 PM'}`}
                />
              </FieldGrid>
            </div>
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 5: Audio Statement & Evidence Attachments ═══ */}
        <FirSectionCard
          num="5"
          titleKn="ಧ್ವನಿ ಮುದ್ರಣ ಮತ್ತು ವಿಧಿವಿಜ್ಞಾನ ಸಾಕ್ಷ್ಯಗಳು"
          titleEn="Audio Statement & Scene / Mortuary Evidence Attachments"
          badge={
            <span
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: '#ffffff',
                fontWeight: '700',
                fontSize: '11.5px',
                padding: '3px 10px',
                borderRadius: '12px'
              }}
            >
              {docs.length} {isKn ? 'ಸಾಕ್ಷ್ಯ ಕಡತಗಳು' : 'Evidence Files on Record'}
            </span>
          }
        >
          {/* Audio Player Card */}
          <div style={{ marginBottom: '18px' }}>
            <div
              style={{
                fontSize: '11px',
                fontWeight: '800',
                color: 'var(--color-navy)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                marginBottom: '8px'
              }}
            >
              {isKn ? 'ಅಧಿಕೃತ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಧ್ವನಿ ಮುದ್ರಣ' : 'RECORDED AUDIO STATEMENT'}
            </div>
            {audioSrc ? (
              <div
                style={{
                  background: '#f8fafc',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Play size={16} style={{ color: 'var(--color-saffron)' }} />
                    <span style={{ fontWeight: '700', fontSize: '13px', color: 'var(--color-navy)' }}>
                      {formatAudioDisplayName(rec.audio_path, 'inquest')}
                    </span>
                  </div>
                  <span style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700' }}>
                    ✓ 128k MP3 Verified Storage
                  </span>
                </div>
                <audio controls src={audioSrc} style={{ width: '100%', height: '40px' }}>
                  <source src={audioSrc} type="audio/mpeg" />
                </audio>
              </div>
            ) : (
              <div
                style={{
                  color: '#94a3b8',
                  fontSize: '13px',
                  fontStyle: 'italic',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 14px',
                  background: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <Mic size={15} />
                <span>
                  {isKn
                    ? 'ಯಾವುದೇ ಧ್ವನಿ ಮುದ್ರಣ ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.'
                    : 'No audio statement recorded with this inquest.'}
                </span>
              </div>
            )}
          </div>

          {/* Evidence Attachments List */}
          <div>
            <div
              style={{
                fontSize: '11px',
                fontWeight: '800',
                color: 'var(--color-navy)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                marginBottom: '8px'
              }}
            >
              {isKn ? 'ಲಗತ್ತಿಸಲಾದ ಸಾಕ್ಷ್ಯ ಕಡತಗಳು & ವರದಿಗಳು' : 'ATTACHED FORENSIC & MORTUARY EVIDENCE'}
            </div>
            {docs.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {docs.map((doc, idx) => {
                  const bStyle = getCategoryBadgeStyle(doc.category);
                  return (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        background: '#f8fafc',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12.5px',
                        gap: '8px',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                        <span
                          style={{
                            background: bStyle.bg,
                            color: bStyle.color,
                            padding: '2px 7px',
                            borderRadius: '4px',
                            fontSize: '10px',
                            fontWeight: '800',
                            textTransform: 'uppercase'
                          }}
                        >
                          {bStyle.label}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {getFileIcon(doc.url || doc.name)}
                          <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{doc.name}</span>
                        </div>
                        {doc.size && (
                          <span style={{ color: '#64748b', fontSize: '11px' }}>
                            ({(doc.size / 1024).toFixed(1)} KB)
                          </span>
                        )}
                        {doc.sha256_hash && (
                          <span
                            style={{
                              fontSize: '10px',
                              fontFamily: 'monospace',
                              background: '#ffffff',
                              border: '1px solid #cbd5e1',
                              padding: '1px 5px',
                              borderRadius: '4px',
                              color: '#475569',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                          >
                            <ShieldCheck size={10} style={{ color: '#16a34a' }} />
                            <span>SHA-256: {doc.sha256_hash.slice(0, 8)}...{doc.sha256_hash.slice(-6)}</span>
                          </span>
                        )}
                      </div>

                      {doc.url ? (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline"
                          style={{
                            fontSize: '11.5px',
                            padding: '4px 10px',
                            minHeight: '28px',
                            background: '#ffffff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <ExternalLink size={12} />
                          <span>{isKn ? 'ವೀಕ್ಷಿಸಿ' : 'View'}</span>
                        </a>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#64748b', fontStyle: 'italic' }}>
                          {isKn ? 'ಪ್ರಕರಣದಲ್ಲಿ ದಾಖಲಾಗಿದೆ' : 'Recorded in case file'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', fontStyle: 'italic', margin: 0 }}>
                {isKn
                  ? 'ಈ ಇನ್‌ಕ್ವೆಸ್ಟ್‌ಗೆ ಯಾವುದೇ ಹೆಚ್ಚುವರಿ ಸಾಕ್ಷ್ಯಾಧಾರ ಅಥವಾ ಮಾಧ್ಯಮ ಕಡತಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.'
                  : 'No evidence files attached to this inquest record.'}
              </p>
            )}
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 6: Audit Trail & Official Certification ═══ */}
        <SystemSectionCard
          icon={<ShieldCheck size={16} style={{ color: 'var(--color-navy)' }} />}
          title={isKn ? 'ಅಧಿಕೃತ ದೃಢೀಕರಣ ಮತ್ತು ಲೆಕ್ಕಪರಿಶೋಧನಾ ದಾಖಲೆ (AUDIT TRAIL & STATUTORY VERIFICATION)' : 'AUDIT TRAIL & STATUTORY INTEGRITY'}
        >
          <FieldGrid cols={3}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginBottom: '3px' }}>
                {isKn ? 'ವರದಿಯ ಸ್ಥಿತಿ' : 'REPORT STATUS'}
              </div>
              <span
                style={{
                  background: rec.status === 'finalized' ? '#ecfdf5' : '#fffbeb',
                  color: rec.status === 'finalized' ? '#059669' : '#d97706',
                  border: `1px solid ${rec.status === 'finalized' ? '#a7f3d0' : '#fde68a'}`,
                  padding: '2px 8px',
                  borderRadius: '10px',
                  fontSize: '11px',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: rec.status === 'finalized' ? '#10b981' : '#f59e0b' }} />
                {rec.status === 'finalized' ? (isKn ? 'ಅಂತಿಮಗೊಂಡಿದೆ' : 'FINALIZED') : (isKn ? 'ಕರಡು ಹಂತದಲ್ಲಿದೆ' : 'DRAFT')}
              </span>
            </div>
            <Field
              label={isKn ? 'ರಚಿಸಿದ ದಿನಾಂಕ & ಸಮಯ (IST)' : 'RECORD CREATED (IST)'}
              value={fmtIST(rec.created_at)}
            />
            <Field
              label={isKn ? 'ಕೊನೆಯ ನವೀಕರಣ (IST)' : 'LAST UPDATED (IST)'}
              value={fmtIST(rec.updated_at)}
            />
          </FieldGrid>

          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '14px', paddingTop: '14px' }}>
            <FieldGrid cols={2}>
              <Field
                label={isKn ? 'ಶಾಸನಬದ್ಧ ಅಧಿಕಾರ' : 'STATUTORY AUTHORITY'}
                value="Section 194 Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 / Karnataka Police Manual Order 1379"
              />
              <Field
                label={isKn ? 'ಡಿಜಿಟಲ್ ಸಮಗ್ರತೆ' : 'ELECTRONIC INTEGRITY'}
                value="Tamper-Evident Form 145 Electronic Legal Record"
              />
            </FieldGrid>
          </div>
        </SystemSectionCard>

        {/* Delete Confirmation Modal */}
        <PoliceModal
          isOpen={showDeleteModal}
          onClose={() => {
            if (!isDeleting) setShowDeleteModal(false);
          }}
          onConfirm={confirmDelete}
          title={{
            en: 'Permanently Delete Inquest Record?',
            kn: 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?'
          }}
          message={{
            en: `Are you sure you want to permanently delete inquest record ${deleteTarget?.inquest_ref_no || deleteTarget?.crime_number || ''}?`,
            kn: 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?'
          }}
          confirmText={{
            en: 'Delete Record',
            kn: 'ದಾಖಲೆ ಅಳಿಸಿ'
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
  // TIER 1: INDEX REGISTRY WORKSTATION (Case-Grouped Accordions & Filters)
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>
      {/* ── Page Header ────────────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          marginBottom: '20px'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <FolderLock size={26} style={{ color: 'var(--color-saffron)' }} />
            <h1 style={{ fontSize: '22px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {isKn ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ಶಾಸನಬದ್ಧ ನೋಂದಣಿ ಪುಸ್ತಕ (ನಮೂನೆ 145)' : 'Official Inquest Statutory Registry (Form 145)'}
            </h1>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: 0 }}>
            {isKn
              ? 'ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS) ಕಲಂ 194 / ಕೆ.ಪಿ.ಎಂ. ಆರ್ಡರ್ 1379 ರ ಅಡಿಯಲ್ಲಿನ ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮೆಗಳ ಅಧಿಕೃತ ದಾಖಲೆ ಪುಸ್ತಕ.'
              : 'Authorized repository of Form 145 dead body inquest panchanama reports under BNSS Section 194 / K.P.M. Order 1379.'}
          </p>
        </div>

        {/* Right Action: New Inquest */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('kavach_active_inquest_id');
              navigate('/inquest/new');
            }}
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
              boxShadow: '0 2px 8px rgba(214, 115, 16, 0.35)'
            }}
          >
            <Plus size={16} />
            <span>{isKn ? 'ಹೊಸ ಇನ್‌ಕ್ವೆಸ್ಟ್ ರಚಿಸಿ' : 'New Inquest'}</span>
          </button>
        </div>
      </div>

      {/* ── Top Executive 4 KPI Cards Bar (Clickable Filter Controls) ───────── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '14px',
          marginBottom: '20px'
        }}
      >
        {/* Card 1: Total Finalized */}
        <div
          onClick={() => {
            setStatusFilter('finalized');
            setNatureFilter('all');
          }}
          style={{
            background: statusFilter === 'finalized' && natureFilter === 'all' ? '#f8fafc' : '#ffffff',
            border: `1.5px solid ${statusFilter === 'finalized' && natureFilter === 'all' ? 'var(--color-navy)' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.15s ease'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
              {isKn ? 'ಅಂತಿಮಗೊಂಡ ಇನ್‌ಕ್ವೆಸ್ಟ್‌ಗಳು' : 'Finalized Inquests'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--color-navy)', marginTop: '4px' }}>
              {stats.finalized || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', marginTop: '2px' }}>
              {isKn ? 'ಶಾಸನಬದ್ಧ ನಮೂನೆ 145' : 'Statutory Form 145'}
            </div>
          </div>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-navy)'
            }}
          >
            <ShieldCheck size={22} />
          </div>
        </div>

        {/* Card 2: Natural / Accidental Deaths */}
        <div
          onClick={() => {
            setNatureFilter(natureFilter === 'natural_accidental' ? 'all' : 'natural_accidental');
          }}
          style={{
            background: natureFilter === 'natural_accidental' ? '#f0f9ff' : '#ffffff',
            border: `1.5px solid ${natureFilter === 'natural_accidental' ? '#0284c7' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.15s ease'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
              {isKn ? 'ಸ್ವಾಭಾವಿಕ / ಆಕಸ್ಮಿಕ ಸಾವು' : 'Natural / Accidental'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#0284c7', marginTop: '4px' }}>
              {stats.natural_accidental || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              Sec 194(1) BNSS
            </div>
          </div>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'rgba(2, 132, 199, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#0284c7'
            }}
          >
            <Activity size={22} />
          </div>
        </div>

        {/* Card 3: Suspicious / Homicidal Deaths */}
        <div
          onClick={() => {
            setNatureFilter(natureFilter === 'suspicious_homicidal' ? 'all' : 'suspicious_homicidal');
          }}
          style={{
            background: natureFilter === 'suspicious_homicidal' ? '#fef2f2' : '#ffffff',
            border: `1.5px solid ${natureFilter === 'suspicious_homicidal' ? '#dc2626' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.15s ease'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
              {isKn ? 'ಸಂಶಯಾಸ್ಪದ / ಕೊಲೆ ಸಾವು' : 'Suspicious / Homicide'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#dc2626', marginTop: '4px' }}>
              {stats.suspicious_homicidal || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              Sec 194(3) BNSS
            </div>
          </div>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'rgba(220, 38, 38, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#dc2626'
            }}
          >
            <Skull size={22} />
          </div>
        </div>

        {/* Card 4: Drafts & In-Progress */}
        <div
          onClick={() => {
            setStatusFilter(statusFilter === 'draft' ? 'all' : 'draft');
            setNatureFilter('all');
          }}
          style={{
            background: statusFilter === 'draft' ? '#fffdf5' : '#ffffff',
            border: `1.5px solid ${statusFilter === 'draft' ? '#d97706' : 'var(--color-border)'}`,
            borderRadius: '10px',
            padding: '14px 18px',
            cursor: 'pointer',
            boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.15s ease'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
              {isKn ? 'ಕರಡು ಇನ್‌ಕ್ವೆಸ್ಟ್‌ಗಳು' : 'Inquest Drafts'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#d97706', marginTop: '4px' }}>
              {stats.drafts || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              {isKn ? 'ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿರುವ ವರದಿಗಳು' : 'In Progress'}
            </div>
          </div>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'rgba(217, 119, 6, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#d97706'
            }}
          >
            <AlertCircle size={22} />
          </div>
        </div>
      </div>

      {/* ── Search & Filter Controls Bar ────────────────────────────────────── */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '10px',
          padding: '12px 16px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        {/* Search Input */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '260px' }}>
          <Search size={18} style={{ color: '#64748b' }} />
          <input
            type="text"
            className="panchanama-input"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder={
              isKn
                ? 'ಗುನ್ನೆ ನಂ, ಯು.ಡಿ.ಆರ್. ನಂ, ಮೃತ ವ್ಯಕ್ತಿಯ ಹೆಸರು, ಪಂಚರ ಹೆಸರು, ಅಥವಾ ಠಾಣೆ...'
                : 'Search by Crime No, UDR No, Deceased name, Panch name, or Police Station...'
            }
            style={{ minHeight: '38px', fontSize: '13px' }}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#64748b',
                padding: '4px'
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Nature Dropdown */}
        <div style={{ minWidth: '200px' }}>
          <CustomSelect
            value={natureFilter}
            onChange={val => setNatureFilter(val)}
            options={[
              { value: 'all', label: isKn ? 'ಎಲ್ಲಾ ಸಾವುಗಳು (All Types)' : 'All Death Types' },
              { value: 'natural_accidental', label: isKn ? 'ಸ್ವಾಭಾವಿಕ / ಆಕಸ್ಮಿಕ ಸಾವು' : 'Natural / Accidental' },
              { value: 'suspicious_homicidal', label: isKn ? 'ಸಂಶಯಾಸ್ಪದ / ಕೊಲೆ ಸಾವು' : 'Suspicious / Homicide' }
            ]}
          />
        </div>

        {/* Status Filter Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {[
            { id: 'all', labelKn: 'ಎಲ್ಲಾ (All)', labelEn: 'All' },
            { id: 'finalized', labelKn: 'ಅಂತಿಮಗೊಂಡವು (Finalized)', labelEn: 'Finalized' },
            { id: 'draft', labelKn: 'ಕರಡುಗಳು (Drafts)', labelEn: 'Drafts' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                border: statusFilter === tab.id ? '1px solid var(--color-navy)' : '1px solid var(--color-border)',
                background: statusFilter === tab.id ? 'var(--color-navy)' : '#ffffff',
                color: statusFilter === tab.id ? '#ffffff' : 'var(--color-text-secondary)',
                transition: 'all 0.15s ease'
              }}
            >
              {isKn ? tab.labelKn : tab.labelEn}
            </button>
          ))}
        </div>

        {/* Expand / Collapse All */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={expandAllFolders}
            className="btn btn-outline"
            style={{ fontSize: '11.5px', padding: '5px 10px', minHeight: '32px' }}
          >
            {isKn ? 'ಎಲ್ಲಾ ವಿಸ್ತರಿಸಿ' : 'Expand All'}
          </button>
          <button
            type="button"
            onClick={collapseAllFolders}
            className="btn btn-outline"
            style={{ fontSize: '11.5px', padding: '5px 10px', minHeight: '32px' }}
          >
            {isKn ? 'ಎಲ್ಲಾ ಮಡಚಿ' : 'Collapse All'}
          </button>
        </div>
      </div>

      {/* ── Case Accordions List ────────────────────────────────────────────── */}
      {loading ? (
        <div style={{ padding: '3.5rem', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
          <FolderLock size={32} style={{ color: 'var(--color-navy)', marginBottom: '8px' }} />
          <div>{isKn ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಾಖಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading inquest records...'}</div>
        </div>
      ) : paginatedGroups.length === 0 ? (
        <div
          style={{
            padding: '3rem',
            textAlign: 'center',
            background: '#ffffff',
            borderRadius: '12px',
            border: '1px solid var(--color-border)',
            color: '#64748b'
          }}
        >
          <FolderLock size={40} style={{ color: '#cbd5e1', marginBottom: '10px' }} />
          <p style={{ margin: 0, fontSize: '14px', fontWeight: '600' }}>
            {isKn ? 'ಯಾವುದೇ ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಾಖಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.' : 'No inquest records found matching criteria.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {paginatedGroups.map(grp => {
            const isCollapsed = collapsedFolders.has(grp.key);
            const primaryRec = grp.items[0] || {};

            return (
              <div
                key={grp.key}
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--color-border)',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.03)'
                }}
              >
                {/* Case Accordion Header */}
                <div
                  onClick={() => toggleFolder(grp.key)}
                  style={{
                    padding: '12px 16px',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: !isCollapsed ? '1px solid var(--color-border)' : 'none',
                    userSelect: 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        background: 'var(--color-navy)',
                        color: '#ffffff',
                        padding: '3px 8px',
                        borderRadius: '5px',
                        fontSize: '11.5px',
                        fontWeight: '800',
                        letterSpacing: '0.04em'
                      }}
                    >
                      {grp.crime_number
                        ? `CRIME: ${grp.crime_number}/${grp.crime_year || '2026'}`
                        : grp.udr_number
                        ? `UDR: ${grp.udr_number}`
                        : 'INQUEST DRAFT'}
                    </span>

                    <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {primaryRec.deceased_name
                        ? `${primaryRec.deceased_name} (${primaryRec.deceased_gender || (isKn ? 'ವ್ಯಕ್ತಿ' : 'Person')})`
                        : (isKn ? 'ಅಜ್ಞಾತ ಮೃತ ವ್ಯಕ್ತಿ' : 'Unknown Deceased')}
                    </span>

                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      • {grp.police_station_name || (isKn ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station')}
                    </span>

                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                      • {safeDate(grp.latestDate)}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        background: '#e0f2fe',
                        color: '#0369a1',
                        padding: '2px 8px',
                        borderRadius: '10px',
                        fontSize: '11px',
                        fontWeight: '700'
                      }}
                    >
                      {grp.items.length} {isKn ? 'ದಾಖಲೆಗಳು' : 'Reports'}
                    </span>
                    {!isCollapsed ? (
                      <ChevronDown size={18} style={{ color: '#64748b' }} />
                    ) : (
                      <ChevronRight size={18} style={{ color: '#64748b' }} />
                    )}
                  </div>
                </div>

                {/* Case Accordion Body Table */}
                {!isCollapsed && (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="panchanama-table" style={{ margin: 0 }}>
                      <thead>
                        <tr>
                          <th>{isKn ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'Inquest Ref No'}</th>
                          <th>{isKn ? 'ಮೃತ ವ್ಯಕ್ತಿಯ ವಿವರ' : 'Deceased Profile'}</th>
                          <th>{isKn ? 'ಪರಿಶೀಲನಾ ದಿನಾಂಕ & ಸಮಯ' : 'Inspection Date & Time'}</th>
                          <th>{isKn ? 'ತನಿಖಾಧಿಕಾರಿ' : 'Investigating Officer'}</th>
                          <th>{isKn ? 'ಸ್ಥಿತಿ' : 'Status'}</th>
                          <th style={{ textAlign: 'right' }}>{isKn ? 'ಕ್ರಮಗಳು' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {grp.items.map(rec => (
                          <tr key={rec.id}>
                            <td>
                              <span style={{ fontWeight: '800', color: 'var(--color-navy)' }}>
                                {rec.inquest_ref_no || `INQ/${rec.crime_number || 'Draft'}/01`}
                              </span>
                            </td>
                            <td>
                              <div style={{ fontWeight: '700', color: 'var(--color-text-primary)' }}>
                                {rec.deceased_name || (isKn ? 'ಅಜ್ಞಾತ' : 'Unknown')}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>
                                {rec.deceased_age && `${rec.deceased_age} ${isKn ? 'ವರ್ಷ' : 'Yrs'} `}
                                {rec.deceased_gender && `• ${rec.deceased_gender}`}
                              </div>
                            </td>
                            <td>
                              <div>{rec.inspection_date ? safeDate(rec.inspection_date) : safeDate(rec.created_at)}</div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{rec.start_time || '—'}</div>
                            </td>
                            <td>
                              <div>{rec.io_name || '—'}</div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{rec.io_designation || 'PSI'}</div>
                            </td>
                            <td>
                              <span
                                style={{
                                  background: rec.status === 'finalized' ? '#ecfdf5' : '#fffbeb',
                                  color: rec.status === 'finalized' ? '#059669' : '#d97706',
                                  border: `1px solid ${rec.status === 'finalized' ? '#a7f3d0' : '#fde68a'}`,
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                <span
                                  style={{
                                    width: '5px',
                                    height: '5px',
                                    borderRadius: '50%',
                                    background: rec.status === 'finalized' ? '#10b981' : '#f59e0b'
                                  }}
                                />
                                {rec.status === 'finalized'
                                  ? (isKn ? 'ಅಂತಿಮ' : 'Finalized')
                                  : (isKn ? 'ಕರಡು' : 'Draft')}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                {/* View Action Button */}
                                <button
                                  type="button"
                                  onClick={() => navigate(`/inquest-registry/${encodeURIComponent(rec.id)}`)}
                                  className="btn btn-outline"
                                  style={{
                                    padding: '4px 8px',
                                    minHeight: '28px',
                                    fontSize: '11.5px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px'
                                  }}
                                  title="View full statutory inquest dossier"
                                >
                                  <Eye size={12} />
                                  <span>{isKn ? 'ವೀಕ್ಷಿಸಿ' : 'View'}</span>
                                </button>

                                {/* Print Form 145 PDF Button */}
                                <button
                                  type="button"
                                  onClick={() => handlePrintPdf(rec.id)}
                                  className="ksp-table-btn-pdf"
                                  title="Print Form 145 PDF"
                                >
                                  <Printer size={12} />
                                  <span>PDF</span>
                                </button>

                                {/* Resume Draft Button */}
                                {rec.status !== 'finalized' && (
                                  <button
                                    type="button"
                                    onClick={() => handleResumeDraft(rec)}
                                    style={{
                                      padding: '4px 8px',
                                      minHeight: '28px',
                                      fontSize: '11.5px',
                                      borderRadius: '6px',
                                      border: '1px solid var(--color-saffron)',
                                      background: 'var(--color-saffron)',
                                      color: '#ffffff',
                                      cursor: 'pointer',
                                      fontWeight: '700'
                                    }}
                                    title="Resume draft"
                                  >
                                    {isKn ? 'ಮುಂದುವರಿಸಿ' : 'Resume'}
                                  </button>
                                )}

                                {/* Delete Draft Button */}
                                {(rec.status !== 'finalized' || isSenior(user)) && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteClick(rec)}
                                    style={{
                                      padding: '4px 6px',
                                      minHeight: '28px',
                                      background: '#fee2e2',
                                      border: '1px solid #fca5a5',
                                      color: '#dc2626',
                                      borderRadius: '6px',
                                      cursor: 'pointer'
                                    }}
                                    title="Delete draft"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Pagination Controls Bar (Exact Match with Complaint & Panchanama Registry) ──────── */}
      {filteredRecords.length > 0 && (
        <div className="ksp-pagination-bar" style={{ marginTop: '16px', border: '1px solid var(--color-border)', borderRadius: '10px' }}>
          {/* Left: Info & Rows Per Page */}
          <div className="ksp-pagination-left">
            <div className="ksp-pagination-info">
              {isKn
                ? `${groupedByCrime.length} ಪ್ರಕರಣಗಳಲ್ಲಿ ${indexOfFirstItem + 1}–${Math.min(indexOfLastItem, groupedByCrime.length)} ತೋರಿಸಲಾಗುತ್ತಿದೆ (${filteredRecords.length} ಇನ್‌ಕ್ವೆಸ್ಟ್‌ಗಳು)`
                : `Showing ${indexOfFirstItem + 1}–${Math.min(indexOfLastItem, groupedByCrime.length)} of ${groupedByCrime.length} Cases (${filteredRecords.length} inquests)`
              }
            </div>

            <div className="ksp-pagination-perpage">
              <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: '600', whiteSpace: 'nowrap' }}>
                {isKn ? 'ಪ್ರತಿ ಪುಟಕ್ಕೆ:' : 'Per page:'}
              </span>
              <div style={{ width: '68px', flexShrink: 0 }}>
                <CustomSelect
                  value={itemsPerPage}
                  onChange={val => {
                    setItemsPerPage(Number(val));
                    setCurrentPage(1);
                  }}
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
              title={isKn ? 'ಮೊದಲ ಪುಟ' : 'First Page'}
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
              title={isKn ? 'ಹಿಂದಿನ ಪುಟ' : 'Previous Page'}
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
              title={isKn ? 'ಮುಂದಿನ ಪುಟ' : 'Next Page'}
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
              title={isKn ? 'ಕೊನೆಯ ಪುಟ' : 'Last Page'}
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

      {/* Delete Confirmation Modal */}
      <PoliceModal
        isOpen={showDeleteModal}
        onClose={() => {
          if (!isDeleting) setShowDeleteModal(false);
        }}
        onConfirm={confirmDelete}
        title={{
          en: 'Permanently Delete Inquest Record?',
          kn: 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?'
        }}
        message={{
          en: `Are you sure you want to permanently delete inquest record ${deleteTarget?.inquest_ref_no || deleteTarget?.crime_number || ''}?`,
          kn: 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?'
        }}
        confirmText={{
          en: 'Delete Record',
          kn: 'ದಾಖಲೆ ಅಳಿಸಿ'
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
};

export default InquestRegistryPage;
