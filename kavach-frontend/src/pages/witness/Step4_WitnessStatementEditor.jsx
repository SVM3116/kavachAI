import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { CustomDatePicker } from '../../components/common/CustomDatePicker';
import { CustomSelect } from '../../components/common/CustomSelect';
import {
  AlertCircle, ArrowLeft, ArrowRight, CheckCircle, Edit3, Save,
  FileText, Loader2, User, Phone, MapPin, Briefcase, Calendar, Building, Shield, RefreshCw,
  Copy, Check, CheckCircle2
} from 'lucide-react';

const RELATION_OPTIONS = [
  { value: 'ತಂದೆ', label: 'ತಂದೆ (Father)' },
  { value: 'ಗಂಡ', label: 'ಗಂಡ (Husband)' },
  { value: 'ತಾಯಿ', label: 'ತಾಯಿ (Mother)' },
  { value: 'ಪತ್ನಿ', label: 'ಪತ್ನಿ (Wife)' },
  { value: 'ಪೋಷಕರು', label: 'ಪೋಷಕರು (Guardian)' }
];

const CATEGORY_NAMES_KN = {
  general_witness: 'ಸಾಮಾನ್ಯ ಸಾಕ್ಷಿ (General Witness)',
  eye_witness: 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿ ಸಾಕ್ಷಿ (Eye Witness)',
  injured_victim: 'ಗಾಯಾಳು / ಸಂತ್ರಸ್ತ ಸಾಕ್ಷಿ (Injured Victim)',
  injured_witness: 'ಗಾಯಾಳು ಸಾಕ್ಷಿ (Injured Witness)',
  circumstantial: 'ಸನ್ನಿವೇಶ ಸಾಕ್ಷಿ (Circumstantial Witness)',
  police_personnel: 'ಪೊಲೀಸ್ ಸಿಬ್ಬಂದಿ ಸಾಕ್ಷಿ (Police Personnel)',
  panchanama_witness: 'ಮಹಜರ್ / ಪಂಚ ಸಾಕ್ಷಿ (Panchanama Witness)',
  panch_official: 'ಪಂಚ / ಅಧಿಕೃತ ಸಾಕ್ಷಿ (Panch / Official Witness)',
  official_witness: 'ಅಧಿಕೃತ / ಪೊಲೀಸ್ ಸಾಕ್ಷಿ (Official Witness)',
  expert_witness: 'ತಜ್ಞ ಸಾಕ್ಷಿ (Expert Witness)',
  expert_medical: 'ತಜ್ಞ / ವೈದ್ಯಕೀಯ ಸಾಕ್ಷಿ (Expert / Medical Witness)'
};

