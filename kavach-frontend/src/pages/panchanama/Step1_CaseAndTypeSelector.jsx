import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Shield, FileText, ArrowRight, CheckCircle2, Search, Link2, Sparkles, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { CustomSelect } from '../../components/common/CustomSelect';

const PANCHANAMA_TYPES = [
  {
    id: 'spot_panchanama',
    titleKn: 'ಸ್ಥಳ ಪಂಚನಾಮೆ',
    titleEn: 'Spot Panchanama',
    descKn: 'ಘಟನಾ ಸ್ಥಳದ ಭೌತಿಕ ಪರಿಸ್ಥಿತಿ, ರಸ್ತೆ ಅಳತೆ ಹಾಗೂ 4 ಚತುಸ್ಸೀಮೆಗಳ ತನಿಖಾ ದಾಖಲೆ.',
    descEn: 'On-site scene inspection, road dimensions & four directional boundaries.',
    badge: 'Section 176 BNSS'
  },
  {
    id: 'seizure_panchanama',
    titleKn: 'ವಾಹನ / ವಸ್ತು ಜಪ್ತಿ ಪಂಚನಾಮೆ',
    titleEn: 'Vehicle / Property Seizure',
    descKn: 'ಕೃತ್ಯಕ್ಕೆ ಬಳಸಿದ ವಾಹನ, ಆಯುಧ, ನಗದು ಅಥವಾ ಸ್ವತ್ತುಗಳನ್ನು ಪಂಚರ ಸಮಕ್ಷಮ ವಶಪಡಿಸಿಕೊಳ್ಳುವುದು.',
    descEn: 'Official seizure of involved vehicles, weapons, cash or physical evidence.',
    badge: 'Section 105 BNSS'
  },
  {
    id: 'search_raid_panchanama',
    titleKn: 'ಶೋಧನೆ ಮತ್ತು ಜಪ್ತಿ ಪಂಚನಾಮೆ',
    titleEn: 'Search & Seizure Panchanama',
    descKn: 'ಅನುಮಾನಾಸ್ಪದ ಸ್ಥಳ, ಗೋದಾಮು ಅಥವಾ ನಿವಾಸದಲ್ಲಿ ಶೋಧನೆ ನಡೆಸಿ ಮಾಲು ವಶಪಡಿಸಿಕೊಳ್ಳುವುದು.',
    descEn: 'Premises raid, search warrant inspection & recovery of contraband.',
    badge: 'Section 103/185 BNSS'
  },
  {
    id: 'property_release_panchanama',
    titleKn: 'ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ',
    titleEn: 'Property Release (Supurdnama)',
    descKn: 'ನ್ಯಾಯಾಲಯದ ಆದೇಶದಂತೆ ಜಪ್ತು ಮಾಡಿದ ವಾಹನ ಅಥವಾ ಸ್ವತ್ತನ್ನು ಮಾಲೀಕರಿಗೆ ಶರತ್ತುಬದ್ಧವಾಗಿ ಬಿಡುಗಡೆ ಮಾಡುವುದು.',
    descEn: 'Court-ordered release of seized vehicle/property to legitimate owner on indemnity bond.',
    badge: 'Section 497/503 BNSS'
  },
  {
    id: 'digital_panchanama',
    titleKn: 'ಡಿಜಿಟಲ್ ಮೊಬೈಲ್ ಜಪ್ತಿ ಪಂಚನಾಮೆ',
    titleEn: 'Digital Device Seizure',
    descKn: 'ಮೊಬೈಲ್, ಲ್ಯಾಪ್‌ಟಾಪ್, ಡಿವಿಆರ್ ಜಪ್ತಿ ಹಾಗೂ ಹ್ಯಾಶ್ ಮೌಲ್ಯ ಮತ್ತು ಫ್ಯಾರಡೆ ಬ್ಯಾಗ್ ಸೀಲಿಂಗ್.',
    descEn: 'Mobile/laptop forensic seizure, SHA-256 hash & Faraday bag isolation.',
    badge: 'Sec 63 BSA / 105 BNSS'
  }
];

