import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveDistrictKn } from '../../utils/metaService';
import { PoliceWorkstationLoading } from '../../components/common/PoliceWorkstationLoading';
import { Shield, ArrowLeft } from 'lucide-react';

import { Step1_WitnessCaseSelector } from './Step1_WitnessCaseSelector';
import { Step2_WitnessAudioCapture } from './Step2_WitnessAudioCapture';
import { Step3_WitnessTranscriptEditor } from './Step3_WitnessTranscriptEditor';
import { Step4_WitnessStatementEditor } from './Step4_WitnessStatementEditor';
import { Step5_WitnessEvidenceUpload } from './Step5_WitnessEvidenceUpload';
import { Step6_WitnessFinalizePrint } from './Step6_WitnessFinalizePrint';

import '../../styles/panchanama.css';

export const WitnessModule = () => {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isUuid = val =>
    Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

  // Extract ID from URL
  const searchParams = new URLSearchParams(location.search);
  const queryId = searchParams.get('id') || searchParams.get('draft_id');
  const pathParts = location.pathname.split('/');
  const nonStepSlug =
    pathParts.length >= 4 &&
    pathParts[3] &&
    !['new', 'audio', 'transcription', 'editor', 'evidence', 'final'].includes(pathParts[3])
      ? pathParts[3]
      : null;
  const pathId = nonStepSlug || pathParts.find(part => isUuid(part)) || null;
  const localDraftId = localStorage.getItem('kavach_active_witness_id');
  const isGenericRoute =
    location.pathname === '/witness' ||
    location.pathname === '/witness/' ||
    location.pathname === '/witness/new';
  const effectiveId = queryId || pathId || (!isGenericRoute ? localDraftId : null);

  // Parse Step from URL
  const getStepFromUrl = useCallback(() => {
    const params = new URLSearchParams(location.search);
    const qStep = parseInt(params.get('step'), 10);
    if (qStep && qStep >= 1 && qStep <= 6) return qStep;
    const path = location.pathname;
    if (path.includes('/witness/audio')) return 2;
    if (path.includes('/witness/transcription')) return 3;
    if (path.includes('/witness/editor')) return 4;
    if (path.includes('/witness/evidence')) return 5;
    if (path.includes('/witness/final')) return 6;
    if (path.includes('/witness/new')) return 1;
    return null;
  }, [location.pathname, location.search]);

  // Active step: 1 to 6
  const [step, setStep] = useState(() => getStepFromUrl() || 1);
  const [globalLoading, setGlobalLoading] = useState(() => Boolean(effectiveId));
  const [globalLoadingMessage, setGlobalLoadingMessage] = useState(() =>
    effectiveId ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : ''
  );
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Core Identifiers & Records
  const [witnessId, setWitnessId] = useState(effectiveId || null);
  const [witnessRecord, setWitnessRecord] = useState(null);

  // Step 1 States
  const [selectedCase, setSelectedCase] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('general_witness');

  // Step 2 & 3 Audio & Transcription States
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [transcriptText, setTranscriptText] = useState('');
  const [statementLanguage, setStatementLanguage] = useState('kn');

  // Master Form Data
  const [formData, setFormData] = useState({
    case_ref_no: '',
    crime_number: '',
    crime_year: new Date().getFullYear(),
    police_station_name: user?.stationKn || user?.station || '',
    sections_of_law: '',
    district: resolveDistrictKn(user?.districtKn || user?.district) || '',
    place_of_occurrence: '',
    complainant_name: '',
    complaint_letter_text: '',
    statement_category: 'general_witness',

    // AI-extracted Demographics
    witness_name: '',
    witness_relation_type: 'ತಂದೆ',
    witness_relative_name: '',
    witness_age: '',
    witness_caste: '',
    witness_occupation: '',
    witness_address: '',
    witness_mobile: '',

    // Narrative Paragraphs
    preamble_text: '',
    statement_body_1: '',
    statement_body_2: '',
    statement_body_3: '',
    concluding_formula: 'ಓ.ಹೇ.ಕೇ.ಸ.ಇ.',
    full_statement_text: '',

    // IO Details
    io_name: user?.nameKn || user?.name || '',
    io_designation: user?.designationKn || user?.designation || '',
    io_station: user?.stationKn || user?.station || '',

    // Supporting Documents (Evidence)
    supporting_documents: [],
    audio_path: '',
    raw_transcript_text: '',
    status: 'draft',
    draft_step: 1
  });

  // ── BACKGROUND AUTO-SAVE TO POSTGRESQL (Exact Panchanama / Inquest Pattern) ──
  const lastSavedPayloadHashRef = useRef('');
  const draftRefLock = useRef(null);

  const getPayloadFingerprint = (data) => {
    return JSON.stringify({
      crime_number: (data?.crime_number || '').trim(),
      crime_year: data?.crime_year,
      police_station_name: (data?.police_station_name || '').trim(),
      sections_of_law: (data?.sections_of_law || '').trim(),
      district: (data?.district || '').trim(),
      statement_category: data?.statement_category || 'general_witness',
      category_title_kn: (data?.category_title_kn || '').trim(),
      statement_place: (data?.statement_place || '').trim(),
      statement_date: (data?.statement_date || '').trim(),
      witness_name: (data?.witness_name || '').trim(),
      witness_relation_type: (data?.witness_relation_type || 'ತಂದೆ').trim(),
      witness_relative_name: (data?.witness_relative_name || '').trim(),
      witness_age: data?.witness_age ? String(data.witness_age).trim() : '',
      witness_caste: (data?.witness_caste || '').trim(),
      witness_occupation: (data?.witness_occupation || '').trim(),
      witness_address: (data?.witness_address || '').trim(),
      witness_mobile: (data?.witness_mobile || '').trim(),
      preamble_text: (data?.preamble_text || '').trim(),
      statement_body_1: (data?.statement_body_1 || '').trim(),
      statement_body_2: (data?.statement_body_2 || '').trim(),
      statement_body_3: (data?.statement_body_3 || '').trim(),
      concluding_formula: (data?.concluding_formula || '').trim(),
      io_name: (data?.io_name || '').trim(),
      io_designation: (data?.io_designation || '').trim(),
      io_station: (data?.io_station || '').trim(),
      raw_transcript_text: (data?.raw_transcript_text || '').replace(/\*\*/g, '').replace(/\*/g, '').trim(),
      audio_path: (data?.audio_path || '').trim(),
      draft_step: data?.draft_step || 1,
      statement_language: data?.statement_language || data?.letter_language || 'kn',
      supporting_documents: (data?.supporting_documents || data?.files || []).map(d => ({
        name: d.name || d.label,
        hash: d.sha256_hash || d.hash_sha256 || d.sha256 || '',
        path: d.path || d.uri || ''
      }))
    });
  };

  // Synchronize active step from URL on route change (e.g. back/forward navigation)
  useEffect(() => {
    const urlStep = getStepFromUrl();
    if (urlStep && urlStep !== step) {
      setStep(urlStep);
    }
  }, [location.pathname, location.search, getStepFromUrl]);

  // Load draft record on mount or ID change
  useEffect(() => {
    let isCancelled = false;

    const fetchDraft = async () => {
      const activeId = witnessId || effectiveId;
      if (!activeId) {
        setGlobalLoading(false);
        return;
      }
      // Guard: do not re-fetch if this exact ID was just saved by this module
      if (draftRefLock.current === activeId && witnessRecord?.id === activeId) {
        setGlobalLoading(false);
        return;
      }

      setGlobalLoading(true);
      setGlobalLoadingMessage(
        language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading witness statement draft...'
      );

      try {
        const token = localStorage.getItem('kavach_token');
        const res = await axios.get(`${API_BASE_URL}/api/v1/witness/${activeId}`, {
          headers: { Authorization: token ? `Bearer ${token}` : '' }
        });
        if (isCancelled) return;
        if (res.data) {
          const d = res.data;

          if (d.status === 'finalized') {
            localStorage.removeItem('kavach_active_witness_id');
            setWitnessRecord(d);
            setWitnessId(d.id);
            draftRefLock.current = null;
            setStep(6);
            navigate(`/witness/final/${d.id}`, { replace: true });
            return;
          }

          setWitnessRecord(d);
          setWitnessId(d.id);
          localStorage.setItem('kavach_active_witness_id', d.id);
          draftRefLock.current = d.id;
          if (d.statement_category) setSelectedCategory(d.statement_category);
          if (d.raw_transcript_text) setTranscriptText(d.raw_transcript_text);
          if (d.audio_path) {
            const fullUrl = d.audio_path.startsWith('http')
              ? d.audio_path
              : `${API_BASE_URL}${d.audio_path.startsWith('/') ? '' : '/'}${d.audio_path}`;
            setAudioUrl(fullUrl);
          }
          if (d.letter_language) setStatementLanguage(d.letter_language);
          if (d.case_ref_no) {
            setSelectedCase({
              case_ref_no: d.case_ref_no,
              crime_number: d.crime_number || '',
              crime_year: d.crime_year || new Date().getFullYear(),
              police_station: d.police_station_name || '',
              sections_of_law: d.sections_of_law || '',
              complainant_name: d.complainant_name || '',
              district: d.district || ''
            });
          }
          const fullData = {
            ...formData,
            ...d,
            case_ref_no: d.case_ref_no || formData.case_ref_no,
            crime_number: d.crime_number || formData.crime_number,
            crime_year: d.crime_year || formData.crime_year,
            police_station_name: d.police_station_name || formData.police_station_name,
            sections_of_law: d.sections_of_law || formData.sections_of_law,
            district: d.district || formData.district,
            statement_category: d.statement_category || formData.statement_category,
            raw_transcript_text: d.raw_transcript_text || formData.raw_transcript_text,
            audio_path: d.audio_path || formData.audio_path,
            draft_step: d.draft_step || formData.draft_step
          };
          setFormData(fullData);

          // Route to step: explicit URL step takes priority, then d.draft_step, fallback 1
          const urlStep = getStepFromUrl();
          const targetStep = urlStep || Number(d.draft_step) || (
            d.witness_name && d.statement_body_1 ? 4 :
            d.raw_transcript_text ? 3 :
            d.audio_path ? 2 : 1
          );
          setStep(targetStep);

          const stepSlug =
            targetStep === 2 ? 'audio' :
            targetStep === 3 ? 'transcription' :
            targetStep === 4 ? 'editor' :
            targetStep === 5 ? 'evidence' :
            targetStep === 6 ? 'final' : 'new';

          if (!location.pathname.includes(d.id) || !location.pathname.includes(stepSlug)) {
            navigate(`/witness/${stepSlug}/${d.id}`, { replace: true });
          }

          // Initialize fingerprint so loading existing record never triggers a duplicate auto-save
          lastSavedPayloadHashRef.current = getPayloadFingerprint(fullData);
        }
      } catch (err) {
        console.warn('Could not load draft witness record by ID:', activeId, err);
        if (isCancelled) return;

        // Resilient Fallback Recovery:
        // If the specific ID returned 404, check if there is an active draft for this station
        try {
          const token = localStorage.getItem('kavach_token');
          const recRes = await axios.get(`${API_BASE_URL}/api/v1/witness/registry?page=1&page_size=5`, {
            headers: { Authorization: token ? `Bearer ${token}` : '' }
          });
          const items = recRes.data?.items || recRes.data?.records || [];
          const latestDraft = items.find(i => i.status === 'draft');
          if (latestDraft && latestDraft.id) {
            console.log('Recovered latest active draft:', latestDraft.id);
            setWitnessRecord(latestDraft);
            setWitnessId(latestDraft.id);
            localStorage.setItem('kavach_active_witness_id', latestDraft.id);
            draftRefLock.current = latestDraft.id;
            if (latestDraft.statement_category) setSelectedCategory(latestDraft.statement_category);
            if (latestDraft.raw_transcript_text) setTranscriptText(latestDraft.raw_transcript_text);
            if (latestDraft.audio_path) {
              const fullUrl = latestDraft.audio_path.startsWith('http')
                ? latestDraft.audio_path
                : `${API_BASE_URL}${latestDraft.audio_path.startsWith('/') ? '' : '/'}${latestDraft.audio_path}`;
              setAudioUrl(fullUrl);
            }
            if (latestDraft.letter_language) setStatementLanguage(latestDraft.letter_language);
            setFormData(prev => ({ ...prev, ...latestDraft }));

            const urlStep = getStepFromUrl();
            const targetStep = urlStep || Number(latestDraft.draft_step) || (
              latestDraft.witness_name && latestDraft.statement_body_1 ? 4 :
              latestDraft.raw_transcript_text ? 3 :
              latestDraft.audio_path ? 2 : 1
            );
            setStep(targetStep);
            const stepSlug =
              targetStep === 2 ? 'audio' :
              targetStep === 3 ? 'transcription' :
              targetStep === 4 ? 'editor' :
              targetStep === 5 ? 'evidence' :
              targetStep === 6 ? 'final' : 'new';
            navigate(`/witness/${stepSlug}/${latestDraft.id}`, { replace: true });
          } else {
            localStorage.removeItem('kavach_active_witness_id');
          }
        } catch (recoverErr) {
          console.warn('Fallback recovery error:', recoverErr);
          localStorage.removeItem('kavach_active_witness_id');
        }
      } finally {
        if (!isCancelled) {
          setGlobalLoading(false);
        }
      }
    };
    fetchDraft();

    return () => {
      isCancelled = true;
    };
  }, [witnessId, effectiveId, getStepFromUrl, navigate, language]);

  const handleSaveDraft = useCallback(async (updates = {}, silent = false) => {
    if (!silent) setIsSavingDraft(true);
    try {
      const token = localStorage.getItem('kavach_token');
      const activeId = draftRefLock.current || witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
      const payload = {
        id: activeId || undefined,
        ...formData,
        ...updates,
        statement_category: updates.statement_category || selectedCategory || formData.statement_category || 'general_witness',
        raw_transcript_text:
          updates.rawTranscriptText !== undefined
            ? updates.rawTranscriptText
            : (updates.raw_transcript_text !== undefined ? updates.raw_transcript_text : (transcriptText || formData.raw_transcript_text)),
        audio_path: updates.audio_path || audioUrl || formData.audio_path,
        statement_language: updates.statement_language || statementLanguage || formData.letter_language || 'kn',
        draft_step: updates.draftStep || updates.draft_step || step
      };

      // CHANGE DETECTION: If silent save and no data fields changed, skip network call completely!
      const fingerprint = getPayloadFingerprint(payload);
      if (silent && lastSavedPayloadHashRef.current && fingerprint === lastSavedPayloadHashRef.current) {
        return witnessRecord || { id: activeId };
      }

      const resp = await axios.post(`${API_BASE_URL}/api/v1/witness/save-draft`, payload, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : ''
        }
      });

      if (resp.data && resp.data.status === 'success') {
        const savedId = resp.data.id;
        draftRefLock.current = savedId;
        lastSavedPayloadHashRef.current = fingerprint;

        if (savedId) {
          setWitnessId(savedId);
          localStorage.setItem('kavach_active_witness_id', savedId);

          const currentPath = location.pathname;
          if (!currentPath.includes(savedId)) {
            const targetStep = updates.draftStep || updates.draft_step || step;
            const stepSlug =
              targetStep === 2
                ? 'audio'
                : targetStep === 3
                  ? 'transcription'
                  : targetStep === 4
                    ? 'editor'
                    : targetStep === 5
                      ? 'evidence'
                      : targetStep === 6
                        ? 'final'
                        : 'new';
            navigate(`/witness/${stepSlug}/${savedId}`, { replace: true });
          }
        }
        setWitnessRecord(prev => ({ ...(prev || {}), ...resp.data }));
        setFormData(prev => ({ ...prev, id: savedId, ...updates }));
        return resp.data;
      }
    } catch (err) {
      console.error('Failed to auto-save witness draft:', err);
    } finally {
      if (!silent) setIsSavingDraft(false);
    }
  }, [witnessId, effectiveId, formData, selectedCategory, transcriptText, audioUrl, statementLanguage, step, location.pathname, navigate, witnessRecord]);

  const handleStepClick = targetNum => {
    if (witnessRecord?.status === 'finalized' || formData?.status === 'finalized') return;
    const maxAllowed = Math.max(step, witnessRecord?.draft_step || 1);
    if (targetNum <= maxAllowed) {
      setStep(targetNum);
      const stepSlug =
        targetNum === 2
          ? 'audio'
          : targetNum === 3
            ? 'transcription'
            : targetNum === 4
              ? 'editor'
              : targetNum === 5
                ? 'evidence'
                : targetNum === 6
                  ? 'final'
                  : 'new';
      const targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
      navigate(targetId ? `/witness/${stepSlug}/${targetId}` : `/witness/${stepSlug}`, { replace: true });
    }
  };

  const handleProceedFromStep1 = async () => {
    let targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
    try {
      const saveRes = await handleSaveDraft({ draftStep: 2 }, true);
      if (saveRes?.id) {
        targetId = saveRes.id;
        draftRefLock.current = targetId;
        setWitnessId(targetId);
        localStorage.setItem('kavach_active_witness_id', targetId);
      }
    } catch (e) {
      console.warn('Initial draft save error on proceed:', e);
    }
    setStep(2);
    navigate(targetId ? `/witness/audio/${targetId}` : '/witness/audio', { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTranscribeComplete = async (transcript, serverAudioPath) => {
    const cleanText = (transcript || '').replace(/\*\*/g, '').replace(/\*/g, '');
    setTranscriptText(cleanText);
    const validServerAudio = (serverAudioPath && !serverAudioPath.startsWith('blob:')) ? serverAudioPath : null;
    if (validServerAudio) {
      const fullAudioUrl = validServerAudio.startsWith('http')
        ? validServerAudio
        : `${API_BASE_URL}${validServerAudio.startsWith('/') ? '' : '/'}${validServerAudio}`;
      setAudioUrl(fullAudioUrl);
    }
    setFormData(prev => ({
      ...prev,
      raw_transcript_text: cleanText,
      audio_path: validServerAudio || prev.audio_path,
      draft_step: 3
    }));

    setStep(3);

    // Auto-save draft with transcript immediately and capture actual saved ID
    const saveRes = await handleSaveDraft({
      rawTranscriptText: cleanText,
      audio_path: validServerAudio || audioUrl,
      draftStep: 3
    }, true);

    const actualId = saveRes?.id || draftRefLock.current || witnessId || localStorage.getItem('kavach_active_witness_id');
    if (actualId) {
      setWitnessId(actualId);
      localStorage.setItem('kavach_active_witness_id', actualId);
      navigate(`/witness/transcription/${actualId}`, { replace: true });
    } else {
      navigate('/witness/transcription', { replace: true });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Global Loading */}
      {globalLoading && (
        <PoliceWorkstationLoading mode="panchanama" message={globalLoadingMessage} subMessage="" />
      )}

      {/* Module Title Header — 100% Identical to Inquest */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.5rem',
          textAlign: 'left'
        }}
      >
        <Shield size={24} style={{ color: 'var(--color-navy)' }} />
        <div>
          <h1
            style={{
              fontSize: '20px',
              fontWeight: '700',
              color: 'var(--color-navy)',
              marginBottom: '2px'
            }}
          >
            {language === 'kn'
              ? 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ ಕಾರ್ಯಕ್ಷೇತ್ರ (ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.)'
              : 'Witness Statement Workstation (Section 180 BNSS)'}
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', margin: 0 }}>
            {language === 'kn'
              ? 'ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ, 2023 ರ ಕಲಂ 180 ರನ್ವಯ ಅಧಿಕೃತ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ದಾಖಲೀಕರಣ ವ್ಯವಸ್ಥೆ.'
              : 'Official pipeline to record Witness Statements under Section 180 BNSS / Section 161 CrPC.'}
          </p>
        </div>
      </div>

      {/* Steps Indicator — 6 Steps (100% Exact Inquest / Panchanama Structure) */}
      <div className="step-tracker no-print">
        <div className="step-tracker-line"></div>
        {[
          { num: 1, labelKn: 'ಪ್ರಕರಣ ಆಯ್ಕೆ', labelEn: 'Case Selection' },
          { num: 2, labelKn: 'ಆಡಿಯೋ ಹೇಳಿಕೆ', labelEn: 'Audio Statement' },
          { num: 3, labelKn: 'ಲಿಪ್ಯಂತರ ಪರಿಶೀಲನೆ', labelEn: 'Transcript Review' },
          { num: 4, labelKn: 'ಹೇಳಿಕೆ ರಚನೆ', labelEn: 'Statement Form' },
          { num: 5, labelKn: 'ಸಾಕ್ಷ್ಯಾಧಾರಗಳ ಲಗತ್ತು', labelEn: 'Evidence Upload' },
          { num: 6, labelKn: 'ಅಂತಿಮ ನೋಂದಣಿ', labelEn: 'Finalize & Print' }
        ].map(s => {
          const isFinalized = witnessRecord?.status === 'finalized' || formData?.status === 'finalized';
          const isActive = step === s.num;
          const isDone = isFinalized ? true : step > s.num;
          const isNavigable = !isFinalized && s.num <= Math.max(step, witnessRecord?.draft_step || 1);
          return (
            <div
              key={s.num}
              className={`step-item ${isActive ? 'active' : isDone ? 'completed' : ''}`}
              onClick={() => handleStepClick(s.num)}
              style={{ cursor: isNavigable ? 'pointer' : 'default' }}
            >
              <div className="step-number">{isDone && !isActive ? '✓' : s.num}</div>
              <span className="step-label">{language === 'kn' ? s.labelKn : s.labelEn}</span>
            </div>
          );
        })}
      </div>

      {/* ── Step Views ──────────────────────────────────────────────────────── */}
      {!globalLoading && step === 1 && (
        <Step1_WitnessCaseSelector
          selectedCase={selectedCase}
          setSelectedCase={setSelectedCase}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          formData={formData}
          setFormData={setFormData}
          onProceed={handleProceedFromStep1}
        />
      )}

      {!globalLoading && step === 2 && (
        <Step2_WitnessAudioCapture
          audioFile={audioFile}
          setAudioFile={setAudioFile}
          audioUrl={audioUrl}
          setAudioUrl={setAudioUrl}
          onBack={() => {
            setStep(1);
            const targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
            navigate(targetId ? `/witness/new/${targetId}` : '/witness', { replace: true });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onTranscribeComplete={handleTranscribeComplete}
          setGlobalLoading={setGlobalLoading}
          setGlobalLoadingMessage={setGlobalLoadingMessage}
        />
      )}

      {!globalLoading && step === 3 && (
        <Step3_WitnessTranscriptEditor
          transcriptText={transcriptText}
          setTranscriptText={setTranscriptText}
          audioUrl={audioUrl}
          audioFileName={audioFile?.name || 'witness_audio.mp3'}
          statementLanguage={statementLanguage}
          setStatementLanguage={setStatementLanguage}
          isSavingDraft={isSavingDraft}
          onSaveDraft={handleSaveDraft}
          onBack={() => {
            setStep(2);
            const targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
            navigate(targetId ? `/witness/audio/${targetId}` : '/witness/audio', { replace: true });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onGenerateStatement={async (cleanText) => {
            setIsGenerating(true);
            setGlobalLoading(true);
            setGlobalLoadingMessage(
              language === 'kn'
                ? 'ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳನ್ನು AI ಮೂಲಕ ಗುರುತಿಸಿ ಹೇಳಿಕೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...'
                : 'Extracting witness demographics & synthesizing Section 180 statement...'
            );
            try {
              const token = localStorage.getItem('kavach_token');
              const activeDraftId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
              const payload = {
                id: activeDraftId,
                case_ref_no: formData.case_ref_no,
                crime_number: formData.crime_number,
                crime_year: formData.crime_year,
                police_station_name: formData.police_station_name,
                district: formData.district,
                sections_of_law: formData.sections_of_law,
                place_of_occurrence: formData.place_of_occurrence,
                complainant_name: formData.complainant_name,
                statement_category: selectedCategory,
                raw_transcript_text: cleanText,
                letter_language: statementLanguage,
                officer_details: {
                  name: user?.nameKn || user?.name || formData.io_name,
                  designation: user?.designationKn || user?.designation || formData.io_designation,
                  station: user?.stationKn || user?.station || formData.io_station
                }
              };
              const res = await axios.post(`${API_BASE_URL}/api/v1/witness/generate-draft`, payload, {
                headers: { Authorization: token ? `Bearer ${token}` : '' }
              });
              if (res.data && res.data.status === 'success') {
                const d = res.data.draftData || res.data;
                const newId = res.data.id || activeDraftId;
                if (newId) {
                  setWitnessId(newId);
                  localStorage.setItem('kavach_active_witness_id', newId);
                }
                setWitnessRecord(prev => ({ ...(prev || {}), ...d, id: newId }));
                setFormData(prev => ({
                  ...prev,
                  ...d,
                  id: newId,
                  draft_step: 4
                }));
                setStep(4);
                navigate(newId ? `/witness/editor/${newId}` : '/witness/editor', { replace: true });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            } catch (err) {
              console.error('Failed to generate witness statement draft:', err);
              alert(language === 'kn' ? 'ಹೇಳಿಕೆ ರಚಿಸಲು ವಿಫಲವಾಗಿದೆ: ' + (err.response?.data?.detail || err.message) : 'Statement generation failed: ' + (err.response?.data?.detail || err.message));
            } finally {
              setIsGenerating(false);
              setGlobalLoading(false);
            }
          }}
          isGenerating={isGenerating}
        />
      )}

      {/* Step 4: AI Demographics & Live A4 Split-Screen Editor */}
      {!globalLoading && step === 4 && (
        <Step4_WitnessStatementEditor
          draftData={formData}
          setDraftData={setFormData}
          onBack={() => {
            setStep(3);
            const targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
            navigate(targetId ? `/witness/transcription/${targetId}` : '/witness/transcription', { replace: true });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNext={() => {
            setStep(5);
            const targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
            navigate(targetId ? `/witness/evidence/${targetId}` : '/witness/evidence', { replace: true });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          isSavingDraft={isSavingDraft}
          statementLanguage={statementLanguage}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {/* Step 5: Evidence Document Upload & Cryptographic SHA-256 Hashing */}
      {!globalLoading && step === 5 && (
        <Step5_WitnessEvidenceUpload
          witnessId={witnessId || effectiveId}
          witnessRecord={witnessRecord}
          draftData={formData}
          setDraftData={setFormData}
          onBack={() => {
            setStep(4);
            const targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
            navigate(targetId ? `/witness/editor/${targetId}` : '/witness/editor', { replace: true });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNext={async () => {
            const targetId = witnessId || effectiveId || localStorage.getItem('kavach_active_witness_id');
            if (!targetId) {
              setStep(6);
              return;
            }
            setGlobalLoading(true);
            setGlobalLoadingMessage(
              language === 'kn'
                ? 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆಯನ್ನು ಅಧಿಕೃತವಾಗಿ ಅಂತಿಮಗೊಳಿಸಿ ನೋಂದಾಯಿಸಲಾಗುತ್ತಿದೆ...'
                : 'Officially finalizing & registering witness statement in police registry...'
            );
            try {
              // Ensure latest formData is saved first
              await handleSaveDraft({ draftStep: 5 }, false);

              const token = localStorage.getItem('kavach_token');
              const res = await axios.post(`${API_BASE_URL}/api/v1/witness/finalize`, {
                id: targetId
              }, {
                headers: token ? { Authorization: `Bearer ${token}` } : {}
              });

              if (res.data && res.data.status === 'success') {
                const refNo = res.data.witness_ref_no;
                setFormData(prev => ({
                  ...prev,
                  witness_ref_no: refNo,
                  status: 'finalized',
                  draft_step: 6
                }));
                setWitnessRecord(prev => ({
                  ...(prev || {}),
                  witness_ref_no: refNo,
                  status: 'finalized',
                  draft_step: 6
                }));
                setStep(6);
                navigate(`/witness/final/${targetId}`, { replace: true });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            } catch (err) {
              console.error('Failed to finalize witness statement:', err);
              alert(
                language === 'kn'
                  ? 'ಅಂತಿಮಗೊಳಿಸಲು ವಿಫಲವಾಗಿದೆ: ' + (err.response?.data?.detail || err.message)
                  : 'Finalization failed: ' + (err.response?.data?.detail || err.message)
              );
            } finally {
              setGlobalLoading(false);
            }
          }}
          isSavingDraft={isSavingDraft}
          statementLanguage={statementLanguage}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {/* Step 6: Sequential Finalization, Reference Allocation & Vector PDF Print */}
      {!globalLoading && step === 6 && (
        <Step6_WitnessFinalizePrint
          witnessId={witnessId || effectiveId}
          witnessRecord={witnessRecord}
          draftData={formData}
          onFinalizeSuccess={(ref) => {
            setFormData(prev => ({ ...prev, witness_ref_no: ref, status: 'finalized' }));
          }}
        />
      )}

    </div>
  );
};

export default WitnessModule;
