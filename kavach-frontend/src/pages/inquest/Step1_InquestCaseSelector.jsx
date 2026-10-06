import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveDistrictKn } from '../../utils/metaService';
import { Shield, FileText, ArrowRight, CheckCircle2, Search, Link2, Sparkles, AlertCircle, Skull } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { CustomSelect } from '../../components/common/CustomSelect';


export const Step1_InquestCaseSelector = ({
  selectedCase,
  setSelectedCase,
  formData,
  setFormData,
  onProceed
}) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [mode, setMode] = useState('registered'); // 'registered' | 'standalone'
  const [cases, setCases] = useState([]);
  const [loadingCases, setLoadingCases] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadCases();
  }, []);

  const loadCases = async () => {
    setLoadingCases(true);
    try {
      const token = localStorage.getItem('kavach_token');
      const res = await axios.get(`${API_BASE_URL}/api/v1/inquest/cases-lookup`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.data && res.data.cases) {
        setCases(res.data.cases);
      }
    } catch (err) {
      console.warn('Could not load registered cases for inquest:', err);
      // Fallback to panchanama cases-lookup if inquest doesn't have its own
      try {
        const token = localStorage.getItem('kavach_token');
        const res = await axios.get(`${API_BASE_URL}/api/v1/panchanama/cases-lookup`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.data && res.data.cases) setCases(res.data.cases);
      } catch (e2) {
        console.warn('Fallback cases-lookup also failed:', e2);
      }
    } finally {
      setLoadingCases(false);
    }
  };

  // Auto-link selectedCase with loaded cases list once cases are loaded
  useEffect(() => {
    if (selectedCase && !selectedCase.id && cases.length > 0) {
      const match = cases.find(c => 
        (selectedCase.case_ref_no && c.case_ref_no === selectedCase.case_ref_no) ||
        (selectedCase.crime_number && String(c.crime_number) === String(selectedCase.crime_number) && Number(c.crime_year) === Number(selectedCase.crime_year))
      );
      if (match) setSelectedCase(match);
    }
  }, [cases, selectedCase, setSelectedCase]);

  // Auto-detect mode if standalone draft is resumed
  useEffect(() => {
    if (formData?.crime_number && !formData?.case_ref_no && !selectedCase?.case_ref_no && formData.crime_number !== 'Draft') {
      setMode('standalone');
    }
  }, [formData?.crime_number, formData?.case_ref_no, selectedCase?.case_ref_no]);

  const handleSelectCase = (c) => {
    setSelectedCase(c);
    setFormData(prev => ({
      ...prev,
      case_ref_no: c.case_ref_no,
      crime_number: c.crime_number || '',
      crime_year: c.crime_year || new Date().getFullYear(),
      police_station_name: c.police_station || prev.police_station_name || user?.stationKn || user?.station || '',
      sections_of_law: c.sections_of_law || '',
      district: c.district || resolveDistrictKn(user?.districtKn || user?.district) || prev.district || '',
      complainant_name: c.complainant_name || '',
      complaint_letter_text: c.complaint_letter || '',
      fir_contents: c.fir_contents || '',
      fir_copy_url: c.fir_copy_url || ''
    }));
  };

  const filteredCases = cases.filter(c => {
    const q = searchQuery.toLowerCase();
    return (
      (c.crime_number && c.crime_number.toLowerCase().includes(q)) ||
      (c.case_ref_no && c.case_ref_no.toLowerCase().includes(q)) ||
      (c.complainant_name && c.complainant_name.toLowerCase().includes(q)) ||
      (c.sections_of_law && c.sections_of_law.toLowerCase().includes(q))
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      
      {/* ── Mode Selection Header Banner ───────────────────────────────────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem',
        width: '100%',
        boxSizing: 'border-box'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'rgba(13,33,55,0.08)',
              color: 'var(--color-navy)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Skull size={18} />
            </div>
            <h2 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? '1. ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪ್ರಕರಣ ಆಯ್ಕೆ' : '1. Inquest Case Selection'}
            </h2>
          </div>
          <p style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', margin: '4px 0 0 40px' }}>
            {language === 'kn'
              ? 'ಬಿಎನ್‌ಎಸ್ ಕಲಂ 194 ಅಡಿಯಲ್ಲಿ ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿಗೆ ಸಂಬಂಧಿಸಿದ ಪ್ರಕರಣವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.'
              : 'Select the related case for Dead Body Inquest Report under BNS Section 194.'}
          </p>
        </div>

        {/* Segmented Mode Control */}
        <div style={{
          display: 'inline-flex',
          background: '#f1f5f9',
          padding: '3px',
          borderRadius: '8px',
          border: '1px solid #e2e8f0'
        }}>
          <button
            type="button"
            onClick={() => setMode('registered')}
            style={{
              padding: '6px 14px',
              fontSize: '12.5px',
              fontWeight: '700',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              background: mode === 'registered' ? '#ffffff' : 'transparent',
              color: mode === 'registered' ? 'var(--color-navy)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'registered' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              transition: 'all 0.15s'
            }}
          >
            {language === 'kn' ? 'ದಾಖಲಾದ ಎಫ್.ಐ.ಆರ್. ಜೋಡಿಸಿ' : 'Link Registered FIR'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('standalone');
              setSelectedCase(null);
            }}
            style={{
              padding: '6px 14px',
              fontSize: '12.5px',
              fontWeight: '700',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              background: mode === 'standalone' ? '#ffffff' : 'transparent',
              color: mode === 'standalone' ? 'var(--color-navy)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'standalone' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              transition: 'all 0.15s'
            }}
          >
            {language === 'kn' ? 'ನೇರ ಇನ್‌ಕ್ವೆಸ್ಟ್ (Standalone)' : 'Standalone Inquest'}
          </button>
        </div>
      </div>

      {/* ── Mode A: Case Selector Dropdown ─────────────────────────── */}
      {mode === 'registered' && (
        <div style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1.25rem 1.5rem',
          boxShadow: 'var(--box-shadow-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          width: '100%',
          boxSizing: 'border-box'
        }}>
          <div>
            <label style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)', display: 'block', marginBottom: '8px' }}>
              {language === 'kn' ? 'ದಾಖಲಾದ ಎಫ್.ಐ.ಆರ್. / ಮೊಕದ್ದಮೆ ಆಯ್ಕೆ ಮಾಡಿ:' : 'Select Registered FIR / Complaint:'}
            </label>
            <CustomSelect
              value={selectedCase?.id || ''}
              onChange={(caseId) => {
                const found = cases.find(c => String(c.id) === String(caseId));
                if (found) handleSelectCase(found);
              }}
              options={cases.map(c => {
                const secStr = c.sections_of_law ? ` (${c.sections_of_law})` : '';
                const compStr = c.complainant_name ? ` — ${c.complainant_name}` : '';
                return {
                  value: c.id,
                  label: `ಗುನ್ನೆ ಸಂಖ್ಯೆ: ${c.crime_number}/${c.crime_year || 2026}${compStr}${secStr}`,
                  subtitle: `${c.police_station || ''}${c.case_ref_no ? ` • Ref: ${c.case_ref_no}` : ''}`
                };
              })}
              placeholder={language === 'kn' ? 'ದಾಖಲಾದ ಎಫ್.ಐ.ಆರ್. ಅನ್ನು ಆಯ್ಕೆಮಾಡಿ...' : 'Search & select registered FIR / case...'}
              searchable={true}
              disabled={loadingCases}
            />
          </div>

          {/* Linked Case Dossier Card */}
          {selectedCase && (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '10px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}>
              {/* Primary Header Row */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                paddingBottom: '12px',
                borderBottom: '1px solid #e2e8f0'
              }}>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                    {language === 'kn' ? 'ಗುನ್ನೆ ನಂ. / ವರ್ಷ' : 'Crime No / Year'}
                  </span>
                  <div style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                    {selectedCase.crime_number} / {selectedCase.crime_year}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                    {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station'}
                  </span>
                  <div style={{ fontSize: '13.5px', fontWeight: '600', color: 'var(--color-navy)' }}>
                    {selectedCase.police_station}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                    {language === 'kn' ? 'ಕಲಂಗಳು' : 'Sections of Law'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#b45309' }}>
                    {selectedCase.sections_of_law || '—'}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                    {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು' : 'Complainant'}
                  </span>
                  <div style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                    {selectedCase.complainant_name || '—'}
                  </div>
                </div>
              </div>

              {/* Secondary Details */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '12px'
              }}>
                {selectedCase.place_of_occurrence && (
                  <div>
                    <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                      {language === 'kn' ? 'ಘಟನಾ ಸ್ಥಳ' : 'Place of Occurrence'}
                    </span>
                    <div style={{ fontSize: '12.5px', fontWeight: '500', color: '#1e293b', lineHeight: '1.5', marginTop: '2px' }}>
                      {selectedCase.place_of_occurrence || '—'}
                    </div>
                  </div>
                )}
                {(selectedCase.occurrence_from_date || selectedCase.occurrence_from_time) && (
                  <div>
                    <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                      {language === 'kn' ? 'ಘಟನೆ ನಡೆದ ದಿನಾಂಕ & ಸಮಯ' : 'Date & Time of Occurrence'}
                    </span>
                    <div style={{ fontSize: '12.5px', fontWeight: '600', color: '#1e293b', marginTop: '2px' }}>
                      {selectedCase.occurrence_from_date || ''} {selectedCase.occurrence_from_time ? `• ${selectedCase.occurrence_from_time}` : ''}
                    </div>
                  </div>
                )}
                {Boolean(selectedCase.complaint_letter || selectedCase.fir_contents) && (
                  <div style={{
                    gridColumn: '1 / -1',
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '12px',
                    color: '#166534',
                    marginTop: '4px'
                  }}>
                    <CheckCircle2 size={15} style={{ color: '#16a34a', flexShrink: 0 }} />
                    <span>
                      {language === 'kn'
                        ? 'ಫಿರ್ಯಾದು ಪತ್ರ ಮತ್ತು ಎಫ್‌ಐಆರ್ ದಾಖಲೆಗಳು ಲಭ್ಯವಿದ್ದು, ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿ ತಯಾರಿಕೆಗೆ AI ಗೆ ರವಾನಿಸಲಾಗುತ್ತದೆ.'
                        : 'Complaint Letter & FIR Record attached. Will be synthesized by AI for Inquest Report.'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Mode B: Standalone Inquest (Manual Entry) ─────────────────────── */}
      {mode === 'standalone' && (
        <div style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1.25rem 1.5rem',
          boxShadow: 'var(--box-shadow-subtle)',
          width: '100%',
          boxSizing: 'border-box'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
            <Sparkles size={16} style={{ color: 'var(--color-saffron)' }} />
            <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)' }}>
              {language === 'kn' ? 'ನೇರ ಇನ್‌ಕ್ವೆಸ್ಟ್ — AI ಎಲ್ಲ ವಿವರಗಳನ್ನು ಹೇಳಿಕೆಯಿಂದ ಹೊರತೆಗೆಯುತ್ತದೆ' : 'Standalone Inquest — AI will extract all details from audio statement'}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                {language === 'kn' ? 'ಗುನ್ನಾ ಸಂಖ್ಯೆ' : 'Crime Number'}
              </label>
              <input
                type="text"
                className="form-input"
                value={formData.crime_number || ''}
                onChange={e => setFormData(prev => ({ ...prev, crime_number: e.target.value }))}
                placeholder={language === 'kn' ? 'ಉದಾ: 6' : 'e.g. 6'}
                style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                {language === 'kn' ? 'ವರ್ಷ' : 'Year'}
              </label>
              <input
                type="number"
                className="form-input"
                value={formData.crime_year || new Date().getFullYear()}
                onChange={e => setFormData(prev => ({ ...prev, crime_year: parseInt(e.target.value) || new Date().getFullYear() }))}
                style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station'}
              </label>
              <input
                type="text"
                className="form-input"
                value={formData.police_station_name || ''}
                onChange={e => setFormData(prev => ({ ...prev, police_station_name: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                {language === 'kn' ? 'ಜಿಲ್ಲೆ' : 'District'}
              </label>
              <input
                type="text"
                className="form-input"
                value={formData.district || resolveDistrictKn(user?.districtKn || user?.district) || ''}
                onChange={e => setFormData(prev => ({ ...prev, district: e.target.value }))}
                placeholder={language === 'kn' ? 'ಉದಾ: ಬೆಳಗಾವಿ' : 'e.g. Belagavi'}
                style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                {language === 'kn' ? 'ಕಲಂಗಳು' : 'Sections of Law'}
              </label>
              <input
                type="text"
                className="form-input"
                value={formData.sections_of_law || ''}
                onChange={e => setFormData(prev => ({ ...prev, sections_of_law: e.target.value }))}
                placeholder="BNS 194"
                style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Inquest Info Card ─────────────────────────────────────────────── */}
      <div style={{
        background: 'rgba(13,33,55,0.02)',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1rem 1.5rem',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px'
      }}>
        <Shield size={20} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 4px 0' }}>
            {language === 'kn' ? 'ನಮೂನೆ 145 — ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ' : 'Form 145 — Dead Body Inquest Report'}
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: '1.5', margin: 0 }}>
            {language === 'kn'
              ? 'ಬಿಎನ್‌ಎಸ್ ಕಲಂ 194 ಮತ್ತು ಕೆಪಿಎಂ ಆದೇಶ 1379(1) & 1396 ರ ಪ್ರಕಾರ ಅಸ್ವಾಭಾವಿಕ ಸಾವಿನ ಸಂದರ್ಭದಲ್ಲಿ ನಡೆಸಬೇಕಾದ ಶಾಸನಬದ್ಧ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪ್ರಕ್ರಿಯೆ. 28 ಶಾಸನಬದ್ಧ ಪ್ರಶ್ನೆಗಳಿಗೆ AI ಸಹಾಯದಿಂದ ಉತ್ತರ ನೀಡಿ.'
              : 'Statutory inquest process for unnatural deaths under BNS Section 194 and KPM Orders 1379(1) & 1396. AI assists in answering all 28 statutory questions of Form 145.'}
          </p>
        </div>
      </div>

      {/* ── Action Bar ─────────────────────────────────────────────────────── */}
      <div className="action-bar mobile-action-dock" style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: '0.5rem' }}>
        <button
          type="button"
          onClick={onProceed}
          className="btn btn-secondary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0.75rem 1.75rem',
            fontSize: '14px',
            fontWeight: '700'
          }}
        >
          <span>{language === 'kn' ? 'ಆಡಿಯೋ ಹೇಳಿಕೆಗೆ ಮುಂದುವರಿಯಿರಿ' : 'Proceed to Audio Statement'}</span>
          <ArrowRight size={16} />
        </button>
      </div>

    </div>
  );
};

export default Step1_InquestCaseSelector;
