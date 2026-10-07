import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveDistrictKn } from '../../utils/metaService';
import {
  Shield,
  FileText,
  ArrowRight,
  CheckCircle2,
  Users,
  HeartPulse,
  UserMinus,
  MapPin,
  UserCheck
} from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { CustomSelect } from '../../components/common/CustomSelect';

export const WITNESS_CATEGORIES = [
  {
    id: 'eye_witness',
    badge: 'Section 180 BNSS',
    titleKn: 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿಯ ಹೇಳಿಕೆ',
    titleEn: 'Eye Witness Statement',
    descKn: 'ಘಟನೆಯನ್ನು ಕಣ್ಣಾರೆ ಕಂಡ ವ್ಯಕ್ತಿಯ ಮೌಖಿಕ ಹೇಳಿಕೆ ಹಾಗೂ ಅಪರಾಧದ ಸತ್ಯಾಸತ್ಯತೆ.',
    descEn: 'Direct eyewitness account of the offense, accused persons, and sequence of events.',
    icon: Users
  },
  {
    id: 'injured_victim',
    badge: 'Section 180 BNSS',
    titleKn: 'ಗಾಯಾಳುವಿನ ಹೇಳಿಕೆ',
    titleEn: 'Injured Victim Statement',
    descKn: 'ಕೃತ್ಯದಲ್ಲಿ ಗಾಯಗೊಂಡ ಸಂತ್ರಸ್ತರ ಹೇಳಿಕೆ, ಹಲ್ಲೆ ಹಾಗೂ ಆಸ್ಪತ್ರೆ ದಾಖಲಾತಿ ವಿವರ.',
    descEn: 'Statement of the injured person regarding assault, weapons, and medical treatment.',
    icon: HeartPulse
  },
  {
    id: 'restatement',
    badge: 'Section 180 BNSS',
    titleKn: 'ಫಿರ್ಯಾದಿಯವರ ಮರು ಹೇಳಿಕೆ',
    titleEn: 'Re-statement of Complainant',
    descKn: 'ದೂರು ದಾಖಲಿಸಿದ ನಂತರ ನೀಡುವ ಪುಷ್ಟೀಕರಣ ಹೇಳಿಕೆ ಹಾಗೂ ಹೆಚ್ಚುವರಿ ವಿವರಗಳು.',
    descEn: 'Subsequent explanatory or supplementary statement given by the original complainant.',
    icon: FileText
  },
  {
    id: 'deceased_relative',
    badge: 'Section 180 BNSS',
    titleKn: 'ಮೃತರ ಸಂಬಂಧಿಕರ ಹೇಳಿಕೆ',
    titleEn: 'Deceased Relative Statement',
    descKn: 'ಮೃತರ ನಿಕಟ ಸಂಬಂಧಿಗಳು ನೀಡುವ ಹಿನ್ನೆಲೆ, ಸಂಶಯ ಹಾಗೂ ಗುರುತು ಪತ್ತೆ ವಿವರ.',
    descEn: 'Statement of family members/relatives regarding background, suspicions, or identification.',
    icon: UserMinus
  },
  {
    id: 'scene_witness',
    badge: 'Section 180 BNSS',
    titleKn: 'ಸ್ಥಳ ಮಹಜರು ಸಾಕ್ಷಿಯ ಹೇಳಿಕೆ',
    titleEn: 'Scene / Spot Witness Statement',
    descKn: 'ಅಪರಾಧ ಸ್ಥಳದಲ್ಲಿ ಹಾಜರಿದ್ದ ವ್ಯಕ್ತಿಗಳು ಅಥವಾ ಸ್ಥಳದ ಮಾಲೀಕರು ನೀಡುವ ವಿವರಣೆ.',
    descEn: 'Statement of premises owner or scene witness regarding spot conditions and presence.',
    icon: MapPin
  },
  {
    id: 'general_witness',
    badge: 'Section 180 BNSS',
    titleKn: 'ಇತರ / ಮಹತ್ವದ ಸಾಕ್ಷಿಯ ಹೇಳಿಕೆ',
    titleEn: 'General / Circumstantial Witness',
    descKn: 'ಪೂರಕ ಮಾಹಿತಿ, ಸಂದರ್ಭ ಸಾಕ್ಷಿ ಅಥವಾ ಕೃತ್ಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಇತರೆ ಸಾಕ್ಷಿದಾರರು.',
    descEn: 'Circumstantial or corroborative witness providing relevant investigation clues.',
    icon: UserCheck
  }
];