export const Step4_WitnessStatementEditor = ({
  draftData,
  setDraftData,
  onBack,
  onNext,
  isSavingDraft,
  statementLanguage = 'kn',
  onSaveDraft
}) => {
  const { language } = useLanguage();
  const { user } = useAuth();

  // 1. Demographics State
  const [demographics, setDemographics] = useState({
    witness_name: draftData?.witness_name || '',
    witness_relation_type: draftData?.witness_relation_type || 'ತಂದೆ',
    witness_relative_name: draftData?.witness_relative_name || '',
    witness_age: draftData?.witness_age || '',
    witness_caste: draftData?.witness_caste || '',
    witness_occupation: draftData?.witness_occupation || '',
    witness_address: draftData?.witness_address || '',
    witness_mobile: draftData?.witness_mobile || ''
  });

  // 2. Docket & General Statement State
  const [docket, setDocket] = useState({
    crime_number: draftData?.crime_number || '',
    crime_year: draftData?.crime_year || 2026,
    police_station_name: draftData?.police_station_name || '',
    district: draftData?.district || user?.districtKn || user?.district || '',
    sections_of_law: draftData?.sections_of_law || '',
    statement_category: draftData?.statement_category || 'eye_witness',
    category_title_kn: draftData?.category_title_kn || 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ',
    statement_place: draftData?.statement_place || draftData?.district || user?.districtKn || user?.district || '',
    statement_date: draftData?.statement_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-')
  });

  // 3. Narrative Paragraphs State
  const [preambleText, setPreambleText] = useState(draftData?.preamble_text || '');
  const [statementBody1, setStatementBody1] = useState(draftData?.statement_body_1 || '');
  const [statementBody2, setStatementBody2] = useState(draftData?.statement_body_2 || '');
  const [statementBody3, setStatementBody3] = useState(draftData?.statement_body_3 || '');
  const [concludingFormula] = useState(draftData?.concluding_formula || 'ಓ.ಹೇ.ಕೇ.ಸ.ಇ.');

  // 4. IO Details State
  const defaultIoName = draftData?.io_name || user?.nameKn || user?.name || user?.fullName || '';
  const defaultIoDesig = draftData?.io_designation || user?.designationKn || user?.designation || '';
  const defaultIoStation = draftData?.io_station || draftData?.police_station_name || user?.stationKn || user?.station || '';

  const [ioDetails, setIoDetails] = useState({
    io_name: defaultIoName,
    io_designation: defaultIoDesig,
    io_station: defaultIoStation
  });

  // Keep parent draftData synchronized on initial mount if props arrive late
  useEffect(() => {
    if (draftData) {
      if (draftData.witness_name && !demographics.witness_name) {
        setDemographics({
          witness_name: draftData.witness_name || '',
          witness_relation_type: draftData.witness_relation_type || 'ತಂದೆ',
          witness_relative_name: draftData.witness_relative_name || '',
          witness_age: draftData.witness_age || '',
          witness_caste: draftData.witness_caste || '',
          witness_occupation: draftData.witness_occupation || '',
          witness_address: draftData.witness_address || '',
          witness_mobile: draftData.witness_mobile || ''
        });
      }
      if (draftData.preamble_text && !preambleText) {
        setPreambleText(draftData.preamble_text);
      }
      if (draftData.statement_body_1 && !statementBody1) {
        setStatementBody1(draftData.statement_body_1);
      }
      if (draftData.statement_body_2 && !statementBody2) {
        setStatementBody2(draftData.statement_body_2);
      }
      if (draftData.statement_body_3 && !statementBody3) {
        setStatementBody3(draftData.statement_body_3);
      }
      if (draftData.crime_number && !docket.crime_number) {
        setDocket(prev => ({
          ...prev,
          crime_number: draftData.crime_number || prev.crime_number,
          crime_year: draftData.crime_year || prev.crime_year,
          police_station_name: draftData.police_station_name || prev.police_station_name,
          district: draftData.district || prev.district,
          sections_of_law: draftData.sections_of_law || prev.sections_of_law,
          statement_category: draftData.statement_category || prev.statement_category,
          category_title_kn: draftData.category_title_kn || prev.category_title_kn,
          statement_place: draftData.statement_place || prev.statement_place,
          statement_date: draftData.statement_date || prev.statement_date
        }));
      }
      if (draftData.io_name && draftData.io_name !== ioDetails.io_name) {
        setIoDetails(prev => ({
          ...prev,
          io_name: draftData.io_name,
          io_designation: draftData.io_designation || prev.io_designation,
          io_station: draftData.io_station || prev.io_station
        }));
      }
      if (draftData.statement_place && draftData.statement_place !== docket.statement_place) {
        setDocket(prev => ({
          ...prev,
          statement_place: draftData.statement_place
        }));
      }
    }
  }, [draftData?.id]);

  // Dynamic Real-Time Preamble Generator matching KSP standards
  const buildPreambleFromDemographics = (demo, cat) => {
    const isRestatement = cat === 'complainant_restatement';
    const suffix = isRestatement ? 'ಮರು ಹೇಳಿಕೆ.' : 'ಹೇಳಿಕೆ.';
    return `ನಾನು ${demo.witness_name || '___________'} ${demo.witness_relation_type || 'ತಂದೆ'}: ${demo.witness_relative_name || '___________'}, ವಯಸ್ಸು: ${demo.witness_age || '__'} ವರ್ಷ, ಜಾತಿ: ${demo.witness_caste || 'ಹಿಂದೂ'}, ಉದ್ಯೋಗ: ${demo.witness_occupation || '___________'}, ಸಾ: ${demo.witness_address || '___________'}, ಮೋ ನಂ: ${demo.witness_mobile || '___________'} ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ${suffix}`;
  };

  // Dirty Tracking: ONLY set to true when the officer actually interacts/types into inputs
  const isUserEditedRef = useRef(false);

  // Real-time Demographic Update Handler with Instant Dynamic Preamble Sync
  const handleDemographicChange = (field, val) => {
    isUserEditedRef.current = true;
    setDemographics(prev => {
      const next = { ...prev, [field]: val };
      // Instant synchronization into Card 2 and live A4 preview
      setPreambleText(buildPreambleFromDemographics(next, docket.statement_category));
      return next;
    });
  };

  const handlePreambleChange = (val) => {
    isUserEditedRef.current = true;
    setPreambleText(val);
  };

  const handleBody1Change = (val) => {
    isUserEditedRef.current = true;
    setStatementBody1(val);
  };

  const handleBody2Change = (val) => {
    isUserEditedRef.current = true;
    setStatementBody2(val);
  };

  const handleBody3Change = (val) => {
    isUserEditedRef.current = true;
    setStatementBody3(val);
  };

  const handleIoChange = (field, val) => {
    isUserEditedRef.current = true;
    setIoDetails(prev => ({ ...prev, [field]: val }));
  };

  const handlePlaceChange = (val) => {
    isUserEditedRef.current = true;
    setDocket(prev => ({ ...prev, statement_place: val }));
  };

  // Stable ref for onSaveDraft to avoid triggering effect on prop reference change
  const onSaveDraftRef = useRef(onSaveDraft);
  useEffect(() => {
    onSaveDraftRef.current = onSaveDraft;
  }, [onSaveDraft]);

  // Strict Change-Detection Auto-Save: ONLY saves if user made actual edits AND field data changed
  const lastSavedSerializedRef = useRef('');

  useEffect(() => {
    const currentPayload = {
      ...demographics,
      ...docket,
      preamble_text: preambleText,
      statement_body_1: statementBody1,
      statement_body_2: statementBody2,
      statement_body_3: statementBody3,
      concluding_formula: concludingFormula,
      ...ioDetails
    };

    const serialized = JSON.stringify(currentPayload);

    // Initial mount: record baseline, do NOT auto-save
    if (!lastSavedSerializedRef.current) {
      lastSavedSerializedRef.current = serialized;
      return;
    }

    // STRICT GUARD 1: If user did NOT make any edits, NEVER save!
    if (!isUserEditedRef.current) {
      return;
    }

    // STRICT GUARD 2: If serialized data hasn't changed, NEVER save!
    if (serialized === lastSavedSerializedRef.current) {
      return;
    }

    // Debounce for 1 second after user stops typing
    const timer = setTimeout(() => {
      isUserEditedRef.current = false;
      lastSavedSerializedRef.current = serialized;
      const fullText = `${preambleText}\n\n${statementBody1}\n\n${statementBody2}\n\n${statementBody3}\n\n${concludingFormula}`;
      const payload = {
        draftStep: 4,
        ...currentPayload,
        full_statement_text: fullText
      };

      if (onSaveDraftRef.current) {
        onSaveDraftRef.current(payload, true);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [demographics, docket, preambleText, statementBody1, statementBody2, statementBody3, ioDetails, concludingFormula]);

  // Handle proceeding to Step 5 (Evidence Upload)
  const handleProceed = () => {
    const fullText = `${preambleText}\n\n${statementBody1}\n\n${statementBody2}\n\n${statementBody3}\n\n${concludingFormula}`;
    const payload = {
      draftStep: 4,
      ...demographics,
      ...docket,
      preamble_text: preambleText,
      statement_body_1: statementBody1,
      statement_body_2: statementBody2,
      statement_body_3: statementBody3,
      concluding_formula: concludingFormula,
      full_statement_text: fullText,
      ...ioDetails
    };

    if (setDraftData) {
      setDraftData(prev => ({ ...prev, ...payload }));
    }
    if (onSaveDraft) {
      onSaveDraft(payload, false);
    }
    if (onNext) {
      onNext();
    }
  };

  // Quick Action Handlers for Right Panel
  const [copied, setCopied] = useState(false);

  const categoryKey = docket.statement_category || draftData?.statement_category || 'eye_witness';
  const categoryLabel = CATEGORY_NAMES_KN[categoryKey] || docket.category_title_kn || 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿ ಸಾಕ್ಷಿ (Eye Witness)';

  const getOfficialRef = () => {
    if (draftData?.witness_ref_no) return draftData.witness_ref_no;
    const rawCNo = String(docket.crime_number || draftData?.crime_number || '1');
    const cNo = rawCNo.includes('/') ? rawCNo.split('/')[0].trim() : rawCNo.trim();
    const cYr = docket.crime_year || draftData?.crime_year || 2026;
    return `WS/${cNo}/${cYr}/01`;
  };
  const officialRef = getOfficialRef();

  const cleanMd = (txt) => String(txt || '').replace(/\*\*/g, '').replace(/\*/g, '').trim();
  const p1 = cleanMd(statementBody1 || preambleText);
  const p2 = cleanMd(statementBody2);
  const p3 = cleanMd(statementBody3);
  const fullFallback = (!p1 && !p2 && !p3) ? cleanMd(draftData?.full_statement_text || draftData?.raw_transcript_text) : '';

  const handleCopyStatement = () => {
    const textParts = [
      `ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KARNATAKA STATE POLICE)`,
      `ಸಾಕ್ಷಿದಾರರ ಅಧಿಕೃತ ಹೇಳಿಕೆ ದಾಖಲೆ (OFFICIAL WITNESS STATEMENT RECORD)\n`,
      `ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ – ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.`,
      `(Under Section 180 Bharatiya Nagarik Suraksha Sanhita, 2023 / former Sec 161 CrPC)`,
      `ವರ್ಗ / ವರ್ಗೀಕರಣ: ${categoryLabel}\n`,
      `--------------------------------------------------`,
      `ಪೊಲೀಸ್ ಠಾಣೆ: ${docket.police_station_name || '—'}  |  ಜಿಲ್ಲೆ / ಘಟಕ: ${docket.district || '—'}`,
      `ಅಪರಾಧ ಸಂಖ್ಯೆ: ${docket.crime_number ? `${docket.crime_number} / ${docket.crime_year || 2026}` : '—'}  |  ದಾಖಲಿಸಿದ ದಿನಾಂಕ: ${docket.statement_date || ''}`,
      `ಕಲಂಗಳು: ${docket.sections_of_law || '—'}`,
      `ಹೇಳಿಕೆ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ: ${officialRef}`,
      `ತನಿಖಾಧಿಕಾರಿಗಳು: ${ioDetails.io_name || '—'}, ${ioDetails.io_designation || '—'} (${ioDetails.io_station || docket.police_station_name || '—'})`,
      `--------------------------------------------------\n`,
      `ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು (WITNESS DEMOGRAPHICS):`,
      `ಹೆಸರು: ${demographics.witness_name || '—'}  |  ಸಂಬಂಧ: ${demographics.witness_relative_name ? `${demographics.witness_relation_type || 'ತಂದೆ'}: ${demographics.witness_relative_name}` : '—'}`,
      `ವಯಸ್ಸು: ${demographics.witness_age ? `${demographics.witness_age} ವರ್ಷ` : '—'}  |  ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: ${demographics.witness_mobile || '—'}`,
      `ಜಾತಿ: ${demographics.witness_caste || '—'}  |  ವೃತ್ತಿ: ${demographics.witness_occupation || '—'}`,
      `ವಿಳಾಸ: ${demographics.witness_address || '—'}`,
      `--------------------------------------------------\n`,
      `ಸಾಕ್ಷಿದಾರರ ನಿವೇದನೆ / ಹೇಳಿಕೆಯ ಸಾರಾಂಶ (STATEMENT NARRATIVE):\n`,
      p1,
      p2,
      p3,
      `--------------------------------------------------`,
      `ನನ್ನ ಮುಂದೆ:                                       ${concludingFormula || 'ಓ.ಹೇ.ಕೇ.ಸ.ಇ.'}`,
      `(${ioDetails.io_name || 'ತನಿಖಾಧಿಕಾರಿ'})`,
      `${ioDetails.io_designation || 'ಪೊಲೀಸ್ ಉಪ ನಿರೀಕ್ಷಕರು'}, ${ioDetails.io_station || docket.police_station_name || 'ಪೊಲೀಸ್ ಠಾಣೆ'}\n`,
      `* ಕಲಂ 180(2) ಬಿ.ಎನ್.ಎಸ್.ಎಸ್. ಪ್ರಕಾರ ಸಾಕ್ಷಿದಾರರ ಸಹಿಯನ್ನು ಪಡೆಯಲಾಗುವುದಿಲ್ಲ.`
    ].filter(Boolean).join('\n\n');

    navigator.clipboard.writeText(textParts);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Word count & Char count
  const allText = `${preambleText} ${statementBody1} ${statementBody2} ${statementBody3}`;
  const wordCount = allText.trim().split(/\s+/).filter(Boolean).length;
  const charCount = allText.length;

  return (
    <div style={{ width: '100%', boxSizing: 'border-box' }}>
      <style>{`
        .letter-grid-container {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 1.5rem;
          width: 100%;
          box-sizing: border-box;
          align-items: flex-start;
        }
        @media (max-width: 1024px) {
          .letter-grid-container {
            grid-template-columns: 1fr;
          }
        }
        .letter-editor-panel {
          width: 100%;
          box-sizing: border-box;
        }
        .section-card {
          background: #ffffff;
          border: 1px solid var(--color-border);
          border-radius: 12px;
          padding: 1.25rem 1.5rem;
          box-shadow: var(--box-shadow-subtle);
          margin-bottom: 1.25rem;
        }
        .draft-preview-panel {
          background-color: #1e293b !important;
          border: 1px solid #334155 !important;
          border-radius: 12px !important;
          padding: 1.5rem !important;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2) !important;
          width: 100% !important;
          box-sizing: border-box !important;
          max-height: none !important;
          overflow: visible !important;
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        .draft-preview-panel::-webkit-scrollbar {
          display: none !important;
        }
        @media print {
          body * {
            visibility: hidden;
          }
          .paper-document, .paper-document * {
            visibility: visible;
          }
          .paper-document {
            position: absolute;
            left: 0;
            top: 0;
            width: 100% !important;
            padding: 1.5rem !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
        .paper-document {
          background: #ffffff !important;
          border: 1px solid #cbd5e1 !important;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25) !important;
          border-radius: 4px;
          padding: 2.25rem 2rem !important;
          width: 100% !important;
          max-width: 100% !important;
          font-family: 'Noto Sans Kannada', 'NudiUni01e', 'Inter', sans-serif !important;
          color: #0f172a !important;
          position: relative !important;
          box-sizing: border-box !important;
        }
        .form-label-xs {
          font-size: 11px;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          margin-bottom: 4px;
          display: block;
        }
        .form-input-sm {
          width: 100%;
          padding: 7px 10px;
          font-size: 12.5px;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          box-sizing: border-box;
          color: #0f172a;
          background: #ffffff;
        }
        .form-input-sm:focus {
          border-color: var(--color-navy);
          outline: none;
        }
        .ksp-seal-watermark {
          position: absolute;
          top: 45%;
          left: 50%;
          transform: translate(-50%, -50%);
          opacity: 0.035;
          pointer-events: none;
          font-size: 80px;
          font-weight: 900;
          color: var(--color-navy);
          text-align: center;
          line-height: 1.2;
          width: 80%;
          user-select: none;
        }
      `}</style>

      {/* Top Status & Controls Header */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1rem 1.5rem',
        marginBottom: '1.25rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            background: 'rgba(13,33,55,0.08)',
            color: 'var(--color-navy)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <FileText size={20} />
          </div>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? '4. ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ ರಚನೆ ಮತ್ತು ಮುನ್ನೋಟ' : '4. Witness Statement Drafting & Preview'}
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: '2px 0 0 0' }}>
              {language === 'kn'
                ? 'AI ಮೂಲಕ ಪಡೆದ ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು ಮತ್ತು ಹೇಳಿಕೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಅಗತ್ಯ ತಿದ್ದುಪಡಿಗಳನ್ನು ಮಾಡಿ (ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.).'
                : 'Review and edit AI-drafted witness demographics and narrative under Section 180 BNSS.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isSavingDraft && (
            <span style={{ fontSize: '11.5px', color: '#d97706', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '600' }}>
              <Loader2 size={13} className="spin" />
              <span>Auto-saving...</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleCopyStatement}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: copied ? '#10b981' : '#f8fafc',
              color: copied ? '#ffffff' : 'var(--color-navy)',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
            title={language === 'kn' ? 'ಹೇಳಿಕೆಯನ್ನು ನಕಲಿಸಿ' : 'Copy Statement'}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? (language === 'kn' ? 'ನಕಲಿಸಲಾಗಿದೆ!' : 'Copied!') : (language === 'kn' ? 'ಹೇಳಿಕೆ ನಕಲಿಸಿ' : 'Copy')}</span>
          </button>
          <span style={{ fontSize: '11px', background: '#f1f5f9', color: '#475569', padding: '6px 10px', borderRadius: '6px', fontWeight: '700' }}>
            Words: {wordCount} • Chars: {charCount}
          </span>
          <span style={{ fontSize: '11px', background: 'rgba(212, 134, 11, 0.1)', color: 'var(--color-saffron)', padding: '6px 10px', borderRadius: '6px', fontWeight: '700' }}>
            Section 180 BNSS
          </span>
        </div>
      </div>

      {/* Split-Screen 50-50 Workstation Grid */}
      <div className="letter-grid-container">

        {/* ══════════════════════════════════════════════════════════════════
            LEFT PANEL: EDITABLE CARDS
            ══════════════════════════════════════════════════════════════════ */}
        <div className="letter-editor-panel">

          {/* CARD 1: Witness Demographics (ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು) */}
          <div className="section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
              <User size={16} style={{ color: 'var(--color-saffron)' }} />
              <h4 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '1. ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು (Demographics)' : '1. Witness Demographics'}
              </h4>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1.15fr) minmax(0, 1.4fr)', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರ ಹೆಸರು' : 'Witness Name'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  style={{ height: '48px', minHeight: '48px', padding: '0.65rem 0.85rem', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  value={demographics.witness_name}
                  onChange={(e) => handleDemographicChange('witness_name', e.target.value)}
                  placeholder={language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರ ಹೆಸರು ನಮೂದಿಸಿ' : 'Enter witness name'}
                />
              </div>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಸಂಬಂಧ' : 'Relation'}</label>
                <CustomSelect
                  value={demographics.witness_relation_type}
                  onChange={(val) => handleDemographicChange('witness_relation_type', val)}
                  options={
                    RELATION_OPTIONS.some(o => o.value === demographics.witness_relation_type)
                      ? RELATION_OPTIONS
                      : (demographics.witness_relation_type
                          ? [...RELATION_OPTIONS, { value: demographics.witness_relation_type, label: demographics.witness_relation_type }]
                          : RELATION_OPTIONS)
                  }
                  buttonStyle={{
                    height: '48px',
                    minHeight: '48px',
                    padding: '0.65rem 0.85rem',
                    fontSize: '14px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1'
                  }}
                />
              </div>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಸಂಬಂಧಿಕರ ಹೆಸರು' : 'Relative Name'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  style={{ height: '48px', minHeight: '48px', padding: '0.65rem 0.85rem', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  value={demographics.witness_relative_name}
                  onChange={(e) => handleDemographicChange('witness_relative_name', e.target.value)}
                  placeholder={language === 'kn' ? 'ತಂದೆ / ಗಂಡ / ಪೋಷಕರ ಹೆಸರು' : 'Enter relative name'}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '0.9fr 1.1fr 1.3fr 1.3fr', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ವಯಸ್ಸು' : 'Age'}</label>
                <input
                  type="number"
                  className="form-input-sm"
                  style={{ height: '48px', minHeight: '48px', padding: '0.65rem 0.85rem', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  value={demographics.witness_age}
                  onChange={(e) => handleDemographicChange('witness_age', e.target.value)}
                  placeholder={language === 'kn' ? 'ವಯಸ್ಸು' : 'Age'}
                />
              </div>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಜಾತಿ' : 'Caste'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  style={{ height: '48px', minHeight: '48px', padding: '0.65rem 0.85rem', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  value={demographics.witness_caste}
                  onChange={(e) => handleDemographicChange('witness_caste', e.target.value)}
                  placeholder={language === 'kn' ? 'ಜಾತಿ / ಸಮುದಾಯ' : 'Caste / Community'}
                />
              </div>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಉದ್ಯೋಗ' : 'Occupation'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  style={{ height: '48px', minHeight: '48px', padding: '0.65rem 0.85rem', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  value={demographics.witness_occupation}
                  onChange={(e) => handleDemographicChange('witness_occupation', e.target.value)}
                  placeholder={language === 'kn' ? 'ಉದ್ಯೋಗ' : 'Occupation'}
                />
              </div>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile Number'}</label>
                <input
                  type="tel"
                  className="form-input-sm"
                  style={{ height: '48px', minHeight: '48px', padding: '0.65rem 0.85rem', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  value={demographics.witness_mobile}
                  onChange={(e) => handleDemographicChange('witness_mobile', e.target.value)}
                  placeholder={language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile Number'}
                />
              </div>
            </div>

            <div>
              <label className="form-label-xs">{language === 'kn' ? 'ಪೂರ್ಣ ವಾಸದ ವಿಳಾಸ' : 'Residential Address'}</label>
              <textarea
                rows={2}
                className="form-input-sm"
                style={{ resize: 'vertical', lineHeight: '1.5', minHeight: '70px', padding: '0.65rem 0.85rem', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                value={demographics.witness_address}
                onChange={(e) => handleDemographicChange('witness_address', e.target.value)}
                placeholder="ಮನೆ ನಂ, ಓಣಿ/ಬೀದಿ, ಗ್ರಾಮ/ನಗರ, ತಾಲೂಕು, ಜಿಲ್ಲೆ"
              />
            </div>
          </div>

          {/* CARD 2: Preamble (ಪ್ರಸ್ತಾವನೆ / ಪೀಠಿಕೆ) */}
          <div className="section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <FileText size={16} style={{ color: 'var(--color-saffron)' }} />
              <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '2. ಹೇಳಿಕೆಯ ಪ್ರಾರಂಭಿಕ ಪ್ರಸ್ತಾವನೆ (Preamble)' : '2. Statutory Statement Preamble'}
              </h4>
            </div>
            <textarea
              rows={4}
              className="form-input-sm"
              style={{ resize: 'vertical', lineHeight: '1.75', fontSize: '13px', minHeight: '110px', background: '#fafafa' }}
              value={preambleText}
              onChange={(e) => handlePreambleChange(e.target.value)}
              placeholder="ನಾನು [ಹೆಸರು] ... ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಹೇಳಿಕೆ."
            />
          </div>

          {/* CARD 3: Chronological Statement Details (ಹೇಳಿಕೆಯ ಮುಖ್ಯಾಂಶಗಳು) */}
          <div className="section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <Edit3 size={16} style={{ color: 'var(--color-saffron)' }} />
              <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '3. ಕಾಲಾನುಕ್ರಮ ಹೇಳಿಕೆಯ ವಿವರಗಳು' : '3. Chronological Statement Details'}
              </h4>
            </div>

            {/* Statement Section 1 */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ marginBottom: '6px' }}>
                <label className="form-label-xs" style={{ margin: 0 }}>
                  {language === 'kn' ? '1. ಹಿನ್ನೆಲೆ ಮತ್ತು ಸ್ಥಳದಲ್ಲಿನ ಉಪಸ್ಥಿತಿ' : '1. Background & Scene Presence'}
                </label>
              </div>
              <textarea
                rows={6}
                className="form-input-sm"
                style={{ resize: 'vertical', lineHeight: '1.75', fontSize: '13px', minHeight: '150px' }}
                value={statementBody1}
                onChange={(e) => handleBody1Change(e.target.value)}
                placeholder="ನಾನು ಮೇಲಿನ ವಿಳಾಸದಲ್ಲಿ ಕುಟುಂಬದೊಂದಿಗೆ ವಾಸವಾಗಿದ್ದು..."
              />
            </div>

            {/* Statement Section 2 */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ marginBottom: '6px' }}>
                <label className="form-label-xs" style={{ margin: 0 }}>
                  {language === 'kn' ? '2. ಘಟನೆಯ ಪ್ರತ್ಯಕ್ಷ ಅವಲೋಕನ (ಕೃತ್ಯ/ಅಪಘಾತ)' : '2. Direct Incident Observation (Crime / Accident)'}
                </label>
              </div>
              <textarea
                rows={8}
                className="form-input-sm"
                style={{ resize: 'vertical', lineHeight: '1.75', fontSize: '13px', minHeight: '200px' }}
                value={statementBody2}
                onChange={(e) => handleBody2Change(e.target.value)}
                placeholder="ದಿನಾಂಕ: ... ರಂದು ಸಮಯ ಸುಮಾರು ... ಗಂಟೆಗೆ ನಾನು..."
              />
            </div>

            {/* Statement Section 3 */}
            <div>
              <div style={{ marginBottom: '6px' }}>
                <label className="form-label-xs" style={{ margin: 0 }}>
                  {language === 'kn' ? '3. ನಂತರದ ನಡವಳಿಕೆ & ನ್ಯಾಯಾಲಯದ ಸಿದ್ಧತೆ' : '3. Post-Incident Actions & Court Readiness'}
                </label>
              </div>
              <textarea
                rows={6}
                className="form-input-sm"
                style={{ resize: 'vertical', lineHeight: '1.75', fontSize: '13px', minHeight: '150px' }}
                value={statementBody3}
                onChange={(e) => handleBody3Change(e.target.value)}
                placeholder="ನಂತರ ಗಾಯಾಳುವನ್ನು 108 ಆಂಬುಲೆನ್ಸ್ ಮೂಲಕ ಆಸ್ಪತ್ರೆಗೆ ಕಳುಹಿಸಿ..."
              />
            </div>
          </div>

          {/* CARD 4: Docket & Investigating Officer Details (ತನಿಖಾಧಿಕಾರಿ ವಿವರಗಳು) */}
          <div className="section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <Shield size={16} style={{ color: 'var(--color-saffron)' }} />
              <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '4. ತನಿಖಾಧಿಕಾರಿಗಳ ವಿವರಗಳು (Investigating Officer)' : '4. Investigating Officer Details'}
              </h4>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಅಧಿಕಾರಿಯ ಹೆಸರು' : 'Officer Name'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  value={ioDetails.io_name}
                  onChange={(e) => handleIoChange('io_name', e.target.value)}
                  placeholder={language === 'kn' ? 'ತನಿಖಾಧಿಕಾರಿಯ ಹೆಸರು' : 'Officer Name'}
                />
              </div>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  value={ioDetails.io_designation}
                  onChange={(e) => handleIoChange('io_designation', e.target.value)}
                  placeholder={language === 'kn' ? 'ಹುದ್ದೆ' : 'Designation'}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '10px' }}>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  value={ioDetails.io_station}
                  onChange={(e) => handleIoChange('io_station', e.target.value)}
                  placeholder={language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆಯ ಹೆಸರು' : 'Police Station'}
                />
              </div>
              <div>
                <label className="form-label-xs">{language === 'kn' ? 'ಹೇಳಿಕೆ ದಾಖಲಿಸಿದ ಸ್ಥಳ' : 'Place'}</label>
                <input
                  type="text"
                  className="form-input-sm"
                  value={docket.statement_place}
                  onChange={(e) => handlePlaceChange(e.target.value)}
                  placeholder={language === 'kn' ? 'ಸ್ಥಳ' : 'Place'}
                />
              </div>
            </div>
          </div>

        </div>

        {/* ══════════════════════════════════════════════════════════════════
            RIGHT PANEL: AUTHENTIC LIVE A4 PAPER DOCUMENT PREVIEW
            ══════════════════════════════════════════════════════════════════ */}
        <div className="draft-preview-panel">
          <div className="paper-document">
            {/* Watermark */}
            <div className="ksp-seal-watermark">
              ಕರ್ನಾಟಕ ಪೊಲೀಸ್<br />KSP
            </div>

            {/* 1. Official Top Double-Bordered Header Box */}
            <div style={{
              border: '2px solid #000000',
              padding: '10px 14px',
              textAlign: 'center',
              marginBottom: '16px',
              background: '#ffffff'
            }}>
              <div style={{
                fontSize: '15px',
                fontWeight: '900',
                color: '#000000',
                letterSpacing: '0.4px',
                fontFamily: "'Noto Sans Kannada', 'NudiUni01e', sans-serif"
              }}>
                ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KARNATAKA STATE POLICE)
              </div>
              <div style={{
                fontSize: '12px',
                fontWeight: '800',
                color: '#000000',
                marginTop: '3px',
                letterSpacing: '0.3px',
                fontFamily: "'Noto Sans Kannada', 'NudiUni01e', sans-serif"
              }}>
                ಸಾಕ್ಷಿದಾರರ ಅಧಿಕೃತ ಹೇಳಿಕೆ ದಾಖಲೆ (OFFICIAL WITNESS STATEMENT RECORD)
              </div>
            </div>

            {/* 2. Statutory Title & Classification Sub-Header */}
            <div style={{ textAlign: 'center', marginBottom: '12px' }}>
              <div style={{
                fontSize: '16.5px',
                fontWeight: '900',
                color: '#000000',
                letterSpacing: '0.2px',
                fontFamily: "'Noto Sans Kannada', 'NudiUni01e', sans-serif"
              }}>
                ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ – ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.
              </div>
              <div style={{
                fontSize: '11px',
                fontWeight: '600',
                color: '#334155',
                marginTop: '3px'
              }}>
                (Under Section 180 Bharatiya Nagarik Suraksha Sanhita, 2023 / former Sec 161 CrPC)
              </div>
              <div style={{
                fontSize: '12.5px',
                fontWeight: '800',
                color: '#000000',
                marginTop: '4px'
              }}>
                ವರ್ಗ / ವರ್ಗೀಕರಣ: {categoryLabel}
              </div>
            </div>

            {/* Section Line */}
            <div style={{ borderTop: '1px solid #000000', margin: '10px 0 12px 0' }} />

            {/* 3. Case & Station Metadata Grid (Without redundant category column) */}
            <div style={{
              fontSize: '12.5px',
              lineHeight: '1.8',
              color: '#000000',
              fontFamily: "'Noto Sans Kannada', 'NudiUni01e', sans-serif"
            }}>
              {/* Row 1: Station & District */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px', marginBottom: '3px' }}>
                <div>
                  <strong style={{ fontWeight: '800' }}>ಪೊಲೀಸ್ ಠಾಣೆ: </strong>
                  <span>{docket.police_station_name || '—'}</span>
                </div>
                <div>
                  <strong style={{ fontWeight: '800' }}>ಜಿಲ್ಲೆ / ಘಟಕ: </strong>
                  <span>{docket.district || '—'}</span>
                </div>
              </div>

              {/* Row 2: Crime No & Date */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px', marginBottom: '3px' }}>
                <div>
                  <strong style={{ fontWeight: '800' }}>ಅಪರಾಧ ಸಂಖ್ಯೆ: </strong>
                  <span>{docket.crime_number ? `${docket.crime_number} / ${docket.crime_year || 2026}` : '—'}</span>
                </div>
                <div>
                  <strong style={{ fontWeight: '800' }}>ದಾಖಲಿಸಿದ ದಿನಾಂಕ: </strong>
                  <span>{docket.statement_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</span>
                </div>
              </div>

              {/* Row 3: Sections of Law */}
              <div style={{ marginBottom: '3px' }}>
                <strong style={{ fontWeight: '800' }}>ಕಲಂಗಳು: </strong>
                <span>{docket.sections_of_law || '—'}</span>
              </div>

              {/* Row 4: Statement Ref No (No redundant category column) */}
              <div style={{ marginBottom: '3px' }}>
                <strong style={{ fontWeight: '800' }}>ಹೇಳಿಕೆ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ: </strong>
                <span>{officialRef}</span>
              </div>

              {/* Row 5: Investigating Officer */}
              {(ioDetails.io_name || ioDetails.io_designation) && (
                <div style={{ marginBottom: '3px' }}>
                  <strong style={{ fontWeight: '800' }}>ತನಿಖಾಧಿಕಾರಿಗಳು: </strong>
                  <span>
                    {ioDetails.io_name || '—'}, {ioDetails.io_designation || '—'} ({ioDetails.io_station || docket.police_station_name || '—'})
                  </span>
                </div>
              )}
            </div>

            {/* Section Line */}
            <div style={{ borderTop: '1px solid #000000', margin: '12px 0 14px 0' }} />

            {/* 4. Witness Demographics (ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು) */}
            <div style={{
              fontSize: '12.5px',
              lineHeight: '1.8',
              color: '#000000',
              fontFamily: "'Noto Sans Kannada', 'NudiUni01e', sans-serif"
            }}>
              <div style={{
                fontSize: '13px',
                fontWeight: '900',
                color: '#000000',
                marginBottom: '8px',
                letterSpacing: '0.2px'
              }}>
                ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು (WITNESS DEMOGRAPHICS):
              </div>

              {/* Row 1: Name & Relation */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px', marginBottom: '3px' }}>
                <div>
                  <strong style={{ fontWeight: '800' }}>ಹೆಸರು: </strong>
                  <span>{demographics.witness_name || '—'}</span>
                </div>
                <div>
                  <strong style={{ fontWeight: '800' }}>ಸಂಬಂಧ: </strong>
                  <span>
                    {demographics.witness_relative_name
                      ? `${demographics.witness_relation_type || 'ತಂದೆ'}: ${demographics.witness_relative_name}`
                      : '—'}
                  </span>
                </div>
              </div>

              {/* Row 2: Age & Mobile */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px', marginBottom: '3px' }}>
                <div>
                  <strong style={{ fontWeight: '800' }}>ವಯಸ್ಸು: </strong>
                  <span>{demographics.witness_age ? `${demographics.witness_age} ವರ್ಷ` : '—'}</span>
                </div>
                <div>
                  <strong style={{ fontWeight: '800' }}>ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: </strong>
                  <span>{demographics.witness_mobile || '—'}</span>
                </div>
              </div>

              {/* Row 3: Caste & Occupation */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px', marginBottom: '3px' }}>
                <div>
                  <strong style={{ fontWeight: '800' }}>ಜಾತಿ: </strong>
                  <span>{demographics.witness_caste || '—'}</span>
                </div>
                <div>
                  <strong style={{ fontWeight: '800' }}>ವೃತ್ತಿ: </strong>
                  <span>{demographics.witness_occupation || '—'}</span>
                </div>
              </div>

              {/* Row 4: Address (Full Width) */}
              <div style={{ marginBottom: '3px' }}>
                <strong style={{ fontWeight: '800' }}>ವಿಳಾಸ: </strong>
                <span>{demographics.witness_address || '—'}</span>
              </div>
            </div>

            {/* Section Line */}
            <div style={{ borderTop: '1px solid #000000', margin: '12px 0 14px 0' }} />

            {/* 5. Statement Narrative (ಸಾಕ್ಷಿದಾರರ ನಿವೇದನೆ / ಹೇಳಿಕೆಯ ಸಾರಾಂಶ) */}
            <div style={{
              fontFamily: "'Noto Sans Kannada', 'NudiUni01e', sans-serif"
            }}>
              <div style={{
                fontSize: '13px',
                fontWeight: '900',
                color: '#000000',
                marginBottom: '12px',
                letterSpacing: '0.2px'
              }}>
                ಸಾಕ್ಷಿದಾರರ ನಿವೇದನೆ / ಹೇಳಿಕೆಯ ಸಾರಾಂಶ (STATEMENT NARRATIVE):
              </div>

              {p1 && (
                <div style={{
                  fontSize: '12.5px',
                  lineHeight: '1.85',
                  textAlign: 'justify',
                  textIndent: '2rem',
                  marginBottom: '10px',
                  color: '#000000'
                }}>
                  {p1}
                </div>
              )}

              {p2 && (
                <div style={{
                  fontSize: '12.5px',
                  lineHeight: '1.85',
                  textAlign: 'justify',
                  textIndent: '2rem',
                  marginBottom: '10px',
                  color: '#000000'
                }}>
                  {p2}
                </div>
              )}

              {p3 && (
                <div style={{
                  fontSize: '12.5px',
                  lineHeight: '1.85',
                  textAlign: 'justify',
                  textIndent: '2rem',
                  marginBottom: '10px',
                  color: '#000000'
                }}>
                  {p3}
                </div>
              )}

              {!p1 && !p2 && !p3 && (
                <div style={{
                  fontSize: '12.5px',
                  lineHeight: '1.85',
                  textAlign: 'justify',
                  textIndent: '2rem',
                  marginBottom: '10px',
                  color: '#64748b',
                  fontStyle: 'italic'
                }}>
                  {fullFallback || 'ಹೇಳಿಕೆಯ ವಿವರಗಳನ್ನು ಎಡಭಾಗದ ಸಂಪಾದಕದಲ್ಲಿ ದಾಖಲಿಸಿ...'}
                </div>
              )}
            </div>

            {/* 6. Attached Documents (if any) */}
            {draftData?.supporting_documents && draftData.supporting_documents.length > 0 && (
              <>
                <div style={{ borderTop: '1px solid #000000', margin: '14px 0 12px 0' }} />
                <div style={{
                  fontSize: '11.5px',
                  fontWeight: '800',
                  color: '#000000',
                  marginBottom: '8px'
                }}>
                  ಲಗತ್ತಿಸಲಾದ ದಾಖಲೆಗಳು & ಸಾಕ್ಷ್ಯಾಧಾರಗಳು (ATTACHED DOCUMENTS & SHA-256):
                </div>
                <div style={{
                  border: '1px solid #000000',
                  borderRadius: '2px',
                  overflow: 'hidden',
                  marginBottom: '10px',
                  fontSize: '10.5px'
                }}>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '40px 1.5fr 70px 2fr',
                    background: '#f1f5f9',
                    fontWeight: '800',
                    padding: '5px 8px',
                    borderBottom: '1px solid #000000'
                  }}>
                    <div>ಕ್ರ.ಸಂ.</div>
                    <div>ದಾಖಲೆಯ ಹೆಸರು</div>
                    <div>ಗಾತ್ರ</div>
                    <div>SHA-256 ಹ್ಯಾಶ್</div>
                  </div>
                  {draftData.supporting_documents.map((doc, idx) => (
                    <div key={idx} style={{
                      display: 'grid',
                      gridTemplateColumns: '40px 1.5fr 70px 2fr',
                      padding: '5px 8px',
                      borderBottom: idx < draftData.supporting_documents.length - 1 ? '1px solid #e2e8f0' : 'none',
                      fontFamily: 'monospace'
                    }}>
                      <div>{idx + 1}</div>
                      <div style={{ fontFamily: 'inherit' }}>{doc.label || doc.name || `ದಾಖಲೆ ${idx + 1}`}</div>
                      <div>{doc.size || (doc.size_bytes ? `${Math.round(doc.size_bytes / 1024)} KB` : '—')}</div>
                      <div style={{ wordBreak: 'break-all', fontSize: '9.5px' }}>{doc.hash_sha256 || doc.sha256_hash || '—'}</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Section Line */}
            <div style={{ borderTop: '1px solid #000000', margin: '16px 0 14px 0' }} />

            {/* 7. Dual Footer Block: IO on Left, Statutory Odi Heliddu on Right */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              paddingTop: '6px'
            }}>
              {/* Left Side: IO Attestation */}
              <div style={{ fontSize: '12px', lineHeight: '1.6', color: '#000000' }}>
                <div style={{ fontWeight: '900', fontSize: '13px', marginBottom: '22px' }}>
                  ನನ್ನ ಮುಂದೆ:
                </div>
                <div style={{ width: '180px', borderBottom: '1px solid #000000', marginBottom: '6px' }} />
                <div style={{ fontWeight: '900', fontSize: '12.5px' }}>
                  ({ioDetails.io_name || 'ತನಿಖಾಧಿಕಾರಿ'})
                </div>
                <div style={{ color: '#222222', fontSize: '11px' }}>
                  {ioDetails.io_designation || 'ಪೊಲೀಸ್ ಉಪ ನಿರೀಕ್ಷಕರು'}
                </div>
                <div style={{ color: '#444444', fontSize: '11px' }}>
                  {ioDetails.io_station || docket.police_station_name || 'ಪೊಲೀಸ್ ಠಾಣೆ'}
                </div>
              </div>

              {/* Right Side: Odi Heliddu Keli Sari Ide Formula */}
              <div style={{ textAlign: 'right' }}>
                <div style={{
                  fontWeight: '900',
                  fontSize: '14px',
                  color: '#000000',
                  letterSpacing: '0.5px'
                }}>
                  {concludingFormula || 'ಓ.ಹೇ.ಕೇ.ಸ.ಇ.'}
                </div>
                <div style={{
                  fontSize: '10px',
                  fontWeight: '600',
                  color: '#555555',
                  marginTop: '3px'
                }}>
                  (ಓದಿ ಹೇಳಿದ್ದನ್ನು ಕೇಳಿ ಸರಿಯಾಗಿದೆ ಎಂದು ಒಪ್ಪಿರುತ್ತೇನೆ)
                </div>
              </div>
            </div>

            {/* 8. Statutory Legal Ban on Witness Signature Banner */}
            <div style={{
              marginTop: '18px',
              background: '#f8fafc',
              border: '1px solid #94a3b8',
              borderRadius: '2px',
              padding: '6px 12px',
              textAlign: 'center'
            }}>
              <div style={{
                fontSize: '11px',
                fontWeight: '800',
                color: '#000000'
              }}>
                * ಕಲಂ 180(2) ಬಿ.ಎನ್.ಎಸ್.ಎಸ್. ಪ್ರಕಾರ ಸಾಕ್ಷಿದಾರರ ಸಹಿಯನ್ನು ಪಡೆಯಲಾಗುವುದಿಲ್ಲ.
              </div>
              <div style={{
                fontSize: '9.5px',
                fontWeight: '600',
                color: '#475569',
                marginTop: '2px'
              }}>
                (As per Sec 180(2) BNSS / Sec 161(2) CrPC, no signature of the witness is obtained)
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Action Bar (Dock) */}
      <div className="action-bar mobile-action-dock" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: '1.5rem',
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1rem 1.5rem',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        <button
          type="button"
          onClick={onBack}
          className="btn btn-outline"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
        >
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ (ಲಿಪ್ಯಂತರ)' : 'Back (Transcript)'}</span>
        </button>

        <button
          type="button"
          onClick={handleProceed}
          className="btn btn-secondary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0.75rem 2rem',
            fontSize: '14px',
            fontWeight: '800'
          }}
        >
          <span>{language === 'kn' ? 'ದಾಖಲೆಗಳ ಅಪ್ಲೋಡ್‌ಗೆ ಮುಂದುವರಿಸಿ' : 'Proceed to Evidence Upload'}</span>
          <ArrowRight size={16} />
        </button>
      </div>

    </div>
  );
};
