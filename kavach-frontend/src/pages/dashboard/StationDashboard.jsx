import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  FileText, Users, Clock, CheckCircle, Shield, FolderLock,
  ArrowRight, Mic, AlertCircle, PieChart, ShieldCheck, ChevronRight
} from 'lucide-react';
import { fmtISTDate, fmtIST } from '../../utils/istTime';
import '../../styles/variables.css';
import '../../styles/global.css';

export const StationDashboard = () => {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [cases, setCases] = useState([]);
  const [usersCount, setUsersCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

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

  // Compute Metrics
  const totalCases = cases.length;
  const todayDateStr = fmtISTDate(new Date());
  const todayCases = cases.filter(c => c.dateOfComplaint && fmtISTDate(c.dateOfComplaint) === todayDateStr).length;
  const pendingCases = cases.filter(c => !c.caseRefNo || (c.status && c.status.toLowerCase() === 'draft') || c.isDraft).length;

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
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '350px', color: 'var(--color-navy)', fontWeight: '600' }}>
        <Shield className="spin" size={24} style={{ marginRight: '10px', color: 'var(--color-saffron)' }} />
        <span>{language === 'kn' ? 'ಠಾಣಾ ಕಮಾಂಡ್ ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…' : 'Loading Station Command Intelligence…'}</span>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>
      
      {/* ── Top Station House Officer (SHO) Command Header ─────────────────────── */}
      <div style={{
        background: 'linear-gradient(135deg, #0b192c 0%, #173263 100%)',
        borderRadius: '10px',
        padding: '1.1rem 1.5rem',
        marginBottom: '1.25rem',
        color: '#ffffff',
        borderLeft: '5px solid var(--color-saffron)',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        alignItems: 'center',
        justify: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{
              background: 'var(--color-saffron)',
              color: '#0b192c',
              fontSize: '10px',
              fontWeight: '800',
              padding: '2px 7px',
              borderRadius: '4px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              {language === 'kn' ? 'ಕರ್ತವ್ಯದಲ್ಲಿದ್ದಾರೆ' : 'ACTIVE ON DUTY'}
            </span>
            <span style={{ fontSize: '11.5px', color: 'rgba(255, 255, 255, 0.7)' }}>
              • {user?.kgidNumber || user?.kgidNumber || 'KGID-OFFICER'}
            </span>
          </div>

          <h1 style={{ fontSize: '18px', fontWeight: '800', margin: '0 0 4px 0', color: '#ffffff', letterSpacing: '-0.01em' }}>
            {language === 'kn' ? `ಸ್ವಾಗತ, ${user?.nameKn || user?.name}` : `Welcome, ${user?.name}`}
          </h1>

          <p style={{ margin: 0, fontSize: '12.5px', color: 'rgba(255, 255, 255, 0.85)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>{user?.stationKn || user?.station || 'Udyambag Police Station'}</span>
            <span>•</span>
            <span>{user?.districtKn || user?.district || 'Belagavi'} {language === 'kn' ? 'ಜಿಲ್ಲೆ' : 'District'}</span>
            <span>•</span>
            <span style={{ color: 'var(--color-saffron-light)', fontWeight: '600' }}>{user?.designationKn || user?.designation || 'Sub-Inspector'}</span>
          </p>
        </div>

        {/* Primary Action Button */}
        <button
          onClick={() => navigate('/complaints')}
          style={{
            background: 'var(--color-saffron)',
            color: '#0b192c',
            border: 'none',
            borderRadius: '6px',
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 2px 8px rgba(240, 140, 50, 0.25)',
            transition: 'background-color 0.2s'
          }}
          onMouseOver={e => e.currentTarget.style.backgroundColor = '#e07d18'}
          onMouseOut={e => e.currentTarget.style.backgroundColor = 'var(--color-saffron)'}
        >
          <Mic size={16} />
          <span>{language === 'kn' ? 'ಹೊಸ ಮೌಖಿಕ ದೂರು ದಾಖಲಿಸಿ' : 'Start Voice Complaint Registration'}</span>
        </button>
      </div>

      {errorMsg && (
        <div style={{ backgroundColor: 'rgba(185, 28, 28, 0.08)', borderLeft: '4px solid var(--color-error)', color: 'var(--color-error)', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', fontSize: '13px' }}>
          {errorMsg}
        </div>
      )}

      {/* ── 3 Operational Metric Cards ───────────────────────────────────────── */}
      <div className="dashboard-stats-grid">
        
        {/* Total Registered Cases */}
        <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem', boxShadow: 'var(--box-shadow-subtle)', minHeight: '96px', boxSizing: 'border-box' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '10px', background: 'rgba(11, 25, 44, 0.06)', color: 'var(--color-navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <FolderLock size={24} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>
              {language === 'kn' ? 'ಒಟ್ಟು ನೋಂದಾಯಿತ ದೂರುಗಳು' : 'Total Registered Complaints'}
            </div>
            <div style={{ fontSize: '26px', fontWeight: '800', color: 'var(--color-navy)', lineHeight: 1.1 }}>{totalCases}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-success)', fontWeight: '600', marginTop: '4px' }}>✓ {language === 'kn' ? 'ಖಾಯಂ ನೋಂದಣಿ' : 'Permanent Station Registry'}</div>
          </div>
        </div>

        {/* Today's Complaints */}
        <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem', boxShadow: 'var(--box-shadow-subtle)', minHeight: '96px', boxSizing: 'border-box' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '10px', background: 'rgba(240, 140, 50, 0.08)', color: 'var(--color-saffron)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Clock size={24} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>
              {language === 'kn' ? 'ಇಂದಿನ ದೂರುಗಳು' : "Today's Complaints"}
            </div>
            <div style={{ fontSize: '26px', fontWeight: '800', color: 'var(--color-navy)', lineHeight: 1.1 }}>{todayCases}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>{language === 'kn' ? 'ಕಳೆದ 24 ಗಂಟೆಗಳಲ್ಲಿ' : 'Logged in last 24 hours'}</div>
          </div>
        </div>

        {/* Station Personnel */}
        <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem', boxShadow: 'var(--box-shadow-subtle)', minHeight: '96px', boxSizing: 'border-box' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '10px', background: 'rgba(22, 101, 52, 0.08)', color: 'var(--color-success)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Users size={24} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>
              {language === 'kn' ? 'ಠಾಣೆಯ ಸಿಬ್ಬಂದಿ' : 'Station Personnel'}
            </div>
            <div style={{ fontSize: '26px', fontWeight: '800', color: 'var(--color-navy)', lineHeight: 1.1 }}>{usersCount}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-success)', fontWeight: '600', marginTop: '4px' }}>✓ {language === 'kn' ? 'ಸಕ್ರಿಯ ಅಧಿಕಾರಿಗಳು' : 'Active Duty Officers'}</div>
          </div>
        </div>

      </div>

      {/* ── Full-Width Operational Grid (Left Table 64% / Right Summary 36%) ────── */}
      <div className="dashboard-main-grid">
        
        {/* Module A: Recent Station Complaints Registry */}
        <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ShieldCheck size={22} style={{ color: 'var(--color-navy)' }} />
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                  {language === 'kn' ? 'ಇತ್ತೀಚೆಗೆ ದಾಖಲಾದ ದೂರುಗಳ ನೋಂದಣಿ ಪಟ್ಟಿ' : 'Recent Station Complaints Registry'}
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                  {language === 'kn' ? 'ಠಾಣೆಯ ಕೊನೆಯ 7 ಸಕ್ರಿಯ ದಾಖಲೆಗಳು' : 'Real-time log of indexed complaints'}
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/cases')}
              style={{
                background: 'none',
                border: '1px solid var(--color-border)',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '600',
                color: 'var(--color-navy)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <span>{language === 'kn' ? 'ಎಲ್ಲಾ ನೋಂದಣಿ ಪಟ್ಟಿ ನೋಡಿ' : 'View Full Registry'}</span>
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Desktop Table View */}
          <div className="table-responsive desktop-only-table" style={{ maxHeight: '440px', overflowY: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left', color: 'var(--color-navy)' }}>
                  <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', width: '22%' }}>{language === 'kn' ? 'ಪ್ರಕರಣ ಸಂಖ್ಯೆ' : 'Ref No'}</th>
                  <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', width: '20%' }}>{language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು' : 'Complainant'}</th>
                  <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', width: '16%' }}>{language === 'kn' ? 'ಘಟನೆಯ ಸ್ವರೂಪ' : 'Nature'}</th>
                  <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', width: '22%' }}>{language === 'kn' ? 'ಸ್ವೀಕರಿಸಿದ ಅಧಿಕಾರಿ' : 'Receiving Officer'}</th>
                  <th style={{ padding: '10px 12px', whiteSpace: 'nowrap', width: '12%' }}>{language === 'kn' ? 'ದಿನಾಂಕ & ಸಮಯ' : 'Date & Time'}</th>
                  <th style={{ textAlign: 'right', padding: '10px 12px', width: '8%' }}>{language === 'kn' ? 'ಕ್ರಮ' : 'Action'}</th>
                </tr>
              </thead>
              <tbody>
                {cases.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--color-text-secondary)' }}>
                      {language === 'kn' ? 'ಯಾವುದೇ ದೂರುಗಳು ದಾಖಲಾಗಿಲ್ಲ.' : 'No complaints recorded at this police station yet.'}
                    </td>
                  </tr>
                ) : (
                  cases.slice(0, 7).map((c) => {
                    const natureStr = (c.incidentNature || 'Other').toUpperCase();
                    let natureBadgeClass = 'badge-primary';
                    if (natureStr.includes('THEFT')) natureBadgeClass = 'badge-warning';
                    else if (natureStr.includes('ASSAULT')) natureBadgeClass = 'badge-danger';
                    else if (natureStr.includes('CYBER') || natureStr.includes('FRAUD')) natureBadgeClass = 'badge-info';

                    return (
                      <tr key={c.caseRefNo || Math.random()} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '12.5px', padding: '10px 12px', whiteSpace: 'nowrap' }}>
                          {c.caseRefNo}
                        </td>
                        <td style={{ fontWeight: '600', color: 'var(--color-navy)', padding: '10px 12px', whiteSpace: 'nowrap' }}>
                          {c.complainantName}
                        </td>
                        <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                          <span className={`badge ${natureBadgeClass}`} style={{ fontSize: '10.5px', padding: '3px 8px', borderRadius: '4px' }}>
                            {c.incidentNature}
                          </span>
                        </td>
                        <td style={{ fontSize: '12px', padding: '10px 12px', whiteSpace: 'nowrap' }}>
                          {c.receivingOfficer || 'On-Duty Officer'}
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--color-text-secondary)', padding: '10px 12px', whiteSpace: 'nowrap' }}>
                          {c.dateOfComplaint ? fmtISTDate(c.dateOfComplaint) : 'N/A'}
                        </td>
                        <td style={{ textAlign: 'right', padding: '10px 12px' }}>
                          <button
                            onClick={() => navigate('/cases')}
                            style={{
                              background: 'rgba(11, 25, 44, 0.05)',
                              border: '1px solid var(--color-border)',
                              borderRadius: '5px',
                              padding: '4px 10px',
                              fontSize: '11px',
                              fontWeight: '600',
                              color: 'var(--color-navy)',
                              cursor: 'pointer'
                            }}
                          >
                            {language === 'kn' ? 'ನೋಡಿ' : 'View'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="mobile-only-cards">
            {cases.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
                {language === 'kn' ? 'ಯಾವುದೇ ದೂರುಗಳು ದಾಖಲಾಗಿಲ್ಲ.' : 'No complaints recorded at this police station yet.'}
              </div>
            ) : (
              cases.slice(0, 7).map((c) => {
                const natureStr = (c.incidentNature || 'Other').toUpperCase();
                let natureBadgeClass = 'badge-primary';
                if (natureStr.includes('THEFT')) natureBadgeClass = 'badge-warning';
                else if (natureStr.includes('ASSAULT')) natureBadgeClass = 'badge-danger';
                else if (natureStr.includes('CYBER') || natureStr.includes('FRAUD')) natureBadgeClass = 'badge-info';

                return (
                  <div key={c.caseRefNo || Math.random()} style={{
                    background: '#ffffff',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    padding: '0.85rem',
                    marginBottom: '0.75rem',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ fontWeight: '800', color: 'var(--color-navy)', fontSize: '12.5px' }}>{c.caseRefNo}</span>
                      <span className={`badge ${natureBadgeClass}`} style={{ fontSize: '9.5px', padding: '2px 6px', borderRadius: '4px' }}>
                        {c.incidentNature}
                      </span>
                    </div>
                    <div style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '13.5px', marginBottom: '4px' }}>
                      👤 {c.complainantName}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
                      <span>👮 {c.receivingOfficer || 'On-Duty Officer'}</span>
                      <span>📅 {c.dateOfComplaint ? fmtISTDate(c.dateOfComplaint) : 'N/A'}</span>
                    </div>
                    <button
                      onClick={() => navigate('/cases')}
                      style={{
                        width: '100%',
                        background: 'rgba(11, 25, 44, 0.05)',
                        border: '1px solid var(--color-border)',
                        borderRadius: '5px',
                        padding: '6px',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        color: 'var(--color-navy)',
                        cursor: 'pointer'
                      }}
                    >
                      {language === 'kn' ? 'ನೋಡಿ' : 'View Full Complaint'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Module B: Today's Complaint Summary & Audit Status */}
        <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem', boxShadow: 'var(--box-shadow-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <FileText size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? 'ಇಂದಿನ ದೂರುಗಳ ವಿವರಣೆ' : "Today's Complaint Summary"}
              </h3>
            </div>

            {/* Clean Official Records Table */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '13px', color: 'var(--color-navy)' }}>
                <span>{language === 'kn' ? 'ಕಳ್ಳತನ' : 'Theft'}</span>
                <span style={{ fontWeight: '700' }}>{categoryCounts.theft}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '13px', color: 'var(--color-navy)' }}>
                <span>{language === 'kn' ? 'ಹಲ್ಲೆ' : 'Assault'}</span>
                <span style={{ fontWeight: '700' }}>{categoryCounts.assault}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '13px', color: 'var(--color-navy)' }}>
                <span>{language === 'kn' ? 'ಆಸ್ತಿ' : 'Property'}</span>
                <span style={{ fontWeight: '700' }}>{categoryCounts.property}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '13px', color: 'var(--color-navy)' }}>
                <span>{language === 'kn' ? 'ವಂಚನೆ' : 'Fraud'}</span>
                <span style={{ fontWeight: '700' }}>{categoryCounts.fraud}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #e2e8f0', fontSize: '13px', color: 'var(--color-navy)' }}>
                <span>{language === 'kn' ? 'ಇತರ' : 'Other'}</span>
                <span style={{ fontWeight: '700' }}>{categoryCounts.other}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 4px 0', fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                <span>{language === 'kn' ? 'ಒಟ್ಟು ದೂರುಗಳು' : 'Total Complaints'}</span>
                <span style={{ color: 'var(--color-navy)' }}>{totalCases}</span>
              </div>
            </div>
          </div>

          {/* Compact Audit Status Card */}
          <div style={{
            background: '#f8fafc',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            padding: '0.65rem 0.85rem',
            marginTop: '1rem',
            fontSize: '12px',
            color: 'var(--color-text-secondary)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
              <span style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '12px' }}>
                {language === 'kn' ? 'ಆಡಿಟ್ ಸ್ಥಿತಿ' : 'Audit Status'}
              </span>
              <span style={{ color: '#15803d', fontWeight: '700', fontSize: '12px' }}>
                ✓ {language === 'kn' ? 'ಸಕ್ರಿಯ' : 'Active'}
              </span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', lineHeight: '1.3' }}>
              {language === 'kn'
                ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ನಿಯಮಾವಳಿಗಳ ಅಡಿಯಲ್ಲಿ ದಾಖಲೆಗಳು ಸುರಕ್ಷಿತವಾಗಿವೆ.'
                : 'Records securely logged under Karnataka State Police regulations.'}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};

export default StationDashboard;
