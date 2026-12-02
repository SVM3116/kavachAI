import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import { Shield, Settings, Server, Plus, UserCheck, AlertTriangle, Trash2, Edit2, FileText, FolderLock, BookOpen, ClipboardList } from 'lucide-react';
import { fetchMetaLookup, FALLBACK_DISTRICTS, FALLBACK_POLICE_RANKS } from '../../utils/metaService';
import { PoliceModal } from '../../components/common/PoliceModal';
import '../../styles/variables.css';
import '../../styles/global.css';

export const KARNATAKA_DISTRICTS = FALLBACK_DISTRICTS;

const STATION_MODULE_TILES = [
  {
    key: 'complaints',
    borderClass: 'border-green',
    accentColor: '#166534',
    labelEn: 'Complaints / FIR',
    labelKn: 'ದೂರುಗಳು / ಎಫ್‌ಐಆರ್',
    finalizedLabelEn: 'Reg',
    finalizedLabelKn: 'ದಾಖಲು',
    pillClass: 'registered',
    Icon: FileText
  },
  {
    key: 'panchanamas',
    borderClass: 'border-purple',
    accentColor: '#7c3aed',
    labelEn: 'Panchanama',
    labelKn: 'ಪಂಚನಾಮೆ',
    finalizedLabelEn: 'Final',
    finalizedLabelKn: 'ಅಂತಿಮ',
    pillClass: 'finalized',
    Icon: FolderLock
  },
  {
    key: 'witnessStatements',
    borderClass: 'border-indigo',
    accentColor: '#4f46e5',
    labelEn: 'Witness',
    labelKn: 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ',
    finalizedLabelEn: 'Final',
    finalizedLabelKn: 'ಅಂತಿಮ',
    pillClass: 'finalized',
    Icon: BookOpen
  },
  {
    key: 'inquests',
    borderClass: 'border-teal',
    accentColor: '#0d9488',
    labelEn: 'Inquest (145)',
    labelKn: 'ಮರಣೋತ್ತರ ೧೪೫',
    finalizedLabelEn: 'Final',
    finalizedLabelKn: 'ಅಂತಿಮ',
    pillClass: 'finalized',
    Icon: ClipboardList
  }
];

const getModuleMetrics = (station, moduleKey) => {
  const counts = station?.moduleCounts?.[moduleKey];
  if (counts) {
    return {
      total: counts.total ?? 0,
      finalized: counts.finalized ?? 0,
      draft: counts.draft ?? 0
    };
  }
  if (moduleKey === 'complaints') {
    const fallback = station?.casesCount ?? 0;
    return { total: fallback, finalized: fallback, draft: 0 };
  }
  return { total: 0, finalized: 0, draft: 0 };
};

