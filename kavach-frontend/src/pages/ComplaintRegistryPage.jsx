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
  Trash2, Play, Eye, Edit3, Shield, ShieldCheck, Users,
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

const SectionHeader = ({ title }) => (
  <div style={{
    borderBottom: '1px solid var(--color-border)',
    paddingBottom: '8px',
    marginBottom: '14px'
  }}>
    <span style={{ fontWeight: '700', fontSize: '12.5px', letterSpacing: '0.05em', color: 'var(--color-navy)', textTransform: 'uppercase' }}>
      {title}
    </span>
  </div>
);

const InfoRow = ({ label, value }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
    <span style={{ fontSize: '10px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
    <span style={{ fontSize: '13.5px', fontWeight: '500', color: 'var(--color-navy)', wordBreak: 'break-word' }}>{value || '—'}</span>
  </div>
);

const Card = ({ children, style = {} }) => (
  <div style={{
    background: '#ffffff',
    border: '1px solid var(--color-border)',
    borderRadius: '6px',
    padding: '16px 18px',
    boxSizing: 'border-box',
    ...style
  }}>
    {children}
  </div>
);

// ─── Edit History Timeline (Government Audit Log Style) ───────────────────────

const EditHistoryTimeline = ({ caseRefNo, token }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState({});

  useEffect(() => {
    if (!caseRefNo) return;
    setLoading(true);
    const authToken = token || localStorage.getItem('kavach_token');
    axios.get(`${API_BASE_URL}/api/cases/${encodeURIComponent(caseRefNo)}/history`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
    })
      .then(r => setHistory(r.data.history || []))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  }, [caseRefNo, token]);

  if (loading) return <div style={{ color: 'var(--color-text-secondary)', fontSize: '13px', padding: '12px 0' }}>Loading edit history…</div>;

  if (!history.length) return (
    <div style={{
      textAlign: 'center', padding: '24px', background: '#f8fafc',
      borderRadius: '6px', border: '1px solid var(--color-border)'
    }}>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', margin: 0 }}>
        No edits have been recorded for this case record.
      </p>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {history.map((h) => {
        const isOpen = expanded[h.historyId] !== false; // default open
        return (
          <div key={h.historyId} style={{
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            overflow: 'hidden'
          }}>
            {/* Audit Entry Header */}
            <div
              onClick={() => setExpanded(e => ({ ...e, [h.historyId]: !isOpen }))}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 16px', cursor: 'pointer',
                background: '#f8fafc',
                borderBottom: isOpen ? '1px solid var(--color-border)' : 'none',
                flexWrap: 'wrap',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)' }}>
                    {h.editedByName || 'Station Officer'}
                    <span style={{ fontWeight: '500', color: 'var(--color-text-secondary)', marginLeft: '8px', fontSize: '12.5px' }}>
                      ({h.editedByDesignation || h.editedByKgid || 'Officer'})
                    </span>
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                    <span>{fmt(h.editedAt)}</span>
                    <span style={{ margin: '0 6px' }}>•</span>
                    <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>
                      {h.fieldsChanged?.length || 0} Field{(h.fieldsChanged?.length || 0) !== 1 ? 's' : ''} Modified
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {h.editReason && (
                  <span style={{
                    fontSize: '11.5px', color: 'var(--color-text-secondary)',
                    background: '#ffffff', border: '1px solid var(--color-border)',
                    borderRadius: '4px', padding: '2px 8px', fontStyle: 'italic'
                  }}>
                    Reason: "{h.editReason}"
                  </span>
                )}
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </div>

            {/* Field Changes Audit Table */}
            {isOpen && h.fieldsChanged?.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                  <thead>
                    <tr style={{ background: '#ffffff', borderBottom: '1px solid var(--color-border)' }}>
                      <th style={{ padding: '8px 16px', textAlign: 'left', fontWeight: '700', color: 'var(--color-navy)', width: '25%', fontSize: '11px', textTransform: 'uppercase' }}>Field Name</th>
                      <th style={{ padding: '8px 16px', textAlign: 'left', fontWeight: '700', color: '#b91c1c', width: '37.5%', fontSize: '11px', textTransform: 'uppercase' }}>Old Value</th>
                      <th style={{ padding: '8px 16px', textAlign: 'left', fontWeight: '700', color: '#15803d', width: '37.5%', fontSize: '11px', textTransform: 'uppercase' }}>New Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {h.fieldsChanged.map((fc, fi) => (
                      <tr key={fi} style={{ borderTop: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px 16px', fontWeight: '600', color: 'var(--color-navy)' }}>
                          {fc.label || fc.field}
                        </td>
                        <td style={{ padding: '8px 16px', color: '#b91c1c', wordBreak: 'break-all' }}>
                          {fc.old_value || '—'}
                        </td>
                        <td style={{ padding: '8px 16px', color: '#15803d', fontWeight: '500', wordBreak: 'break-all' }}>
                          {fc.new_value || '—'}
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
  );
};

// ─── Edit Grant Panel ─────────────────────────────────────────────────────────

const EditGrantPanel = ({ caseRefNo, token, officers }) => {
  const [grants, setGrants] = useState([]);
  const [grantBadge, setGrantBadge] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchGrants = useCallback(() => {
    const authToken = token || localStorage.getItem('kavach_token');
    axios.get(`${API_BASE_URL}/api/cases/${encodeURIComponent(caseRefNo)}/edit-grants`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
    }).then(r => setGrants(r.data.grants || [])).catch(() => setGrants([]));
  }, [caseRefNo, token]);

  useEffect(() => { fetchGrants(); }, [fetchGrants]);

  const handleGrant = async () => {
    if (!grantBadge.trim()) return;
    setLoading(true); setMsg('');
    try {
      const r = await axios.post(
        `${API_BASE_URL}/api/cases/${encodeURIComponent(caseRefNo)}/grant-edit`,
        { grantToKgidNumber: grantBadge.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMsg(r.data.message || 'Access granted.');
      setGrantBadge('');
      fetchGrants();
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Failed to grant access.');
    } finally { setLoading(false); }
  };

  const handleRevoke = async (badge) => {
    try {
      await axios.delete(
        `${API_BASE_URL}/api/cases/${encodeURIComponent(caseRefNo)}/grant-edit/${badge}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMsg('Access revoked.');
      fetchGrants();
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Failed to revoke access.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Active Grants List */}
      {grants.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>Active Edit Permissions</div>
          {grants.map(g => (
            <div key={g.grantId} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '6px', padding: '8px 12px'
            }}>
              <div>
                <span style={{ fontWeight: '700', fontSize: '13px', color: 'var(--color-navy)' }}>{g.grantedToName}</span>
                <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginLeft: '6px' }}>({g.grantedToKgid})</span>
                <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginLeft: '10px' }}>
                  Granted by {g.grantedByName} on {fmt(g.grantedAt)}
                </span>
              </div>
              <button
                onClick={() => handleRevoke(g.grantedToKgid)}
                style={{
                  background: '#ffffff', color: '#dc2626', border: '1px solid #dc2626',
                  borderRadius: '4px', padding: '3px 10px', fontSize: '11.5px', cursor: 'pointer', fontWeight: '600'
                }}
              >
                Revoke Access
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Grant Form Row */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '220px' }}>
          <CustomSelect
            value={grantBadge}
            onChange={val => setGrantBadge(val)}
            options={officers}
            placeholder="— Select Subordinate Officer —"
          />
        </div>
        <button
          onClick={handleGrant}
          disabled={loading || !grantBadge}
          style={{
            background: 'var(--color-navy)', color: '#ffffff', border: 'none',
            borderRadius: '6px', padding: '8px 16px', fontSize: '13px', fontWeight: '700',
            cursor: loading || !grantBadge ? 'not-allowed' : 'pointer', opacity: !grantBadge ? 0.6 : 1,
            display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap'
          }}
        >
          Grant Access
        </button>
      </div>

      {msg && (
        <p style={{ fontSize: '12px', margin: 0, color: msg.includes('ranted') || msg.includes('success') ? '#15803d' : '#b91c1c', fontWeight: '600' }}>
          {msg}
        </p>
      )}
    </div>
  );
};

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
  const [mode, setMode] = useState('view'); // 'view' | 'edit'

  // Edit form state
  const [editData, setEditData] = useState({});
  const [editReason, setEditReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  // PDF state
  const [loadingPdf, setLoadingPdf] = useState(false);

  // Officers list for grant panel
  const [officers, setOfficers] = useState([]);

  // Edit permission check
  const [hasEditGrant, setHasEditGrant] = useState(false);

  // Sync state with URL caseRefNo parameter
  useEffect(() => {
    if (urlCaseRef) {
      const decodedRef = decodeURIComponent(urlCaseRef);
      const isEditRoute = location.pathname.endsWith('/edit');
      getCaseByRef(decodedRef).then(c => {
        if (c) {
          setSelectedCase(c);
          setMode(isEditRoute ? 'edit' : 'view');
          if (c.status === 'Draft' || c.complaint_status === 'Draft' || c.isDraft) {
            setActiveTab('drafts');
          }
          setEditData({
            complainantName: c.complainantName || '',
            fatherOrHusbandName: c.fatherOrHusbandName || '',
            age: c.age || '',
            gender: c.gender || 'Male',
            mobileNumber: c.mobileNumber || '',
            aadhaarNumber: c.aadhaarNumber || '',
            address: c.address || '',
            incidentDate: c.incidentDate || (c.incidentDateTime || '').split(/[T ]/)[0] || '',
            incidentTime: c.incidentTime || (c.incidentDateTime || '').split(/[T ]/)[1] || '',
            incidentLocation: c.incidentLocation || '',
            incidentNature: c.incidentNature || '',
            incidentDescription: c.incidentDescription || '',
            jurisdictionConfirmed: c.jurisdictionConfirmed || 'Yes Within Jurisdiction',
          });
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

  // Fetch officers list
  useEffect(() => {
    if (!token) return;
    axios.get(`${API_BASE_URL}/api/users`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => setOfficers((r.data.users || r.data || []).filter(o => o.kgidNumber !== user?.kgidNumber)))
      .catch(() => setOfficers([]));
  }, [token, user]);

  // When case selected — check edit grant
  useEffect(() => {
    if (!selectedCase || !user) { setHasEditGrant(false); return; }
    if (isSenior(user)) { setHasEditGrant(true); return; }
    const authToken = token || localStorage.getItem('kavach_token');
    axios.get(`${API_BASE_URL}/api/cases/${encodeURIComponent(selectedCase.caseRefNo)}/edit-grants`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
    })
      .then(r => {
        const granted = (r.data.grants || []).some(g => g.grantedToKgid === user.kgidNumber);
        setHasEditGrant(granted);
      })
      .catch(() => setHasEditGrant(false));
  }, [selectedCase, token, user]);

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

  const handleSaveEdit = async () => {
    if (!editReason.trim()) { setSaveMsg(language === 'kn' ? '❌ ಬದಲಾವಣೆಯ ಕಾರಣವನ್ನು ನಮೂದಿಸುವುದು ಕಡ್ಡಾಯ.' : '❌ Edit reason is required.'); return; }
    setSaving(true); setSaveMsg('');
    try {
      const r = await axios.put(
        `${API_BASE_URL}/api/cases/${encodeURIComponent(selectedCase.caseRefNo)}`,
        { ...editData, editReason },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (r.data.status === 'no_changes') {
        setSaveMsg(language === 'kn' ? 'ℹ️ ಯಾವುದೇ ವಿವರಗಳನ್ನು ಬದಲಾಯಿಸಲಾಗಿಲ್ಲ.' : 'ℹ️ No fields were changed.');
      } else {
        setSaveMsg(`✅ ${r.data.message}`);
        // Synchronize selectedCase state immediately so subsequent edits build on updated data
        const updatedObj = {
          ...selectedCase,
          complainantName: editData.complainantName,
          fatherOrHusbandName: editData.fatherOrHusbandName,
          age: editData.age,
          gender: editData.gender,
          address: editData.address,
          mobileNumber: editData.mobileNumber,
          aadhaarNumber: editData.aadhaarNumber,
          incidentDate: editData.incidentDate,
          incidentTime: editData.incidentTime,
          incidentLocation: editData.incidentLocation,
          incidentNature: editData.incidentNature,
          incidentDescription: editData.incidentDescription,
          jurisdictionConfirmed: editData.jurisdictionConfirmed,
        };
        setSelectedCase(updatedObj);
        if (typeof fetchCases === 'function') {
          await fetchCases();
        }
        setMode('view');
        setEditReason('');
      }
    } catch (e) {
      setSaveMsg(`❌ ${e.response?.data?.detail || (language === 'kn' ? 'ನವೀಕರಣ ವಿಫಲವಾಗಿದೆ.' : 'Update failed.')}`);
    } finally { setSaving(false); }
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

  // ─── Detail Page (View / Edit Mode) ─────────────────────────────────────────
  if (selectedCase) {
    const c = selectedCase;
    const isEdit = mode === 'edit';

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

    const inputStyle = (disabled) => ({
      width: '100%', padding: '8px 12px', height: '38px', borderRadius: '6px', fontSize: '13px',
      border: `1px solid var(--color-border)`,
      background: disabled ? '#f8fafc' : '#ffffff',
      color: disabled ? 'var(--color-text-secondary)' : 'var(--color-text)',
      outline: 'none', boxSizing: 'border-box', transition: 'border-color 0.2s'
    });

    return (
      <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>

        {/* Top Bar / Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: '12px', marginBottom: '20px',
          paddingBottom: '14px', borderBottom: '1px solid var(--color-border)'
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
            {isEdit ? (
              <>
                <button onClick={() => { setMode('view'); setSaveMsg(''); setEditReason(''); }}
                  style={{ padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '600', color: 'var(--color-text)' }}>
                  {language === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={saving || !editReason.trim()}
                  style={{
                    padding: '7px 18px', borderRadius: '6px', border: 'none',
                    background: editReason.trim() ? 'var(--color-navy)' : '#94a3b8',
                    color: '#ffffff', cursor: editReason.trim() ? 'pointer' : 'not-allowed',
                    fontSize: '13px', fontWeight: '700'
                  }}
                >
                  {saving ? (language === 'kn' ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…' : 'Saving…') : (language === 'kn' ? 'ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಿ' : 'Save Changes')}
                </button>
              </>
            ) : (
              <>
                <button onClick={handlePrintLetterPdf} disabled={loadingPdf}
                  style={{ padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--color-navy)', background: 'var(--color-navy)', color: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Printer size={14} /> {language === 'kn' ? 'ದೂರು ಪತ್ರ ಮುದ್ರಿಸಿ' : 'Print Complaint Letter'}
                </button>
                <button onClick={handlePrintRegistrationPdf} disabled={loadingPdf}
                  style={{ padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--color-border)', background: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Printer size={14} /> {language === 'kn' ? 'ನೋಂದಣಿ ಪ್ರತಿ ಮುದ್ರಿಸಿ' : 'Print Registration Copy'}
                </button>
                {(hasEditGrant) && (
                  <button onClick={startEditing}
                    style={{ padding: '7px 16px', borderRadius: '6px', border: 'none', background: 'var(--color-navy)', color: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Edit3 size={14} /> Edit Complaint
                  </button>
                )}
                {isSenior(user) && (
                  <button onClick={() => handleDelete(c.caseRefNo)}
                    style={{ padding: '7px 14px', borderRadius: '6px', border: 'none', background: '#dc2626', color: '#ffffff', cursor: 'pointer', fontSize: '13px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Trash2 size={14} /> Delete Complaint
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Administrative Permissions — Edit Access Control (Senior Officers Only) */}
        {isSenior(user) && (
          <Card style={{ marginBottom: '16px' }}>
            <SectionHeader title="Edit Access Control (Senior Officers Only)" />
            <EditGrantPanel caseRefNo={c.caseRefNo} token={token} officers={officers} />
          </Card>
        )}

        {/* Edit Mode Warning Banner */}
        {isEdit && (
          <div style={{
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '6px',
            padding: '10px 14px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12.5px',
            color: '#92400e'
          }}>
            <AlertCircle size={15} style={{ color: '#d97706', flexShrink: 0 }} />
            <span><strong>EDIT MODE:</strong> All modifications are permanently recorded in the official station audit log with your officer credentials and timestamp.</span>
          </div>
        )}

        {saveMsg && (
          <div style={{
            padding: '10px 14px', borderRadius: '6px', marginBottom: '16px', fontSize: '13px', fontWeight: '600',
            background: saveMsg.includes('✅') ? '#f0fdf4' : saveMsg.includes('ℹ️') ? '#eff6ff' : '#fef2f2',
            color: saveMsg.includes('✅') ? '#15803d' : saveMsg.includes('ℹ️') ? '#1d4ed8' : '#b91c1c',
            border: `1px solid ${saveMsg.includes('✅') ? '#bbf7d0' : saveMsg.includes('ℹ️') ? '#bfdbfe' : '#fca5a5'}`
          }}>
            {saveMsg}
          </div>
        )}

        {/* EDIT MODE ONLY: 1. Edit Reason (Required *) */}
        {isEdit && (
          <Card style={{ marginBottom: '16px', border: '1px solid var(--color-border)' }}>
            <SectionHeader title="Edit Reason (Required *)" />
            <textarea
              rows={2}
              placeholder="Enter official reason for modifying this police record (e.g., 'Corrected complainant mobile number after verification')..."
              value={editReason}
              onChange={e => setEditReason(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '6px',
                fontSize: '13px',
                border: editReason.trim() ? '1px solid var(--color-border)' : '1px solid #dc2626',
                outline: 'none',
                resize: 'vertical',
                boxSizing: 'border-box',
                background: '#ffffff'
              }}
            />
            {!editReason.trim() && (
              <p style={{ fontSize: '11.5px', color: '#dc2626', marginTop: '6px', fontWeight: '600', margin: '4px 0 0' }}>
                * Edit reason is required to enable saving changes.
              </p>
            )}
          </Card>
        )}

        {/* Section 2 — Official Audio Statement Recording */}
        <Card style={{ marginBottom: '16px' }}>
          <SectionHeader title="Official Audio Statement Recording" />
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
                    // If primary fails, switch to fallback (auth-gated case audio endpoint) ONCE
                    if (fallbackAudioSrc && e.target.src !== fallbackAudioSrc && !e.target.dataset.triedFallback) {
                      e.target.dataset.triedFallback = "true";
                      e.target.src = fallbackAudioSrc;
                    } else {
                      e.target.onerror = null;
                    }
                  }}
                />
                <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end' }}>
                  <a
                    href={audioSrc}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '11.5px', fontWeight: '600', color: 'var(--color-navy)', textDecoration: 'none' }}
                  >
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
        </Card>

        {/* Section 3 — Immutable Registration Details */}
        <Card style={{ marginBottom: '16px', background: '#f8fafc', border: '1px solid var(--color-border)' }}>
          <SectionHeader title="Original Registration Details (Immutable)" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '16px' }}>
            <InfoRow label="Registered By" value={c.receivingOfficer || 'Station Duty Officer'} />
            <InfoRow label="KGID Number" value={c.receivingOfficerKgid || c.receivingOfficerKgid || 'N/A'} />
            <InfoRow label="Designation" value={c.receivingOfficerDesignation || 'Duty Officer'} />
            <InfoRow label="Police Station" value={c.stationName || user?.station} />
            <InfoRow label="Registered On" value={fmt(c.dateOfComplaint || c.received_on)} />
          </div>
        </Card>

        {/* Section 4 — Complainant Details */}
        <Card style={{ marginBottom: '16px' }}>
          <SectionHeader title="Complainant Details" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px' }}>
            {isEdit ? (
              <>
                {[
                  ['complainantName', 'Complainant Name'],
                  ['fatherOrHusbandName', 'Father / Husband Name'],
                  ['age', 'Age'],
                  ['mobileNumber', 'Mobile Number'],
                ].map(([key, label]) => (
                  <div key={key}>
                    <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>{label}</label>
                    <input style={inputStyle(false)} value={editData[key] || ''} onChange={e => setEditData(d => ({ ...d, [key]: e.target.value }))} />
                  </div>
                ))}
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Gender</label>
                  <CustomSelect
                    value={editData.gender || 'Male'}
                    onChange={val => setEditData(d => ({ ...d, gender: val }))}
                    options={['Male','Female','Other'].map(g => ({
                      value: g,
                      label: language === 'kn' ? (g === 'Male' ? 'ಪುರುಷ (Male)' : g === 'Female' ? 'ಮಹಿಳೆ (Female)' : 'ಇತರೆ (Other)') : g
                    }))}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Address</label>
                  <textarea rows={2} style={{ ...inputStyle(false), height: 'auto', resize: 'vertical' }} value={editData.address || ''} onChange={e => setEditData(d => ({ ...d, address: e.target.value }))} />
                </div>
              </>
            ) : (
              <>
                <InfoRow label="Full Name" value={c.complainantName} />
                <InfoRow label="Father / Husband" value={c.fatherOrHusbandName} />
                <InfoRow label="Age" value={c.age} />
                <InfoRow label="Gender" value={c.gender} />
                <InfoRow label="Mobile" value={c.mobileNumber} />
                <div style={{ gridColumn: '1 / -1' }}><InfoRow label="Address" value={c.address} /></div>
              </>
            )}
          </div>
        </Card>

        {/* Section 5 — Incident Details */}
        <Card style={{ marginBottom: '16px' }}>
          <SectionHeader title="Incident Details" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px' }}>
            {isEdit ? (
              <>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Incident Date</label>
                  <input type="date" style={inputStyle(false)} value={editData.incidentDate || ''} onChange={e => setEditData(d => ({ ...d, incidentDate: e.target.value }))} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Incident Time</label>
                  <input type="time" style={inputStyle(false)} value={editData.incidentTime || ''} onChange={e => setEditData(d => ({ ...d, incidentTime: e.target.value }))} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Nature of Incident</label>
                  <CustomSelect
                    value={editData.incidentNature || 'Theft'}
                    onChange={val => setEditData(d => ({ ...d, incidentNature: val }))}
                    options={['Theft','Assault','Robbery','Fraud','Harassment','Domestic Violence','Murder','Kidnapping','Accident','Other'].map(n => ({
                      value: n,
                      label: getNatureDisplay(n, language)
                    }))}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Incident Location</label>
                  <input style={inputStyle(false)} value={editData.incidentLocation || ''} onChange={e => setEditData(d => ({ ...d, incidentLocation: e.target.value }))} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Incident Description / Narrative</label>
                  <textarea 
                    rows={6} 
                    style={{ 
                      ...inputStyle(false), 
                      height: 'auto',
                      minHeight: '140px', 
                      fontSize: '13.5px', 
                      lineHeight: '1.6', 
                      padding: '10px 12px', 
                      resize: 'vertical',
                      fontFamily: 'inherit'
                    }} 
                    value={editData.incidentDescription || ''} 
                    onChange={e => setEditData(d => ({ ...d, incidentDescription: e.target.value }))} 
                  />
                </div>
              </>
            ) : (
              <>
                <InfoRow label="Date" value={fmtDate(c.incidentDate || (c.incidentDateTime || '').split('T')[0])} />
                <InfoRow label="Time" value={(c.incidentTime || (c.incidentDateTime || '').split('T')[1] || '').substring(0,5) || '—'} />
                <InfoRow label={language === 'kn' ? 'ಸ್ವರೂಪ' : 'Nature of Incident'} value={formatIncidentNature(c.incidentNature, language)} />
                <InfoRow label="Jurisdiction" value={c.jurisdictionConfirmed} />
                <div style={{ gridColumn: '1 / -1' }}><InfoRow label="Location" value={c.incidentLocation} /></div>
                <div style={{ gridColumn: '1 / -1' }}><InfoRow label="Description / Narrative" value={c.incidentDescription} /></div>
              </>
            )}
          </div>
        </Card>

        {/* Section 6 — Supporting Evidence & Documents */}
        <Card style={{ marginBottom: '16px' }}>
          <SectionHeader title={`Supporting Evidence & Documents (${docs.length})`} />
          {docs.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {docs.map((doc, i) => {
                const cat = doc.category || 'documents';
                let badgeBg = '#e0f2fe';
                let badgeText = '#0369a1';
                let IconComp = FileText;

                if (cat === 'images') {
                  badgeBg = '#dcfce7';
                  badgeText = '#15803d';
                  IconComp = Camera;
                } else if (cat === 'videos') {
                  badgeBg = '#fee2e2';
                  badgeText = '#b91c1c';
                  IconComp = Video;
                } else if (cat === 'audio') {
                  badgeBg = '#f3e8ff';
                  badgeText = '#7e22ce';
                  IconComp = Mic;
                }

                return (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    backgroundColor: 'var(--color-off-white, #f8fafc)', border: '1px solid var(--color-border)',
                    padding: '0.65rem 0.95rem', borderRadius: '8px', fontSize: '12.5px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span style={{ backgroundColor: badgeBg, color: badgeText, padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <IconComp size={13} />
                        {cat.toUpperCase()}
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
        </Card>

        {/* Section 7 — Statement Transcript */}
        <Card style={{ marginBottom: '16px' }}>
          <SectionHeader title={language === 'kn' ? 'ಹೇಳಿಕೆಯ ಪಠ್ಯ' : 'Statement Transcript'} />
          {c.rawTranscriptText ? (
            <div style={{
              background: '#ffffff',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              padding: '12px 14px',
              fontSize: '13px',
              lineHeight: '1.6',
              color: 'var(--color-navy)',
              whiteSpace: 'pre-wrap',
              maxHeight: '220px',
              overflowY: 'auto'
            }}>
              {c.rawTranscriptText}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', fontStyle: 'italic', margin: 0 }}>
              No raw transcript recorded for this statement.
            </p>
          )}
        </Card>

        {/* Complete Edit History Audit Log (View Mode only) */}
        {!isEdit && (
          <Card style={{ marginBottom: '24px' }}>
            <SectionHeader title="Complete Edit History Audit Log" />
            <EditHistoryTimeline caseRefNo={c.caseRefNo} token={token} />
          </Card>
        )}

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