export const Step1_CaseAndTypeSelector = ({
  selectedCase,
  setSelectedCase,
  selectedType,
  setSelectedType,
  formData,
  setFormData,
  onProceed
}) => {
  const { language } = useLanguage();
  const [mode, setMode] = useState('registered'); // 'registered' | 'standalone'
  const [cases, setCases] = useState([]);
  const [loadingCases, setLoadingCases] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFullNarrative, setShowFullNarrative] = useState(false);

  const getAccusedText = (accusedList) => {
    if (!accusedList || !Array.isArray(accusedList) || accusedList.length === 0) {
      return language === 'kn' ? 'ಅಪರಿಚಿತ ವ್ಯಕ್ತಿಗಳು (Unknown Persons)' : 'Unknown Persons';
    }
    const formatted = accusedList.map(a => {
      if (typeof a === 'string') return a.trim();
      if (typeof a === 'object' && a !== null) {
        const name = a.name || a.accusedName || '';
        const fn = a.fatherName ? ` (ತಂದೆ: ${a.fatherName})` : '';
        const age = a.age ? `, ${a.age} yrs` : '';
        return `${name}${fn}${age}`.trim();
      }
      return '';
    }).filter(Boolean);
    return formatted.length > 0
      ? formatted.join('; ')
      : (language === 'kn' ? 'ಅಪರಿಚಿತ ವ್ಯಕ್ತಿಗಳು (Unknown Persons)' : 'Unknown Persons');
  };

  const getVictimsText = (victimList) => {
    if (!victimList || !Array.isArray(victimList) || victimList.length === 0) {
      return '';
    }
    return victimList.map(v => {
      if (typeof v === 'string') return v.trim();
      if (typeof v === 'object' && v !== null) {
        const name = v.name || v.victimName || '';
        const inj = v.injuryType ? ` (${v.injuryType})` : '';
        return `${name}${inj}`.trim();
      }
      return '';
    }).filter(Boolean).join('; ');
  };

  useEffect(() => {
    loadCases();
  }, []);

  const loadCases = async () => {
    setLoadingCases(true);
    try {
      const token = localStorage.getItem('kavach_token');
      const res = await axios.get(`${API_BASE_URL}/api/v1/panchanama/cases-lookup`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.data && res.data.cases) {
        setCases(res.data.cases);
      }
    } catch (err) {
      console.warn('Could not load registered cases:', err);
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
      if (match) {
        setSelectedCase(match);
      }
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
      police_station_name: c.police_station || prev.police_station_name,
      sections_of_law: c.sections_of_law || '',
      district: c.district || prev.district || '',
      place_of_occurrence: c.place_of_occurrence || '',
      distance_direction_from_ps: c.distance_direction_from_ps || '',
      village_area: c.village_area || '',
      beat_name: c.beat_name || '',
      occurrence_from_date: c.occurrence_from_date || '',
      occurrence_from_time: c.occurrence_from_time || '',
      occurrence_to_date: c.occurrence_to_date || '',
      occurrence_to_time: c.occurrence_to_time || '',
      complainant_name: c.complainant_name || '',
      father_husband_name: c.father_husband_name || '',
      complainant_age: c.complainant_age || '',
      complainant_occupation: c.complainant_occupation || '',
      complainant_address: c.complainant_address || '',
      complainant_phone: c.complainant_phone || '',
      property_stolen_details: c.property_stolen_details || '',
      property_total_value: c.property_total_value || '',
      complaint_letter_text: c.complaint_letter || '',
      accused_details: c.accused_details || [],
      victim_details: c.victim_details || [],
      fir_contents: c.fir_contents || '',
      delay_reason: c.delay_reason || '',
      inquest_ud_case_no: c.inquest_ud_case_no || ''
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
              <Link2 size={18} />
            </div>
            <h2 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? '1. ಪ್ರಕರಣ ಜೋಡಣೆ ಹಾಗೂ ಪಂಚನಾಮೆ ವಿಧ' : '1. Case Linkage & Panchanama Type'}
            </h2>
          </div>
          <p style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', margin: '4px 0 0 40px' }}>
            {language === 'kn'
              ? 'ದಾಖಲಾದ ಎಫ್.ಐ.ಆರ್. ನಿಂದ ವಿವರಗಳನ್ನು ಪಡೆದುಕೊಳ್ಳಿ ಅಥವಾ ಹೊಸ ಪಂಚನಾಮೆಯನ್ನು ಆರಂಭಿಸಿ.'
              : 'Link registered FIR dossier or proceed with a standalone on-site inspection.'}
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
            {language === 'kn' ? 'ನೇರ ಪಂಚನಾಮೆ (Standalone)' : 'Standalone Panchanama'}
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

          {/* Linked Case Dossier Card (Redesigned: Professional, Clean Police Workstation Theme) */}
          {selectedCase && (
            <div style={{
              background: '#ffffff',
              border: '1px solid var(--color-border)',
              borderRadius: '10px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              boxShadow: 'var(--box-shadow-subtle)'
            }}>
              {/* SECTION A: Primary Identifiers & Statutory Jurisdiction */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                paddingBottom: '12px',
                borderBottom: '1px solid #f1f5f9'
              }}>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಗುನ್ನೆ ನಂ. / ವರ್ಷ' : 'Crime No / Year'}
                  </span>
                  <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--color-navy)', marginTop: '2px' }}>
                    {selectedCase.crime_number} / {selectedCase.crime_year}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station'}
                  </span>
                  <div style={{ fontSize: '13.5px', fontWeight: '600', color: 'var(--color-navy)', marginTop: '2px' }}>
                    {selectedCase.police_station}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಕಲಂಗಳು (Sections of Law)' : 'Sections of Law'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#b45309', marginTop: '2px' }}>
                    {selectedCase.sections_of_law || '—'}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಆರೋಪಿಗಳ ವಿವರ (Accused)' : 'Accused Details'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)', marginTop: '2px' }}>
                    {getAccusedText(selectedCase.accused_details)}
                  </div>
                </div>
              </div>

              {/* SECTION B: Crime Scene & Beat Jurisdiction */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '12px',
                paddingBottom: '12px',
                borderBottom: '1px solid #f1f5f9'
              }}>
                <div style={{ gridColumn: 'span 2' }}>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಘಟನಾ ಸ್ಥಳ (ಅಪರಾಧ ಸ್ಥಳ)' : 'Place of Occurrence (Crime Scene)'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '500', color: '#1e293b', marginTop: '2px', lineHeight: '1.4' }}>
                    {selectedCase.place_of_occurrence || '—'}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಠಾಣೆಯಿಂದ ಅಂತರ / ಬೀಟ್' : 'Distance from PS & Beat'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', marginTop: '2px' }}>
                    {selectedCase.distance_direction_from_ps || (language === 'kn' ? 'ಠಾಣಾ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ' : 'In PS Limits')}
                    {(selectedCase.village_area || selectedCase.beat_name) ? ` • ${[selectedCase.village_area, selectedCase.beat_name].filter(Boolean).join(' / ')}` : ''}
                  </div>
                </div>
              </div>

              {/* SECTION C: Occurrence Timeline & Reporting Status */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '12px',
                paddingBottom: '12px',
                borderBottom: '1px solid #f1f5f9'
              }}>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಘಟನೆ ನಡೆದ ದಿನಾಂಕ & ಸಮಯ' : 'Date & Time of Occurrence'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', marginTop: '2px' }}>
                    {selectedCase.occurrence_from_date || ''} {selectedCase.occurrence_from_time ? `• ${selectedCase.occurrence_from_time}` : ''}
                    {(selectedCase.occurrence_to_date || selectedCase.occurrence_to_time) ? ` ${language === 'kn' ? 'ರಿಂದ' : 'to'} ${selectedCase.occurrence_to_date || ''} ${selectedCase.occurrence_to_time || ''}` : ''}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಮಾಹಿತಿ / ವಿಳಂಬದ ವಿವರ' : 'Reporting Status & Delay'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '500', color: selectedCase.delay_reason ? '#b45309' : '#1e293b', marginTop: '2px' }}>
                    {selectedCase.delay_reason
                      ? `${language === 'kn' ? 'ವಿಳಂಬ: ' : 'Delay: '}${selectedCase.delay_reason}`
                      : (language === 'kn' ? 'ಸಕಾಲಿಕ ವರದಿ (Promptly Reported)' : 'Promptly Reported')}
                    {selectedCase.inquest_ud_case_no ? ` • UDR: ${selectedCase.inquest_ud_case_no}` : ''}
                  </div>
                </div>
              </div>

              {/* SECTION D: Parties (Complainant & Victims) */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '12px',
                paddingBottom: '12px',
                borderBottom: '1px solid #f1f5f9'
              }}>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                    {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು (ಸ್ಥಳ ತೋರಿಸುವವರು)' : 'Complainant / Spot Guide'}
                  </span>
                  <div style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)', marginTop: '2px' }}>
                    {selectedCase.complainant_name || '—'}
                    {selectedCase.father_husband_name && selectedCase.father_husband_name !== 'Not Available' ? ` (ತಂದೆ/ಗಂಡ: ${selectedCase.father_husband_name})` : ''}
                    {selectedCase.complainant_age ? ` • ${selectedCase.complainant_age} yrs` : ''}
                    {selectedCase.complainant_occupation ? ` • ${selectedCase.complainant_occupation}` : ''}
                  </div>
                  {(selectedCase.complainant_phone || selectedCase.complainant_address) && (
                    <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px', lineHeight: '1.4' }}>
                      {selectedCase.complainant_phone ? `ಮೊಬೈಲ್: ${selectedCase.complainant_phone} • ` : ''}
                      {selectedCase.complainant_address || ''}
                    </div>
                  )}
                </div>

                {selectedCase.victim_details?.length > 0 && (
                  <div>
                    <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.4px' }}>
                      {language === 'kn' ? 'ಸಂತ್ರಸ್ತರು (ಗಾಯಾಳುಗಳು)' : 'Victims / Injured'}
                    </span>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', marginTop: '2px' }}>
                      {getVictimsText(selectedCase.victim_details)}
                    </div>
                  </div>
                )}
              </div>

              {/* Stolen / Involved Property (Styled cleanly in neutral theme) */}
              {(selectedCase.property_stolen_details || selectedCase.property_total_value) && (
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                      {language === 'kn' ? 'ಮುದ್ದೇಮಾಲು / ಕಳುವಾದ ಸ್ವತ್ತಿನ ವಿವರ' : 'Stolen / Involved Property Particulars'}
                    </span>
                    {selectedCase.property_total_value && (
                      <span style={{ fontSize: '12px', fontWeight: '800', color: '#b45309', background: '#fef3c7', padding: '2px 8px', borderRadius: '4px' }}>
                        {language === 'kn' ? 'ಅಂದಾಜು ಮೌಲ್ಯ: ' : 'Est. Value: '}{selectedCase.property_total_value}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#334155', lineHeight: '1.5' }}>
                    {selectedCase.property_stolen_details || '—'}
                  </div>
                </div>
              )}

              {/* Brief FIR Police Narrative / ಕೃತ್ಯದ ಸಾರಾಂಶ (Expandable, Clean) */}
              {(selectedCase.fir_contents || selectedCase.complaint_letter) && (
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileText size={13} style={{ color: 'var(--color-navy)' }} />
                      <span>{language === 'kn' ? 'ಎಫ್.ಐ.ಆರ್ ಸಾರಾಂಶ (ಕೃತ್ಯದ ಸಂಕ್ಷಿಪ್ತ ವಿವರ)' : 'Brief FIR Police Narrative (Incident Gist)'}</span>
                    </span>
                  </div>
                  <div style={{
                    fontSize: '12.5px',
                    color: '#334155',
                    lineHeight: '1.6',
                    maxHeight: showFullNarrative ? 'none' : '80px',
                    overflow: 'hidden',
                    whiteSpace: 'pre-line'
                  }}>
                    {selectedCase.fir_contents || selectedCase.complaint_letter}
                  </div>
                  {((selectedCase.fir_contents || selectedCase.complaint_letter)?.length > 180) && (
                    <button
                      type="button"
                      onClick={() => setShowFullNarrative(!showFullNarrative)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--color-navy)',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        cursor: 'pointer',
                        padding: 0,
                        alignSelf: 'flex-start',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        marginTop: '2px'
                      }}
                    >
                      {showFullNarrative ? (
                        <>
                          <span>{language === 'kn' ? 'ಕಡಿಮೆ ತೋರಿಸಿ' : 'Show Less'}</span>
                          <ChevronUp size={13} />
                        </>
                      ) : (
                        <>
                          <span>{language === 'kn' ? 'ಸಂಪೂರ್ಣ ಸಾರಾಂಶ ಓದಿ' : 'Read Full Narrative'}</span>
                          <ChevronDown size={13} />
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Panchanama Type Selection Cards ────────────────────────────────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem'
      }}>
        <div>
          <h3 style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
            {language === 'kn' ? 'ಪಂಚನಾಮೆಯ ವಿಧವನ್ನು ಆರಿಸಿ:' : 'Select Panchanama Type:'}
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: '3px 0 0 0' }}>
            {language === 'kn'
              ? 'ಕಾನೂನಿನ ನಿಯಮಗಳಿಗೆ ಅನುಗುಣವಾಗಿ ಸೂಕ್ತವಾದ ಮಹಜರ್ ವಿಧವನ್ನು ನಿಗದಿಪಡಿಸಿ.'
              : 'Choose the appropriate statutory inspection or seizure classification.'}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
          {PANCHANAMA_TYPES.map(type => {
            const isSelected = selectedType === type.id;
            return (
              <div
                key={type.id}
                onClick={() => {
                  setSelectedType(type.id);
                  setFormData(prev => ({ ...prev, panchanama_type: type.id }));
                }}
                style={{
                  border: `1.5px solid ${isSelected ? 'var(--color-navy)' : 'var(--color-border)'}`,
                  borderRadius: '10px',
                  padding: '1.1rem',
                  background: isSelected ? 'rgba(13,33,55,0.03)' : '#ffffff',
                  boxShadow: isSelected ? '0 4px 12px rgba(13,33,55,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    background: isSelected ? 'var(--color-navy)' : '#f1f5f9',
                    color: isSelected ? '#ffffff' : '#64748b',
                    padding: '2px 8px',
                    borderRadius: '4px'
                  }}>
                    {type.badge}
                  </span>
                  {isSelected && (
                    <CheckCircle2 size={18} style={{ color: 'var(--color-navy)' }} />
                  )}
                </div>

                <div style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '4px' }}>
                  {language === 'kn' ? type.titleKn : type.titleEn}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: '1.5' }}>
                  {language === 'kn' ? type.descKn : type.descEn}
                </div>
              </div>
            );
          })}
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
