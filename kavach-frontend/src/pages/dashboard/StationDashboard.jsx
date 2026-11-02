import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  FileText, Clock, FolderLock,
  Mic, PieChart, ShieldCheck, ChevronRight,
  PlusCircle, BookOpen, Layers, Activity, Calendar, Eye,
  Search, ClipboardList, AlertTriangle, ExternalLink,
  Building, CheckCircle2, RefreshCw
} from 'lucide-react';
import { fmtISTDate, fmtIST } from '../../utils/istTime';
import { formatIncidentNature } from '../../utils/metaService';
import '../../styles/variables.css';
import '../../styles/global.css';
import '../../styles/dashboard.css';

export const StationDashboard = () => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState(null);
  const [cases, setCases] = useState([]);
  const [panchanamas, setPanchanamas] = useState([]);
  const [inquests, setInquests] = useState([]);
  const [witnesses, setWitnesses] = useState([]);
  const [usersCount, setUsersCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());

  // Interactive Tab and Filter states
  const [activeTab, setActiveTab] = useState('complaints'); // 'complaints' | 'panchanama' | 'inquest' | 'witness' | 'pending'
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'registered' | 'draft'

  // Live IST Clock update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchDashboardData = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      const token = localStorage.getItem('kavach_token');
      const headers = { Authorization: `Bearer ${token}` };

      // 1. Authoritative Station Dashboard Aggregates
      const statsPromise = axios.get(`${API_BASE_URL}/api/dashboard/stats`, { headers }).catch(err => {
        console.warn("Could not fetch /api/dashboard/stats:", err);
        return { data: { status: 'error' } };
      });

      // 2. Complaints List
      const casesPromise = axios.get(`${API_BASE_URL}/api/cases`, { headers }).catch(err => {
        console.warn("Could not fetch /api/cases:", err);
        return { data: { status: 'error', cases: [] } };
      });

      // 3. Panchanama Registry Records
      const panchPromise = axios.get(`${API_BASE_URL}/api/v1/panchanama/registry?limit=10`, { headers }).catch(err => {
        console.warn("Could not fetch panchanama registry:", err);
        return { data: { records: [] } };
      });

      // 4. Inquest Registry Records
      const inqPromise = axios.get(`${API_BASE_URL}/api/v1/inquest/registry?page_size=10`, { headers }).catch(err => {
        console.warn("Could not fetch inquest registry:", err);
        return { data: { records: [] } };
      });

      // 5. Witness Registry Records
      const witPromise = axios.get(`${API_BASE_URL}/api/v1/witness/registry?page_size=10`, { headers }).catch(err => {
        console.warn("Could not fetch witness registry:", err);
        return { data: { records: [] } };
      });

      // 6. Users Count
      const usersPromise = axios.get(`${API_BASE_URL}/api/users`, { headers }).catch(err => {
        console.warn("Could not fetch users:", err);
        return { data: { status: 'error', users: [] } };
      });

      const [statsRes, casesRes, panchRes, inqRes, witRes, usersRes] = await Promise.all([
        statsPromise, casesPromise, panchPromise, inqPromise, witPromise, usersPromise
      ]);

      if (statsRes.data?.status === 'success' && statsRes.data.stats) {
        setStats(statsRes.data.stats);
      }

      if (casesRes.data?.status === 'success' && Array.isArray(casesRes.data.cases)) {
        setCases(casesRes.data.cases);
      }

      if (panchRes.data?.records && Array.isArray(panchRes.data.records)) {
        setPanchanamas(panchRes.data.records);
      }

      if (inqRes.data?.records && Array.isArray(inqRes.data.records)) {
        setInquests(inqRes.data.records);
      }

      if (witRes.data?.records && Array.isArray(witRes.data.records)) {
        setWitnesses(witRes.data.records);
      }

      if (usersRes.data?.status === 'success' && Array.isArray(usersRes.data.users)) {
        setUsersCount(usersRes.data.users.length);
      }

      setErrorMsg('');
    } catch (err) {
      console.error("Error loading unified dashboard data:", err);
      setErrorMsg(language === 'kn' ? 'ಡೇಟಾ ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user, language]);

  // Helper to accurately identify draft complaints vs registered complaints
  const isDraftCase = (c) => {
    if (!c) return false;
    if (c.isDraft === true || c.is_draft === true) return true;
    const ref = String(c.caseRefNo || c.complaintReferenceNumber || c.case_reference_number || '');
    if (ref.startsWith('DRAFT-') || !ref) return true;
    const st = String(c.status || c.complaint_status || '').toLowerCase();
    if (st === 'draft' || st === 'cancelled' || st === 'pending') return true;
    if (st !== 'registered') return true;
    return false;
  };

  // Compute Metrics from authoritative data
  const registeredCases = useMemo(() => cases.filter(c => !isDraftCase(c)), [cases]);
  const draftCases = useMemo(() => cases.filter(c => isDraftCase(c)), [cases]);

  const totalRegisteredCount = stats?.registered_complaints ?? registeredCases.length;
  const totalDraftCount = stats?.draft_complaints ?? draftCases.length;

  const todayDateStr = fmtISTDate(new Date());
  const todayCases = stats?.today_complaints ?? cases.filter(c => c.dateOfComplaint && fmtISTDate(c.dateOfComplaint) === todayDateStr).length;

  const panchanamaTotal = stats?.panchanama?.total ?? panchanamas.length;
  const panchanamaFinalized = stats?.panchanama?.finalized ?? panchanamas.filter(p => (p.status || '').toLowerCase() === 'finalized').length;
  const panchanamaDrafts = stats?.panchanama?.draft ?? Math.max(0, panchanamaTotal - panchanamaFinalized);

  const inquestTotal = stats?.inquest?.total ?? inquests.length;
  const inquestFinalized = stats?.inquest?.finalized ?? inquests.filter(i => (i.status || '').toLowerCase() === 'finalized').length;
  const inquestDrafts = stats?.inquest?.draft ?? Math.max(0, inquestTotal - inquestFinalized);

  const witnessTotal = stats?.witness?.total ?? witnesses.length;
  const witnessFinalized = stats?.witness?.finalized ?? witnesses.filter(w => (w.status || '').toLowerCase() === 'finalized').length;
  const witnessDrafts = stats?.witness?.draft ?? Math.max(0, witnessTotal - witnessFinalized);

  // Cumulative Station Records (Complaints + Panchanamas + Inquests + Witness Statements)
  const totalStationRecords = stats?.total_station_records ?? (totalRegisteredCount + panchanamaFinalized + inquestFinalized + witnessFinalized);
  const totalPendingAction = stats?.total_pending ?? (totalDraftCount + panchanamaDrafts + inquestDrafts + witnessDrafts);

  // Consolidate Pending Drafts across all 4 modules
  const pendingActionItems = useMemo(() => {
    const list = [];
    draftCases.forEach(c => {
      list.push({
        id: c.caseRefNo || c.complaintReferenceNumber,
        module: 'complaint',
        moduleTitle: language === 'kn' ? 'ದೂರು ಮತ್ತು ಎಫ್‌ಐಆರ್' : 'Complaint & FIR',
        refNo: c.caseRefNo || c.complaintReferenceNumber,
        party: c.complainantName || (language === 'kn' ? 'ಅಜ್ಞಾತ ಫಿರ್ಯಾದಿ' : 'Unknown Complainant'),
        officer: c.receivingOfficer || 'Duty Officer',
        date: c.dateOfComplaint ? fmtISTDate(c.dateOfComplaint) : 'N/A',
        status: 'draft',
        step: c.draftStep || 1,
        link: `/cases/${encodeURIComponent(c.caseRefNo || c.complaintReferenceNumber)}`
      });
    });
    panchanamas.filter(p => (p.status || '').toLowerCase() !== 'finalized').forEach(p => {
      list.push({
        id: p.id,
        module: 'panchanama',
        moduleTitle: language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ' : 'Spot Panchanama',
        refNo: p.panchanama_ref_no || `Draft #${p.crime_number || ''}`,
        party: p.case_ref_no || `Crime No ${p.crime_number || 'N/A'}`,
        officer: p.io_name || 'Investigating Officer',
        date: p.inspection_date ? fmtISTDate(p.inspection_date) : 'N/A',
        status: 'draft',
        step: p.draft_step || 1,
        link: `/panchanama-registry/${p.id}`
      });
    });
    inquests.filter(i => (i.status || '').toLowerCase() !== 'finalized').forEach(i => {
      list.push({
        id: i.id,
        module: 'inquest',
        moduleTitle: language === 'kn' ? 'ಮರಣೋತ್ತರ ವಿಚಾರಣೆ' : 'Inquest Form 145',
        refNo: i.inquest_ref_no || `Draft #${i.crime_number || ''}`,
        party: i.deceased_name || (language === 'kn' ? 'ಮೃತರ ಹೆಸರು ನಮೂದಿಸಿಲ್ಲ' : 'Deceased Unnamed'),
        officer: i.io_name || 'Investigating Officer',
        date: i.inspection_date || i.created_at ? fmtISTDate(i.inspection_date || i.created_at) : 'N/A',
        status: 'draft',
        step: i.draft_step || 1,
        link: `/inquest-registry/${i.id}`
      });
    });
    witnesses.filter(w => (w.status || '').toLowerCase() !== 'finalized').forEach(w => {
      list.push({
        id: w.id,
        module: 'witness',
        moduleTitle: language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ' : 'Witness Statement',
        refNo: w.witness_ref_no || `Draft #${w.crime_number || ''}`,
        party: w.witness_name || (language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರ ಹೆಸರು ಇಲ್ಲ' : 'Unnamed Witness'),
        officer: w.io_name || 'Investigating Officer',
        date: w.statement_date ? fmtISTDate(w.statement_date) : 'N/A',
        status: 'draft',
        step: w.draft_step || 1,
        link: `/witness-registry/${w.id}`
      });
    });
    return list;
  }, [draftCases, panchanamas, inquests, witnesses, language]);

  // Compute Categories from stats or fallback to cases
  const categoryCounts = useMemo(() => {
    if (stats?.categories) {
      return stats.categories;
    }
    return cases.reduce((acc, c) => {
      const nat = (c.incidentNature || c.nature || 'Other').toUpperCase();
      if (nat.includes('THEFT') || nat.includes('BURGLARY')) acc.theft = (acc.theft || 0) + 1;
      else if (nat.includes('ACCIDENT') || nat.includes('RASH')) acc.accident = (acc.accident || 0) + 1;
      else if (nat.includes('ASSAULT') || nat.includes('FIGHT')) acc.assault = (acc.assault || 0) + 1;
      else if (nat.includes('CYBER') || nat.includes('FRAUD') || nat.includes('CHEATING')) acc.fraud = (acc.fraud || 0) + 1;
      else if (nat.includes('PROPERTY') || nat.includes('HARASSMENT') || nat.includes('DOMESTIC')) acc.property = (acc.property || 0) + 1;
      else acc.other = (acc.other || 0) + 1;
      return acc;
    }, { theft: 0, accident: 0, assault: 0, fraud: 0, property: 0, other: 0 });
  }, [stats, cases]);

  // Total Complaints category sum
  const totalCategorySum = (categoryCounts.theft || 0) +
    (categoryCounts.accident || 0) +
    (categoryCounts.assault || 0) +
    (categoryCounts.fraud || 0) +
    (categoryCounts.property || 0) +
    (categoryCounts.other || 0);

  // Active Tab Record Filtering
  const filteredRecords = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();

    if (activeTab === 'complaints') {
      return cases.filter(c => {
        const matchesQuery = !q ||
          (c.caseRefNo || c.complaintReferenceNumber || '').toLowerCase().includes(q) ||
          (c.complainantName || '').toLowerCase().includes(q) ||
          (c.receivingOfficer || '').toLowerCase().includes(q) ||
          (c.incidentNature || '').toLowerCase().includes(q);

        const isDraft = isDraftCase(c);
        if (statusFilter === 'registered' && isDraft) return false;
        if (statusFilter === 'draft' && !isDraft) return false;

        return matchesQuery;
      });
    }

    if (activeTab === 'panchanama') {
      return panchanamas.filter(p => {
        const matchesQuery = !q ||
          (p.panchanama_ref_no || '').toLowerCase().includes(q) ||
          (p.crime_number || '').toLowerCase().includes(q) ||
          (p.case_ref_no || '').toLowerCase().includes(q) ||
          (p.io_name || '').toLowerCase().includes(q) ||
          (p.panchanama_type || '').toLowerCase().includes(q);

        const isFinal = (p.status || '').toLowerCase() === 'finalized';
        if (statusFilter === 'registered' && !isFinal) return false;
        if (statusFilter === 'draft' && isFinal) return false;

        return matchesQuery;
      });
    }

    if (activeTab === 'inquest') {
      return inquests.filter(i => {
        const matchesQuery = !q ||
          (i.inquest_ref_no || '').toLowerCase().includes(q) ||
          (i.deceased_name || '').toLowerCase().includes(q) ||
          (i.crime_number || '').toLowerCase().includes(q) ||
          (i.case_ref_no || '').toLowerCase().includes(q) ||
          (i.io_name || '').toLowerCase().includes(q);

        const isFinal = (i.status || '').toLowerCase() === 'finalized';
        if (statusFilter === 'registered' && !isFinal) return false;
        if (statusFilter === 'draft' && isFinal) return false;

        return matchesQuery;
      });
    }

    if (activeTab === 'witness') {
      return witnesses.filter(w => {
        const matchesQuery = !q ||
          (w.witness_ref_no || '').toLowerCase().includes(q) ||
          (w.witness_name || '').toLowerCase().includes(q) ||
          (w.crime_number || '').toLowerCase().includes(q) ||
          (w.io_name || '').toLowerCase().includes(q) ||
          (w.statement_category || '').toLowerCase().includes(q);

        const isFinal = (w.status || '').toLowerCase() === 'finalized';
        if (statusFilter === 'registered' && !isFinal) return false;
        if (statusFilter === 'draft' && isFinal) return false;

        return matchesQuery;
      });
    }

    if (activeTab === 'pending') {
      return pendingActionItems.filter(item => {
        return !q ||
          item.refNo.toLowerCase().includes(q) ||
          item.party.toLowerCase().includes(q) ||
          item.officer.toLowerCase().includes(q) ||
          item.moduleTitle.toLowerCase().includes(q);
      });
    }

    return [];
  }, [activeTab, cases, panchanamas, inquests, witnesses, pendingActionItems, searchTerm, statusFilter]);

  // Loading state
  if (loading) {
    return (
      <div style={{ padding: '3.5rem 1rem', textAlign: 'center', color: 'var(--color-navy)', fontSize: '14px', fontWeight: '600' }}>
        <RefreshCw size={24} className="spin" style={{ margin: '0 auto 12px auto', display: 'block', color: 'var(--color-saffron)' }} />
        {language === 'kn' ? 'ಠಾಣಾ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…' : 'Loading Unified Station Dashboard…'}
      </div>
    );
  }

  return (
    <div style={{ width: '100%', boxSizing: 'border-box' }}>

      {/* ── A. Solid KSP Navy Header & Station Identity Card ──────────────── */}
      <div className="ksp-unified-banner">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{
              background: 'var(--color-saffron, #D4860B)',
              color: '#0D2137',
              fontSize: '11px',
              fontWeight: '800',
              padding: '2px 8px',
              borderRadius: '4px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              {user?.stationCode || stats?.station_info?.station_code || 'KSP-STATION'}
            </span>
            <span style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.75)' }}>
              • {stats?.station_info?.district || user?.district || 'Karnataka State Police'}
            </span>
          </div>

          <h1 style={{ fontSize: '19px', fontWeight: '700', margin: '0 0 4px 0', color: '#ffffff' }}>
            {language === 'kn' ? `ಸ್ವಾಗತ, ${user?.nameKn || user?.name || 'ಅಧಿಕಾರಿ'}` : `Welcome back, ${user?.name || 'Officer'}`}
            <span style={{ fontSize: '13px', fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginLeft: '8px' }}>
              ({user?.designation || 'Police Officer'} • KGID: {user?.kgidNumber || 'N/A'})
            </span>
          </h1>

          <div style={{ fontSize: '12.5px', color: 'rgba(255, 255, 255, 0.85)', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span>{user?.station || stats?.station_info?.station_name || 'Belagavi Police Station'}</span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={13} style={{ color: 'var(--color-saffron)' }} />
              IST: {fmtIST(currentTime)}
            </span>
          </div>
        </div>

        {/* Primary and Quick Action Buttons */}
        <div className="ksp-banner-actions">
          <button
            onClick={() => navigate('/complaints')}
            className="ksp-btn-primary"
            title={language === 'kn' ? 'ಹೊಸ ಮೌಖಿಕ ದೂರು ದಾಖಲಿಸಿ' : 'Register New Complaint'}
          >
            <Mic size={15} />
            <span>{language === 'kn' ? '+ ಮೌಖಿಕ ದೂರು' : '+ Register Voice Complaint'}</span>
          </button>

          <button
            onClick={() => navigate('/panchanama')}
            className="ksp-btn-secondary"
            title={language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ ವರ್ಕ್‌ಸ್ಟೇಷನ್' : 'Panchanama Workstation'}
          >
            <PlusCircle size={14} />
            <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ' : 'Panchanama'}</span>
          </button>

          <button
            onClick={() => navigate('/inquest')}
            className="ksp-btn-secondary"
            title={language === 'kn' ? 'ಮರಣೋತ್ತರ ವಿಚಾರಣೆ ನಮೂನೆ ೧೪೫' : 'Inquest Form 145'}
          >
            <ClipboardList size={14} />
            <span>{language === 'kn' ? 'ವಿಚಾರಣೆ ೧೪೫' : 'Inquest'}</span>
          </button>

          <button
            onClick={() => navigate('/witness')}
            className="ksp-btn-secondary"
            title={language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ವರ್ಕ್‌ಸ್ಟೇಷನ್' : 'Witness Statement Workstation'}
          >
            <BookOpen size={14} />
            <span>{language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ' : 'Witness'}</span>
          </button>

          <button
            onClick={() => fetchDashboardData(true)}
            className="ksp-btn-secondary"
            title={language === 'kn' ? 'ಡೇಟಾ ನವೀಕರಿಸಿ' : 'Refresh Dashboard Data'}
            disabled={refreshing}
            style={{ padding: '0.65rem 0.75rem' }}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1.25rem', fontSize: '13px' }}>
          {errorMsg}
        </div>
      )}

      {/* ── B. Operational KPI Cards: Row 1 — Primary Station Ingress ────── */}
      <div className="ksp-kpi-grid-4">
        {/* Card 1: Registered Complaints */}
        <div
          className="ksp-kpi-card border-green"
          onClick={() => { setActiveTab('complaints'); setStatusFilter('registered'); }}
        >
          <div className="ksp-kpi-title" style={{ color: '#166534' }}>
            <span>{language === 'kn' ? 'ದಾಖಲಾದ ದೂರುಗಳು' : 'Registered Complaints'}</span>
            <ShieldCheck size={16} />
          </div>
          <div className="ksp-kpi-number" style={{ color: 'var(--color-navy)' }}>
            {totalRegisteredCount}
          </div>
          <div className="ksp-kpi-subtitle" style={{ color: '#15803d' }}>
            {language === 'kn' ? 'ಅಧಿಕೃತ ಎಫ್‌ಐಆರ್ ದಾಖಲೆಗಳು' : 'Official FIR Records (BNSS 173)'}
          </div>
        </div>

        {/* Card 2: Today's Filings */}
        <div
          className="ksp-kpi-card border-navy"
          onClick={() => { setActiveTab('complaints'); setStatusFilter('all'); }}
        >
          <div className="ksp-kpi-title" style={{ color: 'var(--color-text-secondary)' }}>
            <span>{language === 'kn' ? 'ಇಂದಿನ ದೂರುಗಳು' : "Today's Filings"}</span>
            <Calendar size={16} />
          </div>
          <div className="ksp-kpi-number" style={{ color: 'var(--color-navy)' }}>
            {todayCases}
          </div>
          <div className="ksp-kpi-subtitle" style={{ color: 'var(--color-text-secondary)' }}>
            {language === 'kn' ? 'ಕಳೆದ 24 ಗಂಟೆಗಳಲ್ಲಿ ದಾಖಲಾದ' : 'Logged in last 24 hours'}
          </div>
        </div>

        {/* Card 3: Pending Drafts & Review */}
        <div
          className="ksp-kpi-card border-amber"
          onClick={() => { setActiveTab('pending'); setStatusFilter('all'); }}
        >
          <div className="ksp-kpi-title" style={{ color: '#d97706' }}>
            <span>{language === 'kn' ? 'ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ' : 'Pending Drafts & Review'}</span>
            <AlertTriangle size={16} />
          </div>
          <div className="ksp-kpi-number" style={{ color: '#d97706' }}>
            {totalPendingAction}
          </div>
          <div className="ksp-kpi-subtitle" style={{ color: '#b45309' }}>
            {language === 'kn' ? 'ಅಂತಿಮಗೊಳಿಸಲು ಬಾಕಿ ಇರುವ ಕಡತಗಳು' : 'Awaiting Officer Finalization'}
          </div>
        </div>

        {/* Card 4: Total Station Records */}
        <div
          className="ksp-kpi-card border-blue"
          onClick={() => navigate('/cases')}
        >
          <div className="ksp-kpi-title" style={{ color: '#2563eb' }}>
            <span>{language === 'kn' ? 'ಒಟ್ಟು ಠಾಣಾ ಕಡತಗಳು' : 'Total Station Records'}</span>
            <Layers size={16} />
          </div>
          <div className="ksp-kpi-number" style={{ color: 'var(--color-navy)' }}>
            {totalStationRecords}
          </div>
          <div className="ksp-kpi-subtitle" style={{ color: '#1e40af' }}>
            {language === 'kn' ? 'ಎಲ್ಲಾ 4 ಮಾಡ್ಯೂಲ್‌ಗಳ ಒಟ್ಟು ಕಡತಗಳು' : 'Cumulative Official Filings'}
          </div>
        </div>
      </div>

      {/* ── B. Operational KPI Cards: Row 2 — 3 Investigative Workstations ── */}
      <div className="ksp-kpi-grid-3">
        {/* Workstation Card 1: Panchanama */}
        <div
          className="ksp-kpi-card border-purple"
          onClick={() => { setActiveTab('panchanama'); }}
        >
          <div className="ksp-kpi-title" style={{ color: '#7c3aed' }}>
            <span>{language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ' : 'Spot & Seizure Panchanama'}</span>
            <FolderLock size={16} />
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <div className="ksp-kpi-number" style={{ color: 'var(--color-navy)' }}>
              {panchanamaTotal}
            </div>
            <span style={{ fontSize: '11px', color: '#6d28d9', fontWeight: '600' }}>
              ({panchanamaFinalized} {language === 'kn' ? 'ಅಂತಿಮ' : 'Final'} • {panchanamaDrafts} {language === 'kn' ? 'ಡ್ರಾಫ್ಟ್' : 'Draft'})
            </span>
          </div>
          <div className="ksp-kpi-subtitle" style={{ color: '#6d28d9' }}>
            {language === 'kn' ? 'ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 105/185 ಸ್ಥಳ ಪರಿಶೀಲನೆ' : 'BNSS 105/185 Field Mahazar'}
          </div>
        </div>

        {/* Workstation Card 2: Inquest */}
        <div
          className="ksp-kpi-card border-teal"
          onClick={() => { setActiveTab('inquest'); }}
        >
          <div className="ksp-kpi-title" style={{ color: '#0d9488' }}>
            <span>{language === 'kn' ? 'ಮರಣೋತ್ತರ ವಿಚಾರಣೆ' : 'Form 145 Inquest Report'}</span>
            <ClipboardList size={16} />
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <div className="ksp-kpi-number" style={{ color: 'var(--color-navy)' }}>
              {inquestTotal}
            </div>
            <span style={{ fontSize: '11px', color: '#0f766e', fontWeight: '600' }}>
              ({inquestFinalized} {language === 'kn' ? 'ಅಂತಿಮ' : 'Final'} • {inquestDrafts} {language === 'kn' ? 'ಡ್ರಾಫ್ಟ್' : 'Draft'})
            </span>
          </div>
          <div className="ksp-kpi-subtitle" style={{ color: '#0f766e' }}>
            {language === 'kn' ? 'ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 194 (ಕೆಪಿಎಂ ೧೩೭೯) ತನಿಖೆ' : 'BNSS 194 (KPM 1379) Inquiry'}
          </div>
        </div>

        {/* Workstation Card 3: Witness Statements */}
        <div
          className="ksp-kpi-card border-indigo"
          onClick={() => { setActiveTab('witness'); }}
        >
          <div className="ksp-kpi-title" style={{ color: '#4f46e5' }}>
            <span>{language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳು' : 'Witness Statements (BNSS 180)'}</span>
            <BookOpen size={16} />
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <div className="ksp-kpi-number" style={{ color: 'var(--color-navy)' }}>
              {witnessTotal}
            </div>
            <span style={{ fontSize: '11px', color: '#4338ca', fontWeight: '600' }}>
              ({witnessFinalized} {language === 'kn' ? 'ಅಂತಿಮ' : 'Final'} • {witnessDrafts} {language === 'kn' ? 'ಡ್ರಾಫ್ಟ್' : 'Draft'})
            </span>
          </div>
          <div className="ksp-kpi-subtitle" style={{ color: '#4338ca' }}>
            {language === 'kn' ? 'ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 180 ಸಾಕ್ಷಿ ವಿಚಾರಣೆ' : 'BNSS 180 Statutory Examination'}
          </div>
        </div>
      </div>

      {/* ── C & D. Main Unified Split: Left Records / Right Summaries ────── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.85fr) minmax(0, 1.15fr)',
        gap: '1.25rem',
        marginBottom: '2rem'
      }} className="station-dashboard-grid">

        {/* ═══ Left Column: Interactive Recent Operational Records Console ═══ */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', display: 'flex', flexDirection: 'column' }}>

          {/* Header & Registry Link */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '1px solid #e2e8f0' }}>
            <h2 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Activity size={17} style={{ color: 'var(--color-saffron)' }} />
              {language === 'kn' ? 'ಇತ್ತೀಚಿನ ಠಾಣಾ ಕಡತಗಳು ಮತ್ತು ಪ್ರಗತಿ' : 'Recent Station Records & Case Progress'}
            </h2>

            <button
              onClick={() => {
                if (activeTab === 'panchanama') navigate('/panchanama-registry');
                else if (activeTab === 'inquest') navigate('/inquest-registry');
                else if (activeTab === 'witness') navigate('/witness-registry');
                else navigate('/cases');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-navy)',
                fontSize: '12.5px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                padding: 0
              }}
            >
              <span>{language === 'kn' ? 'ಸಂಪೂರ್ಣ ನೋಂದಣಿ' : 'Open Full Registry'}</span>
              <ExternalLink size={13} />
            </button>
          </div>

          {/* Module Switcher Tabs */}
          <div className="ksp-tabs-nav">
            <button
              onClick={() => { setActiveTab('complaints'); setSearchTerm(''); setStatusFilter('all'); }}
              className={`ksp-tab-btn ${activeTab === 'complaints' ? 'active' : ''}`}
            >
              <FileText size={14} />
              <span>{language === 'kn' ? 'ದೂರುಗಳು / ಎಫ್‌ಐಆರ್' : 'Complaints & FIR'}</span>
              <span className="ksp-tab-badge">{cases.length}</span>
            </button>

            <button
              onClick={() => { setActiveTab('panchanama'); setSearchTerm(''); setStatusFilter('all'); }}
              className={`ksp-tab-btn ${activeTab === 'panchanama' ? 'active' : ''}`}
            >
              <FolderLock size={14} />
              <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ' : 'Panchanama'}</span>
              <span className="ksp-tab-badge">{panchanamaTotal}</span>
            </button>

            <button
              onClick={() => { setActiveTab('inquest'); setSearchTerm(''); setStatusFilter('all'); }}
              className={`ksp-tab-btn ${activeTab === 'inquest' ? 'active' : ''}`}
            >
              <ClipboardList size={14} />
              <span>{language === 'kn' ? 'ಮರಣೋತ್ತರ ವಿಚಾರಣೆ' : 'Inquest'}</span>
              <span className="ksp-tab-badge">{inquestTotal}</span>
            </button>

            <button
              onClick={() => { setActiveTab('witness'); setSearchTerm(''); setStatusFilter('all'); }}
              className={`ksp-tab-btn ${activeTab === 'witness' ? 'active' : ''}`}
            >
              <BookOpen size={14} />
              <span>{language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ' : 'Witness Statements'}</span>
              <span className="ksp-tab-badge">{witnessTotal}</span>
            </button>

            <button
              onClick={() => { setActiveTab('pending'); setSearchTerm(''); setStatusFilter('all'); }}
              className={`ksp-tab-btn ${activeTab === 'pending' ? 'active' : ''}`}
            >
              <AlertTriangle size={14} style={{ color: totalPendingAction > 0 ? '#d97706' : '#94a3b8' }} />
              <span>{language === 'kn' ? 'ಕ್ರಮಕ್ಕೆ ಬಾಕಿ' : 'Pending Action'}</span>
              <span className="ksp-tab-badge" style={{ background: totalPendingAction > 0 ? '#fef3c7' : '#e2e8f0', color: totalPendingAction > 0 ? '#b45309' : '#475569' }}>
                {totalPendingAction}
              </span>
            </button>
          </div>

          {/* Practical Search & Status Filter Toolbar */}
          <div className="ksp-search-bar-wrap">
            <div className="ksp-search-input-box">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder={
                  activeTab === 'complaints'
                    ? (language === 'kn' ? 'ಪ್ರಕರಣ ಸಂಖ್ಯೆ, ಫಿರ್ಯಾದಿ, ಅಧಿಕಾರಿ ಅಥವಾ ಸ್ವರೂಪ ಹುಡುಕಿ…' : 'Search by Ref No, Complainant, or Officer…')
                    : activeTab === 'panchanama'
                      ? (language === 'kn' ? 'ಪಂಚನಾಮೆ ಸಂಖ್ಯೆ, ಅಪರಾಧ ಸಂಖ್ಯೆ, ಐ.ಓ. ಹೆಸರು ಹುಡುಕಿ…' : 'Search by Panchanama Ref, Crime No, or IO…')
                      : activeTab === 'inquest'
                        ? (language === 'kn' ? 'ವಿಚಾರಣೆ ಸಂಖ್ಯೆ, ಮೃತರ ಹೆಸರು ಹುಡುಕಿ…' : 'Search by Inquest Ref or Deceased Name…')
                        : activeTab === 'witness'
                          ? (language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರ ಹೆಸರು ಅಥವಾ ಹೇಳಿಕೆ ಸಂಖ್ಯೆ ಹುಡುಕಿ…' : 'Search by Witness Name or WS Ref…')
                          : (language === 'kn' ? 'ಬಾಕಿ ಇರುವ ಕಡತಗಳನ್ನು ಹುಡುಕಿ…' : 'Search pending items…')
                }
              />
            </div>

            {/* Status Filter Pills (for Complaints / Workstations) */}
            {activeTab !== 'pending' && (
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  onClick={() => setStatusFilter('all')}
                  style={{
                    background: statusFilter === 'all' ? 'var(--color-navy)' : '#f1f5f9',
                    color: statusFilter === 'all' ? '#ffffff' : '#475569',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontSize: '11.5px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  {language === 'kn' ? 'ಎಲ್ಲವೂ' : 'All'}
                </button>
                <button
                  onClick={() => setStatusFilter('registered')}
                  style={{
                    background: statusFilter === 'registered' ? '#166534' : '#f1f5f9',
                    color: statusFilter === 'registered' ? '#ffffff' : '#475569',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontSize: '11.5px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  {language === 'kn' ? 'ಅಂತಿಮಗೊಂಡ' : 'Finalized / Registered'}
                </button>
                <button
                  onClick={() => setStatusFilter('draft')}
                  style={{
                    background: statusFilter === 'draft' ? '#d97706' : '#f1f5f9',
                    color: statusFilter === 'draft' ? '#ffffff' : '#475569',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontSize: '11.5px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  {language === 'kn' ? 'ಡ್ರಾಫ್ಟ್' : 'In-Progress Draft'}
                </button>
              </div>
            )}
          </div>

          {/* Desktop Table View */}
          <div className="table-responsive desktop-only-table" style={{ flex: 1 }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left', color: 'var(--color-navy)', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ padding: '8px 10px' }}>{language === 'kn' ? 'ಕಡತ ಸಂಖ್ಯೆ' : 'Reference No'}</th>
                  <th style={{ padding: '8px 10px' }}>{language === 'kn' ? 'ವಿಷಯ / ಪಕ್ಷಗಾರರು' : 'Subject / Party'}</th>
                  <th style={{ padding: '8px 10px' }}>{language === 'kn' ? 'ವರ್ಗ / ಪ್ರಕಾರ' : 'Category / Type'}</th>
                  <th style={{ padding: '8px 10px' }}>{language === 'kn' ? 'ತನಿಖಾ ಅಧಿಕಾರಿ' : 'Assigned Officer'}</th>
                  <th style={{ padding: '8px 10px' }}>{language === 'kn' ? 'ದಿನಾಂಕ' : 'Date'}</th>
                  <th style={{ padding: '8px 10px' }}>{language === 'kn' ? 'ಸ್ಥಿತಿ' : 'Status'}</th>
                  <th style={{ textAlign: 'right', padding: '8px 10px' }}>{language === 'kn' ? 'ಕ್ರಮ' : 'Action'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--color-text-secondary)' }}>
                      {searchTerm
                        ? (language === 'kn' ? 'ಯಾವುದೇ ಹೊಂದಾಣಿಕೆಯ ದಾಖಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.' : 'No matching records found for this query.')
                        : (language === 'kn' ? 'ಈ ವಿಭಾಗದಲ್ಲಿ ಯಾವುದೇ ಕಡತಗಳು ದಾಖಲಾಗಿಲ್ಲ.' : 'No records logged in this workstation category yet.')}
                    </td>
                  </tr>
                ) : (
                  filteredRecords.slice(0, 6).map((item, idx) => {
                    // Normalize fields across the active tabs
                    let refNo = '';
                    let subject = '';
                    let category = '';
                    let officer = '';
                    let dateStr = '';
                    let isDraft = false;
                    let viewAction = () => { };

                    if (activeTab === 'complaints') {
                      refNo = item.caseRefNo || item.complaintReferenceNumber;
                      subject = item.complainantName || 'Unknown Complainant';
                      category = formatIncidentNature(item.incidentNature || item.nature, language);
                      officer = item.receivingOfficer || 'Station Officer';
                      dateStr = item.dateOfComplaint ? fmtISTDate(item.dateOfComplaint) : 'N/A';
                      isDraft = isDraftCase(item);
                      viewAction = () => navigate(`/cases/${encodeURIComponent(refNo)}`);
                    } else if (activeTab === 'panchanama') {
                      refNo = item.panchanama_ref_no || `Draft #${item.crime_number || ''}`;
                      subject = item.case_ref_no || `Crime No ${item.crime_number}/${item.crime_year}`;
                      category = item.panchanama_type === 'spot_panchanama' ? (language === 'kn' ? 'ಸ್ಥಳ ಮಹಜರು' : 'Spot Inspection') : (language === 'kn' ? 'ಜಪ್ತಿ ಮಹಜರು' : 'Seizure Mahazar');
                      officer = item.io_name || 'Investigating Officer';
                      dateStr = item.inspection_date ? fmtISTDate(item.inspection_date) : 'N/A';
                      isDraft = (item.status || '').toLowerCase() !== 'finalized';
                      viewAction = () => navigate(`/panchanama-registry/${item.id}`);
                    } else if (activeTab === 'inquest') {
                      refNo = item.inquest_ref_no || `Draft #${item.crime_number || ''}`;
                      subject = item.deceased_name || (language === 'kn' ? 'ಮೃತರ ಹೆಸರು' : 'Deceased Person');
                      category = language === 'kn' ? 'ನಮೂನೆ ೧೪೫ ಮರಣೋತ್ತರ' : 'Form 145 Inquest';
                      officer = item.io_name || 'Investigating Officer';
                      dateStr = item.inspection_date || item.created_at ? fmtISTDate(item.inspection_date || item.created_at) : 'N/A';
                      isDraft = (item.status || '').toLowerCase() !== 'finalized';
                      viewAction = () => navigate(`/inquest-registry/${item.id}`);
                    } else if (activeTab === 'witness') {
                      refNo = item.witness_ref_no || `Draft #${item.crime_number || ''}`;
                      subject = item.witness_name || (language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರು' : 'Witness Person');
                      category = item.statement_category || (language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ' : 'Statement');
                      officer = item.io_name || 'Investigating Officer';
                      dateStr = item.statement_date ? fmtISTDate(item.statement_date) : 'N/A';
                      isDraft = (item.status || '').toLowerCase() !== 'finalized';
                      viewAction = () => navigate(`/witness-registry/${item.id}`);
                    } else if (activeTab === 'pending') {
                      refNo = item.refNo;
                      subject = item.party;
                      category = item.moduleTitle;
                      officer = item.officer;
                      dateStr = item.date;
                      isDraft = true;
                      viewAction = () => navigate(item.link);
                    }

                    return (
                      <tr key={item.id || refNo || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ fontWeight: '700', color: 'var(--color-navy)', padding: '9px 10px' }}>
                          <span
                            onClick={viewAction}
                            style={{ color: 'var(--color-navy)', textDecoration: 'none', cursor: 'pointer', fontFamily: 'monospace', fontSize: '12px' }}
                          >
                            {refNo}
                          </span>
                        </td>
                        <td style={{ padding: '9px 10px', color: '#1e293b', fontWeight: '500' }}>
                          {subject}
                        </td>
                        <td style={{ padding: '9px 10px' }}>
                          <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 6px', borderRadius: '4px', background: '#f1f5f9', color: '#475569' }}>
                            {category}
                          </span>
                        </td>
                        <td style={{ padding: '9px 10px', color: '#475569', fontSize: '12.5px' }}>
                          {officer}
                        </td>
                        <td style={{ padding: '9px 10px', color: 'var(--color-text-secondary)', fontSize: '12px' }}>
                          {dateStr}
                        </td>
                        <td style={{ padding: '9px 10px' }}>
                          <span className={`ksp-status-pill ${isDraft ? 'draft' : 'registered'}`}>
                            {isDraft
                              ? (language === 'kn' ? 'ಡ್ರಾಫ್ಟ್' : 'In-Progress')
                              : (language === 'kn' ? 'ದಾಖಲಾದ' : 'Registered / Sealed')}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', padding: '9px 10px' }}>
                          <button
                            onClick={viewAction}
                            className="ksp-table-btn-view"
                            style={{ padding: '4px 8px', fontSize: '12px' }}
                          >
                            <Eye size={12} />
                            <span>{isDraft ? (language === 'kn' ? 'ಮುಂದುವರಿಸಿ' : 'Continue') : (language === 'kn' ? 'ವಿವರ' : 'View')}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View (No Horizontal Scroll on Mobile) */}
          <div className="mobile-only-cards" style={{ display: 'none' }}>
            {filteredRecords.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
                {language === 'kn' ? 'ಯಾವುದೇ ದಾಖಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.' : 'No records found.'}
              </div>
            ) : (
              filteredRecords.slice(0, 6).map((item, idx) => {
                let refNo = '';
                let subject = '';
                let category = '';
                let officer = '';
                let dateStr = '';
                let isDraft = false;
                let viewAction = () => { };

                if (activeTab === 'complaints') {
                  refNo = item.caseRefNo || item.complaintReferenceNumber;
                  subject = item.complainantName || 'Complainant';
                  category = formatIncidentNature(item.incidentNature || item.nature, language);
                  officer = item.receivingOfficer || 'Officer';
                  dateStr = item.dateOfComplaint ? fmtISTDate(item.dateOfComplaint) : 'N/A';
                  isDraft = isDraftCase(item);
                  viewAction = () => navigate(`/cases/${encodeURIComponent(refNo)}`);
                } else if (activeTab === 'panchanama') {
                  refNo = item.panchanama_ref_no || `Draft #${item.crime_number || ''}`;
                  subject = item.case_ref_no || `Crime No ${item.crime_number || ''}`;
                  category = language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ' : 'Panchanama';
                  officer = item.io_name || 'IO';
                  dateStr = item.inspection_date ? fmtISTDate(item.inspection_date) : 'N/A';
                  isDraft = (item.status || '').toLowerCase() !== 'finalized';
                  viewAction = () => navigate(`/panchanama-registry/${item.id}`);
                } else if (activeTab === 'inquest') {
                  refNo = item.inquest_ref_no || `Draft #${item.crime_number || ''}`;
                  subject = item.deceased_name || 'Deceased Person';
                  category = language === 'kn' ? 'ಮರಣೋತ್ತರ ವಿಚಾರಣೆ' : 'Inquest Form 145';
                  officer = item.io_name || 'IO';
                  dateStr = item.inspection_date || item.created_at ? fmtISTDate(item.inspection_date || item.created_at) : 'N/A';
                  isDraft = (item.status || '').toLowerCase() !== 'finalized';
                  viewAction = () => navigate(`/inquest-registry/${item.id}`);
                } else if (activeTab === 'witness') {
                  refNo = item.witness_ref_no || `Draft #${item.crime_number || ''}`;
                  subject = item.witness_name || 'Witness';
                  category = item.statement_category || 'Statement';
                  officer = item.io_name || 'IO';
                  dateStr = item.statement_date ? fmtISTDate(item.statement_date) : 'N/A';
                  isDraft = (item.status || '').toLowerCase() !== 'finalized';
                  viewAction = () => navigate(`/witness-registry/${item.id}`);
                } else if (activeTab === 'pending') {
                  refNo = item.refNo;
                  subject = item.party;
                  category = item.moduleTitle;
                  officer = item.officer;
                  dateStr = item.date;
                  isDraft = true;
                  viewAction = () => navigate(item.link);
                }

                return (
                  <div key={item.id || refNo || idx} style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '0.85rem',
                    marginBottom: '0.75rem',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span
                        onClick={viewAction}
                        style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '13px', cursor: 'pointer', fontFamily: 'monospace' }}
                      >
                        {refNo}
                      </span>
                      <span className={`ksp-status-pill ${isDraft ? 'draft' : 'registered'}`}>
                        {isDraft ? (language === 'kn' ? 'ಡ್ರಾಫ್ಟ್' : 'Draft') : (language === 'kn' ? 'ಅಧಿಕೃತ' : 'Sealed')}
                      </span>
                    </div>

                    <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '13.5px', marginBottom: '4px' }}>
                      {subject}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                      <span>{category}</span>
                      <span>{dateStr}</span>
                    </div>

                    <div style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '8px' }}>
                      {language === 'kn' ? 'ಅಧಿಕಾರಿ' : 'Officer'}: {officer}
                    </div>

                    <button
                      onClick={viewAction}
                      className="ksp-table-btn-view"
                      style={{ width: '100%', minHeight: '38px', justifyContent: 'center' }}
                    >
                      <Eye size={13} />
                      <span>{isDraft ? (language === 'kn' ? 'ಡ್ರಾಫ್ಟ್ ಮುಂದುವರಿಸಿ' : 'Continue Draft') : (language === 'kn' ? 'ವಿವರ ನೋಡಿ' : 'View Full Details')}</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Registry Quick Link Footer */}
          <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
            <span>
              {language === 'kn'
                ? `ತೋರಿಸಲಾಗುತ್ತಿದೆ: ${Math.min(filteredRecords.length, 6)} / ${filteredRecords.length} ಕಡತಗಳು`
                : `Showing latest ${Math.min(filteredRecords.length, 6)} of ${filteredRecords.length} records`}
            </span>
            <button
              onClick={() => {
                if (activeTab === 'panchanama') navigate('/panchanama-registry');
                else if (activeTab === 'inquest') navigate('/inquest-registry');
                else if (activeTab === 'witness') navigate('/witness-registry');
                else navigate('/cases');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-navy)',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                padding: 0
              }}
            >
              <span>{language === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ' : 'View All in Registry'}</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* ═══ Right Column: Category Distribution & Station Operational Overview ═══ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>

          {/* 1. Crime & Incident Category Summary */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.15rem' }}>
            <h2 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>{language === 'kn' ? 'ದೂರುಗಳ ವರ್ಗೀಕರಣ ವಿವರಣೆ' : 'Complaint Category Summary'}</span>
              <PieChart size={15} style={{ color: 'var(--color-saffron)' }} />
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '12.5px' }}>
              {/* Theft */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                  <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಕಳ್ಳತನ / ಕನ್ನಗಳ್ಳತನ' : 'Theft / Burglary'}</span>
                  <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.theft || 0}</span>
                </div>
                <div className="ksp-progress-track">
                  <div className="ksp-progress-fill" style={{
                    width: `${totalCategorySum ? Math.round(((categoryCounts.theft || 0) / totalCategorySum) * 100) : 0}%`,
                    background: '#2563eb'
                  }} />
                </div>
              </div>

              {/* Road Accident */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                  <span style={{ color: '#475569' }}>{language === 'kn' ? 'ರಸ್ತೆ ಅಪಘಾತ (ಬಿಎನ್‌ಎಸ್ ೨೮೧/೧೦೬)' : 'Road Accident (BNS 281/106)'}</span>
                  <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.accident || 0}</span>
                </div>
                <div className="ksp-progress-track">
                  <div className="ksp-progress-fill" style={{
                    width: `${totalCategorySum ? Math.round(((categoryCounts.accident || 0) / totalCategorySum) * 100) : 0}%`,
                    background: '#dc2626'
                  }} />
                </div>
              </div>

              {/* Assault */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                  <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಹಲ್ಲೆ / ದೈಹಿಕ ಜಗಳ' : 'Assault / Physical Fight'}</span>
                  <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.assault || 0}</span>
                </div>
                <div className="ksp-progress-track">
                  <div className="ksp-progress-fill" style={{
                    width: `${totalCategorySum ? Math.round(((categoryCounts.assault || 0) / totalCategorySum) * 100) : 0}%`,
                    background: '#ea580c'
                  }} />
                </div>
              </div>

              {/* Fraud / Cybercrime */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                  <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಸೈಬರ್ ಅಪರಾಧ / ವಂಚನೆ' : 'Cybercrime / Fraud'}</span>
                  <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.fraud || 0}</span>
                </div>
                <div className="ksp-progress-track">
                  <div className="ksp-progress-fill" style={{
                    width: `${totalCategorySum ? Math.round(((categoryCounts.fraud || 0) / totalCategorySum) * 100) : 0}%`,
                    background: '#0d9488'
                  }} />
                </div>
              </div>

              {/* Property Dispute */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                  <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಆಸ್ತಿ ವಿವಾದ / ಹಾನಿ' : 'Property Dispute / Damage'}</span>
                  <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.property || 0}</span>
                </div>
                <div className="ksp-progress-track">
                  <div className="ksp-progress-fill" style={{
                    width: `${totalCategorySum ? Math.round(((categoryCounts.property || 0) / totalCategorySum) * 100) : 0}%`,
                    background: '#7c3aed'
                  }} />
                </div>
              </div>

              {/* Other */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                  <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಇತರ ಘಟನೆಗಳು' : 'Other Incidents'}</span>
                  <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.other || 0}</span>
                </div>
                <div className="ksp-progress-track">
                  <div className="ksp-progress-fill" style={{
                    width: `${totalCategorySum ? Math.round(((categoryCounts.other || 0) / totalCategorySum) * 100) : 0}%`,
                    background: '#64748b'
                  }} />
                </div>
              </div>
            </div>

            {/* Subtotal Status Division */}
            <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#166534', fontWeight: '600' }}>{language === 'kn' ? 'ದಾಖಲಾದ ದೂರುಗಳು' : 'Registered Complaints'}</span>
                <span style={{ fontWeight: '700', color: '#166534' }}>{totalRegisteredCount}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#b45309', fontWeight: '600' }}>{language === 'kn' ? 'ಅಪೂರ್ಣ ದೂರುಗಳು' : 'Pending Drafts'}</span>
                <span style={{ fontWeight: '700', color: '#d97706' }}>{totalDraftCount}</span>
              </div>
            </div>
          </div>

          {/* 2. Station Workstation Portfolio (Cross-Module Balance) */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.15rem' }}>
            <h2 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>{language === 'kn' ? 'ಠಾಣೆಯ ಕಡತಗಳ ಹಂಚಿಕೆ' : 'Documentation Portfolio'}</span>
              <Layers size={15} style={{ color: 'var(--color-navy)' }} />
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#166534', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#166534' }} />
                  {language === 'kn' ? 'ದೂರುಗಳು / ಎಫ್‌ಐಆರ್' : 'Complaints & FIR'}
                </span>
                <span style={{ fontWeight: '700' }}>{totalRegisteredCount}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#7c3aed', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#7c3aed' }} />
                  {language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ' : 'Panchanama'}
                </span>
                <span style={{ fontWeight: '700' }}>{panchanamaTotal}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#0d9488', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#0d9488' }} />
                  {language === 'kn' ? 'ಮರಣೋತ್ತರ ವಿಚಾರಣೆ' : 'Inquest Form 145'}
                </span>
                <span style={{ fontWeight: '700' }}>{inquestTotal}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#4f46e5', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#4f46e5' }} />
                  {language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳು' : 'Witness Statements'}
                </span>
                <span style={{ fontWeight: '700' }}>{witnessTotal}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0 0 0', fontWeight: '700', fontSize: '13px', color: 'var(--color-navy)', borderTop: '1px solid #cbd5e1', marginTop: '4px' }}>
                <span>{language === 'kn' ? 'ಒಟ್ಟು ಅಧಿಕೃತ ದಾಖಲೆಗಳು' : 'Total Official Records'}</span>
                <span>{totalStationRecords}</span>
              </div>
            </div>
          </div>

          {/* 3. Operational Workflow & Review Alerts Box */}
          <div style={{
            background: totalPendingAction > 0 ? '#fffbeb' : '#f0fdf4',
            border: `1px solid ${totalPendingAction > 0 ? '#fde68a' : '#bbf7d0'}`,
            borderRadius: '8px',
            padding: '1rem',
            fontSize: '12.5px'
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
              {totalPendingAction > 0 ? (
                <AlertTriangle size={17} style={{ color: '#d97706', flexShrink: 0, marginTop: '1px' }} />
              ) : (
                <CheckCircle2 size={17} style={{ color: '#166534', flexShrink: 0, marginTop: '1px' }} />
              )}
              <div>
                <div style={{ fontWeight: '700', color: totalPendingAction > 0 ? '#92400e' : '#166534' }}>
                  {totalPendingAction > 0
                    ? (language === 'kn' ? `ಗಮನಿಸಿ: ${totalPendingAction} ಕಡತಗಳು ಅಂತಿಮಗೊಳಿಸಲು ಬಾಕಿ ಇವೆ` : `Action Required: ${totalPendingAction} draft(s) awaiting review`)
                    : (language === 'kn' ? 'ಎಲ್ಲಾ ಠಾಣಾ ಕಡತಗಳು ಅಂತಿಮಗೊಂಡಿವೆ' : 'All Station Documentation Up-to-Date')}
                </div>
                <div style={{ color: totalPendingAction > 0 ? '#b45309' : '#15803d', fontSize: '11.5px', marginTop: '2px' }}>
                  {totalPendingAction > 0
                    ? (language === 'kn' ? 'ಅಪೂರ್ಣ ಕಡತಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು "ಕ್ರಮಕ್ಕೆ ಬಾಕಿ" ಟ್ಯಾಬ್ ಆಯ್ಕೆಮಾಡಿ.' : 'Select the "Pending Action" tab to review and finalize incomplete drafts.')
                    : (language === 'kn' ? 'ಕಾನೂನುಬದ್ಧ ಪರಿಶೀಲನೆ ಮತ್ತು ನಿಯಮಾವಳಿ ಪಾಲನೆ ಸಕ್ರಿಯವಾಗಿದೆ.' : 'Statutory procedural reviews and evidence seals are intact.')}
                </div>
              </div>
            </div>

            {totalPendingAction > 0 && (
              <button
                onClick={() => { setActiveTab('pending'); }}
                style={{
                  width: '100%',
                  marginTop: '8px',
                  background: '#d97706',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '6px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                {language === 'kn' ? 'ಬಾಕಿ ಕಡತಗಳನ್ನು ಪರಿಶೀಲಿಸಿ →' : 'Review Incomplete Filings →'}
              </button>
            )}
          </div>

          {/* 4. Station Legal Jurisdiction & Command Profile */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', fontSize: '12px' }}>
            <div style={{ fontWeight: '700', color: 'var(--color-navy)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Building size={14} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಠಾಣೆಯ ಅಧಿಕಾರ ವ್ಯಾಪ್ತಿ ವಿವರ' : 'Station Legal Jurisdiction Profile'}</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', color: '#475569' }}>
              <div><strong>{language === 'kn' ? 'ಠಾಣೆಯ ಹೆಸರು' : 'Station'}:</strong> {user?.station || stats?.station_info?.station_name || 'Police Station'}</div>
              <div><strong>{language === 'kn' ? 'ಠಾಣೆಯ ಕೋಡ್' : 'Code'}:</strong> {user?.stationCode || stats?.station_info?.station_code || 'N/A'}</div>
              <div><strong>{language === 'kn' ? 'ಜಿಲ್ಲೆ / ಉಪವಿಭಾಗ' : 'District/Sub-Div'}:</strong> {user?.district || stats?.station_info?.district || 'Karnataka State Police'} {stats?.station_info?.circle_sub_division ? `• ${stats.station_info.circle_sub_division}` : ''}</div>
              <div><strong>{language === 'kn' ? 'ನ್ಯಾಯಾಲಯ' : 'Court'}:</strong> {stats?.station_info?.court_name || 'JMFC Court'}</div>
              <div><strong>{language === 'kn' ? 'ಠಾಣಾಧಿಕಾರಿ (SHO)' : 'SHO'}:</strong> {stats?.station_info?.sho_name ? `${stats.station_info.sho_name} (${stats.station_info.sho_designation || 'Inspector'})` : (user?.name || 'Station House Officer')}</div>
              <div><strong>{language === 'kn' ? 'ಸಿಬ್ಬಂದಿ ಬಲ' : 'Personnel'}:</strong> {usersCount || stats?.total_officers || 1} {language === 'kn' ? 'ಸಕ್ರಿಯ ಅಧಿಕಾರಿಗಳು' : 'active duty officers'}</div>
            </div>
          </div>


          {/* Official Footnote */}
          <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', textAlign: 'center', paddingTop: '4px' }}>
            ✓ {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿ ಪೋರ್ಟಲ್ • ಕವಚ ಎಐ' : 'Karnataka State Police Official Workstation • Kavach AI v2.2.0'}
          </div>
        </div>

      </div>

    </div>
  );
};

export default StationDashboard;
