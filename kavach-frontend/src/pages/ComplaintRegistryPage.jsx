import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useComplaints } from '../context/ComplaintContext';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { fmtIST, fmtISTDate } from '../utils/istTime';
import {
  FolderLock, Search, FileText, Download, Printer, ArrowLeft,
  Trash2, Play, Eye, Shield, ShieldCheck, Users,
  Clock, User, MapPin, Phone, Calendar, AlertCircle,
  CheckCircle, XCircle, ChevronDown, ChevronUp, Mic,
  Image as ImageIcon, Video, FileArchive, Plus, X, Camera,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight
} from 'lucide-react';

import { fetchMetaLookup, FALLBACK_SENIOR_DESIGNATIONS, formatIncidentNature } from '../utils/metaService';
import { CustomSelect } from '../components/common/CustomSelect';
import { PoliceModal } from '../components/common/PoliceModal';

// ─── Helpers ─────────────────────────────────────────────────────────────────

let seniorDesignationsList = FALLBACK_SENIOR_DESIGNATIONS;
fetchMetaLookup().then(meta => {
  if (meta.seniorDesignations) seniorDesignationsList = meta.seniorDesignations;
});

const isSenior = (user) => {
  if (!user) return false;
  const role = (user.role || '').toLowerCase();
  const desig = (user.designation || '').toLowerCase();

  // Roles with admin/senior authority
  if (['admin', 'developer', 'system_admin', 'station_officer'].includes(role)) {
    return true;
  }

  // Senior Officer designations (Sub-Inspector, Inspector, DSP, SP, etc.)
  const seniorTitles = [
    'sub-inspector', 'sub inspector', 'police sub-inspector', 'psi',
    'inspector', 'police inspector', 'circle inspector', 'pi', 'ci',
    'dsp', 'sp', 'dig', 'ig', 'adg', 'dgp', 'station house officer', 'sho'
  ];

  return seniorTitles.some(t => desig.includes(t) || role.includes(t));
};

// IST datetime (24-hour) — same logic as TopNavbar clock
const fmt = (dtStr) => fmtIST(dtStr);
const fmtDate = (dtStr) => fmtISTDate(dtStr);

const FIELD_ICONS = {
  'Complainant Name': User,
  'Mobile Number': Phone,
  'Address': MapPin,
  'Incident Date': Calendar,
  'Incident Location': MapPin,
  'Nature of Incident': AlertCircle,
};

const getFileIcon = (url = '') => {
  const low = url.toLowerCase();
  if (low.match(/\.(jpg|jpeg|png|gif|webp|bmp)$/)) return <ImageIcon size={13} />;
  if (low.match(/\.(mp4|mov|avi|mkv|webm|m4v)$/)) return <Video size={13} />;
  if (low.match(/\.(mp3|wav|ogg|m4a)$/)) return <Mic size={13} />;
  return <FileArchive size={13} />;
};

const getFileBadge = (url = '') => {
  const low = url.toLowerCase();
  if (low.match(/\.(jpg|jpeg|png|gif|webp)$/)) return { label: 'IMAGE', color: '#0891b2' };
  if (low.match(/\.(mp4|mov|avi|mkv|webm)$/)) return { label: 'VIDEO', color: '#7c3aed' };
  if (low.match(/\.(mp3|wav|ogg|m4a)$/)) return { label: 'AUDIO', color: '#d97706' };
  if (low.match(/\.pdf$/)) return { label: 'PDF', color: '#dc2626' };
  return { label: 'DOC', color: '#374151' };
};

// ─── Sub-components ───────────────────────────────────────────────────────────

/** Numbered FIR Section Card — navy header with number + title, white body */
const FirSectionCard = ({ num, titleKn, titleEn, children, style = {} }) => (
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
      display: 'flex', alignItems: 'center', gap: '10px'
    }}>
      {num && (
        <span style={{
          background: 'rgba(255,255,255,0.18)', borderRadius: '6px', padding: '2px 10px',
          fontWeight: '800', fontSize: '13px', color: '#ffffff', minWidth: '24px', textAlign: 'center'
        }}>{num}</span>
      )}
      <div>
        {titleKn && <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.8)', fontWeight: '500', marginRight: '8px' }}>{titleKn}</span>}
        <span style={{ fontSize: '13px', color: '#ffffff', fontWeight: '700', letterSpacing: '0.03em' }}>{titleEn}</span>
      </div>
    </div>
    <div style={{ padding: '16px 18px' }}>
      {children}
    </div>
  </div>
);

/** System section card — lighter header for non-FIR sections */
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

/** Grid layout for field rows */
const FieldGrid = ({ cols = 2, children }) => (
  <div style={{
    display: 'grid',
    gridTemplateColumns: `repeat(${cols}, 1fr)`,
    gap: '14px 24px'
  }}>{children}</div>
);

