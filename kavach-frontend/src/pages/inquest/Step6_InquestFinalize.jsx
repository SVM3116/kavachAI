import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  CheckCircle, ShieldCheck, Building2, UserCheck, Shield,
  Calendar, Printer, PlusCircle, Home, FolderCheck, Skull
} from 'lucide-react';
import { API_BASE_URL } from '../../config';
import { fmtIST } from '../../utils/istTime';

export const Step6_InquestFinalize = ({
  inquestId,
  inquestRecord,
  draftData,
  onFinalizeSuccess
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { user } = useAuth();

  const [finalizedRef, setFinalizedRef] = useState(inquestRecord?.inquest_ref_no || null);

  useEffect(() => {
    localStorage.removeItem('kavach_active_inquest_id');
  }, []);

  useEffect(() => {
    if (inquestRecord?.inquest_ref_no) setFinalizedRef(inquestRecord.inquest_ref_no);
  }, [inquestRecord]);

  const docket = draftData || inquestRecord || {};

  const getOfficialRef = () => {
    if (finalizedRef && finalizedRef.startsWith('INQ/')) return finalizedRef;
    if (inquestRecord?.inquest_ref_no && inquestRecord.inquest_ref_no.startsWith('INQ/')) return inquestRecord.inquest_ref_no;
    const rawCNo = String(docket.crime_number || inquestRecord?.crime_number || '1');
    const cNo = rawCNo.includes('/') ? rawCNo.split('/')[0].trim() : rawCNo.trim();
    const cYr = docket.crime_year || inquestRecord?.crime_year || 2026;
    return `INQ/${cNo}/${cYr}/1`;
  };

  const handlePrintPdf = () => {
    const targetId = inquestId || inquestRecord?.id;
    if (!targetId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/inquest/${encodeURIComponent(targetId)}/pdf${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handleRegisterNew = () => {
    localStorage.removeItem('kavach_active_inquest_id');
    navigate('/inquest/new');
  };

  const panchas = docket.panchas || [];
  const stationName = language === 'kn'
    ? (user?.stationKn || inquestRecord?.police_station_name || draftData?.police_station_name || '')
    : (inquestRecord?.police_station_name || draftData?.police_station_name || user?.station || '');

  const officerName = language === 'kn'
    ? (inquestRecord?.io_name || draftData?.io_name || user?.nameKn || user?.name || '')
    : (inquestRecord?.io_name || draftData?.io_name || user?.name || '');

  const officerKgid = user?.kgidNumber || user?.kgid || '';
  const registeredDate = fmtIST(inquestRecord?.updated_at || inquestRecord?.created_at || new Date());
  const officialRef = getOfficialRef();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>

      {/* Success Card */}
      <div style={{
        maxWidth: '820px', margin: '0 auto', padding: 0, background: '#ffffff',
        borderRadius: '12px', border: '1px solid var(--color-border)',
        boxShadow: 'var(--box-shadow-subtle)', textAlign: 'left', overflow: 'hidden'
      }}>
        {/* Top Accent Bar */}
        <div style={{ height: '5px', background: 'linear-gradient(90deg, #16a34a 0%, var(--color-saffron) 50%, var(--color-navy) 100%)' }} />

        <div className="registration-success-body">
          {/* Header */}
          <div className="registration-success-header">
            <div style={{
              width: '44px', height: '44px', borderRadius: '50%',
              background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#16a34a',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              <CheckCircle size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--color-navy)', margin: '0 0 2px 0' }}>
                {language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿ ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿದೆ' : 'Inquest Report Successfully Registered'}
              </h2>
              <span style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                ✓ {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಇನ್‌ಕ್ವೆಸ್ಟ್ ನೋಂದಣಿ ಶಾಖೆ' : 'KARNATAKA STATE POLICE INQUEST REGISTRY'}
              </span>
            </div>
          </div>

          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', lineHeight: '1.6', margin: '0 0 1.5rem 0' }}>
            {language === 'kn'
              ? 'ನಮೂನೆ 145 ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿಯನ್ನು ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಇನ್‌ಕ್ವೆಸ್ಟ್ ನೋಂದಣಿಯಲ್ಲಿ ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ.'
              : 'The Form 145 Inquest Report has been successfully logged into the Karnataka Police Inquest Registry.'}
          </p>

          {/* Official Reference */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={15} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಅಧಿಕೃತ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'OFFICIAL INQUEST REFERENCE NUMBER'}</span>
            </div>
            <div className="official-ref-box">
              <div className="official-ref-text">{officialRef}</div>
              <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                {language === 'kn' ? '* ಭವಿಷ್ಯದ ಎಲ್ಲ ವಿಚಾರಣೆಗಳಿಗೆ ಈ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯ' : '* Mandatory reference for all future inquiries'}
              </div>
            </div>
          </div>

          {/* Summary Grid */}
          <div style={{ marginBottom: '1.75rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              {language === 'kn' ? 'ನೋಂದಣಿ ಸಾರಾಂಶ ದಾಖಲೆ' : 'REGISTRATION SUMMARY RECORD'}
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid var(--color-border)', borderRadius: '10px', padding: '1rem 1.25rem' }}>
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
                  <Shield size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಗುನ್ನಾ ಸಂಖ್ಯೆ' : 'CRIME NUMBER'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                      {docket.crime_number || ''} / {docket.crime_year || ''}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Skull size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಮೃತ ವ್ಯಕ್ತಿ' : 'DECEASED'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                      {docket.deceased_name || (language === 'kn' ? 'ಅಜ್ಞಾತ' : 'Unknown')}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <UserCheck size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ' : 'INVESTIGATING OFFICER'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{officerName}</span>
                    {officerKgid && <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)' }}>KGID: {officerKgid}</div>}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Calendar size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ದಿನಾಂಕ' : 'DATE'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{docket.inspection_date || registeredDate}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Panch Witnesses */}
          {panchas.length > 0 && (
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                {language === 'kn' ? 'ಪಂಚರ ವಿವರಗಳು' : 'PANCH WITNESS DETAILS'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '10px' }}>
                {panchas.map((p, i) => (
                  <div key={i} style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? `ಪಂಚ ${i + 1}` : `Panch ${i + 1}`}: {p.full_name || '—'}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                      {p.age && `ವ: ${p.age}`} {p.caste && `| ಜಾ: ${p.caste}`} {p.occupation && `| ವೃ: ${p.occupation}`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button className="btn btn-primary" onClick={handlePrintPdf} style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
              <Printer size={16} /> {language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿ PDF' : 'Print Inquest Report PDF'}
            </button>

            <button className="btn btn-outline" onClick={handleRegisterNew} style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
              <PlusCircle size={16} /> {language === 'kn' ? 'ಹೊಸ ಇನ್‌ಕ್ವೆಸ್ಟ್' : 'New Inquest'}
            </button>

            <button className="btn btn-outline" onClick={() => navigate('/inquest-registry')} style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
              <FolderCheck size={16} /> {language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ರಿಜಿಸ್ಟ್ರಿ' : 'Inquest Registry'}
            </button>

            <button className="btn btn-outline" onClick={() => navigate('/dashboard')} style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
              <Home size={16} /> {language === 'kn' ? 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Dashboard'}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Step6_InquestFinalize;
