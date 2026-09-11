import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  CheckCircle,
  ShieldCheck,
  Building2,
  UserCheck,
  Shield,
  Calendar,
  Printer,
  PlusCircle,
  Home,
  FolderCheck
} from 'lucide-react';
import { API_BASE_URL } from '../../config';
import { fmtIST } from '../../utils/istTime';

export const Step7_FinalizeAndPrintView = ({
  panchanamaId,
  panchanamaRecord,
  draftData,
  onBack,
  onFinalizeSuccess
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { user } = useAuth();

  const [finalizedRef, setFinalizedRef] = useState(
    panchanamaRecord?.panchanama_ref_no || null
  );

  useEffect(() => {
    if (panchanamaRecord?.panchanama_ref_no) {
      setFinalizedRef(panchanamaRecord.panchanama_ref_no);
    }
  }, [panchanamaRecord]);

  const docket = draftData || panchanamaRecord || {};
  const pType = docket.panchanama_type || 'spot_panchanama';
  const typeNames = {
    spot_panchanama: { kn: 'ಸ್ಥಳ ಪಂಚನಾಮೆ', en: 'Spot Panchanama' },
    seizure_panchanama: { kn: 'ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ', en: 'Vehicle Seizure Panchanama' },
    search_raid_panchanama: { kn: 'ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ ಪಂಚನಾಮೆ', en: 'Search & Recovery Panchanama' },
    digital_panchanama: { kn: 'ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ ಪಂಚನಾಮೆ', en: 'Digital Evidence Seizure Panchanama' },
    property_release_panchanama: { kn: 'ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ', en: 'Property Release Panchanama' }
  };
  const activeTypeName = typeNames[pType] || typeNames.spot_panchanama;

  const getOfficialRef = () => {
    if (finalizedRef && finalizedRef.startsWith('PNCH/')) return finalizedRef;
    if (panchanamaRecord?.panchanama_ref_no && panchanamaRecord.panchanama_ref_no.startsWith('PNCH/')) {
      return panchanamaRecord.panchanama_ref_no;
    }
    const rawCNo = String(docket.crime_number || panchanamaRecord?.crime_number || '6');
    const cNo = rawCNo.includes('/') ? rawCNo.split('/')[0].trim() : rawCNo.trim();
    const cYr = docket.crime_year || panchanamaRecord?.crime_year || 2026;
    return `PNCH/${cNo}/${cYr}/1`;
  };

  const handlePrintPdf = () => {
    const targetId = panchanamaId || panchanamaRecord?.id;
    if (!targetId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/${targetId}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handlePrintNotice = (panchOrder) => {
    const targetId = panchanamaId || panchanamaRecord?.id;
    if (!targetId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/notice/${targetId}/${panchOrder}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handlePrintConsent = (panchOrder) => {
    const targetId = panchanamaId || panchanamaRecord?.id;
    if (!targetId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/consent/${targetId}/${panchOrder}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handleRegisterNew = () => {
    localStorage.removeItem('kavach_active_panchanama_id');
    navigate('/panchanama/new');
  };

  const panchas = docket.panchas || [];
  const p1Name = panchas[0]?.full_name || 'ಪಂಚರು #೧';
  const p2Name = panchas[1]?.full_name || 'ಪಂಚರು #೨';

  // Resolved metadata for Registration Summary Record
  const stationName = language === 'kn'
    ? (user?.stationKn || panchanamaRecord?.police_station_name || draftData?.police_station_name || 'APMC')
    : (panchanamaRecord?.police_station_name || draftData?.police_station_name || user?.station || 'APMC');

  const officerName = language === 'kn'
    ? (panchanamaRecord?.io_name || draftData?.io_name || user?.nameKn || user?.name || 'ನಿರಂಜನ್')
    : (panchanamaRecord?.io_name || draftData?.io_name || user?.name || user?.fullName || 'NIRANJAN');

  const officerKgid = user?.kgidNumber || user?.kgid || 'KGID-1000002';
  const registeredDate = fmtIST(panchanamaRecord?.updated_at || panchanamaRecord?.created_at || new Date());
  const officialRef = getOfficialRef();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>

      {/* ── Official Karnataka State Police Registration Success Card ──────── */}
      <div className="registration-success-card" style={{
        maxWidth: '820px',
        margin: '0 auto',
        padding: '0',
        background: '#ffffff',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        boxShadow: 'var(--box-shadow-subtle)',
        textAlign: 'left',
        overflow: 'hidden'
      }}>
        {/* Top Accent Bar (Green to Saffron to Navy) */}
        <div style={{
          height: '5px',
          background: 'linear-gradient(90deg, #16a34a 0%, var(--color-saffron) 50%, var(--color-navy) 100%)'
        }} />

        <div className="registration-success-body">
          {/* Header Banner */}
          <div className="registration-success-header">
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#16a34a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <CheckCircle size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--color-navy)', margin: '0 0 2px 0' }}>
                {language === 'kn' ? `${activeTypeName.kn} ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿದೆ` : 'Panchanama Successfully Registered'}
              </h2>
              <span style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                ✓ {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಪಂಚನಾಮೆ ನೋಂದಣಿ ಶಾಖೆ' : 'KARNATAKA STATE POLICE PANCHANAMA REGISTRY'}
              </span>
            </div>
          </div>

          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', lineHeight: '1.6', margin: '0 0 1.5rem 0' }}>
            {language === 'kn'
              ? 'ಸ್ಥಳ ಪಂಚನಾಮೆಯನ್ನು ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಪಂಚನಾಮೆ ನೋಂದಣಿಯಲ್ಲಿ ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ. ಮುಂದಿನ ಎಲ್ಲಾ ಶಾಸನಬದ್ಧ ವ್ಯವಹರಣೆಗಳು, ತನಿಖಾ ದಾಖಲೆಗಳು ಹಾಗೂ ನ್ಯಾಯಾಲಯ ಸಲ್ಲಿಕೆಗೆ ಈ ಕೆಳಗಿನ ಅಧಿಕೃತ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆಯನ್ನು ಬಳಸಿ.'
              : 'The panchanama has been officially logged into the Karnataka Police Panchanama Registry. Use the generated Panchanama Reference Number below for all future legal correspondence, investigation files, and case tracking.'}
          </p>

          {/* Section 1 — Official Panchanama Reference Number Badge: PNCH/{CRIME_NO}/{YEAR}/{SEQ} */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={15} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಅಧಿಕೃತ ಪಂಚನಾಮೆ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'OFFICIAL PANCHANAMA REFERENCE NUMBER'}</span>
            </div>
            <div className="official-ref-box">
              <div className="official-ref-text">
                {officialRef}
              </div>
              <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                {language === 'kn' ? '* ಭವಿಷ್ಯದ ಪ್ರತಿಯೊಂದು ವಿಚಾರಣೆ ಮತ್ತು ನ್ಯಾಯಾಲಯ ಸಲ್ಲಿಕೆಗೂ ಈ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯವಾಗಿದೆ' : '* Mandatory reference for all future inquiries and case status tracking'}
              </div>
            </div>
          </div>

          {/* Section 2 — Registration Summary Grid (Exact Match to Complaint Module) */}
          <div style={{ marginBottom: '1.75rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              {language === 'kn' ? 'ನೋಂದಣಿ ಸಾರಾಂಶ ದಾಖಲೆ' : 'REGISTRATION SUMMARY RECORD'}
            </div>
            <div style={{
              background: '#f8fafc',
              border: '1px solid var(--color-border)',
              borderRadius: '10px',
              padding: '1rem 1.25rem'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Building2 size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'POLICE STATION'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{stationName}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <UserCheck size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ (IO)' : 'REGISTERING OFFICER'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{officerName}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Shield size={18} style={{ color: 'var(--color-saffron)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಕೆಜಿಐಡಿ ಸಂಖ್ಯೆ' : 'KGID NUMBER'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{officerKgid}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Calendar size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ನೋಂದಾಯಿಸಿದ ಸಮಯ' : 'REGISTERED ON'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{registeredDate}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3 — Available Actions Matrix */}
          <div>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px' }}>
              {language === 'kn' ? 'ಲಭ್ಯವಿರುವ ಕ್ರಮಗಳು' : 'AVAILABLE ACTIONS'}
            </div>
            <div className="success-actions-grid">
              {/* 1. Print Panchanama */}
              <button
                type="button"
                onClick={handlePrintPdf}
                style={{
                  background: 'var(--color-navy)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out',
                  boxShadow: '0 2px 8px rgba(11, 25, 44, 0.2)'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#1e3a5f'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = 'var(--color-navy)'}
              >
                <Printer size={16} />
                <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ ಮುದ್ರಿಸಿ' : 'Print Panchanama'}</span>
              </button>

              {/* 2. Panch 1 Notice */}
              <button
                type="button"
                onClick={() => handlePrintNotice(1)}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <Printer size={16} />
                <span>{language === 'kn' ? `ಪಂಚ ೧ ನೋಟಿಸ್ (${p1Name})` : `Panch 1 Notice (${p1Name})`}</span>
              </button>

              {/* 3. Panch 2 Notice */}
              <button
                type="button"
                onClick={() => handlePrintNotice(2)}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <Printer size={16} />
                <span>{language === 'kn' ? `ಪಂಚ ೨ ನೋಟಿಸ್ (${p2Name})` : `Panch 2 Notice (${p2Name})`}</span>
              </button>

              {/* 4. Panch 1 Consent */}
              <button
                type="button"
                onClick={() => handlePrintConsent(1)}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <Printer size={16} />
                <span>{language === 'kn' ? `ಪಂಚ ೧ ಒಪ್ಪಿಗೆ (${p1Name})` : `Panch 1 Consent (${p1Name})`}</span>
              </button>

              {/* 5. Panch 2 Consent */}
              <button
                type="button"
                onClick={() => handlePrintConsent(2)}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <Printer size={16} />
                <span>{language === 'kn' ? `ಪಂಚ ೨ ಒಪ್ಪಿಗೆ (${p2Name})` : `Panch 2 Consent (${p2Name})`}</span>
              </button>

              {/* 6. Go to Registry */}
              <button
                type="button"
                onClick={() => navigate('/panchanama-registry')}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <FolderCheck size={16} />
                <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ ರಿಜಿಸ್ಟ್ರಿಗೆ ಹೋಗಿ' : 'Go to Panchanama Registry'}</span>
              </button>

              {/* 7. Register New Panchanama */}
              <button
                type="button"
                onClick={handleRegisterNew}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-saffron)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = 'var(--color-saffron-pale)'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <PlusCircle size={16} style={{ color: 'var(--color-saffron)' }} />
                <span>{language === 'kn' ? 'ಹೊಸ ಪಂಚನಾಮೆ ನೋಂದಣಿ' : 'Register New Panchanama'}</span>
              </button>

              {/* 8. Return to Dashboard */}
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <Home size={16} />
                <span>{language === 'kn' ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Return to Dashboard'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

export const Step6_FinalizeAndPrintView = Step7_FinalizeAndPrintView;
export const Step5_FinalizeAndPrintView = Step7_FinalizeAndPrintView;
export default Step7_FinalizeAndPrintView;
