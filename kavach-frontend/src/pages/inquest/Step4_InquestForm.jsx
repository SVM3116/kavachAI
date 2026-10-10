import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveDistrictKn } from '../../utils/metaService';
import { CustomDatePicker } from '../../components/common/CustomDatePicker';
import { CustomTimePicker } from '../../components/common/CustomTimePicker';
import { CustomDateTimePicker } from '../../components/common/CustomDateTimePicker';
import {
  FileText,
  Save,
  ArrowLeft,
  ArrowRight,
  Shield,
  User,
  Users,
  MapPin,
  Clock,
  Calendar,
  AlertCircle,
  Skull,
  Activity,
  Train,
  CheckCircle2,
  Check
} from 'lucide-react';

export const Step4_InquestForm = ({
  draftData,
  setDraftData,
  onBack,
  onNext,
  isApproved,
  setIsApproved,
  isSavingDraft,
  inquestLanguage = 'kn',
  onSaveDraft
}) => {
  const { language } = useLanguage();
  const { user } = useAuth();

  // 1. Docket & General State
  const [docket, setDocket] = useState({
    crime_number: draftData?.crime_number || '',
    crime_year: draftData?.crime_year || new Date().getFullYear(),
    police_station_name: draftData?.police_station_name || user?.stationKn || user?.station || '',
    district: draftData?.district || resolveDistrictKn(user?.districtKn || user?.district) || '',
    sub_division: draftData?.sub_division || user?.circleSubDivision || '',
    udr_number: draftData?.udr_number || '',
    sections_of_law: draftData?.sections_of_law || '',
    inspection_date: draftData?.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
    start_time: draftData?.start_time || '10:00 AM',
    end_time: draftData?.end_time || '12:30 PM',
    io_name: draftData?.io_name || '',
    io_designation: draftData?.io_designation || ''
  });

  // 2. Deceased Profile State
  const [deceased, setDeceased] = useState({
    deceased_name: draftData?.deceased_name || '',
    deceased_gender: draftData?.deceased_gender || '',
    deceased_age: draftData?.deceased_age || '',
    deceased_caste: draftData?.deceased_caste || '',
    deceased_father_husband: draftData?.deceased_father_husband || '',
    deceased_address: draftData?.deceased_address || '',
    deceased_occupation: draftData?.deceased_occupation || '',
    deceased_count: draftData?.deceased_count || 1
  });

// Helper to parse Q1 prose into structured Panch objects
const parseQ1ToPanchas = (q1Text) => {
  if (!q1Text || typeof q1Text !== 'string' || !q1Text.trim()) return [];
  const clean = q1Text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
  const chunks = clean.split(/(?:^|\s*)(?:[12೧೨][\)\.\:\-]|\([12೧೨]\))\s*/).filter(Boolean);
  const targetChunks = chunks.length > 0 ? chunks : clean.split(/\n+/).filter(Boolean);
  return targetChunks.slice(0, 2).map((chunk, idx) => {
    let name = '', age = '', caste = '', occupation = '', address = '', mobile_number = '';
    const mMob = chunk.match(/(?:ಮೊಬೈಲ್(?:\s*ಸಂಖ್ಯೆ)?|mobile|phone)[\s\:\-]*(\d{10,12})/i);
    if (mMob) mobile_number = mMob[1].trim();

    const mAge = chunk.match(/(?:ವಯಸ್ಸು|age)[\s\:\-]*(\d+)/i);
    if (mAge) age = mAge[1].trim();

    const mCaste = chunk.match(/(?:ಜಾತಿ|caste)[\s\:\-]*([^,\n\.]+)/i);
    if (mCaste && !mCaste[1].includes('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ') && !mCaste[1].toLowerCase().includes('not available')) {
      caste = mCaste[1].trim();
    }

    const mOcc = chunk.match(/(?:ವೃತ್ತಿ|ಕಸುಬು|ಉದ್ಯೋಗ|occupation)[\s\:\-]*([^,\n\.]+)/i);
    if (mOcc && !mOcc[1].includes('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ') && !mOcc[1].toLowerCase().includes('not available')) {
      occupation = mOcc[1].trim();
    }

    const mAddr = chunk.match(/(?:ವಾಸಸ್ಥಳ|ವಾಸ|ವಿಳಾಸ|address|residence)[\s\:\-]*([^,\n]+(?:,[^,\n]+)*?)(?=(?:\s*,?\s*(?:ಮೊಬೈಲ್|mobile|phone|ಜಾತಿ|ವಯಸ್ಸು|ವೃತ್ತಿ))|$)/i);
    if (mAddr && !mAddr[1].includes('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ') && !mAddr[1].toLowerCase().includes('not available')) {
      address = mAddr[1].trim().replace(/[\.,]+$/, '');
    }

    const firstSegment = chunk.split(/[,;\n]|\b(?:ವಯಸ್ಸು|age|ಜಾತಿ|caste|ವೃತ್ತಿ|ಉದ್ಯೋಗ|ವಾಸಸ್ಥಳ|ವಿಳಾಸ)\b/)[0].trim()
      .replace(/^(?:ಶ್ರೀ|ಶ್ರೀಮತಿ|Shri|Smt)\s*/, '')
      .replace(/^(?:ಹೆಸರು|Name)[\s\:\-]*/i, '');
    if (firstSegment && !firstSegment.includes('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ') && !firstSegment.toLowerCase().includes('not available')) {
      name = firstSegment;
    }

    return {
      panch_order: idx + 1,
      full_name: name,
      age: age,
      caste: caste,
      occupation: occupation,
      address: address,
      mobile_number: mobile_number
    };
  });
};

  // 3. Panch Witnesses State (Form 145 Q1)
  const [panchas, setPanchas] = useState(() => {
    if (draftData?.panchas && Array.isArray(draftData.panchas) && draftData.panchas.some(p => p.full_name && p.full_name.trim())) {
      return draftData.panchas;
    }
    const q1Candidate = draftData?.form_145_data?.q1 || draftData?.q1;
    if (q1Candidate && typeof q1Candidate === 'string' && !q1Candidate.includes('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')) {
      const parsed = parseQ1ToPanchas(q1Candidate);
      if (parsed && parsed.length > 0 && parsed.some(p => p.full_name)) {
        return parsed;
      }
    }
    return [
      {
        panch_order: 1,
        full_name: '',
        age: '',
        caste: '',
        occupation: '',
        address: '',
        mobile_number: ''
      },
      {
        panch_order: 2,
        full_name: '',
        age: '',
        caste: '',
        occupation: '',
        address: '',
        mobile_number: ''
      }
    ];
  });

  // 4. Form 145 Statutory Q&A State (28 Questions)
  const [form145Data, setForm145Data] = useState(() => {
    const raw = draftData?.form_145_data || {};
    let u8 = raw.q8 || '';
    if (!u8 && (raw.q8a || raw.q8b || raw.q8c)) {
      const parts = [];
      if (raw.q8a && !raw.q8a.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಅ) ${raw.q8a}`);
      if (raw.q8b && !raw.q8b.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಬ) ${raw.q8b}`);
      if (raw.q8c && !raw.q8c.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಕ) ${raw.q8c}`);
      if (parts.length > 0) u8 = parts.join('; ');
    }
    let u13 = raw.q13 || '';
    if (!u13 && (raw.q13a || raw.q13b)) {
      const parts = [];
      if (raw.q13a) parts.push(`ಎ) ${raw.q13a}`);
      if (raw.q13b) parts.push(`ಬಿ) ${raw.q13b}`);
      if (parts.length > 0) u13 = parts.join('; ');
    }
    return {
      ...raw,
      ...(u8 ? { q8: u8 } : {}),
      ...(u13 ? { q13: u13 } : {})
    };
  });

  const hasHydratedRef = useRef(false);
  const lastLoadedIdRef = useRef(null);

  // Sync incoming draftData into local state on initial load, or when record ID changes, or when draftData receives fresh server data
  useEffect(() => {
    if (!draftData) return;

    const isNewRecord = Boolean(draftData.id && draftData.id !== lastLoadedIdRef.current);
    const isUnloaded = !hasHydratedRef.current && Boolean(
      draftData.id ||
      draftData.deceased_name ||
      draftData.udr_number ||
      draftData.start_time ||
      (Array.isArray(draftData.panchas) && draftData.panchas.length > 0) ||
      (draftData.form_145_data && Object.keys(draftData.form_145_data).length > 0)
    );

    if (isNewRecord || isUnloaded) {
      if (draftData.id) lastLoadedIdRef.current = draftData.id;
      hasHydratedRef.current = true;

      const nextDocket = {
        crime_number: draftData.crime_number !== undefined && draftData.crime_number !== null ? draftData.crime_number : (docket.crime_number || ''),
        crime_year: draftData.crime_year || docket.crime_year || new Date().getFullYear(),
        police_station_name: draftData.police_station_name || docket.police_station_name || user?.stationKn || user?.station || '',
        district: draftData.district || docket.district || resolveDistrictKn(user?.districtKn || user?.district) || '',
        sub_division: draftData.sub_division || docket.sub_division || user?.circleSubDivision || '',
        udr_number: draftData.udr_number !== undefined && draftData.udr_number !== null ? draftData.udr_number : (docket.udr_number || ''),
        sections_of_law: draftData.sections_of_law !== undefined && draftData.sections_of_law !== null ? draftData.sections_of_law : (docket.sections_of_law || ''),
        inspection_date: draftData.inspection_date || docket.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
        start_time: draftData.start_time || docket.start_time || '10:00 AM',
        end_time: draftData.end_time || docket.end_time || '12:30 PM',
        io_name: draftData.io_name || docket.io_name || '',
        io_designation: draftData.io_designation || docket.io_designation || ''
      };
      setDocket(nextDocket);

      const nextDeceased = {
        deceased_name: draftData.deceased_name !== undefined && draftData.deceased_name !== null ? draftData.deceased_name : (deceased.deceased_name || ''),
        deceased_gender: draftData.deceased_gender !== undefined && draftData.deceased_gender !== null ? draftData.deceased_gender : (deceased.deceased_gender || ''),
        deceased_age: draftData.deceased_age !== undefined && draftData.deceased_age !== null ? draftData.deceased_age : (deceased.deceased_age || ''),
        deceased_caste: draftData.deceased_caste !== undefined && draftData.deceased_caste !== null ? draftData.deceased_caste : (deceased.deceased_caste || ''),
        deceased_father_husband: draftData.deceased_father_husband !== undefined && draftData.deceased_father_husband !== null ? draftData.deceased_father_husband : (deceased.deceased_father_husband || ''),
        deceased_address: draftData.deceased_address !== undefined && draftData.deceased_address !== null ? draftData.deceased_address : (deceased.deceased_address || ''),
        deceased_occupation: draftData.deceased_occupation !== undefined && draftData.deceased_occupation !== null ? draftData.deceased_occupation : (deceased.deceased_occupation || ''),
        deceased_count: draftData.deceased_count !== undefined && draftData.deceased_count !== null ? draftData.deceased_count : (deceased.deceased_count || 1)
      };
      setDeceased(nextDeceased);

      let incomingPanchas = draftData.panchas;
      const hasNamedPanch = Array.isArray(incomingPanchas) && incomingPanchas.some(p => p.full_name && p.full_name.trim());
      if (!hasNamedPanch) {
        const q1Candidate = draftData.form_145_data?.q1 || draftData.q1;
        if (q1Candidate && typeof q1Candidate === 'string' && !q1Candidate.includes('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')) {
          const parsed = parseQ1ToPanchas(q1Candidate);
          if (parsed && parsed.length > 0 && parsed.some(p => p.full_name)) {
            incomingPanchas = parsed;
          }
        }
      }

      const nextPanchas = (incomingPanchas && Array.isArray(incomingPanchas) && incomingPanchas.length > 0)
        ? incomingPanchas
        : panchas;
      setPanchas(nextPanchas);

      const rawForm = (draftData.form_145_data && typeof draftData.form_145_data === 'object' && Object.keys(draftData.form_145_data).length > 0)
        ? draftData.form_145_data
        : form145Data;
      let u8 = rawForm.q8 || '';
      if (!u8 && (rawForm.q8a || rawForm.q8b || rawForm.q8c)) {
        const parts = [];
        if (rawForm.q8a && !rawForm.q8a.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಅ) ${rawForm.q8a}`);
        if (rawForm.q8b && !rawForm.q8b.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಬ) ${rawForm.q8b}`);
        if (rawForm.q8c && !rawForm.q8c.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಕ) ${rawForm.q8c}`);
        if (parts.length > 0) u8 = parts.join('; ');
      }
      let u13 = rawForm.q13 || '';
      if (!u13 && (rawForm.q13a || rawForm.q13b)) {
        const parts = [];
        if (rawForm.q13a) parts.push(`ಎ) ${rawForm.q13a}`);
        if (rawForm.q13b) parts.push(`ಬಿ) ${rawForm.q13b}`);
        if (parts.length > 0) u13 = parts.join('; ');
      }
      const nextForm145 = {
        ...rawForm,
        ...(u8 ? { q8: u8 } : {}),
        ...(u13 ? { q13: u13 } : {})
      };
      setForm145Data(nextForm145);

      // Crucial: Update lastSyncedSerializedRef so hydrating from server does NOT trigger an immediate auto-save!
      lastSyncedSerializedRef.current = JSON.stringify({
        ...nextDocket,
        ...nextDeceased,
        panchas: nextPanchas,
        form_145_data: nextForm145,
        draftStep: 4
      });
    }
  }, [draftData?.id, draftData?.deceased_name, draftData?.udr_number, draftData?.start_time, draftData?.end_time, draftData?.updated_at]);

  // Sync to parent setDraftData and trigger debounced auto-save ONLY when local state actually changes
  const isFirstRender = useRef(true);
  const lastSyncedSerializedRef = useRef('');

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // Do not trigger auto-save before initial hydration from server has completed
    if (!hasHydratedRef.current && draftData?.id) {
      return;
    }

    const payload = {
      ...docket,
      ...deceased,
      panchas,
      form_145_data: form145Data,
      draftStep: 4
    };

    const serialized = JSON.stringify(payload);
    if (serialized === lastSyncedSerializedRef.current) {
      return;
    }
    lastSyncedSerializedRef.current = serialized;

    setDraftData(prev => ({
      ...prev,
      ...payload
    }));

    const timer = setTimeout(() => {
      if (onSaveDraft) {
        onSaveDraft(payload, true);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [docket, deceased, panchas, form145Data]);

  // Handlers
  const handleDocketChange = (field, val) => {
    setDocket(prev => ({ ...prev, [field]: val }));
  };

  const handleDeceasedChange = (field, val) => {
    setDeceased(prev => ({ ...prev, [field]: val }));
  };

  const handlePanchChange = (index, field, val) => {
    setPanchas(prev => {
      const copy = prev.map((p, i) => (i === index ? { ...p, [field]: val } : p));
      if (!copy[index]) {
        copy[index] = { panch_order: index + 1, [field]: val };
      }
      return copy;
    });
  };

  const handleForm145Change = (qKey, val) => {
    setForm145Data(prev => ({ ...prev, [qKey]: val }));
  };

  const handleSaveClick = async () => {
    if (onSaveDraft) {
      await onSaveDraft(
        {
          ...docket,
          ...deceased,
          panchas,
          form_145_data: form145Data,
          draftStep: 4
        },
        false
      );
    }
  };

  const handleProceed = () => {
    if (onNext) onNext();
  };

  return (
    <div className="panchanama-container" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      
      {/* ── Official Form 145 Statutory Header Banner ──────────────────────── */}
      <div className="panchanama-compliance-ribbon">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Shield size={22} style={{ color: 'var(--color-saffron)' }} />
          <div>
            <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--color-navy)' }}>
              {language === 'kn'
                ? 'ನಮೂನೆ 145 — ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮೆ ಕರಡು ಸಂಪಾದಕ'
                : 'Form 145 — Inquest Panchanama Statutory Draft Editor'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
              {language === 'kn'
                ? 'ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ ಕಲಂ 194 / ಕೆ.ಪಿ.ಎಂ. ಆರ್ಡರ್ 1379 & 1396'
                : 'BNS Section 194 / Karnataka Police Manual Orders 1379 & 1396'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="panchanama-compliance-badge ok">
            <CheckCircle2 size={13} />
            <span>{language === 'kn' ? '28 ಶಾಸನಬದ್ಧ ಪ್ರಶ್ನಾವಳಿಗಳು ಸಕ್ರಿಯ' : 'All 28 Statutory Inquiries Active'}</span>
          </span>
        </div>
      </div>

      {/* ── SECTION 1: DOCKET & POLICE STATION METADATA ─────────────────────── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '1. ಮೊಕದ್ದಮೆ & ತನಿಖಾಧಿಕಾರಿ ವಿವರಗಳು' : '1. Docket & Investigation Metadata'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಠಾಣೆ, ಗುನ್ನೆ ಸಂಖ್ಯೆ, ಯು.ಡಿ.ಆರ್. ಸಂಖ್ಯೆ ಹಾಗೂ ಸಮಯಾವಧಿ' : 'Police Station, Crime No, UDR No & Timings'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body">
          <div className="panchanama-grid-4" style={{ marginBottom: '1rem' }}>
            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಗುನ್ನೆ ನಂ. / ವರ್ಷ' : 'Crime No / Year'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={docket.crime_number}
                onChange={e => handleDocketChange('crime_number', e.target.value)}
                placeholder={language === 'kn' ? 'ಉದಾ: 42/2026' : 'e.g. 42/2026'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಯು.ಡಿ.ಆರ್. ನಂ. (UDR No)' : 'UDR No / Year'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={docket.udr_number}
                onChange={e => handleDocketChange('udr_number', e.target.value)}
                placeholder={language === 'kn' ? 'ಉದಾ: UDR 12/2026' : 'e.g. UDR 12/2026'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಕಲಂಗಳು (Sections of Law)' : 'Sections of Law'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={docket.sections_of_law}
                onChange={e => handleDocketChange('sections_of_law', e.target.value)}
                placeholder="Sec 194 BNSS"
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={docket.police_station_name}
                onChange={e => handleDocketChange('police_station_name', e.target.value)}
                placeholder={language === 'kn' ? 'ಠಾಣೆಯ ಹೆಸರು' : 'Police Station Name'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಜಿಲ್ಲೆ (District)' : 'District'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={docket.district || resolveDistrictKn(user?.districtKn || user?.district) || ''}
                onChange={e => handleDocketChange('district', e.target.value)}
                placeholder={language === 'kn' ? 'ಉದಾ: ಬೆಳಗಾವಿ' : 'e.g. Belagavi'}
              />
            </div>
          </div>

          <div className="panchanama-grid-4">
            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ತನಿಖೆ ದಿನಾಂಕ (Date)' : 'Inspection Date'}</label>
              <CustomDatePicker
                value={docket.inspection_date}
                onChange={val => handleDocketChange('inspection_date', val)}
                placeholder={language === 'kn' ? 'ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ' : 'Select Date'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಪ್ರಾರಂಭಿಸಿದ ಸಮಯ (Start Time)' : 'Start Time'}</label>
              <CustomTimePicker
                value={docket.start_time}
                onChange={val => handleDocketChange('start_time', val)}
                format="12h"
                placeholder="10:00 AM"
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಮುಕ್ತಾಯದ ಸಮಯ (End Time)' : 'End Time'}</label>
              <CustomTimePicker
                value={docket.end_time}
                onChange={val => handleDocketChange('end_time', val)}
                format="12h"
                placeholder="12:30 PM"
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ (IO Details)' : 'IO Name & Desig'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={docket.io_name ? `${docket.io_name}${docket.io_designation ? ` (${docket.io_designation})` : ''}` : ''}
                onChange={e => {
                  const val = e.target.value;
                  const m = val.match(/^(.*?)(?:\s*\((.*?)\))?$/);
                  if (m && m[2] !== undefined) {
                    handleDocketChange('io_name', m[1].trim());
                    handleDocketChange('io_designation', m[2].trim());
                  } else {
                    handleDocketChange('io_name', val);
                  }
                }}
                placeholder={language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿ ಹೆಸರು & ಹುದ್ದೆ' : 'IO Name & Designation'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 2: DECEASED PERSON FULL DEMOGRAPHIC PROFILE ────────────── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon" style={{ background: 'rgba(212, 134, 11, 0.1)', color: 'var(--color-saffron)' }}>
              <User size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '2. ಮೃತ ವ್ಯಕ್ತಿಯ ಸಂಪೂರ್ಣ ವಿವರಗಳು' : '2. Deceased Person Demographic Profile'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಹೆಸರು, ಲಿಂಗ, ವಯಸ್ಸು, ಜಾತಿ, ತಂದೆ/ಗಂಡನ ಹೆಸರು, ಉದ್ಯೋಗ ಮತ್ತು ವಾಸಸ್ಥಳ' : 'Name, Gender, Age, Caste, Father/Husband, Occupation & Address'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body">
          <div className="panchanama-grid-3" style={{ marginBottom: '1rem' }}>
            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಮೃತನ/ಳ ಹೆಸರು' : 'Deceased Full Name'} *</label>
              <input
                type="text"
                className="panchanama-input"
                value={deceased.deceased_name}
                onChange={e => handleDeceasedChange('deceased_name', e.target.value)}
                placeholder={language === 'kn' ? 'ಮೃತ ವ್ಯಕ್ತಿಯ ಹೆಸರು' : 'Deceased Person Full Name'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಲಿಂಗ (Gender)' : 'Gender'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={deceased.deceased_gender}
                onChange={e => handleDeceasedChange('deceased_gender', e.target.value)}
                placeholder={language === 'kn' ? 'ಪುರುಷ / ಸ್ತ್ರೀ / ಇತರೆ' : 'Male / Female / Other'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ವಯಸ್ಸು (Age)' : 'Age (Years)'}</label>
              <input
                type="number"
                className="panchanama-input"
                value={deceased.deceased_age || ''}
                onChange={e => handleDeceasedChange('deceased_age', e.target.value ? parseInt(e.target.value, 10) : '')}
                placeholder={language === 'kn' ? 'ಉದಾ: 35' : 'e.g. 35'}
              />
            </div>
          </div>

          <div className="panchanama-grid-3" style={{ marginBottom: '1rem' }}>
            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ತಂದೆ / ಗಂಡನ ಹೆಸರು' : 'Father / Husband Name'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={deceased.deceased_father_husband}
                onChange={e => handleDeceasedChange('deceased_father_husband', e.target.value)}
                placeholder={language === 'kn' ? 'ತಂದೆ ಅಥವಾ ಗಂಡನ ಹೆಸರು' : 'Father or Husband Name'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಜಾತಿ (Caste)' : 'Caste'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={deceased.deceased_caste}
                onChange={e => handleDeceasedChange('deceased_caste', e.target.value)}
                placeholder={language === 'kn' ? 'ಜಾತಿ ವಿವರ' : 'Caste / Community'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ವೃತ್ತಿ / ಕಸುಬು' : 'Occupation'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={deceased.deceased_occupation}
                onChange={e => handleDeceasedChange('deceased_occupation', e.target.value)}
                placeholder={language === 'kn' ? 'ಉದಾ: ಕೃಷಿಕ, ಕೂಲಿ ಕಾರ್ಮಿಕ' : 'e.g. Farmer, Daily Wager'}
              />
            </div>
          </div>

          <div className="panchanama-grid-1">
            <div className="panchanama-field">
              <label className="panchanama-label">{language === 'kn' ? 'ಪೂರ್ಣ ವಾಸಸ್ಥಳ / ವಿಳಾಸ' : 'Permanent / Current Address'}</label>
              <input
                type="text"
                className="panchanama-input"
                value={deceased.deceased_address}
                onChange={e => handleDeceasedChange('deceased_address', e.target.value)}
                placeholder={language === 'kn' ? 'ಮನೆ ನಂ, ರಸ್ತೆ, ಗ್ರಾಮ/ನಗರ, ತಾಲೂಕು, ಜಿಲ್ಲೆ' : 'House No, Street, Village/City, Taluk, District'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 3: PANCH WITNESSES (FORM 145 QUESTION 1) ───────────────── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon" style={{ background: 'rgba(22, 163, 74, 0.1)', color: '#16a34a' }}>
              <Users size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '3. ಹಾಜರಿದ್ದ ಪಂಚಾಯಿತಿದಾರರ ವಿವರಗಳು (ಪ್ರಶ್ನೆ 1)' : '3. Panchayat Witnesses (Form 145 Inquiry Q1)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn'
                  ? 'ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ಗೌರವಾನ್ವಿತ ಪಂಚರ ಹೆಸರು, ವಯಸ್ಸು, ಜಾತಿ, ಕಸುಬು, ವಿಳಾಸ ಮತ್ತು ಮೊಬೈಲ್ ಸಂಖ್ಯೆ'
                  : 'Two independent, respectable panch witnesses forming the Panchayat'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body">
          <div className="panchanama-grid-2">
            {panchas.slice(0, 2).map((panch, idx) => (
              <div key={idx} className="panchanama-panch-card">
                <div className="panchanama-panch-header">
                  <div className="panchanama-panch-title">
                    <span style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: 'var(--color-navy)',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '12px'
                    }}>
                      {idx + 1}
                    </span>
                    <span>{language === 'kn' ? `ಪಂಚಾಯಿತಿದಾರ ${idx + 1}` : `Panch Witness ${idx + 1}`}</span>
                  </div>
                  <span className="panchanama-type-badge">Form 145 Q1</span>
                </div>

                <div className="panchanama-field">
                  <label className="panchanama-label">{language === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Full Name'} *</label>
                  <input
                    type="text"
                    className="panchanama-input"
                    value={panch.full_name || ''}
                    onChange={e => handlePanchChange(idx, 'full_name', e.target.value)}
                    placeholder={language === 'kn' ? 'ಪಂಚರ ಹೆಸರು' : 'Panch Full Name'}
                  />
                </div>

                <div className="panchanama-grid-3">
                  <div className="panchanama-field">
                    <label className="panchanama-label">{language === 'kn' ? 'ವಯಸ್ಸು' : 'Age'}</label>
                    <input
                      type="number"
                      className="panchanama-input"
                      value={panch.age || ''}
                      onChange={e => handlePanchChange(idx, 'age', e.target.value)}
                      placeholder={language === 'kn' ? 'ವಯಸ್ಸು' : 'Age'}
                    />
                  </div>
                  <div className="panchanama-field">
                    <label className="panchanama-label">{language === 'kn' ? 'ಜಾತಿ' : 'Caste'}</label>
                    <input
                      type="text"
                      className="panchanama-input"
                      value={panch.caste || ''}
                      onChange={e => handlePanchChange(idx, 'caste', e.target.value)}
                      placeholder={language === 'kn' ? 'ಜಾತಿ' : 'Caste'}
                    />
                  </div>
                  <div className="panchanama-field">
                    <label className="panchanama-label">{language === 'kn' ? 'ಕಸುಬು' : 'Occupation'}</label>
                    <input
                      type="text"
                      className="panchanama-input"
                      value={panch.occupation || ''}
                      onChange={e => handlePanchChange(idx, 'occupation', e.target.value)}
                      placeholder={language === 'kn' ? 'ವೃತ್ತಿ' : 'Occupation'}
                    />
                  </div>
                </div>

                <div className="panchanama-grid-2">
                  <div className="panchanama-field">
                    <label className="panchanama-label">{language === 'kn' ? 'ವಾಸಸ್ಥಳ / ವಿಳಾಸ' : 'Address'}</label>
                    <input
                      type="text"
                      className="panchanama-input"
                      value={panch.address || ''}
                      onChange={e => handlePanchChange(idx, 'address', e.target.value)}
                      placeholder={language === 'kn' ? 'ವಿಳಾಸ' : 'Address / Residence'}
                    />
                  </div>
                  <div className="panchanama-field">
                    <label className="panchanama-label">{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile'}</label>
                    <input
                      type="text"
                      className="panchanama-input"
                      value={panch.mobile_number || ''}
                      onChange={e => handlePanchChange(idx, 'mobile_number', e.target.value)}
                      placeholder={language === 'kn' ? 'ಮೊಬೈಲ್ ನಂ' : 'Mobile Number'}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── SECTION 4: INITIAL FINDINGS & SCENE PARTICULARS (Q2 - Q6) ──────── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <MapPin size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '4. ಪ್ರಾರಂಭಿಕ ವಿಚಾರಣೆ ಹಾಗೂ ಸ್ಥಳದ ವಿವರ (ಪ್ರಶ್ನೆಗಳು 2 - 6)' : '4. Initial Inquiries & Scene Particulars (Q2 - Q6)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಹೆಣ ಕಂಡವರು, ಕೊನೆಯದಾಗಿ ಕಂಡವರು, ಚಹರೆ ಗುರ್ತುಗಳು ಮತ್ತು ವೈವಾಹಿಕ ಸ್ಥಿತಿ' : 'First found body, last seen alive, identification marks & marital status'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 2: ಮೃತನ/ಳ ಹೆಸರು, ಪುರುಷ/ಸ್ತ್ರೀ, ವಯಸ್ಸು, ಜಾತಿ, ತಂದೆಯ ಹೆಸರು, ವಾಸಸ್ಥಳ' : 'Q2: Name, sex, age, caste, father/husband name, residence of deceased'}</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={2}
              value={form145Data.q2 || ''}
              onChange={e => handleForm145Change('q2', e.target.value)}
              placeholder={language === 'kn' ? 'ಮೃತನ ಪೂರ್ಣ ವಿವರಗಳು...' : 'Full demographic details of deceased...'}
            />
          </div>

          <div className="panchanama-grid-2">
            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 3: ಹೆಣವನ್ನು ಮೊದಲು ಕಂಡವರು ಯಾರು, ಯಾವಾಗ, ಎಲ್ಲಿ?' : 'Q3: Who first found the body, when and where?'}</span>
              </label>
              <textarea
                className="panchanama-textarea"
                rows={2}
                value={form145Data.q3 || ''}
                onChange={e => handleForm145Change('q3', e.target.value)}
                placeholder={language === 'kn' ? 'ಹೆಣವನ್ನು ಮೊದಲು ನೋಡಿದ ವ್ಯಕ್ತಿಯ ವಿವರ ಹಾಗೂ ದಿನಾಂಕ/ಸಮಯ...' : 'Details of person who first saw the body, date and time...'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 4: ಜೀವಂತ ಇದ್ದಾಗ ಅಂತಿಮವಾಗಿ ಕಂಡವರು ಯಾರು, ಎಲ್ಲಿ, ಯಾವಾಗ?' : 'Q4: Who last saw the deceased alive, where and when?'}</span>
              </label>
              <textarea
                className="panchanama-textarea"
                rows={2}
                value={form145Data.q4 || ''}
                onChange={e => handleForm145Change('q4', e.target.value)}
                placeholder={language === 'kn' ? 'ಜೀವಂತವಾಗಿ ಕೊನೆಯ ಬಾರಿ ನೋಡಿದ ವ್ಯಕ್ತಿಯ ಹೆಸರು & ಸ್ಥಳ...' : 'Person who last saw deceased alive, place and time...'}
              />
            </div>
          </div>

          <div className="panchanama-grid-2">
            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 5: ಎತ್ತರ, ಬಣ್ಣ, ಚಹರೆ ಗುರ್ತುಗಳು' : 'Q5: Height, complexion, identification marks'}</span>
              </label>
              <textarea
                className="panchanama-textarea"
                rows={2}
                value={form145Data.q5 || ''}
                onChange={e => handleForm145Change('q5', e.target.value)}
                placeholder={language === 'kn' ? 'ಮೃತನ ಮೈಕಟ್ಟು, ಎತ್ತರ, ಚರ್ಮದ ಬಣ್ಣ ಹಾಗೂ ಚಹರೆ ಮಚ್ಚೆಗಳು...' : 'Physique, height, skin complexion, and identification marks...'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 6: ವಿವಾಹಿತರೆ ಅಥವಾ ಅವಿವಾಹಿತರೆ?' : 'Q6: Married or unmarried?'}</span>
              </label>
              <input
                type="text"
                className="panchanama-input"
                value={form145Data.q6 || ''}
                onChange={e => handleForm145Change('q6', e.target.value)}
                placeholder={language === 'kn' ? 'ವಿವಾಹಿತರು / ಅವಿವಾಹಿತರು / ವಿಧವೆ / ವಿಧುರ' : 'Married / Unmarried / Widow / Widower'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 5: BODY CONDITION & WATERBODY/WELL FORENSICS (Q7 - Q8c) ─── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <Activity size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '5. ಶವದ ಸ್ಥಿತಿ ಹಾಗೂ ನೀರಿನ ಮೂಲದ ವಿವರ (ಪ್ರಶ್ನೆಗಳು 7 - 8)' : '5. Body Condition & Waterbody/Well Forensics (Q7 - Q8)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಗಾಯಗಳು, ಮೈಮೇಲಿನ ವಸ್ತುಗಳು, ಬಾವಿ/ನೀರಿನ ಆಳ ಹಾಗೂ ಗೋಡೆಯ ವಿವರ' : 'Injuries, objects found on body, exact location and well particulars'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 7: ಶವದ ಸ್ಥಿತಿ, ಗಾಯಗಳು, ದೇಹದ ಮೈಮೇಲಿನ ವಸ್ತುಗಳ ವಿವರ' : 'Q7: Body condition, injuries, objects found on body'}</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={3}
              value={form145Data.q7 || ''}
              onChange={e => handleForm145Change('q7', e.target.value)}
              placeholder={language === 'kn' ? 'ಶವದ ಬಟ್ಟೆಬರೆಗಳು, ಕೊಳೆಯುವಿಕೆ, ರಕ್ತಸ್ರಾವ ಅಥವಾ ಯಾವುದೇ ಗಾಯಗಳ ನಿಖರ ವಿವರ...' : 'Clothing on body, decomposition, bleeding or visible injuries...'}
            />
          </div>

          <div className="panchanama-field">
            <div style={{ textAlign: 'left', width: '100%' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '5px', textAlign: 'left' }}>
                {language === 'kn'
                  ? 'ಪ್ರಶ್ನೆ 8: ಹೆಣ ದೊರೆತ ಖಚಿತ ಸ್ಥಳ, ನೀರಿನಲ್ಲಾಗಿದ್ದರೆ ನೀರಿನ ಆಳ ಎಷ್ಟು? ಬಾವಿಯಾಗಿದ್ದ ಪಕ್ಷದಲ್ಲಿ:'
                  : 'Q8: Exact location where body was found; if in water, depth of water? If in a well:'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', paddingLeft: '10px', marginBottom: '6px', textAlign: 'left', alignItems: 'flex-start' }}>
                <span style={{ fontSize: '12px', fontWeight: 500, color: '#334155', textAlign: 'left' }}>
                  {language === 'kn'
                    ? 'ಅ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ಬಾವಿಯೇ ಅಥವಾ ಖಾಸಗಿ ಸ್ವತ್ತೇ, ಖಾಸಗಿ ಆಗಿದ್ದರೆ ಯಾರಿಗೆ ಸೇರಿದ್ದು?'
                    : 'a) Is the well public or private property? If private, who owns it?'}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 500, color: '#334155', textAlign: 'left' }}>
                  {language === 'kn'
                    ? 'ಬ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ರಸ್ತೆಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ? ಅಥವಾ ಕಾಲುದಾರಿಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ?'
                    : 'b) Is the well near a public road or footpath?'}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 500, color: '#334155', textAlign: 'left' }}>
                  {language === 'kn'
                    ? 'ಕ) ಬಾವಿಗೆ ಕೈಪಿಡಿ ಗೋಡೆ ಅಥವಾ ಗಾಡಿ ಇದೆಯೇ?'
                    : 'c) Does the well have a parapet wall or cover?'}
                </span>
              </div>
            </div>
            <textarea
              className="panchanama-textarea"
              rows={3}
              value={form145Data.q8 || ''}
              onChange={e => handleForm145Change('q8', e.target.value)}
              placeholder={language === 'kn' ? 'ಶವ ದೊರೆತ ನಿರ್ದಿಷ್ಟ ಜಾಗ ಹಾಗೂ ನೀರಿನ ಆಳ...' : 'Exact location where body was found and water depth...'}
            />
          </div>
        </div>
      </div>

      {/* ── SECTION 6: IDENTIFICATION & WITNESS STATEMENTS (Q9 - Q11) ──────── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <Users size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '6. ಗುರುತು ಮತ್ತು ಸಾಕ್ಷಿಗಳ ಹೇಳಿಕೆಗಳು (ಪ್ರಶ್ನೆಗಳು 9 - 11)' : '6. Identification & Witness Statements (Q9 - Q11)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಸಂಬಂಧಿಕರಿಂದ ಗುರುತು, ಇತರರ ಹೇಳಿಕೆಗಳು ಮತ್ತು ಸಾವಿಗೆ ಪ್ರತ್ಯಕ್ಷ ಕಾರಣಗಳು' : 'Identification by relatives, statements of other witnesses & apparent cause'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 9: ಮೃತ ದೇಹವನ್ನು ಗುರುತಿಸಿದ ಸಂಬಂಧಿಗಳು' : 'Q9: Relatives who identified the body'}</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={2}
              value={form145Data.q9 || ''}
              onChange={e => handleForm145Change('q9', e.target.value)}
              placeholder={language === 'kn' ? 'ಮೃತದೇಹವನ್ನು ಪರಿಶೀಲಿಸಿ ಗುರುತಿಸಿದ ಸಂಬಂಧಿಕರ ಹೆಸರು & ಸಂಬಂಧ...' : 'Names and relation of relatives who identified the body...'}
            />
          </div>

          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 10: ಇತರ ಎಲ್ಲ ವ್ಯಕ್ತಿಗಳ ಹೇಳಿಕೆಗಳು' : 'Q10: Statements of other witnesses'}</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={3}
              value={form145Data.q10 || ''}
              onChange={e => handleForm145Change('q10', e.target.value)}
              placeholder={language === 'kn' ? 'ಹಾಜರಿದ್ದ ಇತರ ಸಾಕ್ಷಿದಾರರು ಮತ್ತು ಸ್ಥಳೀಯರ ಸಾರಾಂಶ ಹೇಳಿಕೆಗಳು...' : 'Summary statements of other witnesses and locals present...'}
            />
          </div>

          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 11: ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣಗಳು' : 'Q11: Apparent reasons / visible cause for death'}</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={2}
              value={form145Data.q11 || ''}
              onChange={e => handleForm145Change('q11', e.target.value)}
              placeholder={language === 'kn' ? 'ಸ್ಥಳ ಪರಿಶೀಲನೆಯಲ್ಲಿ ಕಂಡುಬಂದ ಮೇಲ್ನೋಟದ ಸಾವಿನ ಕಾರಣ...' : 'Apparent or visible reason/cause of death noticed...'}
            />
          </div>
        </div>
      </div>

      {/* ── SECTION 7: VIOLENCE, SUSPICION & INSURANCE (Q12 - Q13b) ─────────── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon" style={{ background: 'rgba(220, 38, 38, 0.1)', color: '#dc2626' }}>
              <Skull size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '7. ಹಿಂಸೆ, ಸಂಶಯ ಹಾಗೂ ವಿಮೆ ವಿವರ (ಪ್ರಶ್ನೆಗಳು 12 - 13b)' : '7. Violence, Suspicion & Insurance (Q12 - Q13b)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಬಳಸಿದ ಆಯುಧ, ಯಾರ ಮೇಲಾದರೂ ಸಂದೇಹವಿದ್ದರೆ ಕಾರಣ ಹಾಗೂ ವಿಮಾ ಪಾಲಿಸಿಗಳು' : 'Weapon used if death by violence, suspicion on anyone & insurance details'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 12: ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದರೆ ಬಳಸಿದ ಆಯುಧ' : 'Q12: Weapon used if death was caused by violence'}</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={2}
              value={form145Data.q12 || ''}
              onChange={e => handleForm145Change('q12', e.target.value)}
              placeholder={language === 'kn' ? 'ಹಿಂಸೆಯ ಲಕ್ಷಣ ಕಂಡುಬಂದಲ್ಲಿ ಬಳಸಿದ ವಸ್ತು/ಆಯುಧದ ವಿವರ, ಇಲ್ಲದಿದ್ದಲ್ಲಿ ನಿಲ್ (Nil)...' : 'Details of weapon/object if death by violence, else Nil...'}
            />
          </div>

          <div className="panchanama-field">
            <div style={{ textAlign: 'left', width: '100%' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '5px', textAlign: 'left' }}>
                {language === 'kn'
                  ? 'ಪ್ರಶ್ನೆ 13: ಸಂದೇಹ ಹಾಗೂ ಜೀವವಿಮೆ ವಿಚಾರಣೆ:'
                  : 'Q13: Suspicion & Life Insurance Inquiries:'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', paddingLeft: '10px', marginBottom: '6px', textAlign: 'left', alignItems: 'flex-start' }}>
                <span style={{ fontSize: '12px', fontWeight: 500, color: '#334155', textAlign: 'left' }}>
                  {language === 'kn'
                    ? 'ಎ) ಯಾರೇ ವ್ಯಕ್ತಿಗಳ ಮೇಲೆ ಸಂದೇಹವಿದ್ದರೆ, ಆ ವ್ಯಕ್ತಿಗಳು ಯಾರು? ಮತ್ತು ಆ ಬಗೆಯ ಸಂದೇಹಕ್ಕೆ ಕಾರಣವೇನು?'
                    : 'a) If suspicion on any persons, who are they and reasons for suspicion?'}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 500, color: '#334155', textAlign: 'left' }}>
                  {language === 'kn'
                    ? 'ಬಿ) ಮೃತ ವ್ಯಕ್ತಿಯು ಯಾವುದೇ ವಿಮಾ ಕಂಪನಿಯಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ್ದಾರೆಯೇ?'
                    : 'b) Had the deceased insured their life with any company?'}
                </span>
              </div>
            </div>
            <textarea
              className="panchanama-textarea"
              rows={3}
              value={form145Data.q13 || ''}
              onChange={e => handleForm145Change('q13', e.target.value)}
              placeholder={language === 'kn' ? 'ಉತ್ತರ 13: ಸಂಶಯವಿರುವ ವ್ಯಕ್ತಿಗಳು, ಶಂಕೆಯ ಕಾರಣ ಹಾಗೂ ಮೃತನ ಜೀವವಿಮೆ ವಿವರಗಳು (ಎ, ಬಿ)...' : 'Answer 13: Suspect particulars, grounds for suspicion, and insurance details (a, b)...'}
            />
          </div>
        </div>
      </div>

      {/* ── SECTION 8: MEDICAL EXAM & BODY DISPOSAL (Q14 - Q16) ─────────────── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <Activity size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '8. ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆ ಮತ್ತು ಶವಪರೀಕ್ಷೆ (ಪ್ರಶ್ನೆಗಳು 14 - 16)' : '8. Medical Exam, Post-Mortem & Disposal (Q14 - Q16)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಯ ಕಾರಣ, ಪಿ.ಎಂ. ರವಾನೆ ಹಾಗೂ ಅಂತ್ಯಕ್ರಿಯೆ ಆದೇಶ' : 'Reasons for medical exam, PM dispatch particulars & burial/cremation authority'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panchanama-grid-2">
            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 14: ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸದೇ ಇದ್ದಲ್ಲಿ, ಅದಕ್ಕೆ ಕಾರಣವೇನು?' : 'Q14: If body not sent for medical examination, reason thereof?'}</span>
              </label>
              <textarea
                className="panchanama-textarea"
                rows={2}
                value={form145Data.q14 || ''}
                onChange={e => handleForm145Change('q14', e.target.value)}
                placeholder={language === 'kn' ? 'ಶವಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲು ಕಾರಣ (ಸಾವಿನ ನಿಖರ ಕಾರಣ ತಿಳಿಯಲು)...' : 'Reason for sending body for medical/post-mortem examination...'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 15: ಮರಣೋತ್ತರ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಿದ ವಿವರ' : 'Q15: Post-mortem dispatch details (Hospital / Doctor)'}</span>
              </label>
              <textarea
                className="panchanama-textarea"
                rows={2}
                value={form145Data.q15 || ''}
                onChange={e => handleForm145Change('q15', e.target.value)}
                placeholder={language === 'kn' ? 'ಆಸ್ಪತ್ರೆ ಹೆಸರು, ಕಳುಹಿಸಿದ ಸಿಬ್ಬಂದಿ ಹೆಸರು ಹಾಗೂ ದಿನಾಂಕ...' : 'Hospital name, escorting police personnel, and dispatch details...'}
              />
            </div>
          </div>

          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 16: ಯಾರ ಆದೇಶದ ಮೇಲೆ ಮೃತ ದೇಹವನ್ನು ಹೂಳಲಾಯಿತು ಅಥವಾ ದಫನ ಮಾಡಲಾಯಿತು?' : 'Q16: On whose order was the body buried / cremated?'}</span>
            </label>
            <input
              type="text"
              className="panchanama-input"
              value={form145Data.q16 || ''}
              onChange={e => handleForm145Change('q16', e.target.value)}
              placeholder={language === 'kn' ? 'ಪಿ.ಎಂ. ಪರೀಕ್ಷೆಯ ನಂತರ ತನಿಖಾಧಿಕಾರಿಯ ಅನುಮತಿಯೊಂದಿಗೆ ವಾರಸುದಾರರಿಗೆ ಹಸ್ತಾಂತರಿಸಲಾಯಿತು' : 'Handed over to legal heirs with IO permission after post-mortem'}
            />
          </div>
        </div>
      </div>

      {/* ── SECTION 9: PANCH VERDICT & OPINION ON DEATH (Q17) ───────────────── */}
      <div className="panchanama-card" style={{ borderLeft: '4px solid var(--color-saffron)' }}>
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon" style={{ background: 'var(--color-saffron-pale)', color: 'var(--color-saffron)' }}>
              <Shield size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '9. ಸಾವಿನ ಕಾರಣ & ರೀತಿ ಬಗ್ಗೆ ಪಂಚಾಯಿತಿದಾರರ ಅಂತಿಮ ಅಭಿಪ್ರಾಯ (ಪ್ರಶ್ನೆ 17)' : '9. Panchayat Statutory Opinion & Verdict (Q17)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಸಾವಿನ ಕಾರಣ, ಸಾವು ಸ್ವಾಭಾವಿಕವೇ ಅಥವಾ ಅಸ್ವಾಭಾವಿಕವೇ ಎಂಬ ಬಗ್ಗೆ ಪಂಚರ ಒಕ್ಕೊರಲ ತೀರ್ಮಾನ' : 'Panchayat unanimous verdict on cause and manner of death'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body">
          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 17: ಸಾವಿನ ಕಾರಣ & ರೀತಿ ಬಗ್ಗೆ ಪಂಚಾಯಿತಿದಾರರ ಖಚಿತ ಅಭಿಪ್ರಾಯ' : 'Q17: Panch opinion on cause and manner of death'} *</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={4}
              value={form145Data.q17 || ''}
              onChange={e => handleForm145Change('q17', e.target.value)}
              placeholder={language === 'kn' ? 'ಮೇಲ್ಕಂಡ ಎಲ್ಲಾ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿದ ಪಂಚರಾದ ನಾವು, ಮೃತ ವ್ಯಕ್ತಿಯ ಸಾವು... ಎಂದು ಒಕ್ಕೊರಲಿನಿಂದ ಅಭಿಪ್ರಾಯಪಟ್ಟಿರುತ್ತೇವೆ.' : 'Having examined all particulars, we the panch witnesses unanimously conclude that the cause of death is...'}
            />
          </div>
        </div>
      </div>

      {/* ── SECTION 10: IDENTITY CONFIRMATION & BODY TEMPERATURE (Q20 - Q21) ── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <User size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '10. ಗುರುತು ಖಚಿತತೆ ಮತ್ತು ಶವದ ಸ್ಥಿತಿ (ಪ್ರಶ್ನೆಗಳು 20 - 21)' : '10. Identity Confirmation & Body State (Q20 - Q21)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ಗುರುತು ಖಚಿತಪಡಿಸಲು ಕೈಗೊಂಡ ಕ್ರಮಗಳು ಹಾಗೂ ಶವ ಬಿಸಿಯಾಗಿತ್ತೆ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೆ' : 'Steps taken to establish identity and body temperature'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body">
          <div className="panchanama-grid-2">
            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 20: ಮೃತನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ ಗೊತ್ತಾಗದಿದ್ದಲ್ಲಿ, ಗುರುತಿಸಲು ಕ್ರಮಗಳು & ಠಾಣೆಗಳು:' : 'Q20: Steps taken to confirm identity & police stations notified'}</span>
              </label>
              <textarea
                className="panchanama-textarea"
                rows={2}
                value={form145Data.q20 || ''}
                onChange={e => handleForm145Change('q20', e.target.value)}
                placeholder={language === 'kn' ? 'ಆಧಾರ್ ಕಾರ್ಡ್, ಮತದಾರರ ಚೀಟಿ ಅಥವಾ ಕುಟುಂಬಸ್ಥರ ದೃಢೀಕರಣ...' : 'Aadhaar card, voter ID, or family confirmation...'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 21: ಮೃತ ದೇಹವನ್ನು ಮೊದಲು ಕಂಡಾಗ ಆ ಮೃತ ದೇಹ ಬಿಸಿಯಿತ್ತೇ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೇ?' : 'Q21: Was the body warm or cold when first found?'}</span>
              </label>
              <input
                type="text"
                className="panchanama-input"
                value={form145Data.q21 || ''}
                onChange={e => handleForm145Change('q21', e.target.value)}
                placeholder={language === 'kn' ? 'ತಣ್ಣಗಾಗಿತ್ತು (Cold) / ಬಿಸಿಯಾಗಿತ್ತು (Warm)' : 'Cold / Warm'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 11: RAILWAY / TRANSPORT COLLISION FORENSICS (Q22 - Q26) ─── */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <Train size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '11. ರೈಲ್ವೆ / ವಾಹನ ಅಪಘಾತದ ವಿವರಗಳು (ಪ್ರಶ್ನೆಗಳು 22 - 26)' : '11. Railway / Transport Collision Forensics (Q22 - Q26)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ರೈಲು/ವಾಹನ ನಂ, ಹಳಿ ಮೇಲಿನ ಸ್ಥಳ, ದಿಕ್ಕು, ಕ್ರಾಸಿಂಗ್ ಹಾಗೂ ಸಿಗ್ನಲ್ ಸ್ಥಿತಿ (ಅನ್ವಯಿಸಿದರೆ ಮಾತ್ರ)' : 'Train/vehicle specifications, track/platform location, direction & signals'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panchanama-grid-2">
            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 22: ಸಂಬಂಧಿಸಿದ ರೈಲಿನ ವಿವರ (ಸಂಖ್ಯೆ, ಹೆಸರು, ಸ್ಥಳ, ಸಮಯ)' : 'Q22: Train / vehicle details (No, Name, Origin/Dest, Time)'}</span>
              </label>
              <input
                type="text"
                className="panchanama-input"
                value={form145Data.q22 || ''}
                onChange={e => handleForm145Change('q22', e.target.value)}
                placeholder={language === 'kn' ? 'ರೈಲು ನಂ. / ಹೆಸರು ಅಥವಾ ಅನ್ವಯಿಸುವುದಿಲ್ಲ (NA)' : 'Train No. / Name or NA'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 23: ಹೆಣ ದೊರೆತ ನಿಖರ ಸ್ಥಳ (ಹಳಿ/ಪ್ಲಾಟ್‌ಫಾರ್ಮ್/ಕ್ರಾಸಿಂಗ್)' : 'Q23: Exact location on track/platform/level crossing'}</span>
              </label>
              <input
                type="text"
                className="panchanama-input"
                value={form145Data.q23 || ''}
                onChange={e => handleForm145Change('q23', e.target.value)}
                placeholder={language === 'kn' ? 'ಕಿಲೋಮೀಟರ್ ಕಂಬ / ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ವಿವರ' : 'KM pole / platform / track details'}
              />
            </div>
          </div>

          <div className="panchanama-grid-3">
            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 24: ರೈಲು ಹೊರಟ ದಿಕ್ಕು ಮತ್ತು ಬಂದ ದಿಕ್ಕು' : 'Q24: Train direction'}</span>
              </label>
              <input
                type="text"
                className="panchanama-input"
                value={form145Data.q24 || ''}
                onChange={e => handleForm145Change('q24', e.target.value)}
                placeholder={language === 'kn' ? 'ಅಪ್ / ಡೌನ್ ಟ್ರ್ಯಾಕ್ ದಿಕ್ಕು' : 'Up / Down track direction'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 25: ಮೃತ ವ್ಯಕ್ತಿ ಹಳಿ ಮೇಲಿದ್ದನೇ / ಪ್ರಯಾಣಿಕನೇ?' : 'Q25: Person on track / crossing / passenger?'}</span>
              </label>
              <input
                type="text"
                className="panchanama-input"
                value={form145Data.q25 || ''}
                onChange={e => handleForm145Change('q25', e.target.value)}
                placeholder={language === 'kn' ? 'ಪ್ರಯಾಣಿಕ / ಹಳಿ ದಾಟುತ್ತಿದ್ದ ವ್ಯಕ್ತಿ' : 'Passenger / Person crossing tracks'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 26: ಸಿಗ್ನಲ್ / ಗೇಟ್ ದೋಷ ವರದಿ?' : 'Q26: Signal/gate malfunction reported?'}</span>
              </label>
              <input
                type="text"
                className="panchanama-input"
                value={form145Data.q26 || ''}
                onChange={e => handleForm145Change('q26', e.target.value)}
                placeholder={language === 'kn' ? 'ಯಾವುದೇ ದೋಷವಿಲ್ಲ / ಅನ್ವಯಿಸುವುದಿಲ್ಲ' : 'No malfunction / NA'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 12: OTHER SUSPICIONS & INVESTIGATION TIMINGS (Q27 - Q28b) ─ */}
      <div className="panchanama-card">
        <div className="panchanama-card-header">
          <div className="panchanama-header-left">
            <div className="panchanama-header-icon">
              <Clock size={18} />
            </div>
            <div>
              <h3 className="panchanama-header-title">
                {language === 'kn' ? '12. ಇತರೆ ಶಂಕೆಗಳು ಮತ್ತು ತನಿಖಾ ಸಮಯಾವಧಿ (ಪ್ರಶ್ನೆಗಳು 27 - 28b)' : '12. Other Suspicions & Timings (Q27 - Q28b)'}
              </h3>
              <p className="panchanama-header-subtitle">
                {language === 'kn' ? 'ದುಷ್ಕೃತ್ಯ ಶಂಕಿಸಲು ಇತರ ಕಾರಣಗಳು ಹಾಗೂ ತನಿಖೆ ಆರಂಭಿಸಿದ & ಮುಗಿಸಿದ ನಿಖರ ಸಮಯ' : 'Foul play grounds and investigation start/end timestamps'}
              </p>
            </div>
          </div>
        </div>

        <div className="panchanama-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panchanama-field">
            <label className="panchanama-label">
              <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 27: ದುಷ್ಕೃತ್ಯ ಶಂಕಿಸಲು ಇತರ ಯಾವುದೇ ಕಾರಣಗಳು' : 'Q27: Other reasons to suspect foul play'}</span>
            </label>
            <textarea
              className="panchanama-textarea"
              rows={2}
              value={form145Data.q27 || ''}
              onChange={e => handleForm145Change('q27', e.target.value)}
              placeholder={language === 'kn' ? 'ಇತರ ಯಾವುದೇ ಶಂಕಾಸ್ಪದ ಸಂಗತಿಗಳು ಕಂಡುಬಂದಿಲ್ಲ (Nil)...' : 'No other suspicious circumstances observed (Nil)...'}
            />
          </div>

          <div className="panchanama-grid-2">
            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 28(a): ತನಿಖೆ ಆರಂಭಿಸಿದ ದಿನಾಂಕ & ಸಮಯ' : 'Q28(a): Investigation start date & time'}</span>
              </label>
              <CustomDateTimePicker
                value={form145Data.q28_start || `${docket.inspection_date} ${docket.start_time}`}
                onChange={val => handleForm145Change('q28_start', val)}
                placeholder={language === 'kn' ? 'ದಿನಾಂಕ & ಪ್ರಾರಂಭದ ಸಮಯ' : 'Date & start time'}
              />
            </div>

            <div className="panchanama-field">
              <label className="panchanama-label">
                <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ 28(b): ತನಿಖೆ ಪೂರ್ತಿಗೊಳಿಸಿದ ದಿನಾಂಕ & ಸಮಯ' : 'Q28(b): Investigation end date & time'}</span>
              </label>
              <CustomDateTimePicker
                value={form145Data.q28_end || `${docket.inspection_date} ${docket.end_time}`}
                onChange={val => handleForm145Change('q28_end', val)}
                placeholder={language === 'kn' ? 'ದಿನಾಂಕ & ಮುಕ್ತಾಯದ ಸಮಯ' : 'Date & end time'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom Workstation Action Bar ──────────────────────────────────── */}
      <div className="action-bar" style={{ marginTop: '0.5rem' }}>
        <button
          type="button"
          className="btn btn-outline"
          onClick={onBack}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಲಿಪ್ಯಂತರಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Transcript'}</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleSaveClick}
            disabled={isSavingDraft}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Save size={16} />
            <span>{isSavingDraft ? (language === 'kn' ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving...') : (language === 'kn' ? 'ಕರಡು ಉಳಿಸಿ' : 'Save Draft')}</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleProceed}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0.65rem 1.8rem' }}
          >
            <span>{language === 'kn' ? 'ಮುಂದಕ್ಕೆ: ಸಾಕ್ಷ್ಯ & ವರದಿ ಮುನ್ನೋಟ' : 'Next: Evidence & Report Preview'}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

    </div>
  );
};

export default Step4_InquestForm;
