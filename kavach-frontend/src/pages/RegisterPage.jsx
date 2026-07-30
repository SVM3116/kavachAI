import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { UserPlus, Trash2, AlertTriangle, Edit2, Shield, CheckCircle, Users } from 'lucide-react';
import { fetchMetaLookup, FALLBACK_POLICE_RANKS } from '../utils/metaService';
import { CustomSelect } from '../components/common/CustomSelect';
import { PoliceModal } from '../components/common/PoliceModal';

import '../styles/variables.css';
import '../styles/global.css';

export const POLICE_RANKS = FALLBACK_POLICE_RANKS;

export const RegisterPage = () => {
  const { user } = useAuth();
  const { language } = useLanguage();

  const [activeTab, setActiveTab] = useState('directory'); // 'directory' or 'register'
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [policeRanksList, setPoliceRanksList] = useState(FALLBACK_POLICE_RANKS);

  useEffect(() => {
    fetchMetaLookup().then(meta => {
      if (meta.policeRanks) setPoliceRanksList(meta.policeRanks);
    });
  }, []);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Edit Officer Modal State
  const [editOfficer, setEditOfficer] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    designation: 'Constable',
    email: '',
    mobileNumber: '',
    password: ''
  });

  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    kgidNumber: '',
    mobileNumber: '',
    designation: 'Constable',
    password: '',
    confirmPassword: ''
  });

  const fetchOfficers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('kavach_token');
      const response = await axios.get(`${API_BASE_URL}/api/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data && response.data.status === 'success') {
        setOfficers(response.data.users || []);
      }
    } catch (err) {
      console.error("Error loading officers list:", err);
      setErrorMsg(language === 'kn' ? 'ಅಧಿಕಾರಿಗಳ ಪಟ್ಟಿ ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to load officers list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOfficers();
  }, []);

  const openEditModal = (o) => {
    setEditOfficer(o);
    setEditForm({
      fullName: o.name || '',
      designation: o.designation || 'Constable',
      email: o.email || '',
      mobileNumber: o.mobileNumber || '',
      password: ''
    });
  };

  const handleUpdateOfficerSubmit = async (e) => {
    e.preventDefault();
    if (!editOfficer) return;

    try {
      const token = localStorage.getItem('kavach_token');
      const response = await axios.put(`${API_BASE_URL}/api/users/${editOfficer.kgidNumber}`, {
        fullName: editForm.fullName,
        designation: editForm.designation,
        email: editForm.email,
        mobileNumber: editForm.mobileNumber,
        password: editForm.password || undefined
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        setSuccessMsg(language === 'kn' ? 'ಅಧಿಕಾರಿಯ ವಿವರಗಳನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ.' : `Officer ${editForm.fullName} updated successfully.`);
        setEditOfficer(null);
        setTimeout(() => setSuccessMsg(''), 3000);
        await fetchOfficers();
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update officer details.');
    }
  };


  const [deleteUserConfig, setDeleteUserConfig] = useState({ isOpen: false, kgidNumber: '', officerName: '' });
  const [alertConfig, setAlertConfig] = useState({ isOpen: false, title: '', message: '', variant: 'info' });

  const handleDeleteUser = (kgidNumber, officerName) => {
    setDeleteUserConfig({ isOpen: true, kgidNumber, officerName });
  };

  const confirmDeleteUser = async () => {
    const { kgidNumber, officerName } = deleteUserConfig;
    if (!kgidNumber) return;

    try {
      const token = localStorage.getItem('kavach_token');
      const response = await axios.delete(`${API_BASE_URL}/api/users/${kgidNumber}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        fetchOfficers();
        setDeleteUserConfig({ isOpen: false, kgidNumber: '', officerName: '' });
        setAlertConfig({
          isOpen: true,
          title: {
            en: 'Officer Account Deleted Successfully',
            kn: 'ಅಧಿಕಾರಿ ಖಾತೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ'
          },
          message: {
            en: `Personnel account for ${officerName || kgidNumber} (${kgidNumber}) has been permanently removed from station records and system credentials revoked.`,
            kn: `ಅಧಿಕಾರಿ ${officerName || kgidNumber} (${kgidNumber}) ಅವರ ಸಿಬ್ಬಂದಿ ಖಾತೆಯನ್ನು ಠಾಣೆ ದಾಖಲೆಗಳಿಂದ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.`
          },
          variant: 'success'
        });
      } else {
        setDeleteUserConfig({ isOpen: false, kgidNumber: '', officerName: '' });
      }
    } catch (err) {
      setDeleteUserConfig({ isOpen: false, kgidNumber: '', officerName: '' });
      setAlertConfig({
        isOpen: true,
        title: {
          en: 'Deletion Failed',
          kn: 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ'
        },
        message: {
          en: err.response?.data?.detail || 'Failed to delete user account.',
          kn: err.response?.data?.detail || 'ಖಾತೆ ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.'
        },
        variant: 'danger'
      });
    }
  };

  const handleCreateOfficer = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (formData.password !== formData.confirmPassword) {
      setErrorMsg(language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.' : 'Passwords do not match.');
      return;
    }

    try {
      const token = localStorage.getItem('kavach_token');
      const response = await axios.post(`${API_BASE_URL}/api/auth/register`, {
        fullName: formData.fullName,
        kgidNumber: formData.kgidNumber || formData.kgidNumber,
        kgidNumber: formData.kgidNumber || formData.kgidNumber,
        designation: formData.designation,
        email: formData.email,
        mobileNumber: formData.mobileNumber,
        password: formData.password
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        const createdOfficerName = formData.fullName;
        const createdRank = formData.designation;
        const createdKgid = formData.kgidNumber;

        setFormData({
          fullName: '',
          email: '',
          kgidNumber: '',
          mobileNumber: '',
          designation: 'Constable',
          password: '',
          confirmPassword: ''
        });
        setActiveTab('directory');
        await fetchOfficers();

        setAlertConfig({
          isOpen: true,
          title: {
            en: 'Officer Account Registered Successfully',
            kn: 'ಅಧಿಕಾರಿ ಖಾತೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲಾಗಿದೆ'
          },
          message: {
            en: `Personnel account for Officer ${createdOfficerName} (${createdRank} | ${createdKgid}) has been provisioned.\n\nIMPORTANT DIRECTIVE: Please instruct Officer ${createdOfficerName} that during their first-time login, they MUST perform Email OTP & Mobile OTP verification to validate their credentials before workstation access is unlocked.`,
            kn: `ಅಧಿಕಾರಿ ${createdOfficerName} (${createdRank} | ${createdKgid}) ಅವರ ನೂತನ ಸಿಬ್ಬಂದಿ ಖಾತೆಯನ್ನು ಸೃಷ್ಟಿಸಲಾಗಿದೆ.\n\nಕಡ್ಡಾಯ ಸೂಚನೆ: ಹೊಸದಾಗಿ ನೋಂದಾಯಿಸಲಾದ ಅಧಿಕಾರಿಗೆ ತಿಳಿಸಿ: ಅವರು ಮೊದಲ ಬಾರಿಗೆ ಲಾಗಿನ್ ಮಾಡುವಾಗ, ಠಾಣೆಯ ಕಾರ್ಯಸ್ಥಳವನ್ನು ಪ್ರವೇಶಿಸುವ ಮೊದಲು ತಮ್ಮ ಇಮೇಲ್ ಮತ್ತು ಮೊಬೈಲ್ OTP ಪರಿಶೀಲನೆಯನ್ನು ಕಡ್ಡಾಯವಾಗಿ ಪೂರ್ಣಗೊಳಿಸಬೇಕು.`
          },
          variant: 'success'
        });
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Registration failed.');
    }
  };

  return (
    <div style={{ width: '100%', maxWidth: '100%', textAlign: 'left', padding: '0.5rem 0' }}>
      
      <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '1rem' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '22px', fontWeight: '700', color: 'var(--color-navy)' }}>
          <Shield size={26} style={{ color: 'var(--color-saffron)' }} />
          <span>{language === 'kn' ? 'ಠಾಣಾ ಸಿಬ್ಬಂದಿ ಮತ್ತು ಖಾತೆ ನಿರ್ವಹಣೆ' : 'Station Personnel Account Governance'}</span>
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', marginTop: '4px' }}>
          {language === 'kn' 
            ? `${user?.stationKn || user?.station || 'ಪೊಲೀಸ್ ಠಾಣೆಯ'} ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್‌ಗಳು ಮತ್ತು ಖಾತೆಗಳನ್ನು ನಿರ್ವಹಿಸಿ.` 
            : `Manage personnel accounts and subordinate logins for ${user?.station || 'your police station'}.`}
        </p>
      </div>

      {successMsg && (
        <div style={{ backgroundColor: 'rgba(26, 122, 74, 0.08)', borderLeft: '4px solid var(--color-success)', color: 'var(--color-success)', padding: '1rem', borderRadius: 'var(--border-radius)', marginBottom: '1.5rem', fontSize: '14px', fontWeight: '600' }}>
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div style={{ backgroundColor: 'rgba(185, 28, 28, 0.08)', borderLeft: '4px solid var(--color-error)', color: 'var(--color-error)', padding: '1rem', borderRadius: 'var(--border-radius)', marginBottom: '1.5rem', fontSize: '14px', fontWeight: '600' }}>
          {errorMsg}
        </div>
      )}

      {/* Header Tabs */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }} className="mobile-action-dock">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`btn ${activeTab === 'directory' ? 'btn-primary' : 'btn-outline'}`}
          style={{ padding: '0.6rem 1.5rem', fontWeight: '600', flex: '1', minWidth: '180px', justifyContent: 'center' }}
        >
          <Users size={16} style={{ marginRight: '6px' }} />
          {language === 'kn' ? 'ಠಾಣಾ ಸಿಬ್ಬಂದಿಗಳ ಪಟ್ಟಿ' : 'Station Personnel Directory'} ({officers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('register')}
          className={`btn ${activeTab === 'register' ? 'btn-primary' : 'btn-outline'}`}
          style={{ padding: '0.6rem 1.5rem', fontWeight: '600', flex: '1', minWidth: '180px', justifyContent: 'center' }}
        >
          <UserPlus size={16} style={{ marginRight: '6px' }} />
          {language === 'kn' ? '+ ಹೊಸ ಠಾಣಾ ಅಧಿಕಾರಿಯನ್ನು ಸೇರಿಸಿ' : '+ Register New Officer'}
        </button>
      </div>

      {activeTab === 'directory' ? (
        <div className="dashboard-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? 'ನೋಂದಾಯಿತ ಠಾಣಾ ಸಿಬ್ಬಂದಿಗಳು' : 'Registered Station Officers'}
            </h3>
            <span className="badge" style={{ backgroundColor: 'var(--color-navy)', color: 'white', padding: '4px 10px', fontSize: '12px' }}>
              {officers.length} Active Accounts
            </span>
          </div>

          {/* Desktop Table View */}
          <div className="table-responsive desktop-only-table">
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', textAlign: 'left', color: 'var(--color-navy)' }}>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಹೆಸರು' : 'Officer Name'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಕೆ.ಜಿ.ಐ.ಡಿ ಸಂಖ್ಯೆ' : 'KGID / Police ID'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation Rank'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಸಂಪರ್ಕ' : 'Mobile Number'}</th>
                  <th style={{ padding: '10px 12px' }}>{language === 'kn' ? 'ಇಮೇಲ್' : 'Official Email'}</th>
                  <th style={{ textAlign: 'center', padding: '10px 12px' }}>{language === 'kn' ? 'ಕ್ರಿಯೆಗಳು' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>Loading personnel list...</td>
                  </tr>
                ) : officers.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--color-text-secondary)' }}>
                      <p style={{ fontWeight: '600', fontSize: '14px', marginBottom: '8px' }}>
                        {language === 'kn' ? 'ಯಾವುದೇ ಅಧಿಕಾರಿ ಖಾತೆಗಳು ನೋಂದಣಿಯಾಗಿಲ್ಲ.' : 'No officer accounts registered at this station yet.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  officers.map((o) => (
                    <tr key={o.kgidNumber || o.user_id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ fontWeight: '700', color: 'var(--color-navy)', padding: '10px 12px' }}>{o.name}</td>
                      <td style={{ padding: '10px 12px' }}><code>{o.kgidNumber || o.kgidNumber}</code></td>
                      <td style={{ padding: '10px 12px' }}>{o.designation}</td>
                      <td style={{ padding: '10px 12px' }}>{o.mobileNumber || 'N/A'}</td>
                      <td style={{ padding: '10px 12px' }}>{o.email || 'N/A'}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                          <button
                            onClick={() => openEditModal(o)}
                            className="btn btn-outline btn-sm"
                            style={{ padding: '4px 10px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Edit2 size={12} />
                            <span>{language === 'kn' ? 'ಎಡಿಟ್' : 'Edit Details'}</span>
                          </button>

                          <button
                            onClick={() => handleDeleteUser(o.kgidNumber, o.name)}
                            className="btn btn-outline btn-sm"
                            style={{
                              borderColor: 'var(--color-error)',
                              color: 'var(--color-error)',
                              padding: '4px 10px',
                              fontSize: '11px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Trash2 size={12} />
                            <span>{language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="mobile-only-cards">
            {loading ? (
              <div style={{ textAlign: 'center', padding: '2rem' }}>Loading personnel list...</div>
            ) : officers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-secondary)' }}>
                No officer accounts registered at this station yet.
              </div>
            ) : (
              officers.map((o) => (
                <div key={o.kgidNumber} style={{
                  background: '#ffffff',
                  border: '1px solid var(--color-border)',
                  borderRadius: '10px',
                  padding: '1rem',
                  marginBottom: '1rem',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <h4 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>{o.name}</h4>
                      <span style={{ fontSize: '12px', color: 'var(--color-saffron)', fontWeight: '600' }}>{o.designation}</span>
                    </div>
                    <code style={{ fontSize: '11px', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: '#334155' }}>{o.kgidNumber || o.kgidNumber}</code>
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span>📱 <strong>Mobile:</strong> {o.mobileNumber || 'N/A'}</span>
                    <span>✉️ <strong>Email:</strong> {o.email || 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                    <button
                      onClick={() => openEditModal(o)}
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1, justifyContent: 'center', padding: '8px', fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Edit2 size={13} />
                      <span>{language === 'kn' ? 'ಎಡಿಟ್' : 'Edit Details'}</span>
                    </button>
                    <button
                      onClick={() => handleDeleteUser(o.kgidNumber, o.name)}
                      className="btn btn-outline btn-sm"
                      style={{
                        borderColor: 'var(--color-error)',
                        color: 'var(--color-error)',
                        padding: '8px 12px',
                        fontSize: '12px',
                        fontWeight: '600',
                        justifyContent: 'center',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Trash2 size={13} />
                      <span>{language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreateOfficer} className="dashboard-panel" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UserPlus size={20} style={{ color: 'var(--color-saffron)' }} />
            <span>{language === 'kn' ? 'ಹೊಸ ಠಾಣಾ ಅಧಿಕಾರಿ ಖಾತೆ ರಚಿಸಿ' : 'Register New Station Officer Account'}</span>
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
            <div className="form-group">
              <label>{language === 'kn' ? 'ಅಧಿಕಾರಿಯ ಪೂರ್ಣ ಹೆಸರು' : 'Officer Full Name'}</label>
              <input
                type="text"
                placeholder={language === 'kn' ? 'ಉದಾ. ರಮೇಶ್ ಪಾಟೀಲ್' : 'e.g. Officer Ramesh'}
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>{language === 'kn' ? 'ಕೆ.ಜಿ.ಐ.ಡಿ ಸಂಖ್ಯೆ' : 'KGID / Police ID Number'}</label>
              <input
                type="text"
                placeholder="KGID-4829104"
                value={formData.kgidNumber || formData.kgidNumber}
                onChange={(e) => setFormData({ ...formData, kgidNumber: e.target.value, kgidNumber: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
            <div className="form-group">
              <label>{language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation Rank'}</label>
              <CustomSelect
                value={formData.designation}
                onChange={(val) => setFormData({ ...formData, designation: val })}
                options={policeRanksList.map(r => ({ value: r.value, label: language === 'kn' ? r.labelKn : r.labelEn }))}
              />
            </div>
            <div className="form-group">
              <label>{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Official Mobile Number'}</label>
              <input
                type="tel"
                maxLength={10}
                inputMode="numeric"
                placeholder={language === 'kn' ? 'ಉದಾ. 9845011223' : 'e.g. 9845011223'}
                value={formData.mobileNumber}
                onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
            <div className="form-group">
              <label>{language === 'kn' ? 'ಅಧಿಕೃತ ಇಮೇಲ್' : 'Official Email ID'}</label>
              <input
                type="email"
                placeholder={language === 'kn' ? 'ಉದಾ. officer@ksp.gov.in' : 'e.g. officer@ksp.gov.in'}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>{language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್' : 'System Password'}</label>
              <input
                type="password"
                placeholder="Initial password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
            <div className="form-group">
              <label>{language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ' : 'Confirm Password'}</label>
              <input
                type="password"
                placeholder="Confirm password"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-secondary" style={{ width: '100%', padding: '0.85rem', fontWeight: '700' }}>
            {language === 'kn' ? 'ಅಧಿಕಾರಿ ಖಾತೆಯನ್ನು ರಚಿಸಿ' : 'Save & Register Officer Account'}
          </button>
        </form>
      )}

      {/* Edit Officer Details Modal */}

      {editOfficer && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#fff', padding: '1.25rem 1.25rem', borderRadius: '10px', maxWidth: '480px', width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 8px 30px rgba(0,0,0,0.2)' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Edit2 size={18} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಅಧಿಕಾರಿ ವಿವರಗಳನ್ನು ಎಡಿಟ್ ಮಾಡಿ' : 'Edit Officer Details'}</span>
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '1.25rem' }}>
              KGID / Police ID: <strong>{editOfficer.kgidNumber || editOfficer.kgidNumber}</strong>
            </p>

            <form onSubmit={handleUpdateOfficerSubmit}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '12px', fontWeight: '600' }}>{language === 'kn' ? 'ಅಧಿಕಾರಿಯ ಪೂರ್ಣ ಹೆಸರು' : 'Officer Full Name'}</label>
                <input
                  type="text"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  required
                  style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--color-border)', fontSize: '13px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600' }}>{language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation Rank'}</label>
                  <CustomSelect
                    value={editForm.designation}
                    onChange={(val) => setEditForm({ ...editForm, designation: val })}
                    options={policeRanksList.map(r => ({ value: r.value, label: language === 'kn' ? r.labelKn : r.labelEn }))}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600' }}>{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Official Mobile Number'}</label>
                  <input
                    type="tel"
                    maxLength={10}
                    inputMode="numeric"
                    value={editForm.mobileNumber}
                    onChange={(e) => setEditForm({ ...editForm, mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--color-border)', fontSize: '13px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600' }}>{language === 'kn' ? 'ಅಧಿಕೃತ ಇಮೇಲ್' : 'Official Email ID'}</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--color-border)', fontSize: '13px' }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '12px', fontWeight: '600' }}>{language === 'kn' ? 'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ (ಐಚ್ಛಿಕ)' : 'New Password (Optional)'}</label>
                  <input
                    type="password"
                    placeholder="Leave blank to keep same"
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--color-border)', fontSize: '13px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }} className="mobile-action-dock">
                <button
                  type="button"
                  onClick={() => setEditOfficer(null)}
                  className="btn btn-outline"
                  style={{ flex: '1', minWidth: '110px', justifyContent: 'center', padding: '0.65rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: '1', minWidth: '140px', justifyContent: 'center', padding: '0.65rem' }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* Advisory strip */}
      <div style={{ display: 'flex', gap: '10px', padding: '1rem', backgroundColor: 'rgba(240, 140, 50, 0.05)', borderLeft: '4px solid var(--color-saffron)', borderRadius: 'var(--border-radius)', marginTop: '1.5rem', fontSize: '12px', color: 'var(--color-navy)', lineHeight: '1.5' }}>
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--color-saffron)' }} />
        <div>
          {language === 'kn' 
            ? "ಎಚ್ಚರಿಕೆ: ಎಲ್ಲಾ ಖಾತೆ ರಚನೆಗಳು ಮತ್ತು ಅಮಾನತುಗಳನ್ನು ಆಡಿಟ್ ಲಾಗ್ಗಳಲ್ಲಿ ಕಟ್ಟುನಿಟ್ಟಾಗಿ ದಾಖಲಿಸಲಾಗುತ್ತದೆ. ದುರುಪಯೋಗವು ಇಲಾಖೆಯ ತನಿಖೆಗೆ ಒಳಪಟ್ಟಿರುತ್ತದೆ."
            : "Note: All account creations, suspensions, and resets are strictly audited. Action details are linked to your Administrator profile."}
        </div>
      </div>

      {/* Professional Police Delete Confirmation Modal */}
      <PoliceModal
        isOpen={deleteUserConfig.isOpen}
        onClose={() => setDeleteUserConfig({ isOpen: false, kgidNumber: '', officerName: '' })}
        onConfirm={confirmDeleteUser}
        title={{
          en: 'Permanently Delete Officer Account?',
          kn: 'ಅಧಿಕಾರಿ ಖಾತೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?'
        }}
        message={{
          en: `Are you sure you want to permanently delete officer account ${deleteUserConfig.officerName} (${deleteUserConfig.kgidNumber})?`,
          kn: `ಅಧಿಕಾರಿ ${deleteUserConfig.officerName} (${deleteUserConfig.kgidNumber}) ಅವರ ಸಿಬ್ಬಂದಿ ಖಾತೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?`
        }}
        confirmText={{
          en: 'Permanently Delete',
          kn: 'ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಿ'
        }}
        variant="danger"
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

export default RegisterPage;
