import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { PoliceWorkstationLoading } from '../../components/common/PoliceWorkstationLoading';
import { Shield } from 'lucide-react';

import { Step1_CaseAndTypeSelector } from './Step1_CaseAndTypeSelector';
import { Step2_AudioCapture } from './Step2_AudioCapture';
import { Step3_TranscriptEditor } from './Step3_TranscriptEditor';
import { Step4_PanchanamaDraftEditor } from './Step4_PanchanamaDraftEditor';
import { Step5_EvidenceAndPanchDocs } from './Step5_EvidenceAndPanchDocs';
import { Step6_CrimeSceneEvidence } from './Step6_CrimeSceneEvidence';
import { Step7_FinalizeAndPrintView } from './Step7_FinalizeAndPrintView';

export const PanchanamaModule = () => {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isUuid = (val) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

  // Extract ID from URL path (/panchanama/.../:id), query (?id=...), or active workstation session
  const searchParams = new URLSearchParams(location.search);
  const queryId = searchParams.get('id');
  const pathParts = location.pathname.split('/');
  const nonStepSlug = (pathParts.length >= 4 && pathParts[3] && !['new', 'audio', 'transcription', 'draft', 'panch-docs', 'notice', 'evidence', 'final'].includes(pathParts[3])) ? pathParts[3] : null;
  const pathId = nonStepSlug || pathParts.find(part => isUuid(part)) || null;
  const localDraftId = localStorage.getItem('kavach_active_panchanama_id');
  const isGenericRoute = location.pathname === '/panchanama' || location.pathname === '/panchanama/' || location.pathname === '/panchanama/new';
  const effectiveId = queryId || pathId || (!isGenericRoute ? localDraftId : null);

  // Helper to resolve active step from URL query param or path slug (1 to 7)
  const getStepFromUrl = useCallback(() => {
    const params = new URLSearchParams(location.search);
    const qStep = parseInt(params.get('step'), 10);
    if (qStep && qStep >= 1 && qStep <= 7) {
      return qStep;
    }
    const path = location.pathname;
    if (path.includes('/panchanama/audio')) return 2;
    if (path.includes('/panchanama/transcription')) return 3;
    if (path.includes('/panchanama/draft')) return 4;
    if (path.includes('/panchanama/panch-docs') || path.includes('/panchanama/notice')) return 5;
    if (path.includes('/panchanama/evidence')) return 6;
    if (path.includes('/panchanama/final')) return 7;
    return null;
  }, [location.pathname, location.search]);

  // Active step: 1 to 7
  const [step, setStep] = useState(() => getStepFromUrl() || 1);

  // Global loading states — starts as true if an existing draft UUID or ID is being hydrated on refresh/navigation
  const [globalLoading, setGlobalLoading] = useState(() => Boolean(effectiveId));
  const [globalLoadingMessage, setGlobalLoadingMessage] = useState(() => effectiveId ? 'ಪಂಚನಾಮೆ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : '');
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Core identifiers (Lock ref matches ComplaintModule draftRefLock)
  const draftRefLock = useRef(effectiveId || null);
  const [panchanamaId, setPanchanamaId] = useState(effectiveId || null);
  const [panchanamaRecord, setPanchanamaRecord] = useState(null);

  // Step 1 states
  const [selectedCase, setSelectedCase] = useState(null);
  const [selectedType, setSelectedType] = useState('spot_panchanama');

  // Step 2 & 3 Audio & Transcription states
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [transcriptText, setTranscriptText] = useState('');
  const [panchanamaLanguage, setPanchanamaLanguage] = useState('kn');

  const resolveOfficerNameKn = useCallback((u) => {
    if (!u) return 'ನಿರಂಜನ್';
    if (u.name === 'NIRANJAN' || u.full_name === 'NIRANJAN') return 'ನಿರಂಜನ್';
    return u.nameKn || u.name || u.full_name || 'ನಿರಂಜನ್';
  }, []);

  const resolveOfficerDesigKn = useCallback((u) => {
    if (!u) return 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)';
    if (u.designation === 'Sub-Inspector' || u.role === 'station_officer' || u.role === 'system_admin') {
      return 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)';
    }
    return u.designationKn || u.designation || 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)';
  }, []);

  // Step 4 Split-Screen Workstation states
  const [isApproved, setIsApproved] = useState(false);
  const [draftData, setDraftData] = useState({
    crime_number: '',
    crime_year: new Date().getFullYear(),
    police_station_name: user?.stationKn || user?.station || '',
    district: '',
    sections_of_law: '',
    place_of_occurrence: '',
    distance_direction_from_ps: '',
    village_area: '',
    beat_name: '',
    occurrence_from_date: '',
    occurrence_from_time: '',
    occurrence_to_date: '',
    occurrence_to_time: '',
    inspection_date: new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
    start_time: '',
    end_time: '',
    complainant_info: '',
    complainant_name: '',
    father_husband_name: '',
    complainant_age: '',
    complainant_occupation: '',
    complainant_address: '',
    complainant_phone: '',
    property_stolen_details: '',
    property_total_value: '',
    accused_details: [],
    victim_details: [],
    fir_contents: '',
    delay_reason: '',
    inquest_ud_case_no: '',
    io_name: resolveOfficerNameKn(user),
    io_designation: resolveOfficerDesigKn(user),
    panchanama_type: 'spot_panchanama',
    panchas: [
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
    ],
    summary_narrative: '',
    panchanama_text: '',
    spot_observation: '',
    boundaries: {
      east: '',
      west: '',
      north: '',
      south: ''
    },
    boundaries_data: {},
    seizure_items: [],
    concluding_statement: '',
    supporting_documents: [],
    files: [],
    companion_docs: {}
  });

  // ── Sync Step with URL Route ───────────────────────────────────────────────
  useEffect(() => {
    const targetStep = getStepFromUrl();
    if (targetStep) {
      setStep(prev => (prev !== targetStep ? targetStep : prev));
    }
  }, [location.pathname, location.search, getStepFromUrl]);

  // Keep officer details updated when authenticated user session is active
  useEffect(() => {
    if (user) {
      setDraftData(prev => ({
        ...prev,
        police_station_name: prev.police_station_name || user.stationKn || user.station || '',
        io_name: prev.io_name || resolveOfficerNameKn(user),
        io_designation: prev.io_designation || resolveOfficerDesigKn(user)
      }));
    }
  }, [user, resolveOfficerNameKn, resolveOfficerDesigKn]);

  // ── Hydrate Draft from PostgreSQL if an ID or reference is present ─────
  useEffect(() => {
    if (effectiveId && effectiveId !== panchanamaRecord?.id) {
      loadPanchanama(effectiveId);
    }
  }, [effectiveId]);

  const loadPanchanama = async (idToLoad) => {
    if (!idToLoad) return;
    setGlobalLoading(true);
    setGlobalLoadingMessage(
      language === 'kn' ? 'ಪಂಚನಾಮೆ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading Panchanama record...'
    );
    try {
      const token = localStorage.getItem('kavach_token');
      const res = await axios.get(`${API_BASE_URL}/api/v1/panchanama/${encodeURIComponent(idToLoad)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const rec = res.data;
      if (!rec || !rec.id) return;

      localStorage.setItem('kavach_active_panchanama_id', rec.id);
      setPanchanamaRecord(rec);
      setPanchanamaId(rec.id);
      draftRefLock.current = rec.id;
      setSelectedType(rec.panchanama_type || 'spot_panchanama');

      // Hydrate selectedCase if case_ref_no exists
      if (rec.case_ref_no) {
        setSelectedCase({
          case_ref_no: rec.case_ref_no,
          crime_number: rec.crime_number || '',
          crime_year: rec.crime_year || new Date().getFullYear(),
          police_station: rec.police_station_name || '',
          sections_of_law: rec.sections_of_law || '',
          complainant_name: rec.complainant_name || '',
          complaint_letter: rec.complaint_letter_text || ''
        });
      }

      // Strip any residual asterisks from raw transcript
      const cleanTranscript = (rec.raw_transcript_text || '').replace(/\*\*/g, '').replace(/\*/g, '');
      if (cleanTranscript) setTranscriptText(cleanTranscript);
      if (rec.letter_language) setPanchanamaLanguage(rec.letter_language);

      // Hydrate saved audio statement URL if available
      const savedAudio = rec.audio_path || rec.type_specific_data?.audio_url;
      if (savedAudio && !savedAudio.startsWith('blob:')) {
        const fullAudioUrl = savedAudio.startsWith('http')
          ? savedAudio
          : `${API_BASE_URL}${savedAudio.startsWith('/') ? '' : '/'}${savedAudio}`;
        setAudioUrl(fullAudioUrl);
      }

      const cleanPanchanamaText = (rec.panchanama_text || rec.scene_description || '').replace(/\*\*/g, '').replace(/\*/g, '');
      const cleanB1 = (rec.body_paragraph_1 || '').replace(/\*\*/g, '').replace(/\*/g, '');
      const cleanB2 = (rec.body_paragraph_2 || '').replace(/\*\*/g, '').replace(/\*/g, '');
      const cleanConc = (rec.concluding_paragraph || '').replace(/\*\*/g, '').replace(/\*/g, '');
      const compositePanchanamaText = cleanPanchanamaText || `${cleanB1}\n\n${cleanB2}\n\n${cleanConc}`.trim();

      const typeData = rec.type_specific_data || {};
      const boundariesData = typeData.boundaries || rec.boundaries_data || {};

      setDraftData(prev => ({
        ...prev,
        id: rec.id,
        panchanama_ref_no: rec.panchanama_ref_no,
        crime_number: rec.crime_number || prev.crime_number,
        crime_year: rec.crime_year || prev.crime_year,
        police_station_name: rec.police_station_name || prev.police_station_name,
        sections_of_law: rec.sections_of_law || prev.sections_of_law,
        inspection_date: rec.inspection_date || prev.inspection_date,
        start_time: rec.start_time || prev.start_time,
        end_time: rec.end_time || prev.end_time,
        complainant_info: rec.complainant_name || prev.complainant_info,
        complainant_name: rec.complainant_name || prev.complainant_name,
        io_name: rec.io_name || prev.io_name || resolveOfficerNameKn(user),
        io_designation: rec.io_designation || prev.io_designation || resolveOfficerDesigKn(user),
        panchanama_type: rec.panchanama_type || prev.panchanama_type,
        panchas: rec.panchas?.length ? rec.panchas : prev.panchas,
        body_paragraph_1: cleanB1 || prev.body_paragraph_1 || cleanPanchanamaText || '',
        body_paragraph_2: cleanB2 || prev.body_paragraph_2 || rec.spot_observation || '',
        concluding_paragraph: cleanConc || prev.concluding_paragraph || rec.concluding_statement || '',
        summary_narrative: cleanB1 || cleanPanchanamaText || prev.summary_narrative,
        spot_observation: cleanB2 || rec.spot_observation || prev.spot_observation,
        concluding_statement: cleanConc || rec.concluding_statement || prev.concluding_statement,
        panchanama_text: compositePanchanamaText || prev.panchanama_text,
        boundaries: Object.keys(boundariesData).length > 0 ? boundariesData : prev.boundaries,
        boundaries_data: boundariesData,
        vehicle_details: typeData.vehicle_details || null,
        seized_articles: typeData.seized_articles || [],
        digital_details: typeData.digital_details || null,
        release_details: typeData.release_details || null,
        type_specific_data: typeData,
        supporting_documents: rec.supporting_documents || rec.files || [],
        files: rec.supporting_documents || rec.files || [],
        companion_docs: rec.companion_docs || {}
      }));

      // Route to step: query param or explicit URL step takes priority, then rec.draft_step, fallback 1
      const urlStep = getStepFromUrl();
      const targetStep = urlStep || rec.draft_step || 1;
      setStep(targetStep);

      // Normalize URL if opened with query params or generic /panchanama
      const stepSlug = targetStep === 2 ? 'audio' : (targetStep === 3 ? 'transcription' : (targetStep === 4 ? 'draft' : (targetStep === 5 ? 'panch-docs' : (targetStep === 6 ? 'evidence' : (targetStep === 7 ? 'final' : 'new')))));
      if (!location.pathname.includes(rec.id)) {
        navigate(`/panchanama/${stepSlug}/${rec.id}`, { replace: true });
      }

      // Initialize fingerprint so loading existing record never triggers a duplicate save
      lastSavedPayloadHashRef.current = getPayloadFingerprint({
        ...rec,
        raw_transcript_text: cleanTranscript,
        body_paragraph_1: cleanB1 || cleanPanchanamaText,
        body_paragraph_2: cleanB2 || rec.spot_observation,
        concluding_paragraph: cleanConc || rec.concluding_statement,
        panchanama_text: cleanPanchanamaText,
        letter_language: rec.letter_language || 'kn'
      });
    } catch (err) {
      console.error('Failed to load panchanama:', err);
    } finally {
      setGlobalLoading(false);
    }
  };

  // ── BACKGROUND AUTO-SAVE TO POSTGRESQL (Exact ComplaintModule Pattern) ───────
  const lastSavedPayloadHashRef = useRef('');

  const getPayloadFingerprint = (data) => {
    return JSON.stringify({
      crime_number: data?.crime_number || '',
      crime_year: data?.crime_year,
      police_station_name: data?.police_station_name || '',
      sections_of_law: data?.sections_of_law || '',
      panchanama_type: data?.panchanama_type || 'spot_panchanama',
      inspection_date: data?.inspection_date || '',
      start_time: data?.start_time || '',
      end_time: data?.end_time || '',
      io_name: data?.io_name || '',
      io_designation: data?.io_designation || '',
      complainant_name: data?.complainant_name || '',
      complaint_letter_text: data?.complaint_letter_text || '',
      raw_transcript_text: data?.raw_transcript_text || '',
      body_paragraph_1: data?.body_paragraph_1 || '',
      body_paragraph_2: data?.body_paragraph_2 || '',
      concluding_paragraph: data?.concluding_paragraph || '',
      type_specific_data: data?.type_specific_data || {},
      panchas: (data?.panchas || []).map(p => ({
        full_name: (p?.full_name || '').trim(),
        age: p?.age,
        address: p?.address || '',
        mobile_number: p?.mobile_number || ''
      })),
      supporting_documents: (data?.supporting_documents || data?.files || []).map(f => ({ name: f?.name, size: f?.size, category: f?.category })),
      companion_docs: data?.companion_docs || {},
      draft_step: data?.draft_step || 1,
      letter_language: data?.letter_language || 'kn'
    });
  };

  const handleSaveDraft = useCallback(async (extraData = {}, isSilent = true) => {
    try {
      if (!isSilent) {
        setIsSavingDraft(true);
      }
      const token = localStorage.getItem('kavach_token');
      const targetId = draftRefLock.current || effectiveId || panchanamaId;

      // Clean all asterisks from transcript
      let currentTranscript = extraData?.rawTranscriptText !== undefined
        ? extraData.rawTranscriptText
        : transcriptText;
      if (typeof currentTranscript === 'string') {
        currentTranscript = currentTranscript.replace(/\*\*/g, '').replace(/\*/g, '');
      }

      const b1 = extraData?.body_paragraph_1 !== undefined ? extraData.body_paragraph_1 : draftData.body_paragraph_1;
      const b2 = extraData?.body_paragraph_2 !== undefined ? extraData.body_paragraph_2 : draftData.body_paragraph_2;
      const conc = extraData?.concluding_paragraph !== undefined ? extraData.concluding_paragraph : draftData.concluding_paragraph;

      // Sanitize panchas: filter out empty names, sanitize age to integer
      const rawPanchas = extraData?.panchas || draftData.panchas || [];
      const sanitizedPanchas = rawPanchas
        .filter(p => p && p.full_name && p.full_name.trim() !== '')
        .map((p, idx) => ({
          panch_order: p.panch_order || (idx + 1),
          full_name: p.full_name.trim(),
          father_name: p.father_name || '',
          age: (p.age !== '' && p.age !== null && !isNaN(Number(p.age))) ? Number(p.age) : 25,
          caste: p.caste || '',
          occupation: p.occupation || '',
          address: p.address || 'Belagavi',
          mobile_number: p.mobile_number || ''
        }));

      // Extract clean server audio path (ignoring ephemeral client blob: URLs)
      let cleanServerAudioPath = null;
      const rawAudioCandidate = extraData?.cleanedAudioPath || extraData?.audio_path || draftData.audio_path || audioUrl || draftData.type_specific_data?.audio_url || panchanamaRecord?.audio_path || panchanamaRecord?.type_specific_data?.audio_url;
      if (rawAudioCandidate && typeof rawAudioCandidate === 'string' && !rawAudioCandidate.startsWith('blob:')) {
        if (rawAudioCandidate.includes('/api/v1/panchanama/audio/')) {
          cleanServerAudioPath = rawAudioCandidate.substring(rawAudioCandidate.indexOf('/api/v1/panchanama/audio/'));
        } else if (rawAudioCandidate.includes('/storage/')) {
          cleanServerAudioPath = rawAudioCandidate.substring(rawAudioCandidate.indexOf('/storage/'));
        } else if (rawAudioCandidate.startsWith('http')) {
          cleanServerAudioPath = rawAudioCandidate;
        } else {
          cleanServerAudioPath = rawAudioCandidate;
        }
      }

      const rawTypeSpec = { ...(extraData?.type_specific_data || draftData.type_specific_data || {}) };
      if (rawTypeSpec.audio_url && String(rawTypeSpec.audio_url).startsWith('blob:')) {
        delete rawTypeSpec.audio_url;
      }

      const cleanTypeData = {
        ...rawTypeSpec,
        ...(extraData?.boundaries || draftData.boundaries ? { boundaries: extraData?.boundaries || draftData.boundaries } : {}),
        ...(extraData?.seized_articles || draftData.seized_articles || draftData.seizure_items ? { seized_articles: extraData?.seized_articles || draftData.seized_articles || draftData.seizure_items } : {}),
        ...(extraData?.vehicle_details || draftData.vehicle_details ? { vehicle_details: extraData?.vehicle_details || draftData.vehicle_details } : {}),
        ...(extraData?.digital_details || draftData.digital_details ? { digital_details: extraData?.digital_details || draftData.digital_details } : {}),
        ...(extraData?.release_details || draftData.release_details ? { release_details: extraData?.release_details || draftData.release_details } : {}),
        ...(cleanServerAudioPath ? { audio_url: cleanServerAudioPath } : {})
      };

      const existingRec = panchanamaRecord || {};
      const safeCrimeNumber = (extraData?.crime_number && String(extraData.crime_number).trim() && extraData.crime_number !== 'Draft')
        ? String(extraData.crime_number).trim()
        : (draftData.crime_number && draftData.crime_number !== 'Draft' ? draftData.crime_number : (selectedCase?.crime_number || existingRec.crime_number || 'Draft'));

      const safeSections = (extraData?.sections_of_law && String(extraData.sections_of_law).trim() && extraData.sections_of_law !== 'Under Investigation')
        ? String(extraData.sections_of_law).trim()
        : (draftData.sections_of_law && draftData.sections_of_law !== 'Under Investigation' ? draftData.sections_of_law : (selectedCase?.sections_of_law || existingRec.sections_of_law || 'Under Investigation'));

      const safeComplainant = (extraData?.complainant_name && String(extraData.complainant_name).trim())
        ? String(extraData.complainant_name).trim()
        : (draftData.complainant_name || draftData.complainant_info || selectedCase?.complainant_name || existingRec.complainant_name || undefined);

      const payload = {
        id: targetId || undefined,
        case_ref_no: extraData?.case_ref_no || selectedCase?.case_ref_no || draftData.case_ref_no || existingRec.case_ref_no || undefined,
        crime_number: safeCrimeNumber,
        crime_year: extraData?.crime_year || draftData.crime_year || selectedCase?.crime_year || existingRec.crime_year || new Date().getFullYear(),
        police_station_name: extraData?.police_station_name || draftData.police_station_name || selectedCase?.police_station || existingRec.police_station_name || user?.stationKn || user?.station || 'Police Station',
        sections_of_law: safeSections,
        panchanama_type: extraData?.panchanama_type || draftData.panchanama_type || selectedType || existingRec.panchanama_type || 'spot_panchanama',
        inspection_date: extraData?.inspection_date || draftData.inspection_date || existingRec.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
        start_time: extraData?.start_time || draftData.start_time || existingRec.start_time || '10:00 AM',
        end_time: extraData?.end_time || draftData.end_time || existingRec.end_time || undefined,
        io_name: extraData?.io_name || draftData.io_name || existingRec.io_name || resolveOfficerNameKn(user) || undefined,
        io_designation: extraData?.io_designation || draftData.io_designation || existingRec.io_designation || resolveOfficerDesigKn(user) || undefined,
        complainant_name: safeComplainant,
        complaint_letter_text: extraData?.complaint_letter_text || draftData.complaint_letter_text || selectedCase?.complaint_letter || existingRec.complaint_letter_text || undefined,
        raw_transcript_text: currentTranscript || existingRec.raw_transcript_text || null,
        body_paragraph_1: (b1 && String(b1).trim()) ? b1 : (existingRec.body_paragraph_1 || undefined),
        body_paragraph_2: (b2 && String(b2).trim()) ? b2 : (existingRec.body_paragraph_2 || undefined),
        concluding_paragraph: (conc && String(conc).trim()) ? conc : (existingRec.concluding_paragraph || undefined),
        type_specific_data: cleanTypeData,
        audio_path: cleanServerAudioPath || undefined,
        panchas: (sanitizedPanchas && sanitizedPanchas.length > 0) ? sanitizedPanchas : (existingRec.panchas || []),
        supporting_documents: extraData?.supporting_documents !== undefined ? extraData.supporting_documents : (draftData.supporting_documents || []),
        files: extraData?.supporting_documents !== undefined ? extraData.supporting_documents : (draftData.supporting_documents || []),
        companion_docs: extraData?.companion_docs !== undefined ? extraData.companion_docs : (draftData.companion_docs || {}),
        draft_step: extraData?.draftStep || extraData?.draft_step || step,
        letter_language: extraData?.letter_language || panchanamaLanguage || existingRec.letter_language || 'kn',
        status: extraData?.status || panchanamaRecord?.status || 'draft'
      };

      // Change Detection: If silent save and no data fields changed, skip network call completely
      const fingerprint = getPayloadFingerprint(payload);
      if (isSilent && lastSavedPayloadHashRef.current && fingerprint === lastSavedPayloadHashRef.current) {
        return panchanamaRecord || { id: targetId };
      }

      const res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/save-draft`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (res.data && res.data.id) {
        const savedId = res.data.id;
        localStorage.setItem('kavach_active_panchanama_id', savedId);
        draftRefLock.current = savedId;
        setPanchanamaId(savedId);
        lastSavedPayloadHashRef.current = fingerprint;

        // Silent sync update with audio persistence
        setDraftData(prev => {
          const preservedAudio = cleanServerAudioPath || prev.audio_path || (prev.type_specific_data && prev.type_specific_data.audio_url);
          return {
            ...prev,
            id: savedId,
            panchanama_ref_no: res.data.panchanama_ref_no || prev.panchanama_ref_no,
            ...(preservedAudio ? { audio_path: preservedAudio } : {}),
            type_specific_data: {
              ...(prev.type_specific_data || {}),
              ...(preservedAudio ? { audio_url: preservedAudio } : {})
            }
          };
        });

        // Update URL path seamlessly if not already containing ID
        const currentPath = location.pathname;
        if (savedId && !currentPath.includes(savedId)) {
          if (currentPath.includes('/panchanama/audio')) {
            navigate(`/panchanama/audio/${savedId}`, { replace: true });
          } else if (currentPath.includes('/panchanama/transcription')) {
            navigate(`/panchanama/transcription/${savedId}`, { replace: true });
          } else if (currentPath.includes('/panchanama/draft')) {
            navigate(`/panchanama/draft/${savedId}`, { replace: true });
          } else if (currentPath.includes('/panchanama/panch-docs') || currentPath.includes('/panchanama/notice')) {
            navigate(`/panchanama/panch-docs/${savedId}`, { replace: true });
          } else if (currentPath.includes('/panchanama/evidence')) {
            navigate(`/panchanama/evidence/${savedId}`, { replace: true });
          } else if (currentPath.includes('/panchanama/final')) {
            navigate(`/panchanama/final/${savedId}`, { replace: true });
          }
        }
        return res.data;
      }
    } catch (err) {
      console.warn('Panchanama background save-draft failed:', err);
      return null;
    } finally {
      if (!isSilent) {
        setIsSavingDraft(false);
      }
    }
  }, [panchanamaId, effectiveId, selectedCase, draftData, selectedType, transcriptText, step, panchanamaLanguage, panchanamaRecord, user, location.pathname, navigate, audioUrl]);

  // ── Step Navigation Handlers ───────────────────────────────────────────────
  const handleProceedFromStep1 = async () => {
    const draftRes = await handleSaveDraft({
      crime_number: selectedCase?.crime_number || draftData.crime_number,
      crime_year: selectedCase?.crime_year || draftData.crime_year,
      police_station_name: selectedCase?.police_station || draftData.police_station_name,
      sections_of_law: selectedCase?.sections_of_law || draftData.sections_of_law,
      complainant_name: selectedCase?.complainant_name || draftData.complainant_name,
      complaint_letter_text: selectedCase?.complaint_letter || draftData.complaint_letter_text,
      case_ref_no: selectedCase?.case_ref_no || draftData.case_ref_no,
      panchanama_type: selectedType,
      draftStep: 2
    }, true);

    const targetId = draftRes?.id || draftRefLock.current || panchanamaId || localStorage.getItem('kavach_active_panchanama_id');
    setStep(2);
    const targetUrl = targetId ? `/panchanama/audio/${targetId}` : '/panchanama/audio';
    navigate(targetUrl, { replace: true });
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
      setDraftData(prev => ({
        ...prev,
        audio_path: validServerAudio,
        audioUrl: fullAudioUrl,
        type_specific_data: {
          ...(prev.type_specific_data || {}),
          audio_url: validServerAudio
        }
      }));
    }

    // Auto-save transcription to PostgreSQL DB
    const draftRes = await handleSaveDraft({
      rawTranscriptText: cleanText,
      cleanedAudioPath: validServerAudio,
      audio_path: validServerAudio,
      draftStep: 3
    }, true);

    const targetId = draftRes?.id || draftRefLock.current || panchanamaId || localStorage.getItem('kavach_active_panchanama_id');
    setStep(3);
    const targetUrl = targetId ? `/panchanama/transcription/${targetId}` : '/panchanama/transcription';
    navigate(targetUrl, { replace: true });
  };

  // ── Tri-Input AI Panchanama Synthesis Handler ──────────────────────────────
  const handleGeneratePanchanama = async () => {
    setIsGenerating(true);
    setGlobalLoading(true);
    setGlobalLoadingMessage(
      language === 'kn'
        ? 'ಎಫ್.ಐ.ಆರ್. ವಿವರ, ದೂರು ಪತ್ರ ಹಾಗೂ ಲಿಪ್ಯಂತರವನ್ನು ಆಧರಿಸಿ ಅಧಿಕೃತ ಪಂಚನಾಮೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...'
        : 'Synthesizing authentic 2-page legal Panchanama record...'
    );

    const cleanTranscript = (transcriptText || '').replace(/\*\*/g, '').replace(/\*/g, '');

    try {
      const token = localStorage.getItem('kavach_token');
      const payload = {
        fir_metadata: {
          crime_number: draftData.crime_number || selectedCase?.crime_number || '',
          crime_year: draftData.crime_year || selectedCase?.crime_year || new Date().getFullYear(),
          police_station: draftData.police_station_name || selectedCase?.police_station || user?.stationKn || user?.station || '',
          district: draftData.district || selectedCase?.district || '',
          sections_of_law: draftData.sections_of_law || selectedCase?.sections_of_law || '',
          place_of_occurrence: draftData.place_of_occurrence || selectedCase?.place_of_occurrence || '',
          distance_direction_from_ps: draftData.distance_direction_from_ps || selectedCase?.distance_direction_from_ps || '',
          village_area: draftData.village_area || selectedCase?.village_area || '',
          beat_name: draftData.beat_name || selectedCase?.beat_name || '',
          occurrence_from_date: draftData.occurrence_from_date || selectedCase?.occurrence_from_date || '',
          occurrence_from_time: draftData.occurrence_from_time || selectedCase?.occurrence_from_time || '',
          occurrence_to_date: draftData.occurrence_to_date || selectedCase?.occurrence_to_date || '',
          occurrence_to_time: draftData.occurrence_to_time || selectedCase?.occurrence_to_time || '',
          complainant_name: draftData.complainant_name || selectedCase?.complainant_name || '',
          father_husband_name: draftData.father_husband_name || selectedCase?.father_husband_name || '',
          complainant_age: draftData.complainant_age || selectedCase?.complainant_age || '',
          complainant_occupation: draftData.complainant_occupation || selectedCase?.complainant_occupation || '',
          complainant_address: draftData.complainant_address || selectedCase?.complainant_address || '',
          complainant_phone: draftData.complainant_phone || selectedCase?.complainant_phone || '',
          property_stolen_details: draftData.property_stolen_details || selectedCase?.property_stolen_details || '',
          property_total_value: draftData.property_total_value || selectedCase?.property_total_value || '',
          accused_details: draftData.accused_details || selectedCase?.accused_details || [],
          victim_details: draftData.victim_details || selectedCase?.victim_details || [],
          fir_contents: draftData.fir_contents || selectedCase?.fir_contents || '',
          delay_reason: draftData.delay_reason || selectedCase?.delay_reason || '',
          inquest_ud_case_no: draftData.inquest_ud_case_no || selectedCase?.inquest_ud_case_no || ''
        },
        complaint_letter: selectedCase?.complaint_letter || draftData.complaint_letter_text || selectedCase?.formal_complaint_letter || '',
        transcript_text: cleanTranscript,
        panchanama_type: selectedType,
        language: panchanamaLanguage,
        officer_details: {
          name: user?.name || user?.full_name || 'NIRANJAN',
          designation: user?.designation || user?.role || 'Sub-Inspector',
          station: user?.station || user?.stationKn || '',
          kgid: user?.kgid || user?.kgidNumber || user?.badge_number || ''
        }
      };

      const res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/generate-draft`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (res.data && res.data.draft) {
        const aiDraft = res.data.draft;
        const cleanB1 = (aiDraft.body_paragraph_1 || aiDraft.summary_narrative || '').replace(/\*\*/g, '').replace(/\*/g, '');
        const cleanB2 = (aiDraft.body_paragraph_2 || aiDraft.spot_observation || '').replace(/\*\*/g, '').replace(/\*/g, '');
        const cleanConc = (aiDraft.concluding_paragraph || aiDraft.concluding_statement || '').replace(/\*\*/g, '').replace(/\*/g, '');
        const compositeText = (aiDraft.panchanama_text || `${cleanB1}\n\n${cleanB2}\n\n${cleanConc}`).replace(/\*\*/g, '').replace(/\*/g, '').trim();

        const resolvedAiIoName = aiDraft.io_name || draftData.io_name || resolveOfficerNameKn(user);
        const resolvedAiIoDesig = aiDraft.io_designation || draftData.io_designation || resolveOfficerDesigKn(user);

        const aiType = aiDraft.panchanama_type || selectedType || 'spot_panchanama';
        const existingAudioUrl = draftData.audio_path || audioUrl || (draftData.type_specific_data && draftData.type_specific_data.audio_url) || null;
        const typeSpecificPayload = {
          boundaries: aiDraft.boundaries || draftData.boundaries || null,
          vehicle_details: aiDraft.vehicle_details || null,
          seized_articles: aiDraft.seized_articles || null,
          digital_details: aiDraft.digital_details || null,
          release_details: aiDraft.release_details || null,
          pf_number: aiDraft.pf_number || '',
          seizure_location: aiDraft.seizure_location || '',
          produced_by: aiDraft.produced_by || '',
          search_location: aiDraft.search_location || '',
          court_name: aiDraft.court_name || '',
          court_order_no: aiDraft.court_order_no || '',
          court_order_date: aiDraft.court_order_date || '',
          mutual_search_clause: aiDraft.mutual_search_clause || '',
          isolation_seal_clause: aiDraft.isolation_seal_clause || '',
          handover_clause: aiDraft.handover_clause || '',
          ...(existingAudioUrl ? { audio_url: existingAudioUrl } : {})
        };

        setDraftData(prev => ({
          ...prev,
          panchanama_type: aiType,
          crime_number: aiDraft.crime_number || prev.crime_number,
          crime_year: aiDraft.crime_year || prev.crime_year,
          police_station_name: aiDraft.police_station_name || prev.police_station_name,
          sections_of_law: aiDraft.sections_of_law || prev.sections_of_law,
          inspection_date: aiDraft.inspection_date || prev.inspection_date,
          start_time: aiDraft.start_time || prev.start_time,
          end_time: aiDraft.end_time || prev.end_time,
          io_name: resolvedAiIoName,
          io_designation: resolvedAiIoDesig,
          complainant_info: aiDraft.complainant_info || prev.complainant_info,
          panchas: aiDraft.panchas?.length ? aiDraft.panchas : prev.panchas,
          body_paragraph_1: cleanB1,
          body_paragraph_2: cleanB2,
          concluding_paragraph: cleanConc,
          summary_narrative: cleanB1,
          spot_observation: cleanB2,
          concluding_statement: cleanConc,
          panchanama_text: compositeText,
          boundaries: aiDraft.boundaries || prev.boundaries,
          // Specialized VTU type fields
          vehicle_details: aiDraft.vehicle_details || prev.vehicle_details,
          seized_articles: aiDraft.seized_articles || prev.seized_articles,
          digital_details: aiDraft.digital_details || prev.digital_details,
          release_details: aiDraft.release_details || prev.release_details,
          type_specific_data: typeSpecificPayload,
          companion_docs: aiDraft.companion_docs || prev.companion_docs
        }));

        const draftRes = await handleSaveDraft({
          panchanama_type: aiType,
          crime_number: aiDraft.crime_number || draftData.crime_number,
          crime_year: aiDraft.crime_year || draftData.crime_year,
          police_station_name: aiDraft.police_station_name || draftData.police_station_name,
          sections_of_law: aiDraft.sections_of_law || draftData.sections_of_law,
          inspection_date: aiDraft.inspection_date || draftData.inspection_date,
          start_time: aiDraft.start_time || draftData.start_time,
          end_time: aiDraft.end_time || draftData.end_time,
          io_name: resolvedAiIoName,
          io_designation: resolvedAiIoDesig,
          complainant_name: aiDraft.complainant_info || draftData.complainant_name,
          panchas: aiDraft.panchas?.length ? aiDraft.panchas : draftData.panchas,
          body_paragraph_1: cleanB1,
          body_paragraph_2: cleanB2,
          concluding_paragraph: cleanConc,
          panchanama_text: compositeText,
          boundaries: aiDraft.boundaries || draftData.boundaries,
          boundaries_data: aiDraft.boundaries || draftData.boundaries,
          type_specific_data: typeSpecificPayload,
          companion_docs: aiDraft.companion_docs || draftData.companion_docs,
          cleanedAudioPath: existingAudioUrl || undefined,
          audio_path: existingAudioUrl || undefined,
          draftStep: 4
        }, true);

        const targetId = draftRes?.id || draftRefLock.current || panchanamaId || localStorage.getItem('kavach_active_panchanama_id');
        setStep(4);
        const targetUrl = targetId ? `/panchanama/draft/${targetId}` : '/panchanama/draft';
        navigate(targetUrl, { replace: true });
      }
    } catch (err) {
      console.error('Generation failed:', err);
      const targetId = draftRefLock.current || panchanamaId || localStorage.getItem('kavach_active_panchanama_id');
      setStep(4);
      const targetUrl = targetId ? `/panchanama/draft/${targetId}` : '/panchanama/draft';
      navigate(targetUrl, { replace: true });
    } finally {
      setIsGenerating(false);
      setGlobalLoading(false);
    }
  };

  const handleNextFromStep4 = async () => {
    const draftRes = await handleSaveDraft({
      draftStep: 5
    }, true);
    const targetId = draftRes?.id || draftRefLock.current || panchanamaId || localStorage.getItem('kavach_active_panchanama_id');
    setStep(5);
    const targetUrl = targetId ? `/panchanama/panch-docs/${targetId}` : '/panchanama/panch-docs';
    navigate(targetUrl, { replace: true });
  };

  const handleNextFromStep5 = async () => {
    const draftRes = await handleSaveDraft({
      draftStep: 6
    }, true);
    const targetId = draftRes?.id || draftRefLock.current || panchanamaId || localStorage.getItem('kavach_active_panchanama_id');
    setStep(6);
    const targetUrl = targetId ? `/panchanama/evidence/${targetId}` : '/panchanama/evidence';
    navigate(targetUrl, { replace: true });
  };

  const handleNextFromStep6 = async (finalizeData = null) => {
    if (finalizeData) {
      setPanchanamaRecord(prev => ({
        ...prev,
        ...finalizeData,
        status: 'finalized',
        panchanama_ref_no: finalizeData.panchanama_ref_no || prev?.panchanama_ref_no
      }));
      setDraftData(prev => ({
        ...prev,
        ...finalizeData,
        status: 'finalized',
        panchanama_ref_no: finalizeData.panchanama_ref_no || prev?.panchanama_ref_no
      }));
    } else {
      await handleSaveDraft({
        draftStep: 7
      }, true);
    }
    const targetId = finalizeData?.id || draftRefLock.current || panchanamaId || localStorage.getItem('kavach_active_panchanama_id');
    setStep(7);
    const targetUrl = targetId ? `/panchanama/final/${targetId}` : '/panchanama/final';
    navigate(targetUrl, { replace: true });
  };

  const handleStepClick = (targetNum) => {
    // Once finally registered, previous steps cannot be edited
    if (panchanamaRecord?.status === 'finalized' || draftData?.status === 'finalized') {
      return;
    }
    const maxAllowed = Math.max(step, panchanamaRecord?.draft_step || 1);
    if (targetNum <= maxAllowed) {
      setStep(targetNum);
      const stepSlug = targetNum === 2 ? 'audio' : (targetNum === 3 ? 'transcription' : (targetNum === 4 ? 'draft' : (targetNum === 5 ? 'panch-docs' : (targetNum === 6 ? 'evidence' : (targetNum === 7 ? 'final' : 'new')))));
      const targetId = panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id');
      const targetUrl = targetId ? `/panchanama/${stepSlug}/${targetId}` : `/panchanama/${stepSlug}`;
      navigate(targetUrl, { replace: true });
    }
  };

  return (
    <div style={{ width: '100%' }}>
      
      {/* ── Global Workstation Loading Screen ─────────────────────────────── */}
      {globalLoading && (
        <PoliceWorkstationLoading mode="panchanama" message={globalLoadingMessage} subMessage="" />
      )}

      {/* ── Module Title Header (Strictly from ComplaintModule) ──────────── */}
      <div className="ksp-page-header-row no-print">
        <Shield size={24} style={{ color: 'var(--color-navy)', flexShrink: 0, marginTop: '3px' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: '20px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '2px', wordBreak: 'break-word' }}>
            {language === 'kn' ? 'ಸ್ಥಳ ಪಂಚನಾಮೆ ಮತ್ತು ಮಹಜರ್ ಕಾರ್ಯಕ್ಷೇತ್ರ' : 'Panchanama & Spot Inspection Workstation'}
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', margin: 0 }}>
            {language === 'kn'
              ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಅಧಿಕೃತ ಸ್ಥಳ ಪರಿಶೀಲನೆ, ಚಕ್‌ಬಂದಿ ಹಾಗೂ ಜಪ್ತಿ ಪಂಚನಾಮೆ ಸಿದ್ಧಪಡಿಸುವ ಶಾಸನಬದ್ಧ ಕಾರ್ಯವ್ಯವಸ್ಥೆ.'
              : 'Official Karnataka Police pipeline to record spot observations, draft authentic panchanamas, and finalize statutory mahazars.'}
          </p>
        </div>
      </div>

      {/* ── Steps Indicator (Strictly from ComplaintModule .step-tracker) ─── */}
      <div className="step-tracker no-print">
        <div className="step-tracker-line"></div>
        {[
          { num: 1, labelKn: 'ಪ್ರಕರಣ & ವಿಧ', labelEn: 'Case & Type' },
          { num: 2, labelKn: 'ಆಡಿಯೋ ಹೇಳಿಕೆ', labelEn: 'Audio Statement' },
          { num: 3, labelKn: 'ಲಿಪ್ಯಂತರ ಪರಿಶೀಲನೆ', labelEn: 'Transcript Review' },
          { num: 4, labelKn: 'ಪಂಚನಾಮೆ ಕರಡು', labelEn: 'Panchanama Draft' },
          { num: 5, labelKn: 'ಪಂಚರ ನೋಟಿಸ್', labelEn: 'Panch Notices' },
          { num: 6, labelKn: 'ಘಟನಾ ಸಾಕ್ಷ್ಯ', labelEn: 'Scene Evidence' },
          { num: 7, labelKn: 'ಅಂತಿಮ ನೋಂದಣಿ', labelEn: 'Finalize & Print' }
        ].map(s => {
          const isFinalized = panchanamaRecord?.status === 'finalized' || draftData?.status === 'finalized';
          const isActive = step === s.num;
          const isDone = isFinalized ? true : step > s.num;
          const isNavigable = !isFinalized && s.num <= Math.max(step, panchanamaRecord?.draft_step || 1);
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

      {/* Global Police Workstation Processing Overlay */}
      {globalLoading && (
        <PoliceWorkstationLoading 
          mode="draft" 
          message={globalLoadingMessage || (language === 'kn' ? 'ಪಂಚನಾಮೆ ಕರಡನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading Panchanama record...')} 
        />
      )}

      {/* ── Active Step View ──────────────────────────────────────────────── */}
      {!globalLoading && step === 1 && (
        <Step1_CaseAndTypeSelector
          selectedCase={selectedCase}
          setSelectedCase={setSelectedCase}
          selectedType={selectedType}
          setSelectedType={setSelectedType}
          formData={draftData}
          setFormData={setDraftData}
          onProceed={handleProceedFromStep1}
        />
      )}

      {!globalLoading && step === 2 && (
        <Step2_AudioCapture
          audioFile={audioFile}
          setAudioFile={setAudioFile}
          audioUrl={audioUrl}
          setAudioUrl={setAudioUrl}
          onBack={() => {
            setStep(1);
            const activeId = panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id');
            navigate(activeId ? `/panchanama/new/${activeId}` : '/panchanama');
          }}
          onTranscribeComplete={handleTranscribeComplete}
          setGlobalLoading={setGlobalLoading}
          setGlobalLoadingMessage={setGlobalLoadingMessage}
        />
      )}

      {!globalLoading && step === 3 && (
        <Step3_TranscriptEditor
          transcriptText={transcriptText}
          setTranscriptText={setTranscriptText}
          audioUrl={audioUrl}
          audioFileName={(draftData?.audio_path ? draftData.audio_path.split('/').pop().split('?')[0] : '') || (audioFile?.name ? audioFile.name.replace(/\.[^/.]+$/, '.mp3') : 'panchanama_statement.mp3')}
          onBack={() => {
            setStep(2);
            const activeId = panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id');
            navigate(activeId ? `/panchanama/audio/${activeId}` : '/panchanama/audio');
          }}
          onGeneratePanchanama={handleGeneratePanchanama}
          isGenerating={isGenerating}
          panchanamaLanguage={panchanamaLanguage}
          setPanchanamaLanguage={setPanchanamaLanguage}
          isSavingDraft={isSavingDraft}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {!globalLoading && step === 4 && (
        <Step4_PanchanamaDraftEditor
          draftData={draftData}
          setDraftData={setDraftData}
          onBack={() => {
            setStep(3);
            const activeId = panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id');
            navigate(activeId ? `/panchanama/transcription/${activeId}` : '/panchanama/transcription');
          }}
          onNext={handleNextFromStep4}
          isApproved={isApproved}
          setIsApproved={setIsApproved}
          isSavingDraft={isSavingDraft}
          panchanamaLanguage={panchanamaLanguage}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {!globalLoading && step === 5 && (
        <Step5_EvidenceAndPanchDocs
          panchanamaId={panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id')}
          panchanamaRecord={panchanamaRecord}
          draftData={draftData}
          setDraftData={setDraftData}
          onBack={() => {
            setStep(4);
            const activeId = panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id');
            navigate(activeId ? `/panchanama/draft/${activeId}` : '/panchanama/draft');
          }}
          onNext={handleNextFromStep5}
          onSaveDraft={handleSaveDraft}
          isSavingDraft={isSavingDraft}
        />
      )}

      {!globalLoading && step === 6 && (
        <Step6_CrimeSceneEvidence
          panchanamaId={panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id')}
          panchanamaRecord={panchanamaRecord}
          draftData={draftData}
          setDraftData={setDraftData}
          onBack={() => {
            setStep(5);
            const activeId = panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id');
            navigate(activeId ? `/panchanama/panch-docs/${activeId}` : '/panchanama/panch-docs');
          }}
          onNext={handleNextFromStep6}
          onSaveDraft={handleSaveDraft}
          isSavingDraft={isSavingDraft}
        />
      )}

      {!globalLoading && step === 7 && (
        <Step7_FinalizeAndPrintView
          panchanamaId={panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id')}
          panchanamaRecord={panchanamaRecord}
          draftData={draftData}
          onBack={() => {
            setStep(6);
            const activeId = panchanamaId || effectiveId || localStorage.getItem('kavach_active_panchanama_id');
            navigate(activeId ? `/panchanama/evidence/${activeId}` : '/panchanama/evidence');
          }}
          onFinalizeSuccess={(rec) => {
            setPanchanamaRecord(prev => ({ ...prev, ...rec, status: 'finalized' }));
          }}
        />
      )}

    </div>
  );
};
export default PanchanamaModule;
