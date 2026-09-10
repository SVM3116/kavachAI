import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Shield, Printer, Download, CheckCircle, FileText, ArrowLeft, Copy, Check, ExternalLink, Building, Calendar, Users, MapPin, FolderCheck } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';

export const Step6_FinalizeAndPrintView = ({
  panchanamaId,
  panchanamaRecord,
  draftData,
  onBack,
  onFinalizeSuccess
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const [finalizedRef, setFinalizedRef] = useState(
    panchanamaRecord?.status === 'finalized' ? (panchanamaRecord?.panchanama_ref_no || null) : null
  );
  const [isFinalizedSuccess, setIsFinalizedSuccess] = useState(panchanamaRecord?.status === 'finalized');
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState('');

  const isAlreadyFinalized = panchanamaRecord?.status === 'finalized' || isFinalizedSuccess;

  const handleFinalize = async () => {
    if (!panchanamaId) return;
    setIsFinalizing(true);
    setError('');

    try {
      const token = localStorage.getItem('kavach_token');
      const res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/finalize`, {
        id: panchanamaId
      }, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (res.data && res.data.status === 'success') {
        const allocatedRef = res.data.panchanama_ref_no;
        setFinalizedRef(allocatedRef);
        setIsFinalizedSuccess(true);
        if (onFinalizeSuccess) onFinalizeSuccess(res.data);
      }
    } catch (err) {
      console.error('Finalize error:', err);
      setError(language === 'kn' ? 'ಅಂತಿಮಗೊಳಿಸುವಿಕೆ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Failed to finalize panchanama.');
    } finally {
      setIsFinalizing(false);
    }
  };

  const handlePrintPdf = () => {
    if (!panchanamaId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/${panchanamaId}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handlePrintNotice = (panchOrder) => {
    if (!panchanamaId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/notice/${panchanamaId}/${panchOrder}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handlePrintConsent = (panchOrder) => {
    if (!panchanamaId) return;
    const token = localStorage.getItem('kavach_token');
    const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/consent/${panchanamaId}/${panchOrder}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    window.open(pdfUrl, '_blank');
  };

  const handleCopyText = () => {
    const textToCopy = draftData?.panchanama_text || `${draftData?.body_paragraph_1 || ''}\n\n${draftData?.body_paragraph_2 || ''}\n\n${draftData?.concluding_paragraph || ''}`.trim() || draftData?.summary_narrative || '';
    navigator.clipboard.writeText(textToCopy);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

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

  const panchas = docket.panchas || [];
  const p1Name = panchas[0]?.full_name || 'ಪಂಚರು #೧';
  const p2Name = panchas[1]?.full_name || 'ಪಂಚರು #೨';
  const evidenceList = docket.supporting_documents || docket.files || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      
      {/* ── Status Banner ──────────────────────────────────────────────────── */}
      <div style={{
        background: isAlreadyFinalized ? 'rgba(22, 163, 74, 0.08)' : '#fffbeb',
        border: `1px solid ${isAlreadyFinalized ? 'rgba(22, 163, 74, 0.3)' : '#fef3c7'}`,
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: isAlreadyFinalized ? '#16a34a' : 'var(--color-saffron)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            {isAlreadyFinalized ? <CheckCircle size={22} /> : <Shield size={22} />}
          </div>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {isAlreadyFinalized
                ? (language === 'kn' ? `${activeTypeName.kn} ಅಧಿಕೃತವಾಗಿ ದಾಖಲಾಗಿದೆ` : `${activeTypeName.en} Officially Finalized & Registered`)
                : (language === 'kn' ? `${activeTypeName.kn} ದೃಢೀಕರಣ ಹಾಗೂ ಅಂತಿಮಗೊಳಿಸುವಿಕೆ` : `Confirm & Finalize ${activeTypeName.en}`)}
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: '2px 0 0 0' }}>
              {isAlreadyFinalized
                ? (language === 'kn' ? `ಅಧಿಕೃತ ಸಂಖ್ಯೆ: ${finalizedRef}` : `Official Reference: ${finalizedRef}`)
                : (language === 'kn' ? 'ಅಂತಿಮಗೊಳಿಸಿದ ನಂತರ ಅಧಿಕೃತ ಪಂಚನಾಮೆ ಸಂಖ್ಯೆ ನಿಗದಿಯಾಗಲಿದೆ.' : 'Finalizing allocates official permanent reference number.')}
            </p>
          </div>
        </div>

        {!isAlreadyFinalized && (
          <button
            type="button"
            onClick={handleFinalize}
            disabled={isFinalizing}
            className="btn btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0.75rem 1.5rem',
              fontWeight: '700',
              fontSize: '13.5px',
              backgroundColor: 'var(--color-saffron)',
              color: 'var(--color-navy)'
            }}
          >
            <Shield size={16} />
            <span>{isFinalizing ? 'Finalizing...' : (language === 'kn' ? 'ಖಚಿತಪಡಿಸಿ ಮತ್ತು ಅಂತಿಮಗೊಳಿಸಿ' : 'Confirm & Finalize')}</span>
          </button>
        )}
      </div>

      {error && (
        <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '0.75rem 1rem', color: '#991b1b', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* ── Summary Details Dossier Card ────────────────────────────────────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.5rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--color-navy)' }} />
            <h4 style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? `${activeTypeName.kn} ದಸ್ತಾವೇಜು ಸಾರಾಂಶ` : `${activeTypeName.en} Dossier Summary`}
            </h4>
          </div>
          {finalizedRef && (
            <span style={{
              background: 'var(--color-navy)',
              color: '#ffffff',
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: '700'
            }}>
              {finalizedRef}
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' }}>ಗುನ್ನೆ ನಂ. / ವರ್ಷ</span>
            <div style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
              {docket.crime_number || 'Draft'} / {docket.crime_year || new Date().getFullYear()}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' }}>ಪೊಲೀಸ್ ಠಾಣೆ</span>
            <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)' }}>
              {docket.police_station_name || 'Police Station'}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' }}>ದಿನಾಂಕ & ಸಮಯ</span>
            <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)' }}>
              {docket.inspection_date} ({docket.start_time || '—'}{docket.end_time ? ` ರಿಂದ ${docket.end_time}` : ''})
            </div>
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' }}>ಕಲಂಗಳು</span>
            <div style={{ fontSize: '12.5px', fontWeight: '600', color: '#b45309' }}>
              {docket.sections_of_law || 'Under Investigation'}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' }}>ತನಿಖಾಧಿಕಾರಿ (IO)</span>
            <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)' }}>
              {docket.io_name || '—'} {docket.io_designation ? `(${docket.io_designation})` : ''}
            </div>
          </div>
        </div>

        {/* Type-Specific Inventory Snippet */}
        {pType === 'seizure_panchanama' && (docket.vehicle_details || docket.type_specific_data?.vehicle_details) && (
          <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
            <strong style={{ color: 'var(--color-navy)' }}>ಜಪ್ತು ವಾಹನ: </strong>
            {(docket.vehicle_details?.make_model || docket.type_specific_data?.vehicle_details?.make_model || '—')} | 
            <strong> ನೋಂದಣಿ ಸಂ: </strong> {(docket.vehicle_details?.registration_no || docket.type_specific_data?.vehicle_details?.registration_no || '—')} | 
            <strong> ಮೌಲ್ಯ: </strong> {(docket.vehicle_details?.approx_value || docket.type_specific_data?.vehicle_details?.approx_value || '—')}
          </div>
        )}

        {pType === 'digital_panchanama' && (docket.digital_details || docket.type_specific_data?.digital_details) && (
          <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
            <strong style={{ color: 'var(--color-navy)' }}>ಡಿಜಿಟಲ್ ಉಪಕರಣ: </strong>
            {(docket.digital_details?.device_make_model || docket.type_specific_data?.digital_details?.device_make_model || '—')} | 
            <strong> IMEI: </strong> {(docket.digital_details?.imei_numbers || docket.type_specific_data?.digital_details?.imei_numbers || '—')}
          </div>
        )}

        {pType === 'property_release_panchanama' && (docket.release_details || docket.type_specific_data?.release_details) && (
          <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
            <strong style={{ color: 'var(--color-navy)' }}>ಸುಪರ್ದಿದಾರರು: </strong>
            {(docket.release_details?.claimant_name || docket.type_specific_data?.release_details?.claimant_name || '—')} | 
            <strong> ಸ್ವತ್ತು: </strong> {(docket.release_details?.property_description || docket.type_specific_data?.release_details?.property_description || '—')}
          </div>
        )}

        {/* Panchas Summary */}
        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748b', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>
            ಹಾಜರಿದ್ದ ಪಂಚರ ವಿವರ (Panch Witnesses)
          </span>
          <div style={{ fontSize: '12.5px', color: 'var(--color-navy)', lineHeight: '1.6' }}>
            {docket.panchas?.map((p, i) => (
              <div key={i} style={{ marginBottom: '4px' }}>
                <strong>{i + 1}. {p.full_name || p.name}</strong>, ವಯಸ್ಸು: {p.age || '—'}, ಕಸುಬು: {p.occupation || '—'}, ವಿಳಾಸ: {p.address || '—'}. (ಮೊ: {p.mobile_number || p.mobile || '—'})
              </div>
            ))}
          </div>
        </div>

        {/* Authentic 3-Paragraph Narrative Preview (Continuous Prose Without Artificial Headers) */}
        {(docket.body_paragraph_1 || docket.body_paragraph_2 || docket.panchanama_text) && (
          <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>
              ಅಧಿಕೃತ ಪಂಚನಾಮೆ ವಿವರಣೆ (Panchanama Narrative)
            </span>

            {docket.body_paragraph_1 && (
              <div>
                <p style={{ fontSize: '12.5px', lineHeight: '1.7', margin: 0, color: '#334155', textAlign: 'justify' }}>
                  {String(docket.body_paragraph_1).replace(/^\s*(\*\*)?([೧1]\s*[\.\:\-]\s*|)(ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ|STATUTORY INVOCATION)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')}
                </p>
              </div>
            )}

            {docket.body_paragraph_2 && (
              <div>
                <div style={{ fontSize: '12.5px', lineHeight: '1.7', color: '#334155' }}>
                  {String(docket.body_paragraph_2).replace(/^\s*(\*\*)?([೨2]\s*[\.\:\-]\s*|)(ಸ್ಥಳ ಪರಿಶೀಲನೆ|SCENE FORENSICS)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '').replace(/\r\n/g, '\n').split('\n').map((line, lIdx) => {
                    const tr = line.trim();
                    if (!tr) return null;
                    if (tr.startsWith('•') || tr.startsWith('*') || (tr.startsWith('-') && !tr.startsWith('---'))) {
                      const clean = tr.replace(/^[•\*\-]\s*/, '').trim();
                      const colonIdx = clean.indexOf(':');
                      if (colonIdx !== -1 && colonIdx < 50) {
                        return (
                          <div key={lIdx} style={{ margin: '3px 0', paddingLeft: '1rem', textIndent: '-1rem' }}>
                            <strong style={{ color: '#0f172a' }}>• {clean.substring(0, colonIdx + 1)}</strong> {clean.substring(colonIdx + 1).trim()}
                          </div>
                        );
                      }
                      return (
                        <div key={lIdx} style={{ margin: '3px 0', paddingLeft: '1rem', textIndent: '-1rem' }}>
                          <strong style={{ color: '#0f172a' }}>• </strong> {clean}
                        </div>
                      );
                    }
                    return <p key={lIdx} style={{ margin: '4px 0', textAlign: 'justify' }}>{tr}</p>;
                  })}
                </div>
              </div>
            )}

            {docket.concluding_paragraph && (
              <div>
                <p style={{ fontSize: '12.5px', lineHeight: '1.7', margin: 0, color: '#334155', textAlign: 'justify' }}>
                  {String(docket.concluding_paragraph).replace(/^\s*(\*\*)?([೩3]\s*[\.\:\-]\s*|)(ಮುಕ್ತಾಯ|CONCLUDING ATTESTATION)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Dynamic On-Demand Print Hub (Zero Static PDFs) ──────────────────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.5rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem'
      }}>
        <div>
          <h4 style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
            {language === 'kn' ? 'ಅಧಿಕೃತ ಪಂಚನಾಮೆ ಮುದ್ರಣ ಹಾಗೂ ರಫ್ತು (Dynamic On-Demand PDF)' : 'Official Panchanama Print & Export Hub'}
          </h4>
          <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: '2px 0 0 0' }}>
            {language === 'kn'
              ? `ದತ್ತಾಂಶದಿಂದ ನೇರವಾಗಿ ಅಧಿಕೃತ ೨ ಪುಟಗಳ ${activeTypeName.kn}ಯನ್ನು ಮುದ್ರಿಸಿ.`
              : `Render the official 2-page authentic ${activeTypeName.en} dynamically on the fly from database records.`}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="btn btn-secondary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0.75rem 1.5rem',
              fontWeight: '700',
              fontSize: '13.5px'
            }}
          >
            <Printer size={16} />
            <span>{language === 'kn' ? `${activeTypeName.kn} ಮುದ್ರಿಸಿ (Print PDF)` : `Print ${activeTypeName.en}`}</span>
            <ExternalLink size={13} style={{ opacity: 0.7 }} />
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            className="btn btn-outline"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0.75rem 1.25rem',
              fontWeight: '600',
              fontSize: '13px'
            }}
          >
            {isCopied ? <Check size={16} style={{ color: '#16a34a' }} /> : <Copy size={16} />}
            <span>{isCopied ? (language === 'kn' ? 'ನಕಲಿಸಲಾಗಿದೆ!' : 'Copied!') : (language === 'kn' ? 'ಕೇಸ್ ಡೈರಿಗೆ ನಕಲಿಸಿ' : 'Copy to Case Diary')}</span>
          </button>
        </div>

        {/* ── Panch Statutory Companion Documents (Notice & Oppige Patra) ── */}
        <div style={{ marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
          <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.65rem' }}>
            {language === 'kn' ? 'ಪಂಚರ ಶಾಸನಬದ್ಧ ದಾಖಲೆಗಳು (Sec 179 BNSS & KSP Form 29):' : 'Panch Statutory Documents (Sec 179 BNSS & KSP Form 29):'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => handlePrintNotice(1)}
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '0.55rem 0.85rem', fontWeight: '600' }}
            >
              <Printer size={14} style={{ color: '#0284c7' }} />
              <span>{language === 'kn' ? `ಪಂಚ ೧ ನೋಟಿಸ್ (${p1Name})` : `Panch 1 Notice (${p1Name})`}</span>
            </button>

            <button
              type="button"
              onClick={() => handlePrintNotice(2)}
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '0.55rem 0.85rem', fontWeight: '600' }}
            >
              <Printer size={14} style={{ color: '#0284c7' }} />
              <span>{language === 'kn' ? `ಪಂಚ ೨ ನೋಟಿಸ್ (${p2Name})` : `Panch 2 Notice (${p2Name})`}</span>
            </button>

            <button
              type="button"
              onClick={() => handlePrintConsent(1)}
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '0.55rem 0.85rem', fontWeight: '600' }}
            >
              <Printer size={14} style={{ color: '#16a34a' }} />
              <span>{language === 'kn' ? `ಪಂಚ ೧ ಒಪ್ಪಿಗೆ ಪತ್ರ (${p1Name})` : `Panch 1 Consent (${p1Name})`}</span>
            </button>

            <button
              type="button"
              onClick={() => handlePrintConsent(2)}
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '0.55rem 0.85rem', fontWeight: '600' }}
            >
              <Printer size={14} style={{ color: '#16a34a' }} />
              <span>{language === 'kn' ? `ಪಂಚ ೨ ಒಪ್ಪಿಗೆ ಪತ್ರ (${p2Name})` : `Panch 2 Consent (${p2Name})`}</span>
            </button>
          </div>
        </div>

        {/* ── Evidence Media Summary ── */}
        {evidenceList && evidenceList.length > 0 && (
          <div style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#475569' }}>
            <FileText size={15} style={{ color: 'var(--color-navy)' }} />
            <span>
              {language === 'kn'
                ? `ಲಗತ್ತಿಸಲಾದ ಪೂರಕ ಸಾಕ್ಷ್ಯಗಳು: ${evidenceList.length} ಫೈಲ್‌ಗಳು (ಫೋಟೋ, ವಿಡಿಯೋ, ದಾಖಲೆಗಳು).`
                : `Attached Evidence: ${evidenceList.length} files (photos, videos, documents).`}
            </span>
          </div>
        )}
      </div>

      {/* ── Navigation Actions ────────────────────────────────────────────── */}
      <div className="action-bar mobile-action-dock" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button type="button" onClick={onBack} className="btn btn-outline">
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/panchanama-registry')}
          className="btn btn-secondary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0.65rem 1.25rem',
            fontWeight: '700',
            fontSize: '13px'
          }}
        >
          <FolderCheck size={16} />
          <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ ರಿಜಿಸ್ಟ್ರಿಗೆ ಹೋಗಿ' : 'Go to Panchanama Registry'}</span>
        </button>
      </div>

    </div>
  );
};

export const Step5_FinalizeAndPrintView = Step6_FinalizeAndPrintView;
