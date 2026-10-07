import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  CheckCircle, ShieldCheck, Building2, UserCheck, Shield,
  Calendar, Printer, PlusCircle, Home, FolderCheck, FileText,
  Copy, Check, Paperclip, Scale
} from 'lucide-react';
import { API_BASE_URL } from '../../config';
import { fmtIST } from '../../utils/istTime';

export const Step6_WitnessFinalizePrint = ({
  witnessId,
  witnessRecord,
  draftData,
  onFinalizeSuccess
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { user } = useAuth();

  const [copied, setCopied] = useState(false);
  const [finalizedRef, setFinalizedRef] = useState(witnessRecord?.witness_ref_no || null);

  useEffect(() => {
    localStorage.removeItem('kavach_active_witness_id');
  }, []);

  useEffect(() => {
    if (witnessRecord?.witness_ref_no) {
      setFinalizedRef(witnessRecord.witness_ref_no);
    }
  }, [witnessRecord]);

  const docket = draftData || witnessRecord || {};

  const getOfficialRef = () => {
    if (finalizedRef && finalizedRef.startsWith('WS/')) return finalizedRef;
    if (witnessRecord?.witness_ref_no && witnessRecord.witness_ref_no.startsWith('WS/')) return witnessRecord.witness_ref_no;
    const rawCNo = String(docket.crime_number || witnessRecord?.crime_number || '1');
    const cNo = rawCNo.includes('/') ? rawCNo.split('/')[0].trim() : rawCNo.trim();
    const cYr = docket.crime_year || witnessRecord?.crime_year || 2026;
    return `WS/${cNo}/${cYr}/01`;
  };

  const officialRef = getOfficialRef();

  const handleCopyRef = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(officialRef);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePrintPdf = () => {
    const targetId = witnessId || witnessRecord?.id;
    if (!targetId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/witness/${encodeURIComponent(targetId)}/pdf${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handleRegisterNew = () => {
    localStorage.removeItem('kavach_active_witness_id');
    navigate('/witness/new');
  };

  const stationName = language === 'kn'
    ? (user?.stationKn || witnessRecord?.police_station_name || draftData?.police_station_name || '')
    : (witnessRecord?.police_station_name || draftData?.police_station_name || user?.station || '');

  const officerName = language === 'kn'
    ? (witnessRecord?.io_name || draftData?.io_name || user?.nameKn || user?.name || '')
    : (witnessRecord?.io_name || draftData?.io_name || user?.name || '');

  const officerKgid = user?.kgidNumber || user?.kgid || '';
  const registeredDate = fmtIST(witnessRecord?.updated_at || witnessRecord?.created_at || new Date());
  const evidenceCount = (draftData?.supporting_documents || witnessRecord?.supporting_documents || []).length;

  const CATEGORY_MAP = {
    general_witness: { kn: 'ಸಾಮಾನ್ಯ ಸಾಕ್ಷಿ', en: 'General Witness' },
    eye_witness: { kn: 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿ ಸಾಕ್ಷಿ', en: 'Eye Witness' },
    injured_witness: { kn: 'ಗಾಯಾಳು ಸಾಕ್ಷಿ', en: 'Injured Witness' },
    panchanama_witness: { kn: 'ಮಹಜರ್ / ಪಂಚ ಸಾಕ್ಷಿ', en: 'Panchanama Witness' },
    official_witness: { kn: 'ಅಧಿಕೃತ / ಪೊಲೀಸ್ ಸಾಕ್ಷಿ', en: 'Official Witness' },
    expert_witness: { kn: 'ತಜ್ಞ ಸಾಕ್ಷಿ', en: 'Expert Witness' }
  };

  const catObj = CATEGORY_MAP[docket.statement_category || 'general_witness'] || { kn: 'ಸಾಮಾನ್ಯ ಸಾಕ್ಷಿ', en: 'General Witness' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>

      {/* Success Card */}
      <div style={{
        maxWidth: '840px', margin: '0 auto', width: '100%', background: '#ffffff',
        borderRadius: '12px', border: '1px solid var(--color-border)',
        boxShadow: 'var(--box-shadow-subtle)', textAlign: 'left', overflow: 'hidden'
      }}>
        {/* Top Accent Bar */}
        <div style={{ height: '5px', background: 'linear-gradient(90deg, #16a34a 0%, var(--color-saffron) 50%, var(--color-navy) 100%)' }} />

        <div className="registration-success-body" style={{ padding: '2rem' }}>
          {/* Header */}
          <div className="registration-success-header" style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '1.25rem' }}>
            <div style={{
              width: '46px', height: '46px', borderRadius: '50%',
              background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#16a34a',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              <CheckCircle size={26} />
            </div>
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--color-navy)', margin: '0 0 3px 0' }}>
                {language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿದೆ' : 'Witness Statement Successfully Registered'}
              </h2>
              <span style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                ✓ {language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್. ನೋಂದಣಿ ಶಾಖೆ' : 'KARNATAKA STATE POLICE • SEC 180 BNSS WITNESS REGISTRY'}
              </span>
            </div>
          </div>

          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', lineHeight: '1.6', margin: '0 0 1.5rem 0' }}>
            {language === 'kn'
              ? 'ಕಲಂ 180 ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS, 2023) ಅನ್ವಯ ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆಯನ್ನು ಅಧಿಕೃತವಾಗಿ ದಾಖಲಿಸಿ, ಡಿಜಿಟಲ್ ನೋಂದಣಿ ವಹಿಯಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಅಂತಿಮಗೊಳಿಸಲಾಗಿದೆ.'
              : 'The witness statement under Section 180 of the Bharatiya Nagarik Suraksha Sanhita (BNSS, 2023) has been officially recorded and securely registered in the police registry.'}
          </p>

          {/* Official Reference Box (Centered, No Copy Button) */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={16} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಅಧಿಕೃತ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'OFFICIAL WITNESS STATEMENT REFERENCE NUMBER'}</span>
            </div>
            <div className="official-ref-box">
              <div className="official-ref-text">{officialRef}</div>
              <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                {language === 'kn' ? '* ನ್ಯಾಯಾಲಯದ ದೋಷಾರೋಪಣಾ ಪಟ್ಟಿ (Chargesheet) ಸಲ್ಲಿಕೆಗೆ ಈ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯ' : '* Mandatory official reference for charge sheet submission'}
              </div>
            </div>
          </div>

          {/* Summary Grid */}
          <div style={{ marginBottom: '1.5rem' }}>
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
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{stationName || '—'}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Shield size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಗುನ್ನಾ ಸಂಖ್ಯೆ' : 'CRIME NUMBER'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                      {docket.crime_number || ''} / {docket.crime_year || 2026}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Scale size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಹೇಳಿಕೆ ವರ್ಗ' : 'STATEMENT CATEGORY'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? catObj.kn : catObj.en}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <UserCheck size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ' : 'INVESTIGATING OFFICER'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{officerName || '—'}</span>
                    {officerKgid && <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)' }}>KGID: {officerKgid}</div>}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Calendar size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ದಿನಾಂಕ' : 'DATE'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{registeredDate}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dedicated Witness Profile & Demographics Card (Matches Inquest Panch Card) */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              {language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು' : 'WITNESS PROFILE & STATEMENT DETAILS'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
              {/* Card 1: Witness Identity & Demographics */}
              <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                <div style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                  {language === 'kn' ? 'ಸಾಕ್ಷಿದಾರ' : 'Witness'}: {docket.witness_name || '—'}
                </div>
                {docket.witness_relative_name && (
                  <div style={{ fontSize: '12px', color: '#334155', marginTop: '2px' }}>
                    {docket.witness_relation_type || (language === 'kn' ? 'ತಂದೆ' : 'Father')}: {docket.witness_relative_name}
                  </div>
                )}
                <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                  {docket.witness_age && `${language === 'kn' ? 'ವ' : 'Age'}: ${docket.witness_age} ${language === 'kn' ? 'ವರ್ಷ' : 'yrs'}`}
                  {docket.witness_caste && ` | ${language === 'kn' ? 'ಜಾ' : 'Caste'}: ${docket.witness_caste}`}
                  {docket.witness_occupation && ` | ${language === 'kn' ? 'ವೃ' : 'Occ'}: ${docket.witness_occupation}`}
                </div>
              </div>

              {/* Card 2: Address, Contact & Attestation */}
              <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                <div style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                  {language === 'kn' ? 'ವಿಳಾಸ' : 'Address'}: {docket.witness_address || '—'}
                </div>
                {docket.witness_mobile && (
                  <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '2px' }}>
                    {language === 'kn' ? 'ಮೊಬೈಲ್' : 'Mobile'}: <strong>{docket.witness_mobile}</strong>
                  </div>
                )}
                <div style={{ fontSize: '11px', color: '#15803d', fontWeight: '600', marginTop: '4px' }}>
                  ✓ {language === 'kn' ? 'ಕಲಂ 180(2) BNSS - ಓ.ಹೇ.ಕೇ.ಸ.ಇ. (ಸಹಿ ರಹಿತ ಸಮ್ಮತಿ)' : 'Sec 180(2) BNSS - O.H.K.S.I. Statutory Compliance'}
                </div>
              </div>
            </div>

            {evidenceCount > 0 && (
              <div style={{ marginTop: '10px', padding: '8px 12px', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Paperclip size={14} style={{ color: '#0284c7' }} />
                <span style={{ fontSize: '11.5px', fontWeight: '600', color: '#0369a1' }}>
                  {language === 'kn'
                    ? `${evidenceCount} ಡಿಜಿಟಲ್ ಪುರಾವೆ ದಾಖಲೆಗಳನ್ನು (SHA-256 ಹ್ಯಾಶ್ ಸಹಿತ) ಲಗತ್ತಿಸಲಾಗಿದೆ.`
                    : `${evidenceCount} supporting documents attached with forensic SHA-256 hashes.`}
                </span>
              </div>
            )}
          </div>

          {/* Action Buttons Aligned Exactly to Card (1x4 Grid) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '0.75rem',
              marginTop: '0.5rem',
              width: '100%'
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handlePrintPdf}
              style={{
                padding: '10px 12px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontSize: '13px',
                fontWeight: '700',
                width: '100%',
                whiteSpace: 'nowrap'
              }}
            >
              <Printer size={16} style={{ flexShrink: 0 }} />
              <span>{language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ PDF' : 'Print Statement PDF'}</span>
            </button>

            <button
              type="button"
              className="btn btn-outline"
              onClick={handleRegisterNew}
              style={{
                padding: '10px 12px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontSize: '13px',
                fontWeight: '600',
                width: '100%',
                whiteSpace: 'nowrap'
              }}
            >
              <PlusCircle size={16} style={{ flexShrink: 0 }} />
              <span>{language === 'kn' ? 'ಹೊಸ ಹೇಳಿಕೆ' : 'New Witness'}</span>
            </button>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/witness-registry')}
              style={{
                padding: '10px 12px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontSize: '13px',
                fontWeight: '600',
                width: '100%',
                whiteSpace: 'nowrap'
              }}
            >
              <FolderCheck size={16} style={{ flexShrink: 0 }} />
              <span>{language === 'kn' ? 'ಸಾಕ್ಷಿ ರಿಜಿಸ್ಟ್ರಿ' : 'Witness Registry'}</span>
            </button>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/dashboard')}
              style={{
                padding: '10px 12px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontSize: '13px',
                fontWeight: '600',
                width: '100%',
                whiteSpace: 'nowrap'
              }}
            >
              <Home size={16} style={{ flexShrink: 0 }} />
              <span>{language === 'kn' ? 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Dashboard'}</span>
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Step6_WitnessFinalizePrint;
