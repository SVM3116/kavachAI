import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveDistrictKn } from '../../utils/metaService';
import { PoliceWorkstationLoading } from '../../components/common/PoliceWorkstationLoading';
import { Shield } from 'lucide-react';

// Inquest-specific step components (separate from Panchanama)
import { Step1_InquestCaseSelector } from './Step1_InquestCaseSelector';
import { Step2_InquestAudioCapture } from './Step2_InquestAudioCapture';
import { Step3_InquestTranscriptEditor } from './Step3_InquestTranscriptEditor';
import { Step4_InquestForm } from './Step4_InquestForm';
import { Step5_InquestEvidencePreview } from './Step5_InquestEvidencePreview';
import { Step6_InquestFinalize } from './Step6_InquestFinalize';

import '../../styles/panchanama.css';

export const InquestModule = () => {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isUuid = (val) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

  // Extract ID from URL
  const searchParams = new URLSearchParams(location.search);
  const queryId = searchParams.get('id');
  const pathParts = location.pathname.split('/');
  const nonStepSlug = (pathParts.length >= 4 && pathParts[3] && !['new', 'audio', 'transcription', 'form', 'evidence', 'final'].includes(pathParts[3])) ? pathParts[3] : null;
  const pathId = nonStepSlug || pathParts.find(part => isUuid(part)) || null;
  const localDraftId = localStorage.getItem('kavach_active_inquest_id');
  const isGenericRoute = location.pathname === '/inquest' || location.pathname === '/inquest/' || location.pathname === '/inquest/new';
  const effectiveId = queryId || pathId || (!isGenericRoute ? localDraftId : null);

  // Step from URL
  const getStepFromUrl = useCallback(() => {
    const params = new URLSearchParams(location.search);
    const qStep = parseInt(params.get('step'), 10);
    if (qStep && qStep >= 1 && qStep <= 6) return qStep;
    const path = location.pathname;
    if (path.includes('/inquest/audio')) return 2;
    if (path.includes('/inquest/transcription')) return 3;
    if (path.includes('/inquest/form')) return 4;
    if (path.includes('/inquest/evidence')) return 5;
    if (path.includes('/inquest/final')) return 6;
    return null;
  }, [location.pathname, location.search]);

  // Active step: 1 to 6
  const [step, setStep] = useState(() => getStepFromUrl() || 1);
  const [globalLoading, setGlobalLoading] = useState(() => Boolean(effectiveId));
  const [globalLoadingMessage, setGlobalLoadingMessage] = useState(() => effectiveId ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : '');
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Core identifiers
  const draftRefLock = useRef(effectiveId || null);
  const [inquestId, setInquestId] = useState(effectiveId || null);
  const [inquestRecord, setInquestRecord] = useState(null);

  // Step 1 states
  const [selectedCase, setSelectedCase] = useState(null);

  // Step 2 & 3 Audio & Transcription states
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [transcriptText, setTranscriptText] = useState('');
  const [inquestLanguage, setInquestLanguage] = useState('kn');

  const resolveOfficerNameKn = useCallback((u) => {
    if (!u) return '';
    return u.nameKn || u.name || u.full_name || '';
  }, []);

  const resolveOfficerDesigKn = useCallback((u) => {
    if (!u) return '';
    return u.designationKn || u.designation || '';
  }, []);

  const resolveOfficerDistrictKn = useCallback((u) => {
    if (!u) return '';
    const raw = u.districtKn || u.district || '';
    return resolveDistrictKn(raw) || raw;
  }, []);

  const parseQ1ToPanchas = useCallback((q1Text) => {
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
  }, []);

  // Step 4 — Form 145 Q&A data
  const [isApproved, setIsApproved] = useState(false);
  const [draftData, setDraftData] = useState({
    crime_number: '',
    crime_year: new Date().getFullYear(),
    police_station_name: user?.stationKn || user?.station || '',
    district: resolveOfficerDistrictKn(user),
    sub_division: user?.circleSubDivision || '',
    udr_number: '',
    sections_of_law: '',
    inspection_date: new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
    start_time: '',
    end_time: '',
    complainant_name: '',
    io_name: resolveOfficerNameKn(user),
    io_designation: resolveOfficerDesigKn(user),
    deceased_name: '',
    deceased_gender: '',
    deceased_age: null,
    deceased_caste: '',
    deceased_father_husband: '',
    deceased_address: '',
    deceased_occupation: '',
    deceased_count: 1,
    panchas: [
      { panch_order: 1, full_name: '', age: '', caste: '', occupation: '', address: '', mobile_number: '' },
      { panch_order: 2, full_name: '', age: '', caste: '', occupation: '', address: '', mobile_number: '' }
    ],
    form_145_data: {},
    supporting_documents: [],
    files: []
  });

  // ── BACKGROUND AUTO-SAVE TO POSTGRESQL (Complete Change Detection) ───────────
  const lastSavedPayloadHashRef = useRef('');
  const getPayloadFingerprint = (data) => {
    try {
      return JSON.stringify({
        crime_number: data?.crime_number || '',
        crime_year: data?.crime_year,
        police_station_name: data?.police_station_name || '',
        sections_of_law: data?.sections_of_law || '',
        district: data?.district || '',
        sub_division: data?.sub_division || '',
        udr_number: data?.udr_number || '',
        inspection_date: data?.inspection_date || '',
        start_time: data?.start_time || '',
        end_time: data?.end_time || '',
        io_name: data?.io_name || '',
        io_designation: data?.io_designation || '',
        complainant_name: data?.complainant_name || '',
        raw_transcript_text: (data?.raw_transcript_text || data?.rawTranscriptText || '').replace(/\*\*/g, '').replace(/\*/g, '').trim(),
        audio_path: data?.audio_path || '',
        deceased_name: data?.deceased_name || '',
        deceased_gender: data?.deceased_gender || '',
        deceased_age: data?.deceased_age,
        deceased_caste: data?.deceased_caste || '',
        deceased_father_husband: data?.deceased_father_husband || '',
        deceased_address: data?.deceased_address || '',
        deceased_occupation: data?.deceased_occupation || '',
        deceased_count: data?.deceased_count || 1,
        panchas: data?.panchas || [],
        form_145_data: data?.form_145_data || {},
        draft_step: data?.draft_step || data?.draftStep || 1
      });
    } catch {
      return '';
    }
  };

  // ── Sync Step with URL Route ──────────────────────────────────────────────
  useEffect(() => {
    const targetStep = getStepFromUrl();
    if (targetStep) setStep(prev => (prev !== targetStep ? targetStep : prev));
  }, [location.pathname, location.search, getStepFromUrl]);

  useEffect(() => {
    if (user) {
      setDraftData(prev => ({
        ...prev,
        police_station_name: prev.police_station_name || user.stationKn || user.station || '',
        district: prev.district || resolveOfficerDistrictKn(user),
        sub_division: prev.sub_division || user.circleSubDivision || '',
        io_name: prev.io_name || resolveOfficerNameKn(user),
        io_designation: prev.io_designation || resolveOfficerDesigKn(user)
      }));
    }
  }, [user, resolveOfficerNameKn, resolveOfficerDesigKn, resolveOfficerDistrictKn]);

  // ── Sync Step with URL Route ───────────────────────────────────────────────
  useEffect(() => {
    const targetStep = getStepFromUrl();
    if (targetStep) {
      setStep(prev => (prev !== targetStep ? targetStep : prev));
    }
  }, [location.pathname, location.search, getStepFromUrl]);

  // ── Hydrate Draft from DB ──────────────────────────────────────────────────
  useEffect(() => {
    if (effectiveId && effectiveId !== inquestRecord?.id) {
      loadInquest(effectiveId);
    }
  }, [effectiveId]);

  const loadInquest = async (idToLoad) => {
    if (!idToLoad) return;
    setGlobalLoading(true);
    setGlobalLoadingMessage(language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading Inquest record...');
    try {
      const token = localStorage.getItem('kavach_token');
      const res = await axios.get(`${API_BASE_URL}/api/v1/inquest/${encodeURIComponent(idToLoad)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const rec = res.data;
      if (!rec || !rec.id) return;

      if (rec.status === 'finalized') {
        localStorage.removeItem('kavach_active_inquest_id');
        setInquestRecord(rec);
        setInquestId(rec.id);
        draftRefLock.current = null;
        setStep(6);
        navigate(`/inquest/final/${rec.id}`, { replace: true });
        return;
      }

      localStorage.setItem('kavach_active_inquest_id', rec.id);
      setInquestRecord(rec);
      setInquestId(rec.id);
      draftRefLock.current = rec.id;

      if (rec.case_ref_no) {
        setSelectedCase({
          case_ref_no: rec.case_ref_no,
          crime_number: rec.crime_number || '',
          crime_year: rec.crime_year || new Date().getFullYear(),
          police_station: rec.police_station_name || '',
          sections_of_law: rec.sections_of_law || '',
          complainant_name: rec.complainant_name || '',
          complaint_letter: rec.complaint_letter_text || '',
          fir_contents: rec.fir_contents || ''
        });
      }

      const cleanTranscript = (rec.raw_transcript_text || '').replace(/\*\*/g, '').replace(/\*/g, '');
      if (cleanTranscript) setTranscriptText(cleanTranscript);
      if (rec.letter_language) setInquestLanguage(rec.letter_language);

      const savedAudio = rec.audio_path;
      if (savedAudio && !savedAudio.startsWith('blob:')) {
        const fullAudioUrl = savedAudio.startsWith('http') ? savedAudio : `${API_BASE_URL}${savedAudio.startsWith('/') ? '' : '/'}${savedAudio}`;
        setAudioUrl(fullAudioUrl);
      }

      // Hydrate draft data
      setDraftData(prev => ({
        ...prev,
        ...rec,
        district: rec.district || prev.district || resolveOfficerDistrictKn(user),
        sub_division: rec.sub_division || prev.sub_division || user?.circleSubDivision || '',
        form_145_data: rec.form_145_data || prev.form_145_data || {},
        panchas: rec.panchas && rec.panchas.length > 0 ? rec.panchas : prev.panchas,
        supporting_documents: rec.supporting_documents || []
      }));

      // Seed fingerprint with freshly loaded data so unchanged state doesn't trigger spurious saves
      lastSavedPayloadHashRef.current = getPayloadFingerprint(rec);

      // Route to step: explicit URL step takes priority, then rec.draft_step, fallback 1
      const urlStep = getStepFromUrl();
      const targetStep = urlStep || rec.draft_step || 1;
      setStep(targetStep);
    } catch (err) {
      console.error('Failed to load inquest:', err);
    } finally {
      setGlobalLoading(false);
    }
  };

  // ── Save Draft ─────────────────────────────────────────────────────────────
  const handleSaveDraft = async (extraData = {}, isSilent = false) => {
    // Strictly prevent modifying or saving finalized inquest reports
    if (inquestRecord?.status === 'finalized' || draftData?.status === 'finalized' || extraData?.status === 'finalized') {
      return null;
    }

    const token = localStorage.getItem('kavach_token');
    const targetId = draftRefLock.current || inquestId || localStorage.getItem('kavach_active_inquest_id');

    if (!isSilent) setIsSavingDraft(true);

    try {
      const cleanTranscript = extraData?.rawTranscriptText !== undefined
        ? extraData.rawTranscriptText
        : (extraData?.raw_transcript_text !== undefined ? extraData.raw_transcript_text : transcriptText);
      const cleanAudio = extraData?.audio_path || extraData?.audioPath || extraData?.cleanedAudioPath || audioUrl || draftData.audio_path || undefined;

      const payload = {
        id: targetId || undefined,
        case_ref_no: extraData?.case_ref_no || selectedCase?.case_ref_no || draftData.case_ref_no || undefined,
        crime_number: extraData?.crime_number || draftData.crime_number || selectedCase?.crime_number || 'Draft',
        crime_year: extraData?.crime_year || draftData.crime_year || selectedCase?.crime_year || new Date().getFullYear(),
        police_station_name: extraData?.police_station_name || draftData.police_station_name || selectedCase?.police_station || user?.stationKn || user?.station || 'Police Station',
        sections_of_law: extraData?.sections_of_law || draftData.sections_of_law || selectedCase?.sections_of_law || 'Under Investigation',
        district: extraData?.district || draftData.district || selectedCase?.district || resolveOfficerDistrictKn(user) || '',
        sub_division: extraData?.sub_division || draftData.sub_division || user?.circleSubDivision || '',
        udr_number: extraData?.udr_number || draftData.udr_number || '',
        inspection_date: extraData?.inspection_date || draftData.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
        start_time: extraData?.start_time || draftData.start_time || '10:00 AM',
        end_time: extraData?.end_time || draftData.end_time || undefined,
        io_name: extraData?.io_name || draftData.io_name || resolveOfficerNameKn(user) || undefined,
        io_designation: extraData?.io_designation || draftData.io_designation || resolveOfficerDesigKn(user) || undefined,
        complainant_name: extraData?.complainant_name || draftData.complainant_name || selectedCase?.complainant_name || undefined,
        complaint_letter_text: extraData?.complaint_letter_text || selectedCase?.complaint_letter || draftData.complaint_letter_text || undefined,
        raw_transcript_text: cleanTranscript || draftData.raw_transcript_text || null,
        deceased_name: extraData?.deceased_name || draftData.deceased_name || '',
        deceased_gender: extraData?.deceased_gender || draftData.deceased_gender || '',
        deceased_age: extraData?.deceased_age !== undefined ? extraData.deceased_age : draftData.deceased_age,
        deceased_caste: extraData?.deceased_caste || draftData.deceased_caste || '',
        deceased_father_husband: extraData?.deceased_father_husband || draftData.deceased_father_husband || '',
        deceased_address: extraData?.deceased_address || draftData.deceased_address || '',
        deceased_occupation: extraData?.deceased_occupation || draftData.deceased_occupation || '',
        deceased_count: extraData?.deceased_count || draftData.deceased_count || 1,
        form_145_data: extraData?.form_145_data || draftData.form_145_data || {},
        audio_path: cleanAudio,
        panchas: (extraData?.panchas && Array.isArray(extraData.panchas) && extraData.panchas.length > 0)
          ? extraData.panchas
          : (draftData.panchas || []),
        supporting_documents: extraData?.supporting_documents !== undefined ? extraData.supporting_documents : (draftData.supporting_documents || []),
        draft_step: extraData?.draftStep || extraData?.draft_step || step,
        letter_language: extraData?.letter_language || inquestLanguage || 'kn',
        status: extraData?.status || inquestRecord?.status || 'draft'
      };

      // Change detection
      const fingerprint = getPayloadFingerprint(payload);
      if (isSilent && lastSavedPayloadHashRef.current && fingerprint === lastSavedPayloadHashRef.current) {
        return inquestRecord || { id: targetId };
      }

      const res = await axios.post(`${API_BASE_URL}/api/v1/inquest/save-draft`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (res.data && res.data.id) {
        const savedId = res.data.id;
        localStorage.setItem('kavach_active_inquest_id', savedId);
        draftRefLock.current = savedId;
        setInquestId(savedId);
        setInquestRecord(prev => ({ ...(prev || {}), ...res.data, raw_transcript_text: cleanTranscript || prev?.raw_transcript_text }));
        lastSavedPayloadHashRef.current = fingerprint;
        if (cleanTranscript !== undefined) {
          setTranscriptText(cleanTranscript);
        }

        setDraftData(prev => ({
          ...prev,
          ...res.data,
          id: savedId,
          inquest_ref_no: res.data.inquest_ref_no || prev.inquest_ref_no,
          raw_transcript_text: cleanTranscript || prev.raw_transcript_text,
          audio_path: cleanAudio || prev.audio_path
        }));

        // Update URL
        const currentPath = location.pathname;
        if (savedId && !currentPath.includes(savedId)) {
          const stepSlug = step === 2 ? 'audio' : (step === 3 ? 'transcription' : (step === 4 ? 'form' : (step === 5 ? 'evidence' : (step === 6 ? 'final' : 'new'))));
          navigate(`/inquest/${stepSlug}/${savedId}`, { replace: true });
        }
        return res.data;
      }
    } catch (err) {
      console.warn('Inquest background save-draft failed:', err);
      return null;
    } finally {
      if (!isSilent) setIsSavingDraft(false);
    }
  };

  // ── Step 1 → Step 2 (Case selected) ────────────────────────────────────────
  const handleProceedFromStep1 = async () => {
    const caseData = selectedCase || {};
    const draftRes = await handleSaveDraft({
      case_ref_no: caseData.case_ref_no || '',
      crime_number: caseData.crime_number || draftData.crime_number || 'Draft',
      crime_year: caseData.crime_year || draftData.crime_year,
      police_station_name: caseData.police_station || draftData.police_station_name,
      sections_of_law: caseData.sections_of_law || draftData.sections_of_law,
      complainant_name: caseData.complainant_name || draftData.complainant_name,
      complaint_letter_text: caseData.complaint_letter || draftData.complaint_letter_text || '',
      draftStep: 2
    });
    const targetId = draftRes?.id || draftRefLock.current || inquestId;
    setStep(2);
    navigate(targetId ? `/inquest/audio/${targetId}` : '/inquest/audio', { replace: true });
  };

  // ── Step 2 → Step 3 (Transcription) ────────────────────────────────────────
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

    setDraftData(prev => ({
      ...prev,
      raw_transcript_text: cleanText,
      audio_path: validServerAudio || prev.audio_path
    }));

    setInquestRecord(prev => ({
      ...(prev || {}),
      raw_transcript_text: cleanText,
      audio_path: validServerAudio || prev?.audio_path
    }));

    const draftRes = await handleSaveDraft({
      rawTranscriptText: cleanText,
      raw_transcript_text: cleanText,
      audio_path: validServerAudio,
      draftStep: 3
    }, true);

    const targetId = draftRes?.id || draftRefLock.current || inquestId;
    setStep(3);
    navigate(targetId ? `/inquest/transcription/${targetId}` : '/inquest/transcription', { replace: true });
  };

  // ── Step 3 → Step 4 (Generate Form 145 AI Draft) ──────────────────────────
  const handleGenerateInquest = async (editedTranscript) => {
    // Defensively ensure candidate text is a pure string and never a MouseEvent / DOM object
    const candidateText = typeof editedTranscript === 'string'
      ? editedTranscript
      : (typeof transcriptText === 'string' ? transcriptText : (draftData?.raw_transcript_text || inquestRecord?.raw_transcript_text || ''));

    const cleanTranscript = (candidateText || '').replace(/\*\*/g, '').replace(/\*/g, '').trim();

    if (!cleanTranscript) {
      alert(language === 'kn' ? 'ದಯವಿಟ್ಟು ಲಿಪ್ಯಂತರ ಪಠ್ಯವನ್ನು ನಮೂದಿಸಿ.' : 'Please provide transcript text before generating.');
      return;
    }

    setTranscriptText(cleanTranscript);
    setIsGenerating(true);
    setGlobalLoading(true);
    setGlobalLoadingMessage(language === 'kn' ? 'AI ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿ ಸಿದ್ಧಪಡಿಸುತ್ತಿದೆ...' : 'AI is generating Inquest Report...');

    try {
      const token = localStorage.getItem('kavach_token');
      const payload = {
        transcript_text: cleanTranscript,
        complaint_letter: String(selectedCase?.complaint_letter || draftData.complaint_letter_text || inquestRecord?.complaint_letter_text || '').trim(),
        fir_contents: String(selectedCase?.fir_contents || draftData.fir_contents || '').trim(),
        fir_metadata: {
          crime_number: String(selectedCase?.crime_number || draftData.crime_number || '').trim(),
          crime_year: Number(selectedCase?.crime_year || draftData.crime_year || new Date().getFullYear()),
          police_station: String(selectedCase?.police_station || draftData.police_station_name || user?.stationKn || user?.station || '').trim(),
          district: String(draftData.district || selectedCase?.district || resolveOfficerDistrictKn(user) || '').trim(),
          sections_of_law: String(selectedCase?.sections_of_law || draftData.sections_of_law || '').trim(),
          complainant_name: String(selectedCase?.complainant_name || draftData.complainant_name || '').trim()
        },
        language: inquestLanguage || 'kn',
        officer_details: {
          name: String(user?.nameKn || user?.name || 'NIRANJAN').trim(),
          designation: String(user?.designation || 'Sub-Inspector').trim(),
          station: String(user?.stationKn || user?.station || '').trim(),
          kgid: String(user?.kgidNumber || user?.kgid || '').trim()
        }
      };

      const res = await axios.post(`${API_BASE_URL}/api/v1/inquest/generate-draft`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (res.data?.draft) {
        const draft = res.data.draft;
        const updatedDraft = {
          deceased_name: draft.deceased_name || draftData.deceased_name,
          deceased_gender: draft.deceased_gender || draftData.deceased_gender,
          deceased_age: draft.deceased_age || draftData.deceased_age,
          deceased_caste: draft.deceased_caste || draftData.deceased_caste,
          deceased_father_husband: draft.deceased_father_husband || draftData.deceased_father_husband,
          deceased_address: draft.deceased_address || draftData.deceased_address,
          deceased_occupation: draft.deceased_occupation || draftData.deceased_occupation,
          deceased_count: draft.deceased_count || draftData.deceased_count,
          inspection_date: draft.inspection_date || draftData.inspection_date,
          start_time: draft.start_time || draftData.start_time,
          end_time: draft.end_time || draftData.end_time,
          io_name: draft.io_name || draftData.io_name,
          io_designation: draft.io_designation || draftData.io_designation,
          panchas: (() => {
            if (draft.panchas && Array.isArray(draft.panchas) && draft.panchas.some(p => p.full_name && p.full_name.trim())) {
              return draft.panchas.map((p, i) => ({
                panch_order: i + 1,
                full_name: p.full_name || '',
                age: p.age || '',
                caste: p.caste || '',
                occupation: p.occupation || '',
                address: p.address || '',
                mobile_number: p.mobile_number || ''
              }));
            }
            const fromQ1 = parseQ1ToPanchas(draft.q1 || draftData?.form_145_data?.q1);
            if (fromQ1 && fromQ1.length > 0 && fromQ1.some(p => p.full_name)) {
              return fromQ1;
            }
            return (draftData.panchas && draftData.panchas.length > 0) ? draftData.panchas : parseQ1ToPanchas(cleanTranscript);
          })(),
          form_145_data: {
            ...(draftData.form_145_data || {}),
            q1: draft.q1, q2: draft.q2, q3: draft.q3, q4: draft.q4,
            q5: draft.q5, q6: draft.q6, q7: draft.q7,
            q8: draft.q8 || (draft.q8a ? [draft.q8a, draft.q8b, draft.q8c].filter(Boolean).join('; ') : ''),
            q9: draft.q9, q10: draft.q10, q11: draft.q11, q12: draft.q12,
            q13: draft.q13 || (draft.q13a ? [draft.q13a, draft.q13b].filter(Boolean).join('; ') : ''),
            q14: draft.q14, q15: draft.q15, q16: draft.q16, q17: draft.q17,
            q18: draft.q18, q19: draft.q19,
            q20: draft.q20, q21: draft.q21,
            q22: draft.q22, q23: draft.q23, q24: draft.q24, q25: draft.q25, q26: draft.q26,
            q27: draft.q27, q28_start: draft.q28_start, q28_end: draft.q28_end
          }
        };

        setDraftData(prev => ({
          ...prev,
          ...updatedDraft
        }));

        await handleSaveDraft({ ...updatedDraft, draftStep: 4 }, true);
      } else {
        await handleSaveDraft({ draftStep: 4 }, true);
      }

      const targetId = draftRefLock.current || inquestId;
      setStep(4);
      navigate(targetId ? `/inquest/form/${targetId}` : '/inquest/form', { replace: true });
    } catch (err) {
      console.error('Inquest AI generation failed:', err);
      alert(language === 'kn' ? 'AI ಡ್ರಾಫ್ಟ್ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.' : 'AI draft generation failed. Please try again.');
    } finally {
      setIsGenerating(false);
      setGlobalLoading(false);
    }
  };

  // ── Step navigation handlers ───────────────────────────────────────────────
  const handleNextFromStep4 = async () => {
    const draftRes = await handleSaveDraft({ draftStep: 5 }, true);
    const targetId = draftRes?.id || draftRefLock.current || inquestId;
    setStep(5);
    navigate(targetId ? `/inquest/evidence/${targetId}` : '/inquest/evidence', { replace: true });
  };

  const handleNextFromStep5 = async (finalizeData = null) => {
    localStorage.removeItem('kavach_active_inquest_id');
    draftRefLock.current = null;
    if (finalizeData) {
      setInquestRecord(prev => ({ ...prev, ...finalizeData, status: 'finalized' }));
      setDraftData(prev => ({ ...prev, ...finalizeData, status: 'finalized' }));
    }
    const targetId = finalizeData?.id || inquestId;
    setStep(6);
    navigate(targetId ? `/inquest/final/${targetId}` : '/inquest/final', { replace: true });
  };

  const handleStepClick = (targetNum) => {
    if (inquestRecord?.status === 'finalized' || draftData?.status === 'finalized') return;
    const maxAllowed = Math.max(step, inquestRecord?.draft_step || 1);
    if (targetNum <= maxAllowed) {
      setStep(targetNum);
      const stepSlug = targetNum === 2 ? 'audio' : (targetNum === 3 ? 'transcription' : (targetNum === 4 ? 'form' : (targetNum === 5 ? 'evidence' : (targetNum === 6 ? 'final' : 'new'))));
      const targetId = inquestId || effectiveId || localStorage.getItem('kavach_active_inquest_id');
      navigate(targetId ? `/inquest/${stepSlug}/${targetId}` : `/inquest/${stepSlug}`, { replace: true });
    }
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Global Loading */}
      {globalLoading && (
        <PoliceWorkstationLoading mode="panchanama" message={globalLoadingMessage} subMessage="" />
      )}

      {/* Module Title Header */}
      <div className="ksp-page-header-row no-print">
        <Shield size={24} style={{ color: 'var(--color-navy)', flexShrink: 0, marginTop: '3px' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: '20px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '2px', wordBreak: 'break-word' }}>
            {language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿ ಕಾರ್ಯಕ್ಷೇತ್ರ (ನಮೂನೆ 145)' : 'Inquest Report Workstation (Form 145)'}
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', margin: 0 }}>
            {language === 'kn'
              ? 'ಬಿಎನ್‌ಎಸ್ ಕಲಂ 194 ರ ಅಡಿಯಲ್ಲಿ ಅಧಿಕೃತ ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ ಸಿದ್ಧಪಡಿಸುವ ಶಾಸನಬದ್ಧ ಕಾರ್ಯವ್ಯವಸ್ಥೆ.'
              : 'Official pipeline to generate Form 145 Dead Body Inquest Reports under BNS Section 194.'}
          </p>
        </div>
      </div>

      {/* Steps Indicator — 6 Steps */}
      <div className="step-tracker no-print">
        <div className="step-tracker-line"></div>
        {[
          { num: 1, labelKn: 'ಪ್ರಕರಣ ಆಯ್ಕೆ', labelEn: 'Case Selection' },
          { num: 2, labelKn: 'ಆಡಿಯೋ ಹೇಳಿಕೆ', labelEn: 'Audio Statement' },
          { num: 3, labelKn: 'ಲಿಪ್ಯಂತರ ಪರಿಶೀಲನೆ', labelEn: 'Transcript Review' },
          { num: 4, labelKn: 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ನಮೂನೆ', labelEn: 'Inquest Form' },
          { num: 5, labelKn: 'ಸಾಕ್ಷ್ಯ & ಪೂರ್ವವೀಕ್ಷಣೆ', labelEn: 'Evidence & Preview' },
          { num: 6, labelKn: 'ಅಂತಿಮ ನೋಂದಣಿ', labelEn: 'Finalize & Print' }
        ].map(s => {
          const isFinalized = inquestRecord?.status === 'finalized' || draftData?.status === 'finalized';
          const isActive = step === s.num;
          const isDone = isFinalized ? true : step > s.num;
          const isNavigable = !isFinalized && s.num <= Math.max(step, inquestRecord?.draft_step || 1);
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

      {/* Global Loading Overlay */}
      {globalLoading && (
        <PoliceWorkstationLoading
          mode="draft"
          message={globalLoadingMessage || (language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading Inquest record...')}
        />
      )}

      {/* ── Step Views ──────────────────────────────────────────────────────── */}
      {!globalLoading && step === 1 && (
        <Step1_InquestCaseSelector
          selectedCase={selectedCase}
          setSelectedCase={setSelectedCase}
          formData={draftData}
          setFormData={setDraftData}
          onProceed={handleProceedFromStep1}
        />
      )}

      {!globalLoading && step === 2 && (
        <Step2_InquestAudioCapture
          audioFile={audioFile}
          setAudioFile={setAudioFile}
          audioUrl={audioUrl}
          setAudioUrl={setAudioUrl}
          onBack={() => {
            setStep(1);
            const activeId = inquestId || effectiveId || localStorage.getItem('kavach_active_inquest_id');
            navigate(activeId ? `/inquest/new/${activeId}` : '/inquest');
          }}
          onTranscribeComplete={handleTranscribeComplete}
          setGlobalLoading={setGlobalLoading}
          setGlobalLoadingMessage={setGlobalLoadingMessage}
        />
      )}

      {!globalLoading && step === 3 && (
        <Step3_InquestTranscriptEditor
          transcriptText={(typeof transcriptText === 'string' && transcriptText) || (typeof draftData?.raw_transcript_text === 'string' && draftData.raw_transcript_text) || (typeof inquestRecord?.raw_transcript_text === 'string' && inquestRecord.raw_transcript_text) || ''}
          setTranscriptText={setTranscriptText}
          audioUrl={audioUrl || draftData?.audio_path || inquestRecord?.audio_path || ''}
          audioFileName={(draftData?.audio_path ? draftData.audio_path.split('/').pop().split('?')[0] : '') || (audioFile?.name ? audioFile.name.replace(/\.[^/.]+$/, '.mp3') : 'inquest_statement.mp3')}
          onBack={() => {
            setStep(2);
            const activeId = inquestId || effectiveId || localStorage.getItem('kavach_active_inquest_id');
            navigate(activeId ? `/inquest/audio/${activeId}` : '/inquest/audio');
          }}
          onGenerateInquest={handleGenerateInquest}
          isGenerating={isGenerating}
          inquestLanguage={inquestLanguage}
          setInquestLanguage={setInquestLanguage}
          isSavingDraft={isSavingDraft}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {!globalLoading && step === 4 && (
        <Step4_InquestForm
          draftData={draftData}
          setDraftData={setDraftData}
          onBack={() => {
            setStep(3);
            const activeId = inquestId || effectiveId || localStorage.getItem('kavach_active_inquest_id');
            navigate(activeId ? `/inquest/transcription/${activeId}` : '/inquest/transcription');
          }}
          onNext={handleNextFromStep4}
          isApproved={isApproved}
          setIsApproved={setIsApproved}
          isSavingDraft={isSavingDraft}
          inquestLanguage={inquestLanguage}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {!globalLoading && step === 5 && (
        <Step5_InquestEvidencePreview
          inquestId={inquestId || effectiveId || localStorage.getItem('kavach_active_inquest_id')}
          inquestRecord={inquestRecord}
          draftData={draftData}
          setDraftData={setDraftData}
          onBack={() => {
            setStep(4);
            const activeId = inquestId || effectiveId || localStorage.getItem('kavach_active_inquest_id');
            navigate(activeId ? `/inquest/form/${activeId}` : '/inquest/form');
          }}
          onNext={handleNextFromStep5}
          onSaveDraft={handleSaveDraft}
          isSavingDraft={isSavingDraft}
        />
      )}

      {!globalLoading && step === 6 && (
        <Step6_InquestFinalize
          inquestId={inquestId || effectiveId}
          inquestRecord={inquestRecord}
          draftData={draftData}
          onFinalizeSuccess={(rec) => {
            setInquestRecord(prev => ({ ...prev, ...rec, status: 'finalized' }));
          }}
        />
      )}
    </div>
  );
};

export default InquestModule;