export const Step1_WitnessCaseSelector = ({
  selectedCase,
  setSelectedCase,
  selectedCategory,
  setSelectedCategory,
  formData,
  setFormData,
  onProceed
}) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [mode, setMode] = useState('registered'); // 'registered' | 'standalone'
  const [cases, setCases] = useState([]);
  const [loadingCases, setLoadingCases] = useState(false);

  useEffect(() => {
    loadCases();
  }, []);

  const loadCases = async () => {
    setLoadingCases(true);
    try {
      const token = localStorage.getItem('kavach_token');
      const res = await axios.get(`${API_BASE_URL}/api/v1/witness/cases-lookup`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.data && res.data.cases) {
        setCases(res.data.cases);
      }
    } catch (err) {
      console.warn('Could not load registered cases for witness:', err);
      try {
        const token = localStorage.getItem('kavach_token');
        const res = await axios.get(`${API_BASE_URL}/api/v1/panchanama/cases-lookup`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.data && res.data.cases) setCases(res.data.cases);
      } catch (e2) {
        console.warn('Fallback cases lookup also failed:', e2);
      }
    } finally {
      setLoadingCases(false);
    }
  };

  useEffect(() => {
    if (selectedCase && !selectedCase.id && cases.length > 0) {
      const match = cases.find(
        c =>
          (selectedCase.case_ref_no && c.case_ref_no === selectedCase.case_ref_no) ||
          (selectedCase.crime_number &&
            String(c.crime_number) === String(selectedCase.crime_number) &&
            Number(c.crime_year) === Number(selectedCase.crime_year))
      );
      if (match) setSelectedCase(match);
    }
  }, [cases, selectedCase, setSelectedCase]);

  useEffect(() => {
    if (
      formData?.crime_number &&
      !formData?.case_ref_no &&
      !selectedCase?.case_ref_no &&
      formData.crime_number !== 'Draft'
    ) {
      setMode('standalone');
    }
  }, [formData?.crime_number, formData?.case_ref_no, selectedCase?.case_ref_no]);

  const handleSelectCase = c => {
    setSelectedCase(c);
    setFormData(prev => ({
      ...prev,
      case_ref_no: c.case_ref_no,
      crime_number: c.crime_number || '',
      crime_year: c.crime_year || new Date().getFullYear(),
      police_station_name:
        c.police_station || prev.police_station_name || user?.stationKn || user?.station || '',
      sections_of_law: c.sections_of_law || '',
      district: c.district || resolveDistrictKn(user?.districtKn || user?.district) || prev.district || '',
      place_of_occurrence: c.place_of_occurrence || '',
      distance_direction_from_ps: c.distance_direction_from_ps || '',
      village_area: c.village_area || '',
      beat_name: c.beat_name || '',
      occurrence_day: c.occurrence_day || '',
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
      accused_details: c.accused_details || [],
      victim_details: c.victim_details || [],
      property_stolen_details: c.property_stolen_details || '',
      property_total_value: c.property_total_value || '',
      fir_contents: c.fir_contents || '',
      formal_complaint_letter: c.formal_complaint_letter || '',
      complaint_letter_text: c.formal_complaint_letter || c.fir_contents || '',
      statement_category: selectedCategory || prev.statement_category || 'general_witness'
    }));
  };

  const handleCategorySelect = catId => {
    setSelectedCategory(catId);
    setFormData(prev => ({
      ...prev,
      statement_category: catId
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      {/* ── Mode Selection Header Banner — 100% Inquest Pattern ─────────────── */}
      <div
        style={{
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
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'rgba(13,33,55,0.08)',
                color: 'var(--color-navy)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Users size={18} />
            </div>
            <h2 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn'
                ? '1. ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ಪ್ರಕರಣ ಆಯ್ಕೆ'
                : '1. Witness Case Selection'}
            </h2>
          </div>
          <p style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', margin: '4px 0 0 40px' }}>
            {language === 'kn'
              ? 'ಬಿಎನ್‌ಎಸ್‌ಎಸ್ ಕಲಂ 180 ರ ಅಡಿಯಲ್ಲಿ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲಿಸಲು ಸಂಬಂಧಿಸಿದ ಪ್ರಕರಣವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.'
              : 'Select the related case for Witness Statement under BNSS Section 180.'}
          </p>
        </div>

        {/* Segmented Mode Control */}
        <div
          style={{
            display: 'inline-flex',
            background: '#f1f5f9',
            padding: '3px',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            flexShrink: 0
          }}
        >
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
            {language === 'kn' ? 'ನೇರ ಹೇಳಿಕೆ (Standalone)' : 'Standalone Witness'}
          </button>
        </div>
      </div>

      {/* ── Mode A: Registered FIR Lookup ─────────────────────────────────── */}
      {mode === 'registered' && (
        <div
          style={{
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
          }}
        >
          <div>
            <label
              style={{
                fontSize: '13px',
                fontWeight: '700',
                color: 'var(--color-navy)',
                display: 'block',
                marginBottom: '8px'
              }}
            >
              {language === 'kn'
                ? 'ದಾಖಲಾದ ಎಫ್.ಐ.ಆರ್. / ಮೊಕದ್ದಮೆ ಆಯ್ಕೆ ಮಾಡಿ:'
                : 'Select Registered FIR / Complaint:'}
            </label>
            <CustomSelect
              value={selectedCase?.id || ''}
              onChange={val => {
                const found = cases.find(c => String(c.id) === String(val));
                if (found) handleSelectCase(found);
              }}
              options={cases.map(c => {
                const secPart = c.sections_of_law ? ` (${c.sections_of_law})` : '';
                const compPart = c.complainant_name ? ` — ${c.complainant_name}` : '';
                return {
                  value: c.id,
                  label: `ಗುನ್ನೆ ಸಂಖ್ಯೆ: ${c.crime_number}/${c.crime_year || 2026}${compPart}${secPart}`,
                  subtitle: `${c.police_station || ''}${c.case_ref_no ? ` • Ref: ${c.case_ref_no}` : ''}`
                };
              })}
              placeholder={
                language === 'kn'
                  ? 'ದಾಖಲಾದ ಎಫ್.ಐ.ಆರ್. ಅನ್ನು ಆಯ್ಕೆಮಾಡಿ...'
                  : 'Search & select registered FIR / case...'
              }
              searchable={true}
              disabled={loadingCases}
            />
          </div>

          {/* Selected Case Preview Card */}
          {selectedCase && (
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '10px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '12px',
                  paddingBottom: '12px',
                  borderBottom: '1px solid #e2e8f0'
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      textTransform: 'uppercase',
                      fontWeight: '700'
                    }}
                  >
                    {language === 'kn' ? 'ಗುನ್ನೆ ನಂ. / ವರ್ಷ' : 'Crime No / Year'}
                  </span>
                  <div style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                    {selectedCase.crime_number} / {selectedCase.crime_year}
                  </div>
                </div>
                <div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      textTransform: 'uppercase',
                      fontWeight: '700'
                    }}
                  >
                    {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station'}
                  </span>
                  <div style={{ fontSize: '13.5px', fontWeight: '600', color: 'var(--color-navy)' }}>
                    {selectedCase.police_station}
                  </div>
                </div>
                <div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      textTransform: 'uppercase',
                      fontWeight: '700'
                    }}
                  >
                    {language === 'kn' ? 'ಕಲಂಗಳು' : 'Sections of Law'}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#b45309' }}>
                    {selectedCase.sections_of_law || '—'}
                  </div>
                </div>
                <div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      textTransform: 'uppercase',
                      fontWeight: '700'
                    }}
                  >
                    {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು' : 'Complainant'}
                  </span>
                  <div style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                    {selectedCase.complainant_name || '—'}
                    {selectedCase.father_husband_name && selectedCase.father_husband_name !== 'Not Available'
                      ? ` (ತಂದೆ/ಗಂಡ: ${selectedCase.father_husband_name})`
                      : ''}
                  </div>
                </div>
              </div>

              {selectedCase.place_of_occurrence && (
                <div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      textTransform: 'uppercase',
                      fontWeight: '700'
                    }}
                  >
                    {language === 'kn' ? 'ಘಟನಾ ಸ್ಥಳ' : 'Place of Occurrence'}
                  </span>
                  <div style={{ fontSize: '12.5px', fontWeight: '500', color: '#1e293b', marginTop: '2px' }}>
                    {selectedCase.place_of_occurrence}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Mode B: Standalone Input Fields ───────────────────────────────── */}
      {mode === 'standalone' && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
            boxShadow: 'var(--box-shadow-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            width: '100%',
            boxSizing: 'border-box'
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--color-navy)', display: 'block', marginBottom: '6px' }}>
                {language === 'kn' ? 'ಗುನ್ನೆ ಸಂಖ್ಯೆ (Crime No):' : 'Crime Number:'}
              </label>
              <input
                type="text"
                value={formData?.crime_number || ''}
                onChange={e => setFormData(prev => ({ ...prev, crime_number: e.target.value }))}
                placeholder="ಉದಾ: 96/2026"
                className="input-field"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--color-navy)', display: 'block', marginBottom: '6px' }}>
                {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ:' : 'Police Station:'}
              </label>
              <input
                type="text"
                value={formData?.police_station_name || user?.stationKn || user?.station || ''}
                onChange={e => setFormData(prev => ({ ...prev, police_station_name: e.target.value }))}
                placeholder="ಉದಾ: ಉದ್ಯಮಬಾಗ್ ಪೊಲೀಸ್ ಠಾಣೆ"
                className="input-field"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--color-navy)', display: 'block', marginBottom: '6px' }}>
                {language === 'kn' ? 'ಕಲಂಗಳು (Sections of Law):' : 'Sections of Law:'}
              </label>
              <input
                type="text"
                value={formData?.sections_of_law || ''}
                onChange={e => setFormData(prev => ({ ...prev, sections_of_law: e.target.value }))}
                placeholder="ಉದಾ: 109, 3(5) BNS"
                className="input-field"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Category Selection Cards Grid ─────────────────────────────────── */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1.25rem 1.5rem',
          boxShadow: 'var(--box-shadow-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          width: '100%',
          boxSizing: 'border-box'
        }}
      >
        <div>
          <h3 style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
            {language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಯ ವರ್ಗವನ್ನು ಆರಿಸಿ:' : 'Select Witness Statement Category:'}
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: '3px 0 0 0' }}>
            {language === 'kn'
              ? 'ಕಾನೂನಿನ ನಿಯಮಾವಳಿಗಳಿಗೆ (ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.) ಅನುಗುಣವಾಗಿ ಸಾಕ್ಷಿದಾರರ ಸೂಕ್ತ ವರ್ಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.'
              : 'Select the appropriate statutory witness classification under Section 180 BNSS.'}
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '1rem'
          }}
        >
          {WITNESS_CATEGORIES.map(cat => {
            const isSelected = (selectedCategory || 'general_witness') === cat.id;
            const IconComponent = cat.icon;
            return (
              <div
                key={cat.id}
                onClick={() => handleCategorySelect(cat.id)}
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
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: '8px'
                  }}
                >
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: '700',
                      background: isSelected ? 'var(--color-navy)' : '#f1f5f9',
                      color: isSelected ? '#ffffff' : '#64748b',
                      padding: '2px 8px',
                      borderRadius: '4px'
                    }}
                  >
                    {cat.badge}
                  </span>
                  {isSelected && <CheckCircle2 size={18} style={{ color: 'var(--color-navy)' }} />}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '6px'
                  }}
                >
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '6px',
                      background: isSelected ? 'rgba(13,33,55,0.1)' : '#f8fafc',
                      color: 'var(--color-navy)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <IconComponent size={16} />
                  </div>
                  <div style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                    {language === 'kn' ? cat.titleKn : cat.titleEn}
                  </div>
                </div>

                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: '1.5' }}>
                  {language === 'kn' ? cat.descKn : cat.descEn}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Statutory Witness Info Card — 100% Inquest Pattern ─────────────── */}
      <div
        style={{
          background: 'rgba(13,33,55,0.02)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1rem 1.5rem',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          width: '100%',
          boxSizing: 'border-box'
        }}
      >
        <Shield size={20} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 4px 0' }}>
            {language === 'kn'
              ? 'ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್. — ಶಾಸನಬದ್ಧ ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ'
              : 'Section 180 BNSS — Statutory Witness Examination & Statement'}
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: '1.5', margin: 0 }}>
            {language === 'kn'
              ? 'ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ, 2023 ರ ಕಲಂ 180 (ಹಿಂದಿನ ಕಲಂ 161 ಸಿ.ಆರ್.ಪಿ.ಸಿ.) ಅನ್ವಯ ಸಾಕ್ಷಿ ಹೇಳಿಕೆಯನ್ನು ಆಡಿಯೋ ಮೂಲಕ ಧ್ವನಿಮುದ್ರಿಸಿ ಕಾನೂನುಬದ್ಧವಾಗಿ ದಾಖಲಿಸುವ ಅಧಿಕೃತ ಪ್ರಕ್ರಿಯೆ.'
              : 'Statutory examination of witnesses by the investigating officer under Section 180 BNSS (formerly Section 161 CrPC). Audio statements are transcribed and drafted with complete legal compliance.'}
          </p>
        </div>
      </div>

      {/* ── Action Bar — 100% Inquest Pattern ─────────────────────────── */}
      <div
        className="action-bar mobile-action-dock"
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          marginTop: '0.5rem'
        }}
      >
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
