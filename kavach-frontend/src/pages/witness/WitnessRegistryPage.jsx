import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  Search, Plus, FileText, Printer, Eye, Trash2,
  Calendar, Clock, User, Shield, ShieldCheck, CheckCircle,
  AlertCircle, ArrowLeft, ChevronDown, ChevronRight,
  FolderLock, Building, Users, Mic, Activity, Paperclip,
  ExternalLink, FileCheck, X, MapPin, Phone, Edit3,
  Copy, Check, Play
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { API_BASE_URL } from '../../config';
import { PoliceModal } from '../../components/common/PoliceModal';
import { CustomSelect } from '../../components/common/CustomSelect';
import { fmtIST, fmtISTDate } from '../../utils/istTime';
import { resolveAuthenticatedMediaUrl, formatAudioDisplayName, openAuthenticatedPdf } from '../../utils/audioUtils';

// ─── Seniority / Authorization Helper (Matches Panchanama & Inquest Registries) ─
const isSenior = (user) => {
  if (!user) return false;
  const role = (user.role || '').toLowerCase();
  const desig = (user.designation || '').toLowerCase();
  if (['admin', 'developer', 'system_admin', 'station_officer'].includes(role)) return true;
  const seniorTitles = ['sub-inspector', 'sub inspector', 'psi', 'inspector', 'circle inspector', 'pi', 'dsp', 'sp', 'sho'];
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

// ─── Statutory Witness Categories Configuration ──────────────────────────────
const CATEGORY_CONFIG = {
  eye_witness: {
    kn: 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿ ಸಾಕ್ಷಿ',
    en: 'Eye Witness',
    section: 'Sec 180(1) BNSS',
    color: '#2563eb',
    bg: 'rgba(37, 99, 235, 0.08)',
    border: 'rgba(37, 99, 235, 0.25)',
    icon: Eye
  },
  injured_victim: {
    kn: 'ಗಾಯಾಳು ಸಾಕ್ಷಿ / ಸಂತ್ರಸ್ತ',
    en: 'Injured Victim',
    section: 'Sec 180(1) BNSS',
    color: '#dc2626',
    bg: 'rgba(220, 38, 38, 0.08)',
    border: 'rgba(220, 38, 38, 0.25)',
    icon: Activity
  },
  panchanama_witness: {
    kn: 'ಮಹಜರ್ / ಪಂಚ ಸಾಕ್ಷಿ',
    en: 'Panch Witness',
    section: 'Sec 105 BNSS',
    color: '#059669',
    bg: 'rgba(5, 150, 105, 0.08)',
    border: 'rgba(5, 150, 105, 0.25)',
    icon: ShieldCheck
  },
  circumstantial_witness: {
    kn: 'ಪರಿಸ್ಥಿತಿಯ ಸಾಕ್ಷಿ',
    en: 'Circumstantial',
    section: 'Sec 180 BNSS',
    color: '#7c3aed',
    bg: 'rgba(124, 58, 237, 0.08)',
    border: 'rgba(124, 58, 237, 0.25)',
    icon: MapPin
  },
  official_witness: {
    kn: 'ಅಧಿಕೃತ / ಪೊಲೀಸ್ ಸಾಕ್ಷಿ',
    en: 'Official / Police',
    section: 'Sec 180 BNSS',
    color: '#0f172a',
    bg: 'rgba(15, 23, 42, 0.08)',
    border: 'rgba(15, 23, 42, 0.25)',
    icon: Building
  },
  expert_witness: {
    kn: 'ತಜ್ಞ / ವೈದ್ಯಕೀಯ ಸಾಕ್ಷಿ',
    en: 'Expert / Medical',
    section: 'Sec 39 BSA',
    color: '#d97706',
    bg: 'rgba(217, 119, 6, 0.08)',
    border: 'rgba(217, 119, 6, 0.25)',
    icon: FileCheck
  },
  general_witness: {
    kn: 'ಸಾಮಾನ್ಯ ಸಾಕ್ಷಿ',
    en: 'General Witness',
    section: 'Sec 180 BNSS',
    color: '#475569',
    bg: 'rgba(71, 85, 105, 0.08)',
    border: 'rgba(71, 85, 105, 0.25)',
    icon: User
  }
};

// ─── Reusable Dossier Section Presentation Cards ─────────────────────────────
const StatutorySectionCard = ({ icon, title, badge, children, style = {} }) => (
  <div
    style={{
      background: '#ffffff',
      border: '1px solid var(--color-border)',
      borderRadius: '10px',
      marginBottom: '16px',
      overflow: 'hidden',
      boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
      ...style
    }}
  >
    <div
      style={{
        padding: '10px 16px',
        background: '#f8fafc',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {icon && <span style={{ color: 'var(--color-navy)', display: 'flex' }}>{icon}</span>}
        <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
          {title}
        </span>
      </div>
      {badge && (
        <span style={{ fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px', background: '#e2e8f0', color: '#334155' }}>
          {badge}
        </span>
      )}
    </div>
    <div style={{ padding: '14px 18px' }}>
      {children}
    </div>
  </div>
);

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

const Field = ({ label, value, fullWidth = false, badge = null, isMono = false }) => (
  <div className={`ksp-field-item ${fullWidth ? 'full-width' : ''}`}>
    <div
      className="ksp-field-label"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px'
      }}
    >
      <span>{label}</span>
      {badge}
    </div>
    <div
      className={`ksp-field-value ${isMono ? 'ksp-field-value-mono' : ''}`}
    >
      {value || '—'}
    </div>
  </div>
);

// ═════════════════════════════════════════════════════════════════════════════
// MAIN WITNESS REGISTRY COMPONENT
// ═════════════════════════════════════════════════════════════════════════════
export const WitnessRegistryPage = () => {
  const { id: urlId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token: authToken } = useAuth();
  const { language } = useLanguage();
  const isKn = language === 'kn';

  // State Management
  const [loading, setLoading] = useState(true);
  const [allRecords, setAllRecords] = useState([]);
  const [stats, setStats] = useState({ total: 0, finalized: 0, drafts: 0, eye_victim: 0, panch_expert: 0 });
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'finalized' | 'draft'
  const [collapsedFolders, setCollapsedFolders] = useState(new Set());
  const [copiedHash, setCopiedHash] = useState(null);

  // Evidence Document Preview Modal
  const [previewModal, setPreviewModal] = useState({
    show: false,
    url: '',
    name: '',
    category: '',
    sha256: '',
    size: 0
  });
  const [copiedModalHash, setCopiedModalHash] = useState(false);

  // Modals & Actions
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ isOpen: false, title: '', message: '', variant: 'info' });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // ── 1. Fetch All Registry Records ──────────────────────────────────────────
  const fetchRegistry = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/v1/witness/registry`, {
        params: {
          page: 1,
          page_size: 200,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          category: categoryFilter !== 'all' ? categoryFilter : undefined,
          search: searchTerm.trim() || undefined
        },
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });

      if (res.data) {
        setAllRecords(res.data.items || []);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to load witness statements registry:', err);
      setAllRecords([]);
    } finally {
      setLoading(false);
    }
  }, [authToken, searchTerm, statusFilter, categoryFilter]);

  useEffect(() => {
    fetchRegistry();
  }, [fetchRegistry]);

  // ── 2. Handle Deep Linking via Route (:id) ─────────────────────────────────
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
      const res = await axios.get(`${API_BASE_URL}/api/v1/witness/${encodeURIComponent(idOrRef)}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      if (res.data) {
        setSelectedRecord(res.data);
      }
    } catch (err) {
      console.error('Failed to load single witness record details:', err);
    } finally {
      setLoadingDetail(false);
    }
  };

  // ── 3. Apply Local Client-Side Filters & Search ────────────────────────────
  const filteredRecords = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return allRecords.filter(r => {
      // Status filter
      if (statusFilter === 'finalized' && r.status !== 'finalized') return false;
      if (statusFilter === 'draft' && r.status === 'finalized') return false;

      // Category filter
      if (categoryFilter !== 'all' && r.statement_category !== categoryFilter) return false;

      // Search matching
      if (!q) return true;
      const matchRef = (r.witness_ref_no || '').toLowerCase().includes(q);
      const matchCrime = (r.crime_number || '').toLowerCase().includes(q);
      const matchCaseRef = (r.case_ref_no || '').toLowerCase().includes(q);
      const matchName = (r.witness_name || '').toLowerCase().includes(q);
      const matchRelative = (r.witness_relative_name || '').toLowerCase().includes(q);
      const matchIo = (r.io_name || '').toLowerCase().includes(q);
      const matchStation = (r.police_station_name || '').toLowerCase().includes(q);
      const matchSections = (r.sections_of_law || '').toLowerCase().includes(q);

      return matchRef || matchCrime || matchCaseRef || matchName || matchRelative || matchIo || matchStation || matchSections;
    });
  }, [allRecords, searchTerm, statusFilter, categoryFilter]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, categoryFilter]);

  // ── 4. Group Filtered Records by Crime / FIR Case ──────────────────────────
  const groupedByCrime = useMemo(() => {
    const map = new Map();
    for (const r of filteredRecords) {
      const cNo = (r.crime_number || '').trim();
      const cYr = (r.crime_year || '').toString().trim() || '2026';
      const caseRef = (r.case_ref_no || '').trim();

      const key = (cNo && cNo !== 'Draft' && cNo !== '—')
        ? `CR-${cNo}/${cYr}`
        : caseRef
        ? `REF-${caseRef}`
        : `DRAFT-${r.id ? r.id.slice(0, 8) : 'NEW'}`;

      if (!map.has(key)) {
        map.set(key, {
          key,
          crime_number: (cNo && cNo !== 'Draft' && cNo !== '—') ? cNo : '',
          crime_year: cYr,
          case_ref_no: caseRef,
          police_station_name: r.police_station_name || user?.stationKn || user?.station || '',
          complainant_name: r.complainant_name || '',
          sections_of_law: r.sections_of_law || '',
          latestDate: r.statement_date || r.updated_at || r.created_at,
          items: []
        });
      }
      const g = map.get(key);
      if (!g.sections_of_law && r.sections_of_law) g.sections_of_law = r.sections_of_law;
      if (!g.police_station_name && r.police_station_name) g.police_station_name = r.police_station_name;
      g.items.push(r);
    }

    map.forEach(g => {
      g.items.sort((a, b) => (b.updated_at || b.created_at || '').localeCompare(a.updated_at || a.created_at || ''));
    });

    return Array.from(map.values());
  }, [filteredRecords, user]);

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(groupedByCrime.length / itemsPerPage));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const indexOfLastItem = validCurrentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const paginatedGroups = groupedByCrime.slice(indexOfFirstItem, Math.min(indexOfLastItem, groupedByCrime.length));

  // Accordion folder toggling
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

  // ── 5. Actions: PDF Generation, Resume, Delete ─────────────────────────────
  const handlePrintPdf = (idOrRef) => {
    if (!idOrRef) return;
    const pdfUrl = `${API_BASE_URL}/api/v1/witness/${encodeURIComponent(idOrRef)}/pdf`;
    openAuthenticatedPdf(pdfUrl, `Witness_Statement_${idOrRef}`);
  };

  const handleResumeDraft = (row) => {
    if (!row || !row.id) return;
    localStorage.setItem('kavach_active_witness_id', row.id);
    const step = Number(row.draft_step) || (
      row.witness_name && row.statement_body_1 ? 4 :
      row.raw_transcript_text ? 3 :
      row.audio_path ? 2 : 1
    );
    const stepSlug =
      step === 2 ? 'audio' :
      step === 3 ? 'transcription' :
      step === 4 ? 'editor' :
      step === 5 ? 'evidence' :
      step === 6 ? 'final' : 'new';
    navigate(`/witness/${stepSlug}/${encodeURIComponent(row.id)}`);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    const targetRef = deleteTarget.witness_ref_no || deleteTarget.crime_number || targetId;
    setIsDeleting(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/v1/witness/${targetId}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });

      setShowDeleteModal(false);
      setDeleteTarget(null);

      if (selectedRecord && selectedRecord.id === targetId) {
        setSelectedRecord(null);
        navigate('/witness-registry');
      }

      await fetchRegistry();

      setAlertConfig({
        isOpen: true,
        title: isKn ? 'ದಾಖಲೆ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ' : 'Statement Record Deleted',
        message: isKn
          ? `ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೆ ${targetRef} ಅನ್ನು ರಿಜಿಸ್ಟ್ರಿಯಿಂದ ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲಾಗಿದೆ.`
          : `Witness statement record ${targetRef} has been permanently deleted from registry.`,
        variant: 'success'
      });
    } catch (err) {
      console.error('Failed to delete witness statement record:', err);
      setAlertConfig({
        isOpen: true,
        title: isKn ? 'ದಾಖಲೆ ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ' : 'Deletion Failed',
        message: err?.response?.data?.detail || (isKn ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Failed to delete witness record. Please try again.'),
        variant: 'danger'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(key);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const handlePreviewDoc = (doc, resolvedUrl = '') => {
    let rawUrl = resolvedUrl || doc.url || doc.path || doc.file_url || doc.uri || (doc.stored_name ? `/api/v1/witness/evidence/${doc.stored_name}` : '');
    const finalUrl = resolveAuthenticatedMediaUrl(rawUrl);

    setPreviewModal({
      show: true,
      url: finalUrl,
      name: doc.name || doc.filename || doc.label || 'Evidence Document',
      category: doc.category || 'documents',
      sha256: doc.sha256_hash || doc.hash_sha256 || doc.sha256 || '',
      size: doc.size_bytes || doc.size || 0
    });
  };

  const copyModalHash = (hash) => {
    if (!hash) return;
    navigator.clipboard.writeText(hash);
    setCopiedModalHash(true);
    setTimeout(() => setCopiedModalHash(false), 2000);
  };

  const renderEvidencePreviewModal = () => {
    if (!previewModal.show) return null;

    const isPdf = previewModal.url.toLowerCase().includes('.pdf') || (previewModal.name && previewModal.name.toLowerCase().endsWith('.pdf'));
    const isVideo = previewModal.url.match(/\.(mp4|webm|mkv|avi|mov)$/i) || (previewModal.name && previewModal.name.match(/\.(mp4|webm|mkv|avi|mov)$/i));
    const isAudio = previewModal.url.match(/\.(mp3|wav|m4a|ogg)$/i) || (previewModal.name && previewModal.name.match(/\.(mp3|wav|m4a|ogg)$/i));

    return (
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1.5rem',
          backdropFilter: 'blur(4px)'
        }}
        onClick={() => setPreviewModal({ show: false, url: '', name: '', category: '', sha256: '', size: 0 })}
      >
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            maxWidth: '850px',
            width: '100%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div
            style={{
              padding: '1rem 1.5rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#0f172a',
              color: '#ffffff'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Eye size={18} style={{ color: '#38bdf8' }} />
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>
                  {previewModal.name}
                </h3>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                  {isKn ? 'ಸಾಕ್ಷ್ಯ ದಾಖಲೆ ಪರಿಶೀಲನೆ' : 'Evidence Document Preview'} • {String(previewModal.category).toUpperCase()}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewModal({ show: false, url: '', name: '', category: '', sha256: '', size: 0 })}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '4px'
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* SHA-256 Checksum Strip */}
          {previewModal.sha256 && (
            <div
              style={{
                padding: '0.65rem 1.5rem',
                backgroundColor: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                fontSize: '11px',
                fontFamily: 'monospace'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#334155', minWidth: 0, overflow: 'hidden' }}>
                <ShieldCheck size={14} style={{ color: '#16a34a', flexShrink: 0 }} />
                <span style={{ fontWeight: '700', flexShrink: 0 }}>SHA-256:</span>
                <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {previewModal.sha256}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyModalHash(previewModal.sha256)}
                className="btn btn-outline btn-sm"
                style={{
                  padding: '2px 8px',
                  fontSize: '11px',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  flexShrink: 0
                }}
              >
                {copiedModalHash ? <Check size={12} style={{ color: '#16a34a' }} /> : <Copy size={12} />}
                <span>{copiedModalHash ? (isKn ? 'ನಕಲಿಸಲಾಗಿದೆ' : 'Copied') : (isKn ? 'ಹ್ಯಾಶ್ ನಕಲಿಸಿ' : 'Copy Hash')}</span>
              </button>
            </div>
          )}

          {/* Modal Body */}
          <div style={{ padding: '1rem', flex: 1, overflowY: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '380px', backgroundColor: '#f1f5f9' }}>
            {previewModal.url ? (
              isPdf ? (
                <iframe
                  src={previewModal.url}
                  title="Evidence PDF Preview"
                  style={{ width: '100%', height: '550px', border: 'none', borderRadius: '8px' }}
                />
              ) : isVideo ? (
                <video
                  src={previewModal.url}
                  controls
                  style={{ maxWidth: '100%', maxHeight: '500px', borderRadius: '8px' }}
                />
              ) : isAudio ? (
                <audio
                  src={previewModal.url}
                  controls
                  style={{ width: '80%' }}
                />
              ) : (
                <img
                  src={previewModal.url}
                  alt={previewModal.name}
                  style={{ maxWidth: '100%', maxHeight: '520px', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = '';
                    e.target.parentElement.innerHTML = `<div style="text-align: center; color: #64748b; padding: 2rem;">
                      <p>⚠️ ${isKn ? 'ಚಿತ್ರವನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ' : 'Unable to preview this file in-browser.'}</p>
                      <a href="${previewModal.url}" target="_blank" rel="noreferrer" class="btn btn-primary btn-sm" style="margin-top: 8px; display: inline-flex; align-items: center; gap: 6px;">
                        <span>${isKn ? 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : 'Open in New Tab'}</span>
                      </a>
                    </div>`;
                  }}
                />
              )
            ) : (
              <div style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
                <p>⚠️ ${isKn ? 'ದಾಖಲೆಯ ಯುಆರ್‌ಎಲ್ ಲಭ್ಯವಿಲ್ಲ' : 'Document file URL is not available.'}</p>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div
            style={{
              padding: '0.75rem 1.5rem',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#ffffff'
            }}
          >
            {previewModal.url ? (
              <a
                href={previewModal.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700' }}
              >
                <ExternalLink size={13} />
                <span>{isKn ? 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : 'Open in New Tab'}</span>
              </a>
            ) : <span />}

            <button
              type="button"
              onClick={() => setPreviewModal({ show: false, url: '', name: '', category: '', sha256: '', size: 0 })}
              className="btn btn-secondary btn-sm"
              style={{ padding: '6px 16px', fontWeight: '700' }}
            >
              {isKn ? 'ಮುಚ್ಚಿ' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // DETAIL VIEW (STATUTORY WITNESS STATEMENT DOSSIER)
  // ═══════════════════════════════════════════════════════════════════════════
  if (selectedRecord) {
    const p = selectedRecord;
    const catCfg = CATEGORY_CONFIG[p.statement_category] || CATEGORY_CONFIG.general_witness;
    const CategoryIcon = catCfg.icon || User;
    const docs = Array.isArray(p.supporting_documents) ? p.supporting_documents : [];

    const rawAudio = (p.audio_path && !p.audio_path.startsWith('blob:'))
      ? p.audio_path
      : ((p.audio_url && !p.audio_url.startsWith('blob:'))
        ? p.audio_url
        : '');

    const primaryAudioSrc = rawAudio ? resolveAuthenticatedMediaUrl(rawAudio, authToken) : '';
    const fallbackAudioSrc = p.id ? resolveAuthenticatedMediaUrl(`/api/v1/witness/${encodeURIComponent(p.id)}/audio`, authToken) : '';
    const audioSrc = primaryAudioSrc || fallbackAudioSrc;
    const hasAudio = !!primaryAudioSrc || !!p.audio_path || !!fallbackAudioSrc;

    return (
      <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>
        {/* Top Header & Action Toolbar */}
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
          className="mobile-action-dock"
        >
          <button
            type="button"
            onClick={() => { setSelectedRecord(null); navigate('/witness-registry'); }}
            className="btn btn-outline"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              fontSize: '13px',
              fontWeight: '700'
            }}
          >
            <ArrowLeft size={15} /> {isKn ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳ ನೋಂದಣಿಗೆ ಹಿಂತಿರುಗಿ' : 'Back to Witness Registry'}
          </button>

          <div style={{ textAlign: 'center', flex: 1, minWidth: '240px' }}>
            <div style={{ fontSize: '10.5px', color: 'var(--color-text-secondary)', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: '700' }}>
              {isKn ? 'ಅಧಿಕೃತ ಶಾಸನಬದ್ಧ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೆ (ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.)' : 'OFFICIAL STATUTORY WITNESS STATEMENT DOSSIER (SEC 180 BNSS)'}
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
              <span style={{ fontWeight: '800', fontSize: '18px', color: 'var(--color-navy)', letterSpacing: '0.02em' }}>
                {p.witness_ref_no || (isKn ? 'ಕರಡು ಹಂತದ ಹೇಳಿಕೆ' : 'Draft Statement')}
              </span>
              <span
                style={{
                  background: p.status === 'finalized' ? '#ecfdf5' : '#fffbeb',
                  color: p.status === 'finalized' ? '#059669' : '#d97706',
                  border: `1px solid ${p.status === 'finalized' ? '#a7f3d0' : '#fde68a'}`,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: p.status === 'finalized' ? '#10b981' : '#f59e0b' }} />
                {p.status === 'finalized' ? (isKn ? 'ಅಂತಿಮಗೊಂಡಿದೆ (Finalized)' : 'Finalized') : (isKn ? 'ಕರಡು (Draft)' : 'Draft')}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
            {p.status !== 'finalized' && (
              <button
                type="button"
                onClick={() => handleResumeDraft(p)}
                className="btn btn-outline"
                style={{
                  padding: '7px 16px',
                  fontSize: '13px',
                  fontWeight: '700',
                  color: '#d97706',
                  borderColor: '#fde68a',
                  background: '#fffbeb',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
                title="Resume drafting this statement"
              >
                <Edit3 size={15} />
                <span>{isKn ? 'ಕರಡು ಮುಂದುವರಿಸಿ' : 'Resume Draft'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handlePrintPdf(p.id)}
              className="btn btn-secondary"
              style={{
                padding: '7px 16px',
                fontSize: '13px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Printer size={15} />
              <span>{isKn ? 'ಪ್ರಿಂಟ್ / PDF ಡೌನ್‌ಲೋಡ್' : 'Print / Download PDF'}</span>
            </button>

            {isSenior(user) && (
              <button
                type="button"
                onClick={() => { setDeleteTarget(p); setShowDeleteModal(true); }}
                className="btn btn-outline"
                style={{
                  padding: '7px 12px',
                  fontSize: '13px',
                  color: '#dc2626',
                  borderColor: '#fca5a5',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
                title="Delete Statement"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Section 1: FIR Docket & Incident Linkage */}
        <StatutorySectionCard
          icon={<Building size={16} style={{ color: 'var(--color-navy)' }} />}
          title={isKn ? '೧. ಗುನ್ನಾ ಮತ್ತು ಎಫ್.ಐ.ಆರ್. ಲಿಂಕ್ ವಿವರಗಳು (CASE DOCKET & FIR LINKAGE)' : '1. CASE DOCKET & FIR LINKAGE'}
          badge={p.case_ref_no || (p.crime_number ? `CR: ${p.crime_number}/${p.crime_year || 2026}` : 'GENERAL')}
        >
          <FieldGrid cols={3}>
            <Field label={isKn ? 'ಗುನ್ನಾ ಸಂಖ್ಯೆ & ವರ್ಷ' : 'CRIME NO & YEAR'} value={p.crime_number ? `${p.crime_number} / ${p.crime_year || 2026}` : 'Draft'} />
            <Field label={isKn ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'POLICE STATION'} value={p.police_station_name} />
            <Field label={isKn ? 'ಜಿಲ್ಲೆ / ಘಟಕ' : 'DISTRICT / UNIT'} value={p.district || 'ಬೆಳಗಾವಿ'} />
            <Field label={isKn ? 'ಕಾಯ್ದೆ ಮತ್ತು ಕಲಂಗಳು' : 'ACTS & SECTIONS OF LAW'} value={p.sections_of_law || 'Under Investigation'} fullWidth />
            {p.case_ref_no && (
              <Field label={isKn ? 'ದೂರು ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'COMPLAINT REFERENCE NO'} value={p.case_ref_no} fullWidth />
            )}
          </FieldGrid>
        </StatutorySectionCard>

        {/* Section 2: Witness Demographics */}
        <StatutorySectionCard
          icon={<User size={16} style={{ color: 'var(--color-navy)' }} />}
          title={isKn ? '೨. ಸಾಕ್ಷಿದಾರರ ಅಧಿಕೃತ ವಿವರಗಳು (WITNESS DEMOGRAPHICS)' : '2. WITNESS DEMOGRAPHICS'}
          badge={catCfg.kn}
        >
          <FieldGrid cols={3}>
            <Field label={isKn ? 'ಸಾಕ್ಷಿದಾರರ ಹೆಸರು' : 'WITNESS FULL NAME'} value={p.witness_name} />
            <Field
              label={isKn ? 'ಸಂಬಂಧ ಮತ್ತು ಪೋಷಕರ ಹೆಸರು' : 'RELATIVE NAME & RELATION'}
              value={p.witness_relative_name ? `${p.witness_relation_type || 'ತಂದೆ'}: ${p.witness_relative_name}` : '—'}
            />
            <Field label={isKn ? 'ವಯಸ್ಸು' : 'AGE'} value={p.witness_age ? `${p.witness_age} ${isKn ? 'ವರ್ಷ' : 'Years'}` : '—'} />
            <Field label={isKn ? 'ಜಾತಿ / ಸಮುದಾಯ' : 'CASTE / COMMUNITY'} value={p.witness_caste} />
            <Field label={isKn ? 'ಉದ್ಯೋಗ / ವೃತ್ತಿ' : 'OCCUPATION'} value={p.witness_occupation} />
            <Field label={isKn ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'CONTACT NUMBER'} value={p.witness_mobile} />
            <Field label={isKn ? 'ವಾಸಸ್ಥಳ ವಿಳಾಸ' : 'RESIDENTIAL ADDRESS'} value={p.witness_address} fullWidth />
          </FieldGrid>
        </StatutorySectionCard>

        {/* Section 3: 3-Paragraph Narrative Content */}
        <StatutorySectionCard
          icon={<FileText size={16} style={{ color: 'var(--color-navy)' }} />}
          title={isKn ? '೩. ಸಾಕ್ಷಿ ಹೇಳಿಕೆಯ ಪೂರ್ಣ ವಿವರಣೆ (3-PARAGRAPH WITNESS STATEMENT NARRATIVE)' : '3. WITNESS STATEMENT NARRATIVE'}
          badge="BNSS SEC 180"
        >
          {p.preamble_text && (
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', marginBottom: '14px' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
                {isKn ? 'ಪ್ರಸ್ತಾವನೆ (FORMAL SCRIBE PREAMBLE)' : 'FORMAL SCRIBE PREAMBLE'}
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#1e293b', lineHeight: '1.6' }}>
                {p.preamble_text}
              </p>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 16px' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', marginBottom: '6px' }}>
                {isKn ? 'ಭಾಗ ೧: ಹಿನ್ನೆಲೆ ಮತ್ತು ಪರಿಚಯ (PARAGRAPH 1: BACKGROUND & LOCUS)' : 'PARAGRAPH 1: BACKGROUND & LOCUS'}
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#1e293b', lineHeight: '1.7', textAlign: 'justify' }}>
                {p.statement_body_1 || (p.full_statement_text ? p.full_statement_text.slice(0, 300) : '—')}
              </p>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 16px' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', marginBottom: '6px' }}>
                {isKn ? 'ಭಾಗ ೨: ಘಟನೆಯ ಪ್ರತ್ಯಕ್ಷ ಅವಲೋಕನ (PARAGRAPH 2: INCIDENT OBSERVATION)' : 'PARAGRAPH 2: INCIDENT OBSERVATION'}
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#1e293b', lineHeight: '1.7', textAlign: 'justify' }}>
                {p.statement_body_2 || (p.full_statement_text ? p.full_statement_text.slice(300, 700) : '—')}
              </p>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 16px' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase', marginBottom: '6px' }}>
                {isKn ? 'ಭಾಗ ೩: ಘಟನೋತ್ತರ ನಡತೆ & ಸತ್ಯಾಸತ್ಯತೆ (PARAGRAPH 3: POST-CONDUCT & CONFIRMATION)' : 'PARAGRAPH 3: POST-CONDUCT & CONFIRMATION'}
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#1e293b', lineHeight: '1.7', textAlign: 'justify' }}>
                {p.statement_body_3 || (p.full_statement_text ? p.full_statement_text.slice(700) : '—')}
              </p>
            </div>
          </div>

          {/* Statutory Attestation Formula */}
          <div
            style={{
              marginTop: '16px',
              padding: '14px 18px',
              background: '#f8fafc',
              border: '1.5px solid #cbd5e1',
              borderRadius: '8px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div>
              <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
                {isKn ? 'ನನ್ನ ಮುಂದೆ:' : 'BEFORE ME (INVESTIGATING OFFICER):'}
              </div>
              <div style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a', marginTop: '2px' }}>
                {p.io_name || 'ನಿರಂಜನ್'}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                {p.io_designation || 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)'} • {p.io_station || p.police_station_name}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '13.5px', fontWeight: '900', color: 'var(--color-navy)', letterSpacing: '0.04em' }}>
                ಓ.ಹೇ.ಕೇ.ಸ.ಇ.
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                (ಓದಿ ಹೇಳಿ ಕೇಳಿ ಸರಿಯಾಗಿದೆ)
              </div>
            </div>
          </div>

          {/* Legal disclaimer */}
          <div style={{ marginTop: '10px', fontSize: '11px', color: '#94a3b8', fontStyle: 'italic', textAlign: 'center' }}>
            {isKn
              ? 'ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS) ಕಲಂ 180(2) ರ ಪ್ರಕಾರ ಪೊಲೀಸ್ ಅಧಿಕಾರಿಯ ಮುಂದೆ ನೀಡಿದ ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗೆ ಸಾಕ್ಷಿದಾರರ ಸಹಿ ಪಡೆಯುವಂತಿಲ್ಲ.'
              : 'As mandated by Section 180(2) BNSS, no witness signature shall be taken on statements recorded by police officers.'}
          </div>
        </StatutorySectionCard>

        {/* ═══ Official Recorded Audio Statement (Matching Complaint, Panchanama & Inquest) ═══ */}
        <StatutorySectionCard
          icon={<Mic size={16} style={{ color: 'var(--color-navy)' }} />}
          title={isKn ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಯ ಅಧಿಕೃತ ಧ್ವನಿ ಮುದ್ರಣ (OFFICIAL RECORDED AUDIO STATEMENT)' : 'OFFICIAL RECORDED AUDIO STATEMENT'}
          badge={hasAudio ? (isKn ? 'ಧ್ವನಿ ಕಡತ ಲಭ್ಯವಿದೆ' : 'Audio Available') : (isKn ? 'ಕಡತವಿಲ್ಲ' : 'No Audio Attached')}
        >
          <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
            {hasAudio ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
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
                      {formatAudioDisplayName(p.audio_path, 'witness')}
                    </span>
                  </div>
                  <span style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700' }}>
                    ✓ 128k MP3 Verified Forensic Storage
                  </span>
                </div>

                <audio
                  key={audioSrc}
                  controls
                  preload="metadata"
                  style={{ width: '100%', outline: 'none', height: '40px' }}
                  src={audioSrc}
                  onError={(e) => {
                    const tried = e.target.dataset.triedFallback === 'true';
                    if (fallbackAudioSrc && !tried) {
                      e.target.dataset.triedFallback = 'true';
                      e.target.src = fallbackAudioSrc;
                      try { e.target.load(); } catch (_) {}
                    } else {
                      e.target.onerror = null;
                      const errEl = e.target.parentElement?.querySelector('[data-audio-err]');
                      if (errEl) errEl.style.display = 'block';
                    }
                  }}
                >
                  <source src={audioSrc} type="audio/mpeg" />
                </audio>
                <div data-audio-err style={{ display: 'none', color: '#b91c1c', fontSize: '12px', marginTop: '4px', fontStyle: 'italic' }}>
                  ⚠️ {isKn ? 'ಧ್ವನಿ ಮುದ್ರಣ ಕಡತವು ಸರ್ವರ್‌ನಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ.' : 'Official audio recording file is unavailable on storage server.'}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2px' }}>
                  <a
                    href={audioSrc}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: '11.5px',
                      fontWeight: '700',
                      color: 'var(--color-navy)',
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <span>🔊</span>
                    <span>{isKn ? 'ಧ್ವನಿ ಮುದ್ರಣವನ್ನು ತೆರೆಯಿರಿ / ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ↗' : 'Open / Download Official Audio Statement ↗'}</span>
                  </a>
                </div>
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
                  padding: '6px 0'
                }}
              >
                <Mic size={15} />
                <span>
                  {isKn
                    ? 'ಈ ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗೆ ಯಾವುದೇ ಅಧಿಕೃತ ಧ್ವನಿ ಮುದ್ರಣ ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.'
                    : 'No official audio statement attached to this witness record.'}
                </span>
              </div>
            )}
          </div>
        </StatutorySectionCard>

        {/* Section 4: Attached Evidence Checksums */}
        <StatutorySectionCard
          icon={<Paperclip size={16} style={{ color: 'var(--color-navy)' }} />}
          title={isKn ? '೪. ಲಗತ್ತಿಸಲಾದ ಸಾಕ್ಷ್ಯ ದಾಖಲೆಗಳು ಮತ್ತು ಸಿಎಚ್ಎ-೨೫೬ ಹ್ಯಾಶ್ (ATTACHED EVIDENCE PROOFS & SHA-256 DIGESTS)' : '4. ATTACHED EVIDENCE PROOFS & SHA-256 DIGESTS'}
          badge={`${docs.length} ${isKn ? 'ದಾಖಲೆಗಳು' : 'Files'}`}
        >
          {docs.length === 0 ? (
            <div style={{ padding: '1.25rem', textAlign: 'center', color: '#64748b', fontSize: '12.5px', background: '#f8fafc', borderRadius: '8px' }}>
              {isKn ? 'ಯಾವುದೇ ಸಾಕ್ಷ್ಯ ದಾಖಲೆಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ (Nil Evidence Attached).' : 'No supporting evidence files attached to this statement.'}
            </div>
          ) : (
            <>
              {/* Desktop View (>= 769px) */}
              <div className="desktop-only-table" style={{ overflowX: 'auto' }}>
                <table className="panchanama-table" style={{ margin: 0, fontSize: '12.5px' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '40px', textAlign: 'center' }}>#</th>
                      <th>{isKn ? 'ಕಡತದ ಹೆಸರು' : 'File Name'}</th>
                      <th>{isKn ? 'ವರ್ಗ' : 'Category'}</th>
                      <th>{isKn ? 'ಗಾತ್ರ' : 'Size'}</th>
                      <th>{isKn ? 'ಸಿಎಚ್ಎ-೨೫೬ ಹ್ಯಾಶ್ ಚೆಕ್‌ಸಮ್' : 'SHA-256 Legal Checksum'}</th>
                      <th style={{ textAlign: 'center', minWidth: '130px' }}>{isKn ? 'ಕ್ರಮ / ವೀಕ್ಷಣೆ' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {docs.map((doc, idx) => {
                      const fname = doc.name || doc.filename || doc.label || `Evidence_${idx + 1}`;
                      const fhash = doc.hash_sha256 || doc.sha256_hash || doc.sha256 || 'PENDING_HASH';
                      const rawSize = doc.size_bytes || doc.size || 0;
                      const fsize = rawSize > 0 
                        ? (rawSize >= 1048576 
                            ? `${(rawSize / (1024 * 1024)).toFixed(1)} MB` 
                            : `${Math.round(rawSize / 1024)} KB`) 
                        : '—';
                      let rawUrl = doc.url || doc.path || doc.file_url || doc.uri || (doc.stored_name ? `/api/v1/witness/evidence/${doc.stored_name}` : '');
                      let resolvedUrl = '';
                      if (rawUrl) {
                        resolvedUrl = rawUrl.startsWith('http')
                          ? rawUrl
                          : `${API_BASE_URL}/${rawUrl.replace(/^\//, '')}`;
                      }

                      return (
                        <tr key={idx}>
                          <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                          <td style={{ fontWeight: '700', color: 'var(--color-navy)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <FileText size={14} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
                              <span>{fname}</span>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: '#e0f2fe', color: '#0369a1', fontWeight: '700' }}>
                              {doc.category || 'Document'}
                            </span>
                          </td>
                          <td style={{ color: '#64748b' }}>{fsize}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <code style={{ fontSize: '11px', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: '#334155' }}>
                                {fhash.length > 20 ? `${fhash.slice(0, 16)}...${fhash.slice(-8)}` : fhash}
                              </code>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(fhash, `doc_${idx}`)}
                                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', padding: '2px' }}
                                title="Copy SHA-256 Checksum"
                              >
                                {copiedHash === `doc_${idx}` ? <Check size={13} style={{ color: '#16a34a' }} /> : <Copy size={13} />}
                              </button>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {resolvedUrl ? (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() => handlePreviewDoc(doc, resolvedUrl)}
                                  className="btn btn-outline btn-sm"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    padding: '4px 10px',
                                    fontSize: '11.5px',
                                    fontWeight: '700',
                                    color: 'var(--color-navy)',
                                    background: '#ffffff',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                                  }}
                                  title={isKn ? 'ದಾಖಲೆ ವೀಕ್ಷಿಸಿ' : 'View Document'}
                                >
                                  <Eye size={13} style={{ color: 'var(--color-navy)' }} />
                                  <span>{isKn ? 'ವೀಕ್ಷಿಸಿ' : 'View'}</span>
                                </button>
                                <a
                                  href={resolvedUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn btn-outline btn-sm"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px 7px',
                                    color: '#64748b',
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '6px',
                                    textDecoration: 'none'
                                  }}
                                  title={isKn ? 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : 'Open in New Tab'}
                                >
                                  <ExternalLink size={13} />
                                </a>
                              </div>
                            ) : (
                              <span style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
                                {isKn ? 'ಲಭ್ಯವಿಲ್ಲ' : 'No link'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile View (<= 768px): Structured Evidence Cards */}
              <div className="mobile-only-cards" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {docs.map((doc, idx) => {
                  const fname = doc.name || doc.filename || doc.label || `Evidence_${idx + 1}`;
                  const fhash = doc.hash_sha256 || doc.sha256_hash || doc.sha256 || 'PENDING_HASH';
                  const rawSize = doc.size_bytes || doc.size || 0;
                  const fsize = rawSize > 0 
                    ? (rawSize >= 1048576 
                        ? `${(rawSize / (1024 * 1024)).toFixed(1)} MB` 
                        : `${Math.round(rawSize / 1024)} KB`) 
                    : '—';
                  let rawUrl = doc.url || doc.path || doc.file_url || doc.uri || (doc.stored_name ? `/api/v1/witness/evidence/${doc.stored_name}` : '');
                  let resolvedUrl = '';
                  if (rawUrl) {
                    resolvedUrl = rawUrl.startsWith('http')
                      ? rawUrl
                      : `${API_BASE_URL}/${rawUrl.replace(/^\//, '')}`;
                  }

                  return (
                    <div key={idx} className="ksp-evidence-card">
                      <div className="ksp-evidence-card-info">
                        <div className="ksp-evidence-filename">
                          <FileText size={15} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
                          <span>{fname}</span>
                        </div>
                        <div className="ksp-evidence-filesize">
                          <span>{doc.category || 'Document'}</span>
                          <span>•</span>
                          <span>{fsize}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                          <code style={{ fontSize: '11px', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: '#334155', wordBreak: 'break-all' }}>
                            {fhash.length > 24 ? `${fhash.slice(0, 16)}...${fhash.slice(-8)}` : fhash}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(fhash, `doc_m_${idx}`)}
                            style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', padding: '2px' }}
                            title="Copy SHA-256 Checksum"
                          >
                            {copiedHash === `doc_m_${idx}` ? <Check size={13} style={{ color: '#16a34a' }} /> : <Copy size={13} />}
                          </button>
                        </div>
                      </div>
                      {resolvedUrl && (
                        <div className="ksp-evidence-card-actions">
                          <button
                            type="button"
                            onClick={() => handlePreviewDoc(doc, resolvedUrl)}
                            className="btn btn-outline btn-sm"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '6px 12px',
                              fontSize: '12px',
                              fontWeight: '700',
                              color: 'var(--color-navy)',
                              background: '#ffffff',
                              border: '1px solid #cbd5e1',
                              borderRadius: '6px',
                              cursor: 'pointer'
                            }}
                          >
                            <Eye size={13} />
                            <span>{isKn ? 'ವೀಕ್ಷಿಸಿ' : 'View'}</span>
                          </button>
                          <a
                            href={resolvedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline btn-sm"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '6px 10px',
                              color: '#64748b',
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                              borderRadius: '6px',
                              textDecoration: 'none'
                            }}
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </StatutorySectionCard>

        {/* Section 5: Audit Trail & Statutory Integrity */}
        <StatutorySectionCard
          icon={<ShieldCheck size={16} style={{ color: 'var(--color-navy)' }} />}
          title={isKn ? '೫. ಅಧಿಕೃತ ದೃಢೀಕರಣ ಮತ್ತು ಲೆಕ್ಕಪರಿಶೋಧನಾ ದಾಖಲೆ (AUDIT TRAIL & STATUTORY INTEGRITY)' : '5. AUDIT TRAIL & STATUTORY INTEGRITY'}
        >
          <FieldGrid cols={3}>
            <Field label={isKn ? 'ದಾಖಲೆ ರಚಿಸಿದ ದಿನಾಂಕ & ಸಮಯ' : 'RECORD CREATED (IST)'} value={fmtIST(p.created_at)} />
            <Field label={isKn ? 'ಕೊನೆಯ ನವೀಕರಣ' : 'LAST UPDATED (IST)'} value={fmtIST(p.updated_at)} />
            <Field label={isKn ? 'ತನಿಖಾಧಿಕಾರಿ' : 'RECORDING OFFICER'} value={`${p.io_name || 'ನಿರಂಜನ್'} (${p.io_designation || 'PSI'})`} />
            <Field label={isKn ? 'ಶಾಸನಬದ್ಧ ಅಧಿಕಾರ' : 'STATUTORY AUTHORITY'} value="Section 180 Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 / former Section 161 CrPC" fullWidth />
          </FieldGrid>
        </StatutorySectionCard>

        {/* Delete Confirmation Modal */}
        <PoliceModal
          isOpen={showDeleteModal}
          onClose={() => { if (!isDeleting) setShowDeleteModal(false); }}
          onConfirm={confirmDelete}
          title={{ en: 'Permanently Delete Witness Statement?', kn: 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?' }}
          message={{
            en: `Are you sure you want to permanently delete witness statement ${deleteTarget?.witness_ref_no || deleteTarget?.id}?`,
            kn: 'ಈ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?'
          }}
          confirmText={{ en: 'Delete Record', kn: 'ದಾಖಲೆ ಅಳಿಸಿ' }}
          variant="danger"
          loading={isDeleting}
        />

        {/* Alert Modal */}
        <PoliceModal
          isOpen={alertConfig.isOpen}
          onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
          title={alertConfig.title}
          message={alertConfig.message}
          variant={alertConfig.variant || 'info'}
          isAlert={true}
        />

        {/* Evidence Document Preview Modal */}
        {renderEvidencePreviewModal()}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MAIN INDEX REGISTRY WORKSTATION (Case-Grouped Accordions & Filters)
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
              {isKn ? 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆಗಳ ಶಾಸನಬದ್ಧ ನೋಂದಣಿ ಪುಸ್ತಕ (ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.)' : 'Official Witness Statements Statutory Registry (Sec 180 BNSS)'}
            </h1>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: 0 }}>
            {isKn
              ? 'ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS) ಕಲಂ 180 / ಹಿಂದಿನ ಸಿ.ಆರ್.ಪಿ.ಸಿ. ಕಲಂ 161 ರ ಅಡಿಯಲ್ಲಿ ದಾಖಲಿಸಲಾದ ಅಧಿಕೃತ ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆಗಳ ದಾಖಲೆ ಪುಸ್ತಕ.'
              : 'Authorized state repository of witness examination statements recorded under Section 180 BNSS / former Section 161 CrPC.'}
          </p>
        </div>

        {/* Right Action: New Witness Statement */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('kavach_active_witness_id');
              navigate('/witness');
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
            <span>{isKn ? 'ಹೊಸ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ರಚಿಸಿ' : 'New Witness Statement'}</span>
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
        {/* Card 1: Total Finalized Statements */}
        <div
          onClick={() => {
            setStatusFilter('finalized');
            setCategoryFilter('all');
          }}
          style={{
            background: statusFilter === 'finalized' && categoryFilter === 'all' ? '#f8fafc' : '#ffffff',
            border: `1.5px solid ${statusFilter === 'finalized' && categoryFilter === 'all' ? 'var(--color-navy)' : 'var(--color-border)'}`,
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
              {isKn ? 'ಅಂತಿಮಗೊಂಡ ಹೇಳಿಕೆಗಳು' : 'Finalized Statements'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--color-navy)', marginTop: '4px' }}>
              {stats.finalized || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', marginTop: '2px' }}>
              {isKn ? 'ಶಾಸನಬದ್ಧ ಕಲಂ 180' : 'Statutory Sec 180 BNSS'}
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

        {/* Card 2: Eye Witnesses & Injured Victims */}
        <div
          onClick={() => {
            setCategoryFilter(categoryFilter === 'eye_witness' ? 'all' : 'eye_witness');
          }}
          style={{
            background: categoryFilter === 'eye_witness' ? '#f0f9ff' : '#ffffff',
            border: `1.5px solid ${categoryFilter === 'eye_witness' ? '#0284c7' : 'var(--color-border)'}`,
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
              {isKn ? 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿಗಳು & ಸಂತ್ರಸ್ತರು' : 'Eye Witnesses & Victims'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#0284c7', marginTop: '4px' }}>
              {stats.eye_victim || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              Sec 180(1) Direct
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
            <Users size={22} />
          </div>
        </div>

        {/* Card 3: Panch & Expert Witnesses */}
        <div
          onClick={() => {
            setCategoryFilter(categoryFilter === 'panchanama_witness' ? 'all' : 'panchanama_witness');
          }}
          style={{
            background: categoryFilter === 'panchanama_witness' ? '#f0fdf4' : '#ffffff',
            border: `1.5px solid ${categoryFilter === 'panchanama_witness' ? '#059669' : 'var(--color-border)'}`,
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
              {isKn ? 'ಮಹಜರ್ & ತಜ್ಞ ಸಾಕ್ಷಿಗಳು' : 'Panch & Expert Witnesses'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#059669', marginTop: '4px' }}>
              {stats.panch_expert || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              Sec 105 BNSS / Forensic
            </div>
          </div>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'rgba(5, 150, 105, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#059669'
            }}
          >
            <FileCheck size={22} />
          </div>
        </div>

        {/* Card 4: Drafts & In-Progress */}
        <div
          onClick={() => {
            setStatusFilter(statusFilter === 'draft' ? 'all' : 'draft');
            setCategoryFilter('all');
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
              {isKn ? 'ಕರಡು ಹೇಳಿಕೆಗಳು' : 'Statement Drafts'}
            </div>
            <div style={{ fontSize: '24px', fontWeight: '800', color: '#d97706', marginTop: '4px' }}>
              {stats.drafts || 0}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginTop: '2px' }}>
              {isKn ? 'ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿರುವ ಕರಡುಗಳು' : 'In Progress'}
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
                ? 'ಗುನ್ನೆ ನಂ, ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ, ಸಾಕ್ಷಿದಾರರ ಹೆಸರು, ಸಂಬಂಧಿಕರ ಹೆಸರು, ತನಿಖಾಧಿಕಾರಿ...'
                : 'Search by Crime No, Ref No, Witness Name, Relative, IO, or Police Station...'
            }
            style={{ minHeight: '38px', fontSize: '13px', width: '100%' }}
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

        {/* Category Dropdown */}
        <div style={{ minWidth: '220px' }}>
          <CustomSelect
            value={categoryFilter}
            onChange={val => setCategoryFilter(val)}
            options={[
              { value: 'all', label: isKn ? 'ಎಲ್ಲಾ ಸಾಕ್ಷಿ ವರ್ಗಗಳು (All Categories)' : '— All Witness Categories —' },
              { value: 'eye_witness', label: isKn ? 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿ ಸಾಕ್ಷಿ (Eye Witness)' : 'Eye Witness' },
              { value: 'injured_victim', label: isKn ? 'ಗಾಯಾಳು ಸಾಕ್ಷಿ / ಸಂತ್ರಸ್ತ (Injured Victim)' : 'Injured Victim' },
              { value: 'panchanama_witness', label: isKn ? 'ಮಹಜರ್ / ಪಂಚ ಸಾಕ್ಷಿ (Panch Witness)' : 'Panch Witness' },
              { value: 'circumstantial_witness', label: isKn ? 'ಪರಿಸ್ಥಿತಿಯ ಸಾಕ್ಷಿ (Circumstantial)' : 'Circumstantial Witness' },
              { value: 'official_witness', label: isKn ? 'ಅಧಿಕೃತ / ಪೊಲೀಸ್ ಸಾಕ್ಷಿ (Official Police)' : 'Official / Police' },
              { value: 'expert_witness', label: isKn ? 'ತಜ್ಞ / ವೈದ್ಯಕೀಯ ಸಾಕ್ಷಿ (Expert/Medical)' : 'Expert / Medical' },
              { value: 'general_witness', label: isKn ? 'ಸಾಮಾನ್ಯ ಸಾಕ್ಷಿ (General Witness)' : 'General Witness' }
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
          <div>{isKn ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳ ದಾಖಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading witness statement records...'}</div>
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
            {isKn ? 'ಯಾವುದೇ ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳ ದಾಖಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.' : 'No witness statement records found matching criteria.'}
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
                        : grp.case_ref_no
                        ? `CASE REF: ${grp.case_ref_no}`
                        : (isKn ? 'ಕರಡು ಹೇಳಿಕೆ' : 'WITNESS DRAFT')}
                    </span>

                    <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {primaryRec.witness_name
                        ? `${primaryRec.witness_name} (${primaryRec.witness_relative_name ? `${primaryRec.witness_relation_type || 'ತಂದೆ'}: ${primaryRec.witness_relative_name}` : ''})`
                        : (isKn ? 'ಸಾಕ್ಷಿದಾರರ ವಿವರ ಲಭ್ಯವಿಲ್ಲ' : 'Unassigned Witness')}
                    </span>

                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      • {grp.police_station_name || user?.stationKn || user?.station || (isKn ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station')}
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
                      {grp.items.length} {isKn ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳು' : 'Statements'}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        localStorage.removeItem('kavach_active_witness_id');
                        navigate('/witness');
                      }}
                      className="btn btn-outline"
                      style={{
                        fontSize: '11px',
                        padding: '3px 8px',
                        minHeight: '26px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px'
                      }}
                    >
                      <Plus size={12} />
                      <span>{isKn ? 'ಸಾಕ್ಷಿ ಸೇರಿಸಿ' : 'Add Witness'}</span>
                    </button>

                    {!isCollapsed ? (
                      <ChevronDown size={18} style={{ color: '#64748b' }} />
                    ) : (
                      <ChevronRight size={18} style={{ color: '#64748b' }} />
                    )}
                  </div>
                </div>

                {/* Case Accordion Body Table */}
                {!isCollapsed && (
                  <div>
                    {grp.sections_of_law && (
                      <div style={{ padding: '6px 16px', background: '#fffbeb', borderBottom: '1px solid #fef3c7', fontSize: '11.5px', color: '#92400e', fontWeight: '600' }}>
                        <span>{isKn ? 'ಕಾಯ್ದೆ ಮತ್ತು ಕಲಂಗಳು: ' : 'Sections of Law: '}</span>
                        <span>{grp.sections_of_law}</span>
                      </div>
                    )}
                    {/* Desktop View (>= 769px) */}
                    <div className="desktop-only-table" style={{ overflowX: 'auto' }}>
                      <table className="panchanama-table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th>{isKn ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'Witness Ref No'}</th>
                            <th>{isKn ? 'ಸಾಕ್ಷಿದಾರರ ವಿವರ' : 'Witness Profile'}</th>
                            <th>{isKn ? 'ಶಾಸನಬದ್ಧ ವರ್ಗ' : 'Statutory Category'}</th>
                            <th>{isKn ? 'ಹೇಳಿಕೆ ದಿನಾಂಕ & ಸಮಯ' : 'Statement Date & Time'}</th>
                            <th>{isKn ? 'ತನಿಖಾಧಿಕಾರಿ' : 'Investigating Officer'}</th>
                            <th>{isKn ? 'ಸ್ಥಿತಿ' : 'Status'}</th>
                            <th style={{ textAlign: 'right' }}>{isKn ? 'ಕ್ರಮಗಳು' : 'Actions'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {grp.items.map(rec => {
                            const catCfg = CATEGORY_CONFIG[rec.statement_category] || CATEGORY_CONFIG.general_witness;
                            const evDocs = rec.supporting_documents || [];
                            const isFin = rec.status === 'finalized';

                            return (
                              <tr key={rec.id}>
                                <td>
                                  <span style={{ fontWeight: '800', color: isFin ? 'var(--color-navy)' : '#64748b' }}>
                                    {rec.witness_ref_no || (isKn ? 'ಕರಡು (ಹೊಸ)' : 'Draft (Unassigned)')}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ fontWeight: '700', color: 'var(--color-text-primary)' }}>
                                    {rec.witness_name || (isKn ? 'ಅಜ್ಞಾತ ಸಾಕ್ಷಿ' : 'Unknown')}
                                  </div>
                                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '1px' }}>
                                    {rec.witness_relative_name && `${rec.witness_relation_type || 'ತಂದೆ'}: ${rec.witness_relative_name} • `}
                                    {rec.witness_age && `${rec.witness_age} ${isKn ? 'ವರ್ಷ' : 'Yrs'} `}
                                    {rec.witness_occupation && `• ${rec.witness_occupation}`}
                                  </div>
                                  {rec.witness_address && (
                                    <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '1px' }}>
                                      {rec.witness_address.length > 35 ? `${rec.witness_address.slice(0, 35)}...` : rec.witness_address}
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      fontSize: '11px',
                                      fontWeight: '700',
                                      color: catCfg.color,
                                      background: catCfg.bg,
                                      padding: '2px 8px',
                                      borderRadius: '5px',
                                      border: `1px solid ${catCfg.border}`
                                    }}
                                  >
                                    {isKn ? catCfg.kn : catCfg.en}
                                  </span>
                                  {evDocs.length > 0 && (
                                    <div style={{ fontSize: '10.5px', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                                      <Paperclip size={10} />
                                      <span>{evDocs.length} {isKn ? 'ದಾಖಲೆಗಳು' : 'docs'}</span>
                                    </div>
                                  )}
                                  {rec.audio_path && (
                                    <div style={{ fontSize: '10.5px', color: '#7e22ce', display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                                      <Mic size={10} />
                                      <span>{isKn ? 'ಧ್ವನಿ ಮುದ್ರಣ' : 'Audio Attached'}</span>
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <div>{safeDate(rec.statement_date || rec.updated_at || rec.created_at)}</div>
                                  <div style={{ fontSize: '11px', color: '#64748b' }}>{rec.statement_time ? rec.statement_time.slice(0, 5) : '—'}</div>
                                </td>
                                <td>
                                  <div>{rec.io_name || 'ನಿರಂಜನ್'}</div>
                                  <div style={{ fontSize: '11px', color: '#64748b' }}>{rec.io_designation || 'PSI'}</div>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      background: isFin ? '#ecfdf5' : '#fffbeb',
                                      color: isFin ? '#059669' : '#d97706',
                                      border: `1px solid ${isFin ? '#a7f3d0' : '#fde68a'}`,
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
                                        background: isFin ? '#10b981' : '#f59e0b'
                                      }}
                                    />
                                    {isFin
                                      ? (isKn ? 'ಅಂತಿಮ' : 'Finalized')
                                      : (isKn ? `ಕರಡು (ಹಂತ ${rec.draft_step || 1})` : `Draft (Step ${rec.draft_step || 1})`)}
                                  </span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                    {/* View Action Button */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedRecord(rec);
                                        navigate(`/witness-registry/${encodeURIComponent(rec.id)}`);
                                      }}
                                      className="btn btn-outline"
                                      style={{
                                        padding: '4px 8px',
                                        minHeight: '28px',
                                        fontSize: '11.5px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px'
                                      }}
                                      title="View full statutory witness dossier"
                                    >
                                      <Eye size={12} />
                                      <span>{isKn ? 'ವೀಕ್ಷಿಸಿ' : 'View'}</span>
                                    </button>

                                    {/* Print / PDF Button */}
                                    {isFin ? (
                                      <button
                                        type="button"
                                        onClick={() => handlePrintPdf(rec.id)}
                                        className="ksp-table-btn-pdf"
                                        title="Print Official Statement PDF"
                                      >
                                        <Printer size={12} />
                                        <span>PDF</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleResumeDraft(rec)}
                                        className="btn btn-outline"
                                        style={{
                                          padding: '4px 8px',
                                          minHeight: '28px',
                                          fontSize: '11.5px',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '4px'
                                        }}
                                        title="Resume Draft"
                                      >
                                        <Edit3 size={12} />
                                        <span>{isKn ? 'ಮುಂದುವರಿಸಿ' : 'Resume'}</span>
                                      </button>
                                    )}

                                    {/* Delete Button (Senior Officers Only) */}
                                    {isSenior(user) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDeleteTarget(rec);
                                          setShowDeleteModal(true);
                                        }}
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          cursor: 'pointer',
                                          padding: '4px',
                                          color: '#dc2626',
                                          display: 'inline-flex',
                                          alignItems: 'center'
                                        }}
                                        title="Delete Statement Record"
                                      >
                                        <Trash2 size={13} />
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

                    {/* Mobile View (<= 768px): Structured Record Cards — ZERO HORIZONTAL SCROLL */}
                    <div className="mobile-only-cards" style={{ padding: '10px 8px', background: '#f8fafc' }}>
                      {grp.items.map((rec, itemIdx) => {
                        const catCfg = CATEGORY_CONFIG[rec.statement_category] || CATEGORY_CONFIG.general_witness;
                        const evDocs = rec.supporting_documents || [];
                        const isFin = rec.status === 'finalized';

                        return (
                          <div key={rec.id || itemIdx} className="ksp-dossier-mobile-record-card">
                            {/* Card Top: Witness Ref No + Category & Status Badges */}
                            <div className="ksp-dossier-mobile-card-top">
                              <span className="ksp-dossier-mobile-ref">
                                {rec.witness_ref_no || (isKn ? 'ಕರಡು (ಹೊಸ)' : 'Draft (Unassigned)')}
                              </span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span
                                  style={{
                                    fontSize: '10.5px',
                                    fontWeight: '700',
                                    color: catCfg.color,
                                    background: catCfg.bg,
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    border: `1px solid ${catCfg.border}`
                                  }}
                                >
                                  {isKn ? catCfg.kn : catCfg.en}
                                </span>
                                <span
                                  style={{
                                    background: isFin ? '#ecfdf5' : '#fffbeb',
                                    color: isFin ? '#059669' : '#d97706',
                                    border: `1px solid ${isFin ? '#a7f3d0' : '#fde68a'}`,
                                    padding: '2px 7px',
                                    borderRadius: '10px',
                                    fontSize: '10.5px',
                                    fontWeight: '700',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    flexShrink: 0
                                  }}
                                >
                                  <span
                                    style={{
                                      width: '5px',
                                      height: '5px',
                                      borderRadius: '50%',
                                      background: isFin ? '#10b981' : '#f59e0b'
                                    }}
                                  />
                                  {isFin
                                    ? (isKn ? 'ಅಂತಿಮ' : 'Finalized')
                                    : (isKn ? `ಕರಡು (ಹಂತ ${rec.draft_step || 1})` : `Draft (Step ${rec.draft_step || 1})`)}
                                </span>
                              </div>
                            </div>

                            {/* Witness Profile */}
                            <div style={{ background: '#f1f5f9', padding: '8px 10px', borderRadius: '6px' }}>
                              <span className="ksp-field-label">{isKn ? 'ಸಾಕ್ಷಿದಾರರ ವಿವರ' : 'Witness Profile'}</span>
                              <div style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '13px' }}>
                                {rec.witness_name || (isKn ? 'ಅಜ್ಞಾತ ಸಾಕ್ಷಿ' : 'Unknown Witness')}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                                {rec.witness_relative_name && `${rec.witness_relation_type || 'ತಂದೆ'}: ${rec.witness_relative_name} • `}
                                {rec.witness_age && `${rec.witness_age} ${isKn ? 'ವರ್ಷ' : 'Yrs'} `}
                                {rec.witness_occupation && `• ${rec.witness_occupation}`}
                              </div>
                              {rec.witness_address && (
                                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                                  {rec.witness_address}
                                </div>
                              )}
                            </div>

                            {/* Meta Grid: Statement Date/Time & IO */}
                            <div className="ksp-dossier-mobile-meta-grid">
                              <div className="ksp-dossier-mobile-meta-item">
                                <span className="ksp-field-label">{isKn ? 'ಹೇಳಿಕೆ ದಿನಾಂಕ & ಸಮಯ' : 'Statement Date & Time'}</span>
                                <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-navy)' }}>
                                  {safeDate(rec.statement_date || rec.updated_at || rec.created_at)}
                                  {rec.statement_time && <span style={{ color: '#64748b' }}> • {rec.statement_time.slice(0, 5)}</span>}
                                </div>
                              </div>

                              <div className="ksp-dossier-mobile-meta-item">
                                <span className="ksp-field-label">{isKn ? 'ತನಿಖಾಧಿಕಾರಿ' : 'Investigating Officer'}</span>
                                <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-navy)' }}>
                                  {rec.io_name || '—'} {rec.io_designation ? `(${rec.io_designation})` : ''}
                                </div>
                              </div>
                            </div>

                            {/* Evidence Attachments Badges if any */}
                            {(evDocs.length > 0 || rec.audio_path) && (
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '0 2px' }}>
                                {evDocs.length > 0 && (
                                  <div style={{ fontSize: '11px', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px', background: '#e0f2fe', padding: '2px 8px', borderRadius: '4px', fontWeight: '600' }}>
                                    <Paperclip size={11} />
                                    <span>{evDocs.length} {isKn ? 'ದಾಖಲೆಗಳು' : 'docs attached'}</span>
                                  </div>
                                )}
                                {rec.audio_path && (
                                  <div style={{ fontSize: '11px', color: '#7e22ce', display: 'flex', alignItems: 'center', gap: '4px', background: '#f3e8ff', padding: '2px 8px', borderRadius: '4px', fontWeight: '600' }}>
                                    <Mic size={11} />
                                    <span>{isKn ? 'ಧ್ವನಿ ಮುದ್ರಣ ಲಗತ್ತಿಸಲಾಗಿದೆ' : 'Audio Attached'}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Actions Group */}
                            <div className="ksp-dossier-mobile-actions">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedRecord(rec);
                                  navigate(`/witness-registry/${encodeURIComponent(rec.id)}`);
                                }}
                                className="btn btn-outline"
                                style={{ height: '34px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <Eye size={13} />
                                <span>{isKn ? 'ವೀಕ್ಷಿಸಿ' : 'View'}</span>
                              </button>

                              {isFin ? (
                                <button
                                  type="button"
                                  onClick={() => handlePrintPdf(rec.id)}
                                  className="ksp-table-btn-pdf"
                                  style={{ height: '34px', fontSize: '12px', padding: '0 12px' }}
                                >
                                  <Printer size={13} />
                                  <span>PDF</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleResumeDraft(rec)}
                                  className="btn btn-outline"
                                  style={{ height: '34px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#d97706', borderColor: '#fde68a', background: '#fffbeb' }}
                                >
                                  <Edit3 size={13} />
                                  <span>{isKn ? 'ಮುಂದುವರಿಸಿ' : 'Resume'}</span>
                                </button>
                              )}

                              {isSenior(user) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteTarget(rec);
                                    setShowDeleteModal(true);
                                  }}
                                  style={{
                                    height: '34px',
                                    padding: '0 10px',
                                    background: '#fee2e2',
                                    border: '1px solid #fca5a5',
                                    color: '#dc2626',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title="Delete Statement"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Pagination Bar ──────────────────────────────────────────────────── */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '24px' }}>
          <button
            type="button"
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={validCurrentPage === 1}
            className="btn btn-outline"
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            {isKn ? 'ಹಿಂದಿನದು' : 'Previous'}
          </button>
          <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: '600' }}>
            {isKn ? `ಪುಟ ${validCurrentPage} / ${totalPages}` : `Page ${validCurrentPage} of ${totalPages}`}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={validCurrentPage === totalPages}
            className="btn btn-outline"
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            {isKn ? 'ಮುಂದಿನದು' : 'Next'}
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <PoliceModal
        isOpen={showDeleteModal}
        onClose={() => { if (!isDeleting) setShowDeleteModal(false); }}
        onConfirm={confirmDelete}
        title={{ en: 'Permanently Delete Witness Statement?', kn: 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?' }}
        message={{
          en: `Are you sure you want to permanently delete witness statement ${deleteTarget?.witness_ref_no || deleteTarget?.id}?`,
          kn: 'ಈ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?'
        }}
        confirmText={{ en: 'Delete Record', kn: 'ದಾಖಲೆ ಅಳಿಸಿ' }}
        variant="danger"
        loading={isDeleting}
      />

      {/* Alert Modal */}
      <PoliceModal
        isOpen={alertConfig.isOpen}
        onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant || 'info'}
        isAlert={true}
      />

      {/* Evidence Document Preview Modal */}
      {renderEvidencePreviewModal()}
    </div>
  );
};

export default WitnessRegistryPage;