export const DeveloperPanel = () => {
  const { language } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('stations'); // 'stations' or 'provision'
  const [stationsList, setStationsList] = useState([]);
  const [districtsList, setDistrictsList] = useState(FALLBACK_DISTRICTS);
  const [policeRanksList, setPoliceRanksList] = useState(FALLBACK_POLICE_RANKS);

  useEffect(() => {
    fetchMetaLookup().then(meta => {
      if (meta.districts) setDistrictsList(meta.districts);
      if (meta.policeRanks) setPoliceRanksList(meta.policeRanks);
    });
  }, []);

  // Subordinate Modal State
  const [selectedStationForSub, setSelectedStationForSub] = useState(null);
  const [subForm, setSubForm] = useState({
    fullName: '',
    kgidNumber: '',
    designation: 'Constable',
    mobileNumber: '',
    password: ''
  });

  // Edit Officer Modal State
  const [editSubOfficer, setEditSubOfficer] = useState(null);
  const [editSubForm, setEditSubForm] = useState({
    fullName: '',
    designation: 'Constable',
    mobileNumber: '',
    password: ''
  });

  // Edit Station & SI Modal State
  const [editStation, setEditStation] = useState(null);
  const [editStationForm, setEditStationForm] = useState({
    stationName: '',
    district: districtsList[0] || 'Bagalkote',
    address: '',
    contactNumber: '',
    siName: '',
    siDesignation: 'Sub-Inspector',
    siMobile: '',
    siPassword: ''
  });

  // Form States
  const [stationForm, setStationForm] = useState({
    stationName: '',
    stationCode: '',
    district: districtsList[0] || 'Bagalkote',
    address: '',
    contactNumber: ''
  });

  const [adminForm, setAdminForm] = useState({
    fullName: '',
    kgidNumber: '',
    designation: 'Sub-Inspector',
    mobileNumber: '',
    password: '',
    confirmPassword: ''
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [alertConfig, setAlertConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    variant: 'success'
  });


  const fetchStations = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('kavach_token');
      const response = await axios.get(`${API_BASE_URL}/api/developer/stations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data && response.data.status === 'success') {
        setStationsList(response.data.stations || []);
      }
    } catch (err) {
      console.error("Error fetching developer stations list:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStations();
  }, []);


  const handleSetup = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (adminForm.password !== adminForm.confirmPassword) {
      const msg = language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ' : 'Passwords do not match';
      setErrorMsg(msg);
      setAlertConfig({
        isOpen: true,
        title: language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ ದೋಷ' : 'Password Validation Error',
        message: msg,
        variant: 'danger'
      });
      return;
    }

    try {
      const token = localStorage.getItem('kavach_token');
      const response = await axios.post(`${API_BASE_URL}/api/developer/stations`, {
        stationCode: stationForm.stationCode,
        stationName: stationForm.stationName,
        district: stationForm.district,
        address: stationForm.address,
        contactNumber: stationForm.contactNumber,
        siKgidNumber: adminForm.kgidNumber,
        siName: adminForm.fullName,
        siDesignation: adminForm.designation || 'Sub-Inspector',
        siMobileNumber: adminForm.mobileNumber,
        siPassword: adminForm.password
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        const msg = language === 'kn'
          ? `ಠಾಣೆ '${stationForm.stationName}' (${stationForm.stationCode}) ಮತ್ತು ಅಡ್ಮಿನ್ '${adminForm.fullName}' (KGID: ${adminForm.kgidNumber}) ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲಾಗಿದೆ.`
          : `Station profile '${stationForm.stationName}' (${stationForm.stationCode}) and Station Inspector '${adminForm.fullName}' (KGID: ${adminForm.kgidNumber}) provisioned successfully.`;

        setSuccessMsg(msg);
        setAlertConfig({
          isOpen: true,
          title: language === 'kn' ? 'ಠಾಣೆ ನೋಂದಣಿ ಪೂರ್ಣಗೊಂಡಿದೆ' : 'Police Station Provisioned Successfully',
          message: msg,
          variant: 'success'
        });

        setStationForm({ stationName: '', stationCode: '', district: '', address: '', contactNumber: '' });
        setAdminForm({ fullName: '', kgidNumber: '', designation: 'Sub-Inspector', mobileNumber: '', password: '', confirmPassword: '' });
        setActiveTab('stations');
        await fetchStations();
      }
    } catch (err) {
      const detailMsg = err.response?.data?.detail || 'Configuration failed.';
      setErrorMsg(detailMsg);
      setAlertConfig({
        isOpen: true,
        title: language === 'kn' ? 'ಠಾಣೆ ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ' : 'Station Provisioning Alert',
        message: detailMsg,
        variant: 'danger'
      });
    }
  };

  const handleAddSubordinate = async (e) => {
    e.preventDefault();
    if (!selectedStationForSub) return;
    if (subForm.password !== subForm.confirmPassword) {
      setErrorMsg(language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.' : 'Passwords do not match.');
      return;
    }
    try {
      const token = localStorage.getItem('kavach_token');
      const response = await axios.post(`${API_BASE_URL}/api/developer/subordinates`, {
        stationCode: selectedStationForSub.stationCode,
        fullName: subForm.fullName,
        kgidNumber: subForm.kgidNumber,
        designation: subForm.designation,
        mobileNumber: subForm.mobileNumber,
        password: subForm.password
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        setSuccessMsg(language === 'kn' ? 'ಅಧಿಕಾರಿ ಖಾತೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಸೇರಿಸಲಾಗಿದೆ!' : `Subordinate officer ${subForm.fullName} added successfully!`);
        setSelectedStationForSub(null);
        setSubForm({ fullName: '', kgidNumber: '', designation: 'Constable', mobileNumber: '', password: '', confirmPassword: '' });
        await fetchStations();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Failed to add officer.');
    }
  };

  const openEditSubModal = (sub) => {

    setEditSubOfficer(sub);
    setEditSubForm({
      fullName: sub.fullName || '',
      designation: sub.designation || 'Constable',
      mobileNumber: sub.mobileNumber || '',
      password: ''
    });
  };

  const handleUpdateSubOfficer = async (e) => {
    e.preventDefault();
    if (!editSubOfficer) return;

    try {
      const officerKey = editSubOfficer.kgidNumber || editSubOfficer.kgidNumber;
      const response = await axios.put(`${API_BASE_URL}/api/users/${encodeURIComponent(officerKey)}`, {
        fullName: editSubForm.fullName,
        designation: editSubForm.designation,
        mobileNumber: editSubForm.mobileNumber,
        password: editSubForm.password || undefined
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        setSuccessMsg(language === 'kn' ? 'ಅಧಿಕಾರಿಯ ವಿವರಗಳನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ!' : `Officer ${editSubForm.fullName} updated successfully!`);
        setEditSubOfficer(null);
        setTimeout(() => setSuccessMsg(''), 3000);
        await fetchStations();
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update officer.');
    }
  };

  const openEditStationModal = (st) => {

    setEditStation(st);
    setEditStationForm({
      stationName: st.stationName || '',
      district: st.district || 'Belagavi',
      address: st.address || '',
      contactNumber: st.contactNumber || '',
      siName: st.adminInfo?.fullName || '',
      siDesignation: st.adminInfo?.designation || 'Sub-Inspector',
      siMobile: st.adminInfo?.mobileNumber || '',
      siPassword: ''
    });
  };

  const handleUpdateStationSubmit = async (e) => {
    e.preventDefault();
    if (!editStation) return;

    try {
      const token = localStorage.getItem('kavach_token');
      const response = await axios.put(`${API_BASE_URL}/api/developer/stations/${encodeURIComponent(editStation.stationCode)}`, {
        stationName: editStationForm.stationName,
        district: editStationForm.district,
        address: editStationForm.address,
        contactNumber: editStationForm.contactNumber,
        adminInfo: {
          fullName: editStationForm.siName,
          designation: editStationForm.siDesignation,
          mobileNumber: editStationForm.siMobile,
          password: editStationForm.siPassword || undefined
        }
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        setSuccessMsg(language === 'kn' ? 'ಠಾಣೆ ಮತ್ತು SI ವಿವರಗಳನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ!' : `Station ${editStationForm.stationName} updated successfully!`);
        setEditStation(null);
        setTimeout(() => setSuccessMsg(''), 3000);
        await fetchStations();
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update station details.');
    }
  };


  const [deleteModalConfig, setDeleteModalConfig] = useState({ isOpen: false, type: '', id: '', text: '' });

  const handleDeleteStation = (stCode) => {
    setDeleteModalConfig({
      isOpen: true,
      type: 'station',
      id: stCode,
      text: language === 'kn' ? `ಠಾಣೆ ${stCode} ಮತ್ತು ಅದಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಎಲ್ಲಾ ಡೇಟಾವನ್ನು ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿ ಬಯಸುತ್ತೀರಾ?` : `Are you sure you want to delete station ${stCode}? This will wipe all associated officers and cases.`
    });
  };

  const handleDeleteAdmin = (kgidNumber) => {
    if (!kgidNumber) return;
    setDeleteModalConfig({
      isOpen: true,
      type: 'admin',
      id: kgidNumber,
      text: language === 'kn' ? `ಈ ಸಿಸ್ಟಮ್ ಅಡ್ಮಿನಿಸ್ಟ್ರೇಟರ್ ಖಾತೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿ ಬಯಸುವಿರಾ?` : `Are you sure you want to permanently delete this System Administrator account?`
    });
  };

  const confirmDeleteTarget = async () => {
    const { type, id } = deleteModalConfig;
    if (!id) return;
    setLoading(true);
    const token = localStorage.getItem('kavach_token');
    try {
      if (type === 'station') {
        const response = await axios.delete(`${API_BASE_URL}/api/developer/stations/${encodeURIComponent(id)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.data && response.data.status === 'success') {
          await fetchStations();
          setAlertConfig({
            isOpen: true,
            title: language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ ಪ್ರೊಫೈಲ್ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ' : 'Police Station Profile Deleted Successfully',
            message: language === 'kn'
              ? `ಪೊಲೀಸ್ ಠಾಣೆ ಪ್ರೊಫೈಲ್ (${id}) ಮತ್ತು ಅದಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಠಾಣೆಯ ಸಿಸ್ಟಮ್ ಮಾಹಿತಿಗಳನ್ನು ಸಿಸ್ಟಮ್‌ನಿಂದ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.`
              : `Police station profile (${id}) and all associated station configurations have been permanently removed from the system.`,
            variant: 'success'
          });
        }
      } else if (type === 'admin') {
        const response = await axios.delete(`${API_BASE_URL}/api/users/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.data && response.data.status === 'success') {
          await fetchStations();
          setAlertConfig({
            isOpen: true,
            title: language === 'kn' ? 'ಅಧಿಕಾರಿ ಖಾತೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ' : 'Officer Account Deleted Successfully',
            message: language === 'kn'
              ? `ಅಧಿಕಾರಿ ಖಾತೆ (KGID: ${id}) ಅನ್ನು ಸಿಸ್ಟಮ್‌ನಿಂದ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.`
              : `Officer account (KGID: ${id}) has been permanently removed from the station system.`,
            variant: 'success'
          });
        }
      }
    } catch (err) {
      setAlertConfig({
        isOpen: true,
        title: language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ' : 'Deletion Failed',
        message: err.response?.data?.detail || (language === 'kn' ? 'ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Failed to complete deletion request.'),
        variant: 'danger'
      });
    } finally {
      setLoading(false);
      setDeleteModalConfig({ isOpen: false, type: '', id: '', text: '' });
    }
  };

  const handleAddAdminOnly = async () => {
    try {
      const token = localStorage.getItem('kavach_token');
      const response = await axios.post(`${API_BASE_URL}/api/station/setup`, {
        station: stationInfo,
        admin: adminForm
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data && response.data.status === 'success') {
        setSuccessMsg(language === 'kn' ? 'ಅಡ್ಮಿನ್ ಖಾತೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ರಚಿಸಲಾಗಿದೆ!' : 'System Administrator account created successfully!');
        setTimeout(() => setSuccessMsg(''), 3000);
        await fetchStatus();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Failed to create admin.');
    }
  };

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading Developer Panel...</div>;
  }

  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.5rem 0' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '1rem' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '24px', color: 'var(--color-navy)', fontWeight: '700' }}>
          <Shield size={28} style={{ color: 'var(--color-saffron)' }} />
          <span>{language === 'kn' ? 'ಡೆವಲಪರ್ ಸಿಸ್ಟಮ್ ನಿಯಂತ್ರಣ ಫಲಕ' : 'Developer System Control Panel'}</span>
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', marginTop: '4px' }}>
          {language === 'kn'
            ? 'ಸಿಸ್ಟಂ ಪ್ರೊಫೈಲ್ ಸೆಟಪ್, ಪೊಲೀಸ್ ಠಾಣೆ ಕಾನ್ಫಿಗರೇಶನ್ ಮತ್ತು ಅಡ್ಮಿನ್ ನಿಯೋಜನೆ.'
            : 'Initialize station profiles, configure deployment parameters, and seed station system administrators.'}
        </p>
      </div>

      {successMsg && (
        <div style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          backgroundColor: '#f0fdf4',
          borderLeft: '4px solid #16a34a',
          borderTop: '1px solid #bbf7d0',
          borderRight: '1px solid #bbf7d0',
          borderBottom: '1px solid #bbf7d0',
          color: '#15803d',
          padding: '1rem 1.25rem',
          borderRadius: '8px',
          marginBottom: '1.5rem',
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.02)',
          textAlign: 'left'
        }}>
          <UserCheck size={20} style={{ color: '#16a34a', flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <h4 style={{ margin: '0 0 2px 0', fontSize: '14px', fontWeight: '700', color: '#166534' }}>
              {language === 'kn' ? 'ಠಾಣೆ ನೋಂದಣಿ ಯಶಸ್ವಿಯಾಗಿದೆ' : 'Police Station & SI Provisioned Successfully'}
            </h4>
            <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.5', color: '#15803d' }}>
              {successMsg}
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          backgroundColor: '#fef2f2',
          borderLeft: '4px solid #dc2626',
          borderTop: '1px solid #fecaca',
          borderRight: '1px solid #fecaca',
          borderBottom: '1px solid #fecaca',
          color: '#991b1b',
          padding: '1rem 1.25rem',
          borderRadius: '8px',
          marginBottom: '1.5rem',
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.02)',
          textAlign: 'left'
        }}>
          <AlertTriangle size={20} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <h4 style={{ margin: '0 0 2px 0', fontSize: '14px', fontWeight: '700', color: '#991b1b' }}>
              {language === 'kn' ? 'ಠಾಣೆ ನೋಂದಣಿ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿ ದೋಷ' : 'Station Provisioning Alert'}
            </h4>
            <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.5', color: '#7f1d1d' }}>
              {errorMsg}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      {/* Navigation Tabs */}
      <div className="dev-panel-tab-group">
        <button
          type="button"
          onClick={() => setActiveTab('stations')}
          className={`btn ${activeTab === 'stations' ? 'btn-primary' : 'btn-outline'}`}
          style={{ padding: '0.6rem 1.5rem', fontWeight: '600' }}
        >
          {language === 'kn' ? 'ಸಕ್ರಿಯ ಪೊಲೀಸ್ ಠಾಣೆಗಳು' : 'Active Police Stations'} ({stationsList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('provision')}
          className={`btn ${activeTab === 'provision' ? 'btn-primary' : 'btn-outline'}`}
          style={{ padding: '0.6rem 1.5rem', fontWeight: '600' }}
        >
          {language === 'kn' ? '+ ಹೊಸ ಠಾಣೆ ಮತ್ತು ಅಡ್ಮಿನ್ ಸೆಟಪ್' : '+ Provision New Station & SI'}
        </button>
      </div>

      {activeTab === 'stations' ? (
        <div className="dashboard-panel" style={{ padding: '1.5rem' }}>
          <div className="dev-panel-header-row">
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಠಾಣೆಗಳ ಡೈರೆಕ್ಟರಿ' : 'Karnataka Police Station Directory'}
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '2px', margin: 0 }}>
                {language === 'kn'
                  ? 'ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿರುವ ಎಲ್ಲಾ ನೋಂದಾಯಿತ ಠಾಣೆಗಳು, ಅವುಗಳ ಅಡ್ಮಿನ್ (SI) ಮತ್ತು ಎಲ್ಲಾ 4 ಮಾಡ್ಯೂಲ್ ದಾಖಲೆಗಳ ವಿವರಗಳು.'
                  : 'Overview of all active stations, assigned Station Inspectors, and records across all 4 modules.'}
              </p>
            </div>
            <span className="badge dev-panel-header-badge" style={{ backgroundColor: 'var(--color-navy)', color: 'white', fontSize: '13px', padding: '6px 12px' }}>
              {stationsList.length} {language === 'kn' ? 'ಠಾಣೆಗಳು' : 'Stations Active'}
            </span>
          </div>

          {stationsList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-secondary)' }}>
              <p style={{ fontSize: '15px', fontWeight: '600', marginBottom: '1rem' }}>
                {language === 'kn' ? 'ಯಾವುದೇ ಪೊಲೀಸ್ ಠಾಣೆಗಳು ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ.' : 'No active police stations configured in PostgreSQL.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('provision')}
                className="btn btn-primary"
              >
                {language === 'kn' ? 'ಮೊದಲ ಠಾಣೆಯನ್ನು ರಚಿಸಿ' : 'Provision First Police Station'}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {stationsList.map((st) => (
                <div key={st.stationCode} style={{ border: '1px solid var(--color-border)', borderRadius: '8px', padding: '1.5rem', backgroundColor: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                  <div className="dev-station-card-top">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <Server size={20} style={{ color: 'var(--color-saffron)' }} />
                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                          {st.stationName}
                        </h3>
                        <span className="badge badge-primary" style={{ fontWeight: '700' }}>
                          {st.stationCode}
                        </span>
                      </div>
                      <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '4px', margin: 0 }}>
                        📍 {st.district} District | {st.address}
                      </p>
                    </div>
                    <div className="dev-station-card-actions">
                      <button
                        onClick={() => openEditStationModal(st)}
                        className="btn btn-outline"
                        style={{ padding: '0.4rem 0.8rem', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Edit2 size={14} />
                        <span>{language === 'kn' ? 'ಠಾಣೆ & SI ಎಡಿಟ್' : 'Edit Station & SI'}</span>
                      </button>

                      <button
                        onClick={() => handleDeleteStation(st.stationCode)}
                        className="btn btn-outline"
                        style={{ borderColor: 'var(--color-error)', color: 'var(--color-error)', padding: '0.4rem 0.8rem', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Trash2 size={14} />
                        <span>{language === 'kn' ? 'ಠಾಣೆ ಅಳಿಸಿ' : 'Delete Station'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="dev-grid-2">
                    {/* Station Admin Info */}
                    <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <h4 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <UserCheck size={16} style={{ color: 'var(--color-saffron)' }} />
                        <span>{language === 'kn' ? 'ಠಾಣಾಧಿಕಾರಿ / SI ಅಡ್ಮಿನ್' : 'Station Inspector (SI Admin)'}</span>
                      </h4>
                      {st.adminInfo ? (
                        <div style={{ fontSize: '13px', lineHeight: '1.6' }}>
                          <div><strong>{language === 'kn' ? 'ಹೆಸರು:' : 'Name:'}</strong> {st.adminInfo.fullName}</div>
                          <div><strong>{language === 'kn' ? 'ಕೆ.ಜಿ.ಐ.ಡಿ ಸಂಖ್ಯೆ:' : 'KGID / Police ID:'}</strong> <code style={{ backgroundColor: '#e2e8f0', padding: '2px 6px', borderRadius: '4px' }}>{st.adminInfo.kgidNumber || st.adminInfo.kgidNumber}</code></div>
                          <div><strong>{language === 'kn' ? 'ಹುದ್ದೆ:' : 'Designation:'}</strong> {st.adminInfo.designation}</div>
                          <div><strong>{language === 'kn' ? 'ಮೊಬೈಲ್:' : 'Mobile:'}</strong> {st.adminInfo.mobileNumber || 'N/A'}</div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--color-error)', fontSize: '12px', fontWeight: '600' }}>No SI Assigned</span>
                      )}
                    </div>

                    {/* Station Module Counts (All 4 Modules Side-by-Side) */}
                    <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '6px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.65rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                        <h4 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <ClipboardList size={16} style={{ color: 'var(--color-saffron)' }} />
                          <span>{language === 'kn' ? 'ಠಾಣಾ ದಾಖಲೆಗಳು (ಎಲ್ಲಾ ಮಾಡ್ಯೂಲ್‌ಗಳು)' : 'Station Module Records'}</span>
                        </h4>
                        <span className="badge" style={{ backgroundColor: '#e2e8f0', color: 'var(--color-navy)', fontWeight: '700' }}>
                          {st.moduleCounts?.totalAllModules ?? (st.casesCount || 0)} {language === 'kn' ? 'ಒಟ್ಟು' : 'Total'}
                        </span>
                      </div>

                      <div className="dev-module-grid">
                        {STATION_MODULE_TILES.map((tile) => {
                          const metrics = getModuleMetrics(st, tile.key);
                          const label = language === 'kn' ? tile.labelKn : tile.labelEn;
                          const finalizedLabel = language === 'kn' ? tile.finalizedLabelKn : tile.finalizedLabelEn;
                          const TileIcon = tile.Icon;
                          return (
                            <div
                              key={tile.key}
                              className={`ksp-kpi-card ${tile.borderClass}`}
                              style={{ padding: '0.6rem 0.75rem', cursor: 'default', gap: '4px' }}
                              title={`${label}: ${metrics.total} Total | ${metrics.finalized} ${finalizedLabel} | ${metrics.draft} Draft`}
                            >
                              <div className="ksp-kpi-title" style={{ color: tile.accentColor, fontSize: '10.5px' }}>
                                <span>{label}</span>
                                <TileIcon size={13} />
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                                <span style={{ fontSize: '20px', fontWeight: '800', color: 'var(--color-navy)', lineHeight: 1.1 }}>
                                  {metrics.total}
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                  <span className={`ksp-status-pill ${tile.pillClass}`} style={{ fontSize: '10px', padding: '2px 5px' }}>
                                    {metrics.finalized} {finalizedLabel}
                                  </span>
                                  <span className="ksp-status-pill draft" style={{ fontSize: '10px', padding: '2px 5px' }}>
                                    {metrics.draft} {language === 'kn' ? 'ಡ್ರಾಫ್ಟ್' : 'Draft'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Subordinate Officers Section */}
                  <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px dashed #cbd5e1' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '0.5rem' }}>
                      <h4 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                        👮 {language === 'kn' ? 'ಠಾಣಾ ಅಧೀನ ಸಿಬ್ಬಂದಿಗಳು / ಅಧಿಕಾರಿಗಳು' : 'Station Subordinate Officers'} ({st.subordinates?.length || 0})
                      </h4>
                      <button
                        type="button"
                        onClick={() => setSelectedStationForSub(st)}
                        className="btn btn-outline"
                        style={{ padding: '0.3rem 0.75rem', fontSize: '11.5px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Plus size={12} />
                        <span>{language === 'kn' ? '+ ಅಧೀನ ಅಧಿಕಾರಿಯನ್ನು ಸೇರಿಸಿ' : '+ Add Subordinate Officer'}</span>
                      </button>
                    </div>

                    {(!st.subordinates || st.subordinates.length === 0) ? (
                      <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontStyle: 'italic', padding: '6px 0' }}>
                        {language === 'kn' ? 'ಯಾವುದೇ ಅಧೀನ ಸಿಬ್ಬಂದಿ ಖಾತೆಗಳು ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿಲ್ಲ.' : 'No subordinate officers registered for this station yet.'}
                      </div>
                    ) : (
                      <>
                        {/* Desktop Table View */}
                        <div style={{ width: '100%', overflowX: 'auto' }} className="dev-subordinate-table-desktop">
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginTop: '6px' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left', color: 'var(--color-navy)' }}>
                                <th style={{ padding: '6px 10px' }}>Name</th>
                                <th style={{ padding: '6px 10px' }}>KGID / Police ID</th>
                                <th style={{ padding: '6px 10px' }}>Designation</th>
                                <th style={{ padding: '6px 10px' }}>Mobile</th>

                                <th style={{ padding: '6px 10px' }}>Status</th>
                                <th style={{ padding: '6px 10px', textAlign: 'center' }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {st.subordinates.map((sub) => (
                                <tr key={sub.kgidNumber || sub.kgidNumber} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                  <td style={{ padding: '6px 10px', fontWeight: '600' }}>{sub.fullName}</td>
                                  <td style={{ padding: '6px 10px' }}><code>{sub.kgidNumber || sub.kgidNumber}</code></td>
                                  <td style={{ padding: '6px 10px' }}>{sub.designation}</td>
                                  <td style={{ padding: '6px 10px' }}>{sub.mobileNumber || 'N/A'}</td>

                                  <td style={{ padding: '6px 10px', color: 'var(--color-success)', fontWeight: '600' }}>ACTIVE</td>
                                  <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                                      <button
                                        type="button"
                                        onClick={() => openEditSubModal(sub)}
                                        className="ksp-table-btn-view"
                                      >
                                        <Edit2 size={12} />
                                        <span>{language === 'kn' ? 'ಎಡಿಟ್' : 'Edit'}</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleDeleteAdmin(sub.kgidNumber)}
                                        className="ksp-table-btn-delete"
                                      >
                                        <Trash2 size={12} />
                                        <span>{language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}</span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile Cards View */}
                        <div className="dev-subordinate-cards-mobile">
                          {st.subordinates.map((sub) => (
                            <div key={sub.kgidNumber || sub.kgidNumber} style={{
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              borderRadius: '8px',
                              padding: '12px'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                <span style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '13px' }}>{sub.fullName}</span>
                                <code style={{ background: '#e2e8f0', padding: '2px 6px', borderRadius: '4px', fontSize: '10.5px' }}>
                                  {sub.kgidNumber || sub.kgidNumber}
                                </code>
                              </div>
                              <div style={{ fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                                <strong>{sub.designation}</strong> • {sub.mobileNumber || 'No Mobile'}
                              </div>

                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                  type="button"
                                  onClick={() => openEditSubModal(sub)}
                                  className="ksp-table-btn-view"
                                  style={{ flex: 1 }}
                                >
                                  <Edit2 size={12} /> {language === 'kn' ? 'ಎಡಿಟ್' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAdmin(sub.kgidNumber)}
                                  className="ksp-table-btn-delete"
                                  style={{ flex: 1 }}
                                >
                                  <Trash2 size={12} /> {language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSetup} className="dashboard-panel" style={{ padding: '2rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600', color: 'var(--color-navy)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={20} style={{ color: 'var(--color-saffron)' }} />
            <span>{language === 'kn' ? 'ಹೊಸ ಪೊಲೀಸ್ ಠಾಣೆ ಸೆಟಪ್ ಮತ್ತು ಕಾನ್ಫಿಗರೇಶನ್' : 'Initialize New Police Station Configuration'}</span>
          </h2>

          {/* Section 1: Station Info */}
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '14px', fontWeight: '600', color: 'var(--color-saffron)', borderBottom: '1px solid var(--color-border)', paddingBottom: '4px', marginBottom: '1rem' }}>
              STEP 1: STATION METADATA
            </h3>
            <div className="dev-grid-2">
              <div className="form-group">
                <label>{language === 'kn' ? 'ಠಾಣೆಯ ಹೆಸರು' : 'Station Name'}</label>
                <input
                  type="text"
                  value={stationForm.stationName}
                  onChange={(e) => setStationForm({ ...stationForm, stationName: e.target.value })}
                  placeholder="e.g. Belagavi APMC Police Station"
                  required
                />
              </div>
              <div className="form-group">
                <label>{language === 'kn' ? 'ಠಾಣಾ ಕೋಡ್' : 'Station Code'}</label>
                <input
                  type="text"
                  value={stationForm.stationCode}
                  onChange={(e) => setStationForm({ ...stationForm, stationCode: e.target.value })}
                  placeholder="e.g. BGM-APMC-002"
                  required
                />
              </div>
            </div>
            <div className="dev-grid-2">
              <div className="form-group">
                <label>{language === 'kn' ? 'ಜಿಲ್ಲೆ' : 'District'}</label>
                <select
                  value={stationForm.district}
                  onChange={(e) => setStationForm({ ...stationForm, district: e.target.value })}
                  required
                  style={{ width: '100%', padding: '0.65rem', borderRadius: 'var(--border-radius)', border: '1px solid var(--color-border)' }}
                >
                  {districtsList.map((dist) => {
                    const val = typeof dist === 'object' && dist !== null ? dist.value : dist;
                    const lbl = typeof dist === 'object' && dist !== null ? (language === 'kn' ? (dist.labelKn || dist.value) : (dist.labelEn || dist.value)) : dist;
                    return <option key={val} value={val}>{lbl}</option>;
                  })}
                </select>
              </div>
              <div className="form-group">
                <label>{language === 'kn' ? 'ಸಂಪರ್ಕ ಸಂಖ್ಯೆ' : 'Contact Number'}</label>
                <input
                  type="text"
                  value={stationForm.contactNumber}
                  onChange={(e) => setStationForm({ ...stationForm, contactNumber: e.target.value })}
                  placeholder="e.g. 0831-2456789"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>{language === 'kn' ? 'ವಿಳಾಸ' : 'Station Full Address'}</label>
              <textarea
                rows={2}
                value={stationForm.address}
                onChange={(e) => setStationForm({ ...stationForm, address: e.target.value })}
                placeholder="Full address of the police station..."
                required
                style={{ width: '100%', padding: '0.5rem', borderRadius: 'var(--border-radius)', border: '1px solid var(--color-border)' }}
              />
            </div>
          </div>

          {/* Section 2: Admin Info */}
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '14px', fontWeight: '600', color: 'var(--color-saffron)', borderBottom: '1px solid var(--color-border)', paddingBottom: '4px', marginBottom: '1rem' }}>
              STEP 2: STATION SYSTEM ADMINISTRATOR SEEDING
            </h3>
            <div className="dev-grid-2">
              <div className="form-group">
                <label>{language === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Admin Full Name'}</label>
                <input
                  type="text"
                  value={adminForm.fullName}
                  onChange={(e) => setAdminForm({ ...adminForm, fullName: e.target.value })}
                  placeholder="e.g. Sub-Inspector Ramesh"
                  required
                />
              </div>
              <div className="form-group">
                <label>{language === 'kn' ? 'ಕೆ.ಜಿ.ಐ.ಡಿ ಸಂಖ್ಯೆ' : 'Admin KGID / Police ID'}</label>
                <input
                  type="text"
                  value={adminForm.kgidNumber || adminForm.kgidNumber}
                  onChange={(e) => setAdminForm({ ...adminForm, kgidNumber: e.target.value, kgidNumber: e.target.value })}
                  placeholder="KGID-4829104"
                  required
                />
              </div>
            </div>
            <div className="dev-grid-2">
              <div className="form-group">
                <label>{language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation'}</label>
                <select
                  value={adminForm.designation}
                  onChange={(e) => setAdminForm({ ...adminForm, designation: e.target.value })}
                  required
                  style={{ width: '100%', padding: '0.65rem', borderRadius: 'var(--border-radius)', border: '1px solid var(--color-border)' }}
                >
                  <option value="Sub-Inspector">Sub-Inspector (ಉಪ-ನಿರೀಕ್ಷಕರು)</option>
                  <option value="Inspector">Inspector (ನಿರೀಕ್ಷಕರು)</option>
                </select>
              </div>
              <div className="form-group">
                <label>{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Official Mobile Number'}</label>
                <input
                  type="tel"
                  maxLength={10}
                  inputMode="numeric"
                  value={adminForm.mobileNumber}
                  onChange={(e) => setAdminForm({ ...adminForm, mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  placeholder="e.g. 9845012345"
                  required
                />
              </div>
            </div>
            <div className="dev-grid-2" style={{ marginBottom: 0 }}>
              <div className="form-group">
                <label>{language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್' : 'System Password'}</label>
                <input
                  type="password"
                  value={adminForm.password}
                  onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>{language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ' : 'Confirm Password'}</label>
                <input
                  type="password"
                  value={adminForm.confirmPassword}
                  onChange={(e) => setAdminForm({ ...adminForm, confirmPassword: e.target.value })}
                  required
                />
              </div>
            </div>
          </div>

          <button type="submit" className="btn btn-secondary" style={{ width: '100%', padding: '0.85rem' }}>
            {language === 'kn' ? 'ಠಾಣೆ ಮತ್ತು ಅಡ್ಮಿನ್ ರಚಿಸಿ' : 'Save Station Profile & Create Admin'}
          </button>
        </form>
      )}


      {/* Subordinate Officer Modal Popup */}
      {selectedStationForSub && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '8px', maxWidth: '500px', width: '90%', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.5rem' }}>
              👮 {language === 'kn' ? 'ಅಧೀನ ಅಧಿಕಾರಿಯನ್ನು ಸೇರಿಸಿ' : 'Add Subordinate Officer'}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              Station: <strong>{selectedStationForSub.stationName}</strong> ({selectedStationForSub.stationCode})
            </p>

            <form onSubmit={handleAddSubordinate}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Full Name</label>
                <input
                  type="text"
                  value={subForm.fullName}
                  onChange={(e) => setSubForm({ ...subForm, fullName: e.target.value })}
                  placeholder="e.g. Constable Prakash"
                  required
                />
              </div>

              <div className="dev-grid-2">
                <div className="form-group">
                  <label>{language === 'kn' ? 'ಕೆ.ಜಿ.ಐ.ಡಿ ಸಂಖ್ಯೆ' : 'Officer KGID / Police ID'}</label>
                  <input
                    type="text"
                    value={subForm.kgidNumber || subForm.kgidNumber}
                    onChange={(e) => setSubForm({ ...subForm, kgidNumber: e.target.value, kgidNumber: e.target.value })}
                    placeholder="KGID-4829104"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Designation</label>
                  <select
                    value={subForm.designation}
                    onChange={(e) => setSubForm({ ...subForm, designation: e.target.value })}
                    required
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '4px', border: '1px solid var(--color-border)' }}
                  >
                    <option value="Constable">Constable (ಪೇದೆ)</option>
                    <option value="Head Constable">Head Constable (ಮುಖ್ಯ ಪೇದೆ)</option>
                    <option value="Assistant Sub-Inspector">Assistant Sub-Inspector (ಎ.ಎಸ್.ಐ)</option>
                  </select>
                </div>
              </div>

              <div className="dev-grid-2">
                <div className="form-group">
                  <label>Mobile Number</label>
                  <input
                    type="text"
                    value={subForm.mobileNumber}
                    onChange={(e) => setSubForm({ ...subForm, mobileNumber: e.target.value })}
                    placeholder="e.g. 9845011223"
                  />
                </div>
                <div className="form-group">
                  <label>System Password</label>
                  <input
                    type="password"
                    value={subForm.password}
                    onChange={(e) => setSubForm({ ...subForm, password: e.target.value })}
                    placeholder="Set password"
                    required
                  />
                </div>
              </div>

              <div className="dev-grid-2">
                <div className="form-group">
                  <label>Confirm Password</label>
                  <input
                    type="password"
                    value={subForm.confirmPassword || ''}
                    onChange={(e) => setSubForm({ ...subForm, confirmPassword: e.target.value })}
                    placeholder="Confirm password"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
                <button
                  type="button"
                  onClick={() => setSelectedStationForSub(null)}
                  className="btn btn-outline"
                >
                  {language === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-primary">
                  {language === 'kn' ? 'ಅಧಿಕಾರಿ ಖಾತೆಯನ್ನು ಉಳಿಸಿ' : 'Save Officer Account'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Edit Subordinate Officer Modal */}
      {editSubOfficer && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '8px', maxWidth: '500px', width: '90%', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Edit2 size={18} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಅಧಿಕಾರಿ ವಿವರಗಳನ್ನು ಎಡಿಟ್ ಮಾಡಿ' : 'Edit Subordinate Officer Details'}</span>
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              {language === 'kn' ? 'ಅಧಿಕಾರಿ ಖಾತೆಯ ಮಾಹಿತಿಯನ್ನು ನವೀಕರಿಸಿ.' : 'Update officer profile information.'}
            </p>

            <form onSubmit={handleUpdateSubOfficer} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label>{language === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Full Name'} *</label>
                <input
                  type="text"
                  required
                  value={editSubForm.fullName}
                  onChange={(e) => setEditSubForm({ ...editSubForm, fullName: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>{language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation'}</label>
                <select
                  value={editSubForm.designation}
                  onChange={(e) => setEditSubForm({ ...editSubForm, designation: e.target.value })}
                >
                  {policeRanksList.map((r) => {
                    const val = typeof r === 'object' && r !== null ? r.value : r;
                    const lbl = typeof r === 'object' && r !== null ? (language === 'kn' ? (r.labelKn || r.value) : (r.labelEn || r.value)) : r;
                    return <option key={val} value={val}>{lbl}</option>;
                  })}
                </select>
              </div>



              <div className="form-group">
                <label>{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile Number'}</label>
                <input
                  type="text"
                  value={editSubForm.mobileNumber}
                  onChange={(e) => setEditSubForm({ ...editSubForm, mobileNumber: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>{language === 'kn' ? 'ಹೊಸ ಗುಪ್ತಪದ (ಐಚ್ಛಿಕ)' : 'New Password (Optional)'}</label>
                <input
                  type="password"
                  placeholder={language === 'kn' ? 'ಬದಲಾಯಿಸದೇ ಇರಲು ಖಾಲಿ ಬಿಡಿ' : 'Leave blank to keep same'}
                  value={editSubForm.password}
                  onChange={(e) => setEditSubForm({ ...editSubForm, password: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setEditSubOfficer(null)}
                  className="btn btn-outline"
                >
                  {language === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-primary">
                  {language === 'kn' ? 'ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಿ' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Station & SI Modal */}
      {editStation && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '8px', maxWidth: '600px', width: '90%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Edit2 size={18} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಠಾಣೆ ಮತ್ತು ಪಿಎಸ್‌ಐ ವಿವರ ಎಡಿಟ್ ಮಾಡಿ' : 'Edit Station & SI Details'}</span>
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              {language === 'kn' ? 'ಠಾಣೆಯ ವಿವರಗಳು ಹಾಗೂ ಪಿಎಸ್‌ಐ ಖಾತೆಯನ್ನು ನವೀಕರಿಸಿ.' : 'Update station details and station in-charge SI profile.'}
            </p>

            <form onSubmit={handleUpdateStationSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="dev-grid-2" style={{ marginBottom: 0 }}>
                <div className="form-group">
                  <label>{language === 'kn' ? 'ಠಾಣೆಯ ಹೆಸರು' : 'Station Name'} *</label>
                  <input
                    type="text"
                    required
                    value={editStationForm.stationName}
                    onChange={(e) => setEditStationForm({ ...editStationForm, stationName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>{language === 'kn' ? 'ಜಿಲ್ಲೆ' : 'District'}</label>
                  <select
                    value={editStationForm.district}
                    onChange={(e) => setEditStationForm({ ...editStationForm, district: e.target.value })}
                  >
                    {districtsList.map((d) => {
                      const val = typeof d === 'object' && d !== null ? d.value : d;
                      const lbl = typeof d === 'object' && d !== null ? (language === 'kn' ? (d.labelKn || d.value) : (d.labelEn || d.value)) : d;
                      return <option key={val} value={val}>{lbl}</option>;
                    })}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>{language === 'kn' ? 'ಠಾಣೆಯ ವಿಳಾಸ' : 'Station Address'}</label>
                <input
                  type="text"
                  value={editStationForm.address}
                  onChange={(e) => setEditStationForm({ ...editStationForm, address: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>{language === 'kn' ? 'ಸಂಪರ್ಕ ಸಂಖ್ಯೆ' : 'Station Contact Phone'}</label>
                <input
                  type="text"
                  value={editStationForm.contactNumber}
                  onChange={(e) => setEditStationForm({ ...editStationForm, contactNumber: e.target.value })}
                />
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--color-border)', margin: '0.5rem 0' }} />

              <h4 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? 'ಠಾಣಾಧಿಕಾರಿ (ಪಿಎಸ್‌ಐ) ಪ್ರೊಫೈಲ್' : 'Station In-Charge (SI) Profile'}
              </h4>

              <div className="dev-grid-2" style={{ marginBottom: 0 }}>
                <div className="form-group">
                  <label>{language === 'kn' ? 'ಪಿಎಸ್‌ಐ ಹೆಸರು' : 'SI Full Name'} *</label>
                  <input
                    type="text"
                    required
                    value={editStationForm.siName}
                    onChange={(e) => setEditStationForm({ ...editStationForm, siName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>{language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation'}</label>
                  <select
                    value={editStationForm.siDesignation}
                    onChange={(e) => setEditStationForm({ ...editStationForm, siDesignation: e.target.value })}
                  >
                    {policeRanksList.map((r) => {
                      const val = typeof r === 'object' && r !== null ? r.value : r;
                      const lbl = typeof r === 'object' && r !== null ? (language === 'kn' ? (r.labelKn || r.value) : (r.labelEn || r.value)) : r;
                      return <option key={val} value={val}>{lbl}</option>;
                    })}
                  </select>
                </div>
              </div>

              <div className="dev-grid-2">
                <div className="form-group">
                  <label>Official Mobile Number</label>
                  <input
                    type="tel"
                    maxLength={10}
                    inputMode="numeric"
                    value={editStationForm.siMobile}
                    onChange={(e) => setEditStationForm({ ...editStationForm, siMobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <label>SI System Password (Optional)</label>
                <input
                  type="password"
                  placeholder="Leave blank to keep existing password"
                  value={editStationForm.siPassword}
                  onChange={(e) => setEditStationForm({ ...editStationForm, siPassword: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setEditStation(null)}
                  className="btn btn-outline"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Station & SI Details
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
          <strong>DEVELOPER MODE SECURITY NOTICE:</strong> This panel is highly restricted and only accessible to developers. Seeding new station profiles establishes the central operational scope for the database. Misconfiguration will prevent station officers from registering cases or logging in.
        </div>
      </div>

      {/* Professional Police Delete Confirmation Modal */}
      <PoliceModal
        isOpen={deleteModalConfig.isOpen}
        onClose={() => setDeleteModalConfig({ isOpen: false, type: '', id: '', text: '' })}
        onConfirm={confirmDeleteTarget}
        title={deleteModalConfig.type === 'station' ? (language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆಯನ್ನು ಅಳಿಸಬೇಕೇ?' : 'Delete Police Station Profile?') : (language === 'kn' ? 'ಅಡ್ಮಿನ್ ಖಾತೆಯನ್ನು ಅಳಿಸಬೇಕೇ?' : 'Delete System Admin Account?')}
        message={deleteModalConfig.text}
        confirmText={language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}
        variant="danger"
        loading={loading}
      />

      {/* Option 1 Professional Police Alert Modal */}
      <PoliceModal
        isOpen={alertConfig.isOpen}
        onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
        title={alertConfig.title}
        message={alertConfig.message}
        confirmText={language === 'kn' ? 'ಸರಿ' : 'OK'}
        showCancel={false}
        variant={alertConfig.variant}
      />
    </div>
  );
};

export default DeveloperPanel;