/** Read-only field: bold label + plain value */
const Field = ({ label, value, fullWidth = false }) => (
  <div style={{ ...(fullWidth ? { gridColumn: '1 / -1' } : {}) }}>
    <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '3px' }}>{label}</div>
    <div style={{ fontSize: '13.5px', fontWeight: '500', color: 'var(--color-navy)', wordBreak: 'break-word', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>{value || '-'}</div>
  </div>
);

/** Bordered data table for accused/victims */
const DataTable = ({ headers, rows, emptyText }) => {
  if (!rows || rows.length === 0) {
    return <p style={{ fontSize: '13px', color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>{emptyText || 'No data available'}</p>;
  }
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} style={{
                padding: '8px 12px', background: '#f1f5f9', border: '1px solid #d1d5db',
                fontWeight: '700', fontSize: '10.5px', color: 'var(--color-navy)', textTransform: 'uppercase',
                letterSpacing: '0.04em', textAlign: 'left'
              }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci} style={{
                  padding: '8px 12px', border: '1px solid #e2e8f0',
                  fontSize: '12.5px', color: '#1e293b',
                  background: ri % 2 === 0 ? '#ffffff' : '#f8fafc'
                }}>{cell || '-'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// Legacy components — kept for compatibility
const SectionHeader = ({ title }) => (
  <div style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: '8px', marginBottom: '14px' }}>
    <span style={{ fontWeight: '700', fontSize: '12.5px', letterSpacing: '0.05em', color: 'var(--color-navy)', textTransform: 'uppercase' }}>{title}</span>
  </div>
);

const InfoRow = ({ label, value }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
    <span style={{ fontSize: '10px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
    <span style={{ fontSize: '13.5px', fontWeight: '500', color: 'var(--color-navy)', wordBreak: 'break-word' }}>{value || 'Not Available'}</span>
  </div>
);

const Card = ({ children, style = {} }) => (
  <div style={{
    background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '6px',
    padding: '16px 18px', boxSizing: 'border-box', ...style
  }}>{children}</div>
);

// ─── Edit History Timeline (Government Audit Log Style) ───────────────────────



// ─── Main Component ───────────────────────────────────────────────────────────

export const ComplaintRegistryPage = () => {
  const { language } = useLanguage();
  const { user, token } = useAuth();
  const { getFilteredCases, deleteCase, fetchCases, getCaseByRef } = useComplaints();

  const navigate = useNavigate();
  const { caseRefNo: urlCaseRef } = useParams();
  const location = useLocation();

  const allCases = getFilteredCases(user);
  const [activeTab, setActiveTab] = useState('registered');
  const [searchQuery, setSearchQuery] = useState('');
  const [natureFilter, setNatureFilter] = useState('');
  const [selectedCase, setSelectedCase] = useState(null);
  const [mode, setMode] = useState('view');

  // PDF state
  const [loadingPdf, setLoadingPdf] = useState(false);



  // Sync state with URL caseRefNo parameter
  useEffect(() => {
    if (urlCaseRef) {
      const decodedRef = decodeURIComponent(urlCaseRef);
      getCaseByRef(decodedRef).then(c => {
        if (c) {
          setSelectedCase(c);
          setMode('view');
          if (c.status === 'Draft' || c.complaint_status === 'Draft' || c.isDraft) {
            setActiveTab('drafts');
          }

        }
      });
    } else {
      setSelectedCase(null);
      setMode('view');
    }
  }, [urlCaseRef, location.pathname]);

  const registeredCases = allCases.filter(c => c.caseRefNo && c.status !== 'Draft' && c.complaint_status !== 'Draft' && !c.isDraft);
  const draftCases = allCases.filter(c => !c.caseRefNo || c.status === 'Draft' || c.complaint_status === 'Draft' || c.isDraft);
  const currentTabCases = activeTab === 'registered' ? registeredCases : draftCases;

  const filteredCases = currentTabCases.filter(c => {
    const q = searchQuery.toLowerCase();
    const matchSearch = (
      (c.caseRefNo || '').toLowerCase().includes(q) ||
      (c.complainantName || '').toLowerCase().includes(q) ||
      (c.receivingOfficer || '').toLowerCase().includes(q) ||
      (c.incidentLocation || '').toLowerCase().includes(q)
    );
    let matchNature = true;
    if (natureFilter) {
      const cNat = (c.incidentNature || '').toLowerCase().replace(/_/g, ' ');
      const fNat = natureFilter.toLowerCase().replace(/_/g, ' ');
      matchNature = cNat.includes(fNat) || fNat.includes(cNat);
    }
    return matchSearch && matchNature;
  });

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Reset pagination to page 1 whenever tab, search, or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, natureFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / itemsPerPage));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const indexOfLastItem = validCurrentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const paginatedCases = filteredCases.slice(indexOfFirstItem, Math.min(indexOfLastItem, filteredCases.length));

  const defaultCategories = [
    'Theft',
    'Assault',
    'Robbery',
    'Fraud',
    'Cybercrime',
    'Harassment',
    'Domestic Violence',
    'Murder',
    'Kidnapping',
    'Property Dispute',
    'Accident',
    'Other'
  ];
  const NATURE_LABELS = {
    kn: {
      'Theft': 'ಕಳ್ಳತನ (Theft)',
      'Assault': 'ಹಲ್ಲೆ / ದೌರ್ಜನ್ಯ (Assault)',
      'Robbery': 'ದರೋಡೆ (Robbery)',
      'Fraud': 'ವಂಚನೆ / ಫ್ರೌಡ್ (Fraud)',
      'Cybercrime': 'ಸೈಬರ್ ಅಪರಾಧ (Cybercrime)',
      'Harassment': 'ಕಿರುಕುಳ (Harassment)',
      'Domestic Violence': 'ಕೌಟುಂಬಿಕ ಹಿಂಸಾಚಾರ (Domestic Violence)',
      'Murder': 'ಕೊಲೆ (Murder)',
      'Kidnapping': 'ಅಪಹರಣ (Kidnapping)',
      'Property Dispute': 'ಆಸ್ತಿ ವಿವಾದ (Property Dispute)',
      'Accident': 'ಅಪಘಾತ (Accident)',
      'Other': 'ಇತರೆ (Other)'
    }
  };
  const getNatureDisplay = (n, lang) => {
    if (!n) return '';
    return formatIncidentNature(n, lang);
  };

  const allNatures = [...new Set([...defaultCategories, ...allCases.map(c => c.incidentNature).filter(Boolean)])];



  const openCase = (c) => {
    if (c && c.caseRefNo) {
      navigate(`/cases/${encodeURIComponent(c.caseRefNo)}`);
    } else {
      setSelectedCase(c);
      setMode('view');
    }
  };

  const startEditing = () => {
    if (!selectedCase) return;
    navigate(`/cases/${encodeURIComponent(selectedCase.caseRefNo)}/edit`);
  };

  const handleResumeDraft = (c) => {
    const ref = c.caseRefNo || c.complaintReferenceNumber || c.case_reference_number;
    if (!ref) return;
    const step = c.draftStep || c.draft_step || 1;
    const encodedRef = encodeURIComponent(ref);
    if (step === 2) {
      navigate(`/complaints/letter/${encodedRef}`);
    } else if (step === 3 || step === 4) {
      navigate(`/complaints/form/${encodedRef}`);
    } else {
      navigate(`/complaints/transcription/${encodedRef}`);
    }
  };

  // Delete modal state
  const [deleteTargetRef, setDeleteTargetRef] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ isOpen: false, title: '', message: '', variant: 'info' });

  const handleDelete = (caseRefNo) => {
    setDeleteTargetRef(caseRefNo);
    setShowDeleteModal(true);
  };

  const confirmDeleteCase = async () => {
    if (!deleteTargetRef) return;
    const deletedRef = deleteTargetRef;
    setIsDeleting(true);
    try {
      await deleteCase(deletedRef);
      setShowDeleteModal(false);
      setDeleteTargetRef(null);
      if (selectedCase && selectedCase.caseRefNo === deletedRef) {
        setSelectedCase(null);
      }
      navigate('/cases');

      // Trigger Option 1 Professional Police Success Modal
      setAlertConfig({
        isOpen: true,
        title: language === 'kn' ? 'ದೂರು ಧಾಖಲೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ' : 'Complaint Record Deleted Successfully',
        message: language === 'kn'
          ? `ದೂರು ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ${deletedRef} ಮತ್ತು ಅದಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಎಲ್ಲಾ ಆಡಿಯೋ ಹಾಗೂ ಸಾಕ್ಷ್ಯಾಧಾರ ಕಡತಗಳನ್ನು ಸಿಸ್ಟಮ್‌ನಿಂದ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.`
          : `Complaint record ${deletedRef} and all associated audio/evidence files have been permanently purged from database and disk storage.`,
        variant: 'success'
      });
    } catch (err) {
      console.error("Delete case failed:", err);
      setAlertConfig({
        isOpen: true,
        title: language === 'kn' ? 'ದೂರು ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ' : 'Deletion Failed',
        message: language === 'kn' ? 'ದೂರು ಧಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Failed to delete complaint record.',
        variant: 'danger'
      });
    } finally {
      setIsDeleting(false);
    }
  };


  const handlePrintRegistrationPdf = () => {
    if (!selectedCase) return;
    const authToken = token || localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/cases/${encodeURIComponent(selectedCase.caseRefNo)}/registration-pdf?token=${encodeURIComponent(authToken)}`;
    window.open(pdfUrl, '_blank');
  };

  const handlePrintLetterPdf = () => {
    if (!selectedCase) return;
    const authToken = token || localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/cases/${encodeURIComponent(selectedCase.caseRefNo)}/letter-pdf?token=${encodeURIComponent(authToken)}`;
    window.open(pdfUrl, '_blank');
  };

  // ─── Detail Page (View Mode) ──────────────────────────────────────────────────
  if (selectedCase) {
    const c = selectedCase;

    // Resolved audio URL — primary path needs NO token (open endpoint), fallback needs token
    const hasAudio = !!(c.cleanedAudioPath || c.audioUrl);
    let pathPart = c.cleanedAudioPath || c.audioUrl || '';
    let primaryAudioSrc = '';
    if (pathPart) {
      if (pathPart.startsWith('http')) {
        primaryAudioSrc = pathPart;
      } else {
        const cleanPath = pathPart.replace(/^\/+/, '');
        // /api/v1/complaint/audio/{filename} is open — do NOT append token
        primaryAudioSrc = `${API_BASE_URL}/${cleanPath}`;
      }
    }

    const authToken = token || localStorage.getItem('kavach_token');
    // Fallback endpoint requires auth via ?token=
    const fallbackAudioSrc = authToken
      ? `${API_BASE_URL}/api/cases/${encodeURIComponent(c.caseRefNo)}/audio?token=${encodeURIComponent(authToken)}`
      : `${API_BASE_URL}/api/cases/${encodeURIComponent(c.caseRefNo)}/audio`;

    const audioSrc = primaryAudioSrc || fallbackAudioSrc;

    // Supporting docs parsing
    const rawDocs = Array.isArray(c.supportingDocs) ? c.supportingDocs
      : Array.isArray(c.files) ? c.files
      : Array.isArray(c.supporting_documents) ? c.supporting_documents : [];

    const docs = rawDocs.map(d => {
      if (typeof d === 'string') {
        const fname = d.split('/').pop() || d;
        const isUrl = d.startsWith('http');
        const fileUrl = isUrl ? d : (d.startsWith('/storage') || d.startsWith('/uploads') || d.startsWith('/api') ? `${API_BASE_URL}/${d.replace(/^\//, '')}` : '');
        return { name: fname, category: 'documents', url: fileUrl };
      }
      if (typeof d === 'object' && d !== null) {
        const fname = d.name || (d.uri ? d.uri.split('/').pop() : '') || (d.path ? d.path.split('/').pop() : 'Attachment File');
        const cat = d.category || d.type || 'documents';
        const rawUri = d.uri || d.url || d.fileUrl || d.path || '';
        const fileUrl = rawUri ? (rawUri.startsWith('http') ? rawUri : `${API_BASE_URL}/${rawUri.replace(/^\//, '')}`) : '';
        return { name: fname, size: d.size, category: cat, url: fileUrl };
      }
      return null;
    }).filter(Boolean);



    // Parse accused & victim arrays
    const parseArr = (val) => {
      if (Array.isArray(val)) return val;
      if (typeof val === 'string') { try { const p = JSON.parse(val); return Array.isArray(p) ? p : []; } catch { return []; } }
      return [];
    };
    const accused = parseArr(c.accusedDetails);
    const victims = parseArr(c.victimDetails);

    return (
      <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>

        {/* ═══ Top Bar / Header ═══ */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: '12px', marginBottom: '20px',
          paddingBottom: '14px', borderBottom: '2px solid var(--color-navy)'
        }} className="mobile-action-dock">
          <button
            onClick={() => navigate('/cases')}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#ffffff',
              border: '1px solid var(--color-border)', borderRadius: '6px', padding: '7px 14px',
              cursor: 'pointer', fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)'
            }}
          >
            <ArrowLeft size={15} /> Back to Complaint Registry
          </button>

          <div style={{ textAlign: 'center', flex: 1, minWidth: '200px' }}>
            <div style={{ fontSize: '10.5px', color: 'var(--color-text-secondary)', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: '600' }}>COMPLAINT REFERENCE NUMBER</div>
            <div style={{ fontWeight: '800', fontSize: '17px', color: 'var(--color-navy)', letterSpacing: '0.02em', wordBreak: 'break-all' }}>{c.caseRefNo}</div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }} className="mobile-action-group">
                <button onClick={handlePrintLetterPdf} disabled={loadingPdf}
                  style={{ padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--color-navy)', background: 'var(--color-navy)', color: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Printer size={14} /> {language === 'kn' ? 'ದೂರು ಪತ್ರ ಮುದ್ರಿಸಿ' : 'Print Complaint Letter'}
                </button>
                <button onClick={handlePrintRegistrationPdf} disabled={loadingPdf}
                  style={{ padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Printer size={14} /> {language === 'kn' ? 'ನೋಂದಣಿ ಪ್ರತಿ ಮುದ್ರಿಸಿ' : 'Print Registration Copy'}
                </button>

                {isSenior(user) && (
                  <button onClick={() => handleDelete(c.caseRefNo)}
                    style={{ padding: '7px 14px', borderRadius: '6px', border: 'none', background: '#dc2626', color: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Trash2 size={14} /> Delete Complaint
                  </button>
                )}
          </div>
        </div>

        {/* ═══ Registration Officer Info (Immutable) ═══ */}
        <SystemSectionCard icon={<ShieldCheck size={16} style={{ color: 'var(--color-navy)' }} />} title="Original Registration Details (Immutable)" style={{ background: '#f8fafc' }}>
          <FieldGrid cols={5}>
            <Field label="Registered By" value={c.receivingOfficer || 'Station Duty Officer'} />
            <Field label="KGID Number" value={c.receivingOfficerKgid || '-'} />
            <Field label="Designation" value={c.receivingOfficerDesignation || 'Duty Officer'} />
            <Field label="Police Station" value={c.stationName || user?.station} />
            <Field label="Registered On" value={fmt(c.dateOfComplaint || c.received_on)} />
          </FieldGrid>
        </SystemSectionCard>

        {/* ═══ SECTION 1: District / PS / Crime No ═══ */}
        <FirSectionCard num="1" titleKn="ಜಿಲ್ಲೆ / ಠಾಣೆ / ಎಫ್.ಐ.ಆರ್" titleEn="District / PS / FIR Details">
          <FieldGrid cols={3}>
            <Field label="District / ಜಿಲ್ಲೆ" value={c.district} />
            <Field label="Police Station / ಠಾಣೆ" value={c.stationName} />
            <Field label="Circle / Sub Division" value={c.circleSubDivision} />
          </FieldGrid>
          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '12px', paddingTop: '12px' }}>
            <FieldGrid cols={3}>
              <Field label="Crime No / ಅಪರಾಧ ಸಂಖ್ಯೆ" value={c.caseRefNo} />
              <Field label="FIR Date / ಎಫ್.ಐ.ಆರ್ ದಿನಾಂಕ" value={c.firDate || fmtDate(c.dateOfComplaint)} />
              <Field label="Status / ಸ್ಥಿತಿ" value={c.status === 'registered' ? '✅ Registered' : c.status} />
            </FieldGrid>
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 2: Act & Section ═══ */}
        <FirSectionCard num="2" titleKn="ಕಾಯ್ದೆ ಮತ್ತು ಸೆಕ್ಷನ್" titleEn="Act & Section">
          <Field label="Applicable Act & Section / ಅನ್ವಯಿಸುವ ಕಾಯ್ದೆ ಮತ್ತು ಸೆಕ್ಷನ್" value={c.actAndSection} fullWidth />
        </FirSectionCard>

        {/* ═══ SECTION 3: Occurrence of Offence ═══ */}
        <FirSectionCard num="3" titleKn="ಅಪರಾಧದ ಸಂಭವ" titleEn="Occurrence of Offence">
          <FieldGrid cols={3}>
            <Field label="(a) Day of Occurrence" value={c.occurrenceDay} />
            <Field label="From Date" value={c.occurrenceFromDate} />
            <Field label="From Time" value={c.occurrenceFromTime} />
          </FieldGrid>
          <div style={{ height: '10px' }} />
          <FieldGrid cols={3}>
            <div />
            <Field label="To Date" value={c.occurrenceToDate} />
            <Field label="To Time" value={c.occurrenceToTime} />
          </FieldGrid>
          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '12px', paddingTop: '12px' }}>
            <FieldGrid cols={2}>
              <Field label="(b) Info Received at PS" value={c.infoReceivedDatetime || fmt(c.dateOfComplaint)} />
              <Field label="Written / Oral" value={c.infoType || 'Written'} />
            </FieldGrid>
          </div>
          <div style={{ height: '10px' }} />
          <FieldGrid cols={2}>
            <Field label="(c) Reason for Delay in Reporting" value={c.delayReason} />
            <Field label="(d) GD Entry No. & Time" value={c.gdEntryNoTime} />
          </FieldGrid>
        </FirSectionCard>

        {/* ═══ SECTION 4: Place of Occurrence ═══ */}
        <FirSectionCard num="4" titleKn="ಘಟನೆ ನಡೆದ ಸ್ಥಳ" titleEn="Place of Occurrence">
          <Field label="(a) Place of Occurrence with Full Address" value={c.placeOfOccurrence} fullWidth />
          <div style={{ height: '10px' }} />
          <FieldGrid cols={3}>
            <Field label="(b) Distance from PS" value={c.distanceFromPs} />
            <Field label="(c) Village / Area" value={c.villageArea} />
            <Field label="Beat Name" value={c.beatName} />
          </FieldGrid>
          <div style={{ height: '10px' }} />
          <FieldGrid cols={2}>
            <Field label="(d) Other PS Jurisdiction" value={c.otherPsJurisdiction} />
            <Field label="District" value={c.otherDistrict} />
          </FieldGrid>
        </FirSectionCard>

        {/* ═══ SECTION 5: Complainant / Informant ═══ */}
        <FirSectionCard num="5" titleKn="ದೂರುದಾರ / ಮಾಹಿತಿದಾರ" titleEn="Complainant / Informant">
          <FieldGrid cols={3}>
            <Field label="(a) Full Name / ಹೆಸರು" value={c.complainantName} />
            <Field label="Father's / Husband's Name" value={c.fatherHusbandName} />
            <Field label="(b) Age / ವಯಸ್ಸು" value={c.complainantAge} />
          </FieldGrid>
          <div style={{ height: '10px' }} />
          <FieldGrid cols={4}>
            <Field label="(c) Occupation" value={c.complainantOccupation} />
            <Field label="(d) Religion" value={c.complainantReligion} />
            <Field label="(e) Caste" value={c.complainantCaste} />
            <Field label="(h) Sex / ಲಿಂಗ" value={c.complainantSex} />
          </FieldGrid>
          <div style={{ height: '10px' }} />
          <FieldGrid cols={3}>
            <Field label="(f) Email" value={c.complainantEmail} />
            <Field label="(g) Phone No." value={c.complainantPhone} />
            <Field label="(i) Nationality" value={c.complainantNationality || 'India'} />
          </FieldGrid>
          <div style={{ height: '10px' }} />
          <FieldGrid cols={2}>
            <Field label="(j) Passport No." value={c.complainantPassportNo} />
            <Field label="Date of Issue" value={c.complainantPassportDoi} />
          </FieldGrid>
          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '12px', paddingTop: '12px' }}>
            <Field label="(k) Address / ವಿಳಾಸ" value={c.complainantAddress} fullWidth />
          </div>
          <div style={{ height: '10px' }} />
          <Field label="(l) Whether Complainant Seen or Heard the Occurrence" value={c.complainantSeenHeard} fullWidth />
        </FirSectionCard>

        {/* ═══ SECTION 6: Details of Accused ═══ */}
        <FirSectionCard num="6" titleKn="ಆರೋಪಿಗಳ ವಿವರ" titleEn="Details of Known / Suspected / Unknown Accused">
          <DataTable
            headers={['Sl.No', 'Name', "Father's Name", 'Age', 'Address', 'Identification Marks']}
            rows={accused.map((a, i) => [
              String(i + 1),
              a.name || a.accusedName || '',
              a.fatherName || a.father_name || '',
              a.age || '',
              a.address || '',
              a.identificationMarks || a.identification_marks || ''
            ])}
            emptyText="No accused details recorded for this complaint."
          />
        </FirSectionCard>

        {/* ═══ SECTION 7: Details of Victims ═══ */}
        <FirSectionCard num="7" titleKn="ಸಂತ್ರಸ್ತರ ವಿವರ" titleEn="Details of Victims">
          <DataTable
            headers={['Sl.No', 'Name', 'Address', 'Sex', 'Age', 'Occupation']}
            rows={victims.map((v, i) => [
              String(i + 1),
              v.name || '',
              v.address || '',
              v.sex || '',
              v.age || '',
              v.occupation || ''
            ])}
            emptyText="No victim details recorded for this complaint."
          />
        </FirSectionCard>

        {/* ═══ SECTION 8: Property Stolen / Involved ═══ */}
        <FirSectionCard num="8" titleKn="ಕಳ್ಳತನಗೊಂಡ / ಒಳಗೊಂಡ ಆಸ್ತಿ" titleEn="Property Stolen / Involved">
          <Field label="Details of Property Stolen / Involved" value={c.propertyStolenDetails} fullWidth />
          <div style={{ height: '10px' }} />
          <Field label="Total Value / ಒಟ್ಟು ಮೌಲ್ಯ" value={c.propertyTotalValue} />
        </FirSectionCard>

        {/* ═══ SECTION 9: Inquest Report ═══ */}
        <FirSectionCard num="9" titleKn="ಸಾವಿನ ವಿಚಾರಣೆ" titleEn="Inquest Report / U.D. Case No.">
          <Field label="Inquest Report / U.D. Case No. (if any)" value={c.inquestUdCaseNo} />
        </FirSectionCard>

        {/* ═══ SECTION 10: FIR Contents ═══ */}
        <FirSectionCard num="10" titleKn="ಎಫ್.ಐ.ಆರ್ ವಿಷಯ" titleEn="FIR Contents">
          <div style={{
            background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px',
            padding: '14px', fontSize: '13px', lineHeight: '1.7', color: '#1e293b',
            whiteSpace: 'pre-wrap', minHeight: '60px', maxHeight: '350px', overflowY: 'auto'
          }}>
            {c.firContents || '-'}
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 11: Action Taken ═══ */}
        <FirSectionCard num="11" titleKn="ಕೈಗೊಂಡ ಕ್ರಮ" titleEn="Action Taken">
          <FieldGrid cols={3}>
            <Field label="(a) Action Taken" value={c.actionTaken || 'Investigation'} />
            <Field label="(b) FIR Read & Copy Given" value={c.firReadToComplainant || 'Yes'} />
            <Field label="(c) Decline Reason (if any)" value={c.declineReason} />
          </FieldGrid>
        </FirSectionCard>

        {/* ═══ SECTION 12: Signature ═══ */}
        <FirSectionCard num="12" titleKn="ದೂರುದಾರರ ಸಹಿ" titleEn="Signature / Thumb Impression of Complainant">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#94a3b8', fontSize: '13px', fontStyle: 'italic' }}>
            <CheckCircle size={16} /> Signature / Thumb impression collected during complaint registration
          </div>
        </FirSectionCard>

        {/* ═══ SECTION 13: Court Dispatch ═══ */}
        <FirSectionCard num="13" titleKn="ನ್ಯಾಯಾಲಯಕ್ಕೆ ರವಾನೆ" titleEn="Court Dispatch & PC/HC Details">
          <FieldGrid cols={2}>
            <Field label="Date & Time of Dispatch to Court" value={c.courtDispatchDatetime} />
            <Field label="Name of PC/HC who carried the FIR" value={c.firCarrierName} />
          </FieldGrid>
        </FirSectionCard>

        {/* ═══ Audio Statement Recording ═══ */}
        <SystemSectionCard icon={<Mic size={16} style={{ color: 'var(--color-navy)' }} />} title="Official Audio Statement Recording">
          <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '6px', border: '1px solid var(--color-border)' }}>
            {hasAudio ? (
              <>
                <audio
                  key={audioSrc}
                  controls
                  preload="metadata"
                  style={{ width: '100%', outline: 'none' }}
                  src={audioSrc}
                  onError={(e) => {
                    if (fallbackAudioSrc && e.target.src !== fallbackAudioSrc && !e.target.dataset.triedFallback) {
                      e.target.dataset.triedFallback = "true";
                      e.target.src = fallbackAudioSrc;
                    } else {
                      e.target.onerror = null;
                    }
                  }}
                />
                <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end' }}>
                  <a href={audioSrc} target="_blank" rel="noreferrer"
                    style={{ fontSize: '11.5px', fontWeight: '600', color: 'var(--color-navy)', textDecoration: 'none' }}>
                    🔊 Open / Download Official Audio Statement ↗
                  </a>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 0', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
                <span style={{ fontSize: '18px' }}>🎙️</span>
                <span>{language === 'kn' ? 'ಈ ದೂರಿಗೆ ಯಾವುದೇ ಆಡಿಯೋ ರೆಕಾರ್ಡಿಂಗ್ ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.' : 'No audio recording was attached to this complaint.'}</span>
              </div>
            )}
          </div>
        </SystemSectionCard>

        {/* ═══ Supporting Evidence & Documents ═══ */}
        <SystemSectionCard icon={<FileText size={16} style={{ color: 'var(--color-navy)' }} />} title={`Supporting Evidence & Documents (${docs.length})`}>
          {docs.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {docs.map((doc, i) => {
                const cat = doc.category || 'documents';
                let badgeBg = '#e0f2fe';
                let badgeText = '#0369a1';
                let IconComp = FileText;

                if (cat === 'images') { badgeBg = '#dcfce7'; badgeText = '#15803d'; IconComp = Camera; }
                else if (cat === 'videos') { badgeBg = '#fee2e2'; badgeText = '#b91c1c'; IconComp = Video; }
                else if (cat === 'audio') { badgeBg = '#f3e8ff'; badgeText = '#7e22ce'; IconComp = Mic; }

                return (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    backgroundColor: '#f8fafc', border: '1px solid var(--color-border)',
                    padding: '0.65rem 0.95rem', borderRadius: '8px', fontSize: '12.5px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span style={{ backgroundColor: badgeBg, color: badgeText, padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <IconComp size={13} /> {cat.toUpperCase()}
                      </span>
                      <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>{doc.name}</span>
                      {doc.size && <span style={{ color: '#64748b', fontSize: '11px' }}>({(doc.size / 1024).toFixed(1)} KB)</span>}
                    </div>
                    {doc.url ? (
                      <a href={doc.url} target="_blank" rel="noreferrer" className="btn btn-outline" style={{ fontSize: '11.5px', padding: '0.35rem 0.75rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span>View / Download</span> ↗
                      </a>
                    ) : (
                      <span style={{ fontSize: '11px', color: '#64748b', fontStyle: 'italic' }}>Recorded in Case Record</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', fontStyle: 'italic', margin: 0 }}>
              No supporting documents or evidence files were attached during complaint registration.
            </p>
          )}
        </SystemSectionCard>

        {/* ═══ Statement Transcript ═══ */}
        <SystemSectionCard icon={<FileText size={16} style={{ color: 'var(--color-navy)' }} />} title={language === 'kn' ? 'ಹೇಳಿಕೆಯ ಪಠ್ಯ' : 'Statement Transcript'}>
          {c.rawTranscriptText ? (
            <div style={{
              background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '6px',
              padding: '12px 14px', fontSize: '13px', lineHeight: '1.6', color: 'var(--color-navy)',
              whiteSpace: 'pre-wrap', maxHeight: '220px', overflowY: 'auto'
            }}>
              {c.rawTranscriptText}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', fontStyle: 'italic', margin: 0 }}>
              No raw transcript recorded for this statement.
            </p>
          )}
        </SystemSectionCard>

        {/* Professional Police Delete Confirmation Modal */}
        <PoliceModal
          isOpen={showDeleteModal}
          onClose={() => { if (!isDeleting) setShowDeleteModal(false); }}
          onConfirm={confirmDeleteCase}
          title={{
            en: 'Permanently Delete Complaint Record?',
            kn: 'ದೂರು ಧಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?'
          }}
          message={{
            en: `Are you sure you want to permanently delete complaint record ${deleteTargetRef} and all associated audio and evidence files? This operation cannot be undone.`,
            kn: `ದೂರು ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ${deleteTargetRef} ಮತ್ತು ಸಂಬಂಧಿತ ಎಲ್ಲಾ ಆಡಿಯೋ ಹಾಗೂ ಸಾಕ್ಯಾಧಾರ ಕಡತಗಳನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ? ಈ ಪ್ರಕ್ರಿಯೆಯನ್ನು ಮರುಪಡೆಯಲು ಸಾಧ್ಯವಿಲ್ಲ.`
          }}
          confirmText={{
            en: 'Permanently Delete',
            kn: 'ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಿ'
          }}
          variant="danger"
          loading={isDeleting}
        />

        {/* Professional Police Generic Alert Modal */}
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

  // ─── Registry List ────────────────────────────────────────────────────────────
  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>

      {/* Page Header */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <FolderLock size={24} style={{ color: 'var(--color-saffron)' }} />
          <h1 style={{ fontSize: '22px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
            {language === 'kn' ? 'ಸಾಮಾನ್ಯ ಠಾಣಾ ದೂರು ನೋಂದಣಿ' : 'General Station Complaint Registry'}
          </h1>
        </div>
        <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: 0 }}>
          {language === 'kn' ? 'ಅಧಿಕೃತ, ಸುರಕ್ಷಿತ ನೋಂದಣಿ — ಎಲ್ಲಾ ಸಂಗ್ರಹಿಸಿದ ದೂರುಗಳು ಮತ್ತು ಕರಡು ಹೇಳಿಕೆ ದಾಖಲೆಗಳು' : 'Authorized secure registry of all indexed complaints, drafts, and statement logs.'}
        </p>
      </div>

      {/* Search & Filter Bar — KSP Workstation Styled Toolbar */}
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
            placeholder={language === 'kn' ? 'ಹೆಸರು, ಪ್ರಕರಣ ಸಂಖ್ಯೆ, ಸ್ಥಳ ಅಥವಾ ಅಧಿಕಾರಿ ಮೂಲಕ ಹುಡುಕಿ...' : 'Search by name, reference number, location, officer...'}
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

        {/* Category / Nature Filter Dropdown */}
        <div style={{ flex: '1 1 200px' }}>
          <CustomSelect
            value={natureFilter}
            onChange={val => setNatureFilter(val)}
            options={[
              { value: '', label: language === 'kn' ? '— ಎಲ್ಲಾ ಸ್ವರೂಪಗಳು —' : '— All Natures —' },
              ...allNatures.map(n => ({ value: n, label: getNatureDisplay(n, language) }))
            ]}
            placeholder={language === 'kn' ? '— ಎಲ್ಲಾ ಸ್ವರೂಪಗಳು —' : '— All Natures —'}
          />
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        {[
          { key: 'registered', label: `${language === 'kn' ? 'ನೋಂದಾಯಿತ ದೂರುಗಳು' : 'Registered Complaints'} (${registeredCases.length})` },
          { key: 'drafts', label: `${language === 'kn' ? 'ಕರಡು ಮತ್ತು ಬಾಕಿ' : 'Drafts & Pending'} (${draftCases.length})` }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              padding: '9px 20px', borderRadius: '8px', fontSize: '13px', fontWeight: '700',
              border: 'none', cursor: 'pointer', transition: 'all 0.2s',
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

      {/* Table */}
      <div style={{ background: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: '10px', overflow: 'visible', boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '9px 16px', borderBottom: '1px solid var(--color-border)',
          background: 'linear-gradient(135deg, var(--color-navy), #1e3a5f)',
          borderRadius: '10px 10px 0 0'
        }}>
          <span style={{ fontWeight: '700', fontSize: '13.5px', color: '#fff' }}>
            {activeTab === 'registered'
              ? (language === 'kn' ? 'ನೋಂದಾಯಿತ ದೂರು ನೋಂದಣಿ' : 'Registered Complaint Registry')
              : (language === 'kn' ? 'ಕರಡು ಮತ್ತು ಬಾಕಿ ದೂರುಗಳು' : 'Drafts & Pending Complaints')
            }
          </span>
          <span style={{
            background: 'rgba(255,255,255,0.2)', color: '#fff',
            borderRadius: '20px', padding: '2px 10px', fontSize: '11.5px', fontWeight: '700'
          }}>
            {filteredCases.length} {language === 'kn' ? 'ದೂರುಗಳು' : 'Complaints'}
          </span>
        </div>

        {/* Desktop View Table */}
        <div className="desktop-only-table" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid var(--color-border)' }}>
                {[
                  language === 'kn' ? 'ದೂರು ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'Complaint Ref No',
                  language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು' : 'Complainant',
                  activeTab === 'drafts' ? (language === 'kn' ? 'ಉಳಿಸಿದ ಹಂತ' : 'Saved Step') : (language === 'kn' ? 'ಸ್ವರೂಪ' : 'Nature'),
                  language === 'kn' ? 'ದಿನಾಂಕ' : 'Date',
                  language === 'kn' ? 'ನೋಂದಾಯಿಸಿದವರು' : 'Registered By',
                  language === 'kn' ? 'ಕ್ರಮಗಳು' : 'Actions'
                ].map(h => (
                  <th key={h} style={{ padding: '7px 14px', paddingRight: (h === 'Actions' || h === 'ಕ್ರಮಗಳು') ? '20px' : '14px', textAlign: (h === 'Actions' || h === 'ಕ್ರಮಗಳು') ? 'right' : 'left', fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedCases.length > 0 ? paginatedCases.map((c, idx) => (
                <tr key={c.complaintReferenceNumber || c.caseRefNo || idx} style={{ borderBottom: '1px solid var(--color-border)', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}>
                  <td style={{ padding: '9px 14px' }}>
                    <span style={{ fontWeight: '800', fontSize: '12px', color: 'var(--color-navy)', letterSpacing: '0.02em', display: 'block' }}>
                      {c.complaintReferenceNumber || c.caseRefNo || '—'}
                    </span>
                  </td>
                  <td style={{ padding: '9px 14px', fontSize: '13px', color: 'var(--color-text)', fontWeight: '500' }}>
                    {c.complainantName || (activeTab === 'drafts' ? (language === 'kn' ? 'ಕರಡು ಹೇಳಿಕೆ' : 'Draft Statement') : '—')}
                  </td>
                  <td style={{ padding: '9px 14px' }}>
                    {activeTab === 'drafts' ? (
                      <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '600' }}>
                        {language === 'kn' ? `ಹಂತ ${c.draftStep || 1} ಉಳಿಸಲಾಗಿದೆ` : `Step ${c.draftStep || 1} Saved`}
                      </span>
                    ) : (
                      <span style={{ background: '#f1f5f9', color: 'var(--color-navy)', border: '1px solid #cbd5e1', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '600' }}>
                        {formatIncidentNature(c.incidentNature, language)}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '9px 14px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                    {fmtDate(c.dateOfComplaint)}
                  </td>
                  <td style={{ padding: '9px 14px' }}>
                    <div style={{ fontWeight: '600', fontSize: '12.5px', color: 'var(--color-navy)' }}>
                      {c.receivingOfficer || (language === 'kn' ? 'ಕರ್ತವ್ಯನಿರತ ಅಧಿಕಾರಿ' : 'Station Duty Officer')}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)' }}>
                      {c.receivingOfficerKgid || 'N/A'}
                    </div>
                  </td>
                  <td style={{ padding: '9px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      {activeTab === 'drafts' ? (
                        <button onClick={() => handleResumeDraft(c)}
                          style={{ padding: '5px 12px', borderRadius: '5px', border: 'none', background: 'var(--color-saffron)', color: '#fff', cursor: 'pointer', fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Play size={11} /> {language === 'kn' ? 'ಮುಂದುವರಿಸಿ' : 'Resume'}
                        </button>
                      ) : (
                        <button onClick={() => openCase(c)} className="ksp-table-btn-view">
                          <Eye size={12} />
                          <span>{language === 'kn' ? 'ನೋಡಿ' : 'View'}</span>
                        </button>
                      )}
                      {isSenior(user) && (
                        <button onClick={() => handleDelete(c.caseRefNo)} className="ksp-table-btn-delete" title={language === 'kn' ? 'ಪ್ರಕರಣ ಅಳಿಸಿ' : 'Delete Record'}>
                          <Trash2 size={12} />
                          <span>{language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: 'var(--color-text-secondary)' }}>
                    <FolderLock size={36} style={{ opacity: 0.3, marginBottom: '12px', display: 'block', margin: '0 auto 12px' }} />
                    <div style={{ fontWeight: '600' }}>{language === 'kn' ? 'ಯಾವುದೇ ದೂರುಗಳು ಕಂಡುಬಂದಿಲ್ಲ.' : 'No complaint records match your query.'}</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Only Cards View */}
        <div className="mobile-only-cards" style={{ padding: '12px' }}>
          {paginatedCases.length > 0 ? paginatedCases.map((c, idx) => (
            <div key={c.caseRefNo || idx} style={{
              background: '#ffffff',
              border: '1px solid var(--color-border)',
              borderRadius: '10px',
              padding: '14px',
              marginBottom: '12px',
              boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontWeight: '800', fontSize: '13px', color: 'var(--color-navy)', wordBreak: 'break-all', overflowWrap: 'anywhere' }}>{c.caseRefNo || '—'}</span>
                {activeTab === 'drafts' ? (
                  <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: '600' }}>
                    {language === 'kn' ? `ಹಂತ ${c.draftStep || 1} ಉಳಿಸಲಾಗಿದೆ` : `Step ${c.draftStep || 1} Saved`}
                  </span>
                ) : (
                  <span style={{ background: '#f1f5f9', color: 'var(--color-navy)', border: '1px solid #cbd5e1', padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: '600' }}>
                    {formatIncidentNature(c.incidentNature, language)}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', marginBottom: '4px' }}>
                {c.complainantName || (activeTab === 'drafts' ? (language === 'kn' ? 'ಕರಡು ಹೇಳಿಕೆ' : 'Draft Statement') : '—')}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span>{fmtDate(c.dateOfComplaint)}</span>
                <span style={{ fontSize: '10px', color: '#94a3b8' }}>•</span>
                <span>{c.receivingOfficer || (language === 'kn' ? 'ಅಧಿಕಾರಿ' : 'Officer')}</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                {activeTab === 'drafts' ? (
                  <button onClick={() => handleResumeDraft(c)}
                    style={{ flex: 1, padding: '8px', borderRadius: '6px', border: 'none', background: 'var(--color-saffron)', color: '#fff', cursor: 'pointer', fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                    <Play size={12} /> {language === 'kn' ? 'ಕರಡು ಮುಂದುವರಿಸಿ' : 'Resume Draft'}
                  </button>
                ) : (
                  <button onClick={() => openCase(c)} className="ksp-table-btn-view" style={{ flex: 1 }}>
                    <Eye size={12} /> {language === 'kn' ? 'ವಿವರಗಳನ್ನು ನೋಡಿ' : 'View Details'}
                  </button>
                )}
                {isSenior(user) && (
                  <button onClick={() => handleDelete(c.caseRefNo)} className="ksp-table-btn-delete">
                    <Trash2 size={12} /> {language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}
                  </button>
                )}
              </div>
            </div>
          )) : (
            <div style={{ textAlign: 'center', padding: '32px', color: 'var(--color-text-secondary)' }}>
              <div style={{ fontWeight: '600' }}>{language === 'kn' ? 'ಯಾವುದೇ ದೂರುಗಳು ಕಂಡುಬಂದಿಲ್ಲ.' : 'No complaint records match your query.'}</div>
            </div>
          )}
        </div>

        {/* Pagination Controls Bar */}
        {filteredCases.length > 0 && (
          <div className="ksp-pagination-bar">
            {/* Left: Info & Rows Per Page */}
            <div className="ksp-pagination-left">
              <div className="ksp-pagination-info">
                {language === 'kn'
                  ? `${filteredCases.length} ದೂರುಗಳಲ್ಲಿ ${indexOfFirstItem + 1}–${Math.min(indexOfLastItem, filteredCases.length)} ತೋರಿಸಲಾಗುತ್ತಿದೆ`
                  : `Showing ${indexOfFirstItem + 1}–${Math.min(indexOfLastItem, filteredCases.length)} of ${filteredCases.length} complaints`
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
      </div>

      {/* Professional Police Delete Confirmation Modal */}
      <PoliceModal
        isOpen={showDeleteModal}
        onClose={() => { if (!isDeleting) setShowDeleteModal(false); }}
        onConfirm={confirmDeleteCase}
        title={{
          en: 'Permanently Delete Complaint Record?',
          kn: 'ದೂರು ಧಾಖಲೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?'
        }}
        message={{
          en: `Are you sure you want to permanently delete complaint record ${deleteTargetRef} and all associated audio and evidence files? This operation cannot be undone.`,
          kn: `ದೂರು ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ${deleteTargetRef} ಮತ್ತು ಸಂಬಂಧಿತ ಎಲ್ಲಾ ಆಡಿಯೋ ಹಾಗೂ ಸಾಕ್ಷ್ಯಾಧಾರ ಕಡತಗಳನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ? ಈ ಪ್ರಕ್ರಿಯೆಯನ್ನು ಮರುಪಡೆಯಲು ಸಾಧ್ಯವಿಲ್ಲ.`
        }}
        confirmText={{
          en: 'Permanently Delete',
          kn: 'ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಿ'
        }}
        variant="danger"
        loading={isDeleting}
      />

      {/* Professional Police Generic Alert Modal */}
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

export default ComplaintRegistryPage;
