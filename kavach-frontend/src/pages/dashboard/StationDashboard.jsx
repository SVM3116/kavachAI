import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  FileText, Users, Clock, Shield, FolderLock,
  ArrowRight, Mic, AlertCircle, PieChart, ShieldCheck, ChevronRight,
  PlusCircle, BookOpen, Layers, Activity, Calendar, Eye
} from 'lucide-react';
import { fmtISTDate, fmtIST } from '../../utils/istTime';
import { formatIncidentNature } from '../../utils/metaService';
import '../../styles/variables.css';
import '../../styles/global.css';
import '../../styles/dashboard.css';

export const StationDashboard = () => {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const handleViewCase = (c) => {
    const ref = c?.caseRefNo || c?.complaintReferenceNumber || c?.case_reference_number;
    if (ref) {
      navigate(`/cases/${encodeURIComponent(ref)}`);
    } else {
      navigate('/cases');
    }
  };

  const [loading, setLoading] = useState(true);
  const [cases, setCases] = useState([]);
  const [usersCount, setUsersCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());

  // Live IST Clock update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('kavach_token');

        // Fetch cases
        const casesRes = await axios.get(`${API_BASE_URL}/api/cases`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (casesRes.data && casesRes.data.status === 'success') {
          setCases(casesRes.data.cases);
        }

        // Fetch users count from DB
        const usersRes = await axios.get(`${API_BASE_URL}/api/users`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (usersRes.data && usersRes.data.status === 'success') {
          setUsersCount(usersRes.data.users.length);
        }
      } catch (err) {
        console.error("Error loading dashboard data:", err);
        setErrorMsg(language === 'kn' ? 'ಡೇಟಾ ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to load dashboard statistics.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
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

  // Compute Metrics
  const registeredCases = cases.filter(c => !isDraftCase(c));
  const draftCases = cases.filter(c => isDraftCase(c));

  const totalRegisteredCount = registeredCases.length;
  const totalDraftCount = draftCases.length;
  const totalCases = cases.length;

  const todayDateStr = fmtISTDate(new Date());
  const todayCases = cases.filter(c => c.dateOfComplaint && fmtISTDate(c.dateOfComplaint) === todayDateStr).length;

  // Compute Category Breakdown
  const categoryCounts = cases.reduce((acc, c) => {
    const nat = (c.incidentNature || 'Other').toUpperCase();
    if (nat.includes('THEFT') || nat.includes('BURGLARY')) acc.theft = (acc.theft || 0) + 1;
    else if (nat.includes('ASSAULT') || nat.includes('FIGHT')) acc.assault = (acc.assault || 0) + 1;
    else if (nat.includes('CYBER') || nat.includes('FRAUD') || nat.includes('CHEATING')) acc.fraud = (acc.fraud || 0) + 1;
    else if (nat.includes('PROPERTY') || nat.includes('HARASSMENT') || nat.includes('DOMESTIC')) acc.property = (acc.property || 0) + 1;
    else acc.other = (acc.other || 0) + 1;
    return acc;
  }, { theft: 0, assault: 0, fraud: 0, property: 0, other: 0 });

  if (loading) {
    return (
      <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--color-navy)', fontSize: '14px', fontWeight: '600' }}>
        {language === 'kn' ? 'ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…' : 'Loading station dashboard…'}
      </div>
    );
  }

  return (
    <div style={{ width: '100%', boxSizing: 'border-box' }}>
      
      {/* ── Option 1: Solid KSP Navy Header Card ────────────────────────── */}
      <div style={{
        background: 'var(--color-navy)',
        borderRadius: '8px',
        padding: '1.25rem 1.5rem',
        marginBottom: '1.25rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem',
        color: '#ffffff',
        boxShadow: '0 2px 8px rgba(13, 33, 55, 0.12)'
      }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 4px 0', color: '#ffffff' }}>
            {language === 'kn' ? `ಸ್ವಾಗತ, ${user?.nameKn || user?.name || 'ಅಧಿಕಾರಿ'}` : `Welcome back, ${user?.name || 'Officer'}`}
          </h1>
          <div style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.85)' }}>
            <span>{language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ನಿಯಂತ್ರಣ ಕೊಠಡಿ' : 'Karnataka State Police Station Control Workstation'}</span>
          </div>
        </div>

        <button
          onClick={() => navigate('/complaints')}
          style={{
            background: 'var(--color-saffron)',
            color: '#0D2137',
            border: 'none',
            borderRadius: '6px',
            padding: '0.65rem 1.15rem',
            fontSize: '13px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 2px 6px rgba(212, 134, 11, 0.25)',
            transition: 'background 0.2s ease'
          }}
          onMouseOver={e => e.currentTarget.style.background = 'var(--color-saffron-light)'}
          onMouseOut={e => e.currentTarget.style.background = 'var(--color-saffron)'}
        >
          <Mic size={16} />
          <span>{language === 'kn' ? 'ಹೊಸ ಮೌಖಿಕ ದೂರು' : 'Register Voice Complaint'}</span>
        </button>
      </div>

      {errorMsg && (
        <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1.25rem', fontSize: '13px' }}>
          {errorMsg}
        </div>
      )}

      {/* ── 4 Executive Stat Cards Grid (100% Mobile & Multi-Device Responsive) ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1.15rem',
        marginBottom: '1.5rem'
      }}>
        {/* Card 1: Registered Complaints */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #166534', borderRadius: '8px', padding: '1.2rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {language === 'kn' ? 'ದಾಖಲಾದ ದೂರುಗಳು' : 'Registered Complaints'}
          </div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--color-navy)', marginTop: '4px' }}>
            {totalRegisteredCount}
          </div>
          <div style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '600', marginTop: '4px' }}>
            {language === 'kn' ? 'ಅಧಿಕೃತ ದೂರು ದಾಖಲೆಗಳು' : 'Official Complaint Records'}
          </div>
        </div>

        {/* Card 2: Pending Draft Complaints */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #d97706', borderRadius: '8px', padding: '1.2rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#d97706', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {language === 'kn' ? 'ಅಪೂರ್ಣ ದೂರುಗಳು' : 'Pending Drafts'}
          </div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: '#d97706', marginTop: '4px' }}>
            {totalDraftCount}
          </div>
          <div style={{ fontSize: '11.5px', color: '#b45309', fontWeight: '600', marginTop: '4px' }}>
            {language === 'kn' ? 'ಸತ್ಯಾಪನೆಗೆ ಕಾಯುತ್ತಿರುವ' : 'In-Progress Filings'}
          </div>
        </div>

        {/* Card 3: Today's Complaints */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid var(--color-navy)', borderRadius: '8px', padding: '1.2rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {language === 'kn' ? 'ಇಂದಿನ ದೂರುಗಳು' : "Today's Complaints"}
          </div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--color-navy)', marginTop: '4px' }}>
            {todayCases}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
            {language === 'kn' ? 'ಕಳೆದ 24 ಗಂಟೆಗಳಲ್ಲಿ' : 'Logged in last 24 hours'}
          </div>
        </div>

        {/* Card 4: Station Personnel */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderLeft: '4px solid #2563eb', borderRadius: '8px', padding: '1.2rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {language === 'kn' ? 'ಠಾಣೆಯ ಸಿಬ್ಬಂದಿ' : 'Station Personnel'}
          </div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--color-navy)', marginTop: '4px' }}>
            {usersCount}
          </div>
          <div style={{ fontSize: '11.5px', color: '#1e40af', fontWeight: '600', marginTop: '4px' }}>
            {language === 'kn' ? 'ಸಕ್ರಿಯ ಸಿಬ್ಬಂದಿ' : 'Active duty staff'}
          </div>
        </div>
      </div>

      {/* ── Main Dashboard Split (Table Left / Summary Right) ───────────── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
        gap: '1.25rem'
      }} className="station-dashboard-grid">

        {/* Left Column: Recent Complaints Table */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #e2e8f0' }}>
            <h2 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? 'ಇತ್ತೀಚಿನ ದೂರುಗಳ ಪಟ್ಟಿ' : 'Recent Complaints'}
            </h2>
            <button
              onClick={() => navigate('/cases')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-navy)',
                fontSize: '12.5px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                padding: 0
              }}
            >
              <span>{language === 'kn' ? 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ' : 'View All'}</span>
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Desktop Table View */}
          <div className="table-responsive desktop-only-table">
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left', color: 'var(--color-navy)' }}>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಪ್ರಕರಣ ಸಂಖ್ಯೆ' : 'Ref No'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು' : 'Complainant'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಸ್ವರೂಪ' : 'Nature'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಅಧಿಕಾರಿ' : 'Officer'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ದಿನಾಂಕ' : 'Date'}</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px' }}>{language === 'kn' ? 'ಕ್ರಮ' : 'Action'}</th>
                </tr>
              </thead>
              <tbody>
                {cases.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-secondary)' }}>
                      {language === 'kn' ? 'ಯಾವುದೇ ದೂರುಗಳು ದಾಖಲಾಗಿಲ್ಲ.' : 'No complaints recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  cases.slice(0, 6).map((c) => (
                    <tr key={c.caseRefNo || c.complaintReferenceNumber || Math.random()} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ fontWeight: '700', color: 'var(--color-navy)', padding: '10px 12px' }}>
                        <a
                          href={`/cases/${encodeURIComponent(c.caseRefNo || c.complaintReferenceNumber)}`}
                          onClick={(e) => { e.preventDefault(); handleViewCase(c); }}
                          style={{ color: 'var(--color-navy)', textDecoration: 'none', cursor: 'pointer' }}
                        >
                          {c.caseRefNo || c.complaintReferenceNumber}
                        </a>
                      </td>
                      <td style={{ padding: '10px 12px', color: '#1e293b' }}>
                        {c.complainantName}
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 6px', borderRadius: '4px', background: '#f1f5f9', color: '#475569' }}>
                          {formatIncidentNature(c.incidentNature, language)}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', color: '#475569' }}>
                        {c.receivingOfficer || 'On-Duty Officer'}
                      </td>
                      <td style={{ padding: '10px 12px', color: 'var(--color-text-secondary)', fontSize: '12px' }}>
                        {c.dateOfComplaint ? fmtISTDate(c.dateOfComplaint) : 'N/A'}
                      </td>
                      <td style={{ textAlign: 'right', padding: '10px 12px' }}>
                        <button
                          onClick={() => handleViewCase(c)}
                          className="ksp-table-btn-view"
                        >
                          <Eye size={12} />
                          <span>{language === 'kn' ? 'ನೋಡಿ' : 'View'}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="mobile-only-cards">
            {cases.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
                {language === 'kn' ? 'ಯಾವುದೇ ದೂರುಗಳು ದಾಖಲಾಗಿಲ್ಲ.' : 'No complaints recorded yet.'}
              </div>
            ) : (
              cases.slice(0, 6).map((c) => (
                <div key={c.caseRefNo || c.complaintReferenceNumber || Math.random()} style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  padding: '0.85rem',
                  marginBottom: '0.75rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span
                      onClick={() => handleViewCase(c)}
                      style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '12.5px', cursor: 'pointer' }}
                    >
                      {c.caseRefNo || c.complaintReferenceNumber}
                    </span>
                    <span style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', background: '#f1f5f9', color: '#475569' }}>
                      {formatIncidentNature(c.incidentNature, language)}
                    </span>
                  </div>
                  <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '13px', marginBottom: '4px' }}>
                    {c.complainantName}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Officer: {c.receivingOfficer || 'On-Duty'}</span>
                    <span>{c.dateOfComplaint ? fmtISTDate(c.dateOfComplaint) : 'N/A'}</span>
                  </div>
                  <button
                    onClick={() => handleViewCase(c)}
                    className="ksp-table-btn-view"
                    style={{ width: '100%', marginTop: '4px' }}
                  >
                    <Eye size={12} />
                    <span>{language === 'kn' ? 'ವಿವರ ನೋಡಿ' : 'View Details'}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Complaint Summary */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 1rem 0', paddingBottom: '0.75rem', borderBottom: '1px solid #e2e8f0' }}>
              {language === 'kn' ? 'ವರ್ಗೀಕರಣ ವಿವರಣೆ' : 'Category Summary'}
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಕಳ್ಳತನ' : 'Theft'}</span>
                <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.theft}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಹಲ್ಲೆ' : 'Assault'}</span>
                <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.assault}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಆಸ್ತಿ' : 'Property'}</span>
                <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.property}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569' }}>{language === 'kn' ? 'ವಂಚನೆ' : 'Fraud / Cyber'}</span>
                <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.fraud}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569' }}>{language === 'kn' ? 'ಇತರ' : 'Other'}</span>
                <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{categoryCounts.other}</span>
              </div>

              {/* Status Breakdown Section */}
              <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '2px dashed #e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                  <span style={{ color: '#166534', fontWeight: '600' }}>{language === 'kn' ? 'ದಾಖಲಾದ ದೂರುಗಳು' : 'Registered Complaints'}</span>
                  <span style={{ fontWeight: '700', color: '#166534' }}>{totalRegisteredCount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                  <span style={{ color: '#b45309', fontWeight: '600' }}>{language === 'kn' ? 'ಅಪೂರ್ಣ ದೂರುಗಳು' : 'Pending Drafts'}</span>
                  <span style={{ fontWeight: '700', color: '#d97706' }}>{totalDraftCount}</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0 0 0', fontWeight: '700', fontSize: '13.5px', color: 'var(--color-navy)', borderTop: '1px solid #cbd5e1', marginTop: '4px' }}>
                <span>{language === 'kn' ? 'ಒಟ್ಟು ಪ್ರಕರಣಗಳು' : 'Total Station Records'}</span>
                <span>{totalCases}</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '1.5rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0', fontSize: '11.5px', color: 'var(--color-text-secondary)', textAlign: 'center' }}>
            ✓ {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿ ಪೋರ್ಟಲ್' : 'Karnataka State Police Official Workstation'}
          </div>
        </div>

      </div>

    </div>
  );
};

export default StationDashboard;
