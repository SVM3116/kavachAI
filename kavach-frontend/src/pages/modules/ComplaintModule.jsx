import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import AudioCapture from '../../components/complaint/AudioCapture';
import ComplaintLetterDraft from '../../components/complaint/ComplaintLetterDraft';
import RegistrationForm from '../../components/complaint/RegistrationForm';
import RegistrationDraftView from '../../components/complaint/RegistrationDraftView';
import StickyAudioPlayer from '../../components/complaint/StickyAudioPlayer';
import { Shield, Save, CheckCircle } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useComplaints } from '../../context/ComplaintContext';
import { PoliceWorkstationLoading } from '../../components/common/PoliceWorkstationLoading';


export const ComplaintModule = () => {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { draftId, caseRefNo } = useParams();

  const [step, setStep] = useState(1); // 1, 2, 3, or 4 (Draft View)

  // Step 1: Audio and STT States
  const [selectedFile, setSelectedFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [playbackReady, setPlaybackReady] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [transcriptionModel, setTranscriptionModel] = useState("gemini-3.5-flash");
  const [transcriptionApproach, setTranscriptionApproach] = useState("direct");
  const [letterModel, setLetterModel] = useState("gemini-2.5-flash");
  const [extractionModel, setExtractionModel] = useState("gemini-2.5-flash");
  const [transcriptText, setTranscriptText] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState('');
  const [showTranscriptView, setShowTranscriptView] = useState(false);
  const [transcriptionLanguage, setTranscriptionLanguage] = useState('kn'); // 'kn', 'hi', 'en'
  // Initialise from localStorage so page-refresh shows correct labels immediately (before async DB fetch)
  const [letterLanguage, setLetterLanguage] = useState(
    () => localStorage.getItem('kavach_letter_language') || 'kn'
  );                // 'kn', 'hi', 'en'

  // Step 2: Letter Generation States
  const [letterText, setLetterText] = useState('');
  const [letterError, setLetterError] = useState('');

  // Step 3: Registration Form and Fields States
  const [extractedData, setExtractedData] = useState(null);
  const [regFormDetails, setRegFormDetails] = useState(null);
  const [factList, setFactList] = useState('');

  // Persist letterLanguage to localStorage so it survives page refresh
  useEffect(() => {
    if (letterLanguage && ['kn', 'en', 'hi'].includes(letterLanguage)) {
      localStorage.setItem('kavach_letter_language', letterLanguage);
    }
  }, [letterLanguage]);

  const { cases, addCase, saveDraft, getCaseByRef } = useComplaints();

  const [currentDraftRef, setCurrentDraftRef] = useState(null);
  const [registeredCase, setRegisteredCase] = useState(null);
  const draftRefLock = React.useRef(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Global Pipeline orchestration states
  const [loading, setLoading] = useState(false);
  const [loadingMode, setLoadingMode] = useState('letter'); // 'audio', 'transcription', 'letter', 'extraction', 'register'
  const [loadingMessage, setLoadingMessage] = useState('');
  const [warningMessage, setWarningMessage] = useState('');

  // Sticky Audio Player state — persists from transcription until registration complete
  const [stickyAudioUrl, setStickyAudioUrl] = useState(null);
  const [stickyAudioFileName, setStickyAudioFileName] = useState('');

  // Extract draft reference ID directly from URL pathname or query search params
  const pathParts = location.pathname.split('/');
  const urlRefId = (pathParts.length >= 4 && pathParts[3]) ? pathParts[3] : null;
  const searchParams = new URLSearchParams(location.search);
  const resumeDraftParam = searchParams.get('resumeDraft');

  const activeRef = urlRefId ? decodeURIComponent(urlRefId) : (resumeDraftParam || draftId || caseRefNo || currentDraftRef);

  // Hydrate state from URL route path and database draft lookup
  useEffect(() => {
    const path = location.pathname;
    
    // Handle query parameter resumeDraft fallback
    if (resumeDraftParam) {
      const decodedResume = decodeURIComponent(resumeDraftParam);
      getCaseByRef(decodedResume).then(c => {
        if (c) {
          const stepToUse = c.draftStep || c.draft_step || 1;
          const encodedRef = encodeURIComponent(decodedResume);
          if (stepToUse === 2) {
            navigate(`/complaints/letter/${encodedRef}`, { replace: true });
          } else if (stepToUse === 3 || stepToUse === 4) {
            navigate(`/complaints/form/${encodedRef}`, { replace: true });
          } else {
            navigate(`/complaints/transcription/${encodedRef}`, { replace: true });
          }
        } else {
          navigate('/complaints/new', { replace: true });
        }
      });
      return;
    }

    if (path.includes('/complaints/letter')) {
      setStep(2);
    } else if (path.includes('/complaints/form')) {
      setStep(3);
    } else if (path.includes('/complaints/verify')) {
      const targetRef = activeRef || currentDraftRef || 'draft';
      navigate(`/complaints/form/${encodeURIComponent(targetRef)}`, { replace: true });
    } else if (path.includes('/complaints/success')) {
      setStep(4);
    } else if (path.includes('/complaints/transcription')) {
      setStep(1);
      setShowTranscriptView(true);
    } else if (path === '/complaints' || path === '/complaints/') {
      navigate('/complaints/new', { replace: true });
    }

    if (activeRef) {
      const decodedRef = decodeURIComponent(activeRef);
      getCaseByRef(decodedRef).then(c => {
        if (c) {
          const loadedRef = c.caseRefNo || c.complaintReferenceNumber || decodedRef;
          setCurrentDraftRef(loadedRef);
          if (c.rawTranscriptText) {
            setTranscriptText(prev => prev || c.rawTranscriptText);
            if (path.includes('/complaints/transcription')) {
              setShowTranscriptView(true);
            }
          }
          if (c.formalComplaintLetter) {
            setLetterText(prev => prev || c.formalComplaintLetter);
          }
          
          const loadedLang = c.letterLanguage || c.letter_language;
          if (loadedLang && ['kn', 'en', 'hi'].includes(loadedLang)) {
            setLetterLanguage(loadedLang);
          } else {
            setLetterLanguage('kn');
          }

          if (c.cleanedAudioPath) {
            setAudioUrl(c.cleanedAudioPath);
            setStickyAudioUrl(c.cleanedAudioPath);
            setPlaybackReady(true);
          }
          
          setExtractedData(prev => ({
            ...c,
            ...prev,
            letterLanguage: prev?.letterLanguage || prev?.letter_language || loadedLang || 'kn',
            letter_language: prev?.letter_language || prev?.letterLanguage || loadedLang || 'kn'
          }));
          setRegFormDetails(prev => ({ ...c, ...prev }));
        }
      });
    }
  }, [location.pathname, location.search, activeRef]);

  const handleSaveDraft = async (extraData = {}, isSilent = false) => {
    try {
      if (!isSilent) {
        setLoading(true);
        setLoadingMode('register');
        setLoadingMessage(language === 'kn' ? 'ಕರಡು ಉಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving draft complaint to database...');
      }
      
      let relativeAudioPath = null;
      if (audioUrl && typeof audioUrl === 'string' && !audioUrl.startsWith('blob:')) {
        if (audioUrl.includes('/api/v1/complaint/audio/')) {
          relativeAudioPath = audioUrl.substring(audioUrl.indexOf('/api/v1/complaint/audio/'));
        } else if (audioUrl.includes('/storage/')) {
          relativeAudioPath = audioUrl.substring(audioUrl.indexOf('/storage/'));
        } else if (audioUrl.includes('/uploads/')) {
          relativeAudioPath = audioUrl.substring(audioUrl.indexOf('/uploads/'));
        }
      }
      if (!relativeAudioPath && extraData?.cleanedAudioPath && !extraData.cleanedAudioPath.startsWith('blob:')) {
        relativeAudioPath = extraData.cleanedAudioPath;
      }

      if (extraData && extraData.rawTranscriptText) {
        setTranscriptText(extraData.rawTranscriptText);
      }
      if (extraData && extraData.formalComplaintLetter) {
        setLetterText(extraData.formalComplaintLetter);
      }

      const targetRef = draftRefLock.current || activeRef || currentDraftRef;

      const draftPayload = {
        caseRefNo: targetRef,
        complaintReferenceNumber: targetRef,
        draftStep: extraData?.draftStep || step,
        cleanedAudioPath: relativeAudioPath,
        rawTranscriptText: extraData?.rawTranscriptText || transcriptText || null,
        formalComplaintLetter: extraData?.formalComplaintLetter || letterText || null,
        letterLanguage: extraData?.letterLanguage || extraData?.letter_language || letterLanguage || 'kn',
        letter_language: extraData?.letter_language || extraData?.letterLanguage || letterLanguage || 'kn',
        complainantName: extraData?.complainantName || regFormDetails?.complainantName || extractedData?.complainantName || null,
        fatherHusbandName: extraData?.fatherHusbandName || regFormDetails?.fatherHusbandName || extractedData?.fatherHusbandName || null,
        complainantAge: extraData?.complainantAge || regFormDetails?.complainantAge || extractedData?.complainantAge || null,
        complainantSex: extraData?.complainantSex || regFormDetails?.complainantSex || extractedData?.complainantSex || null,
        complainantOccupation: extraData?.complainantOccupation || regFormDetails?.complainantOccupation || extractedData?.complainantOccupation || null,
        complainantReligion: extraData?.complainantReligion || regFormDetails?.complainantReligion || extractedData?.complainantReligion || null,
        complainantCaste: extraData?.complainantCaste || regFormDetails?.complainantCaste || extractedData?.complainantCaste || null,
        complainantPhone: extraData?.complainantPhone || regFormDetails?.complainantPhone || extractedData?.complainantPhone || null,
        complainantAddress: extraData?.complainantAddress || regFormDetails?.complainantAddress || extractedData?.complainantAddress || null,
        actAndSection: extraData?.actAndSection || regFormDetails?.actAndSection || extractedData?.actAndSection || null,
        occurrenceFromDate: extraData?.occurrenceFromDate || regFormDetails?.occurrenceFromDate || extractedData?.occurrenceFromDate || null,
        occurrenceFromTime: extraData?.occurrenceFromTime || regFormDetails?.occurrenceFromTime || extractedData?.occurrenceFromTime || null,
        placeOfOccurrence: extraData?.placeOfOccurrence || regFormDetails?.placeOfOccurrence || extractedData?.placeOfOccurrence || null,
        accusedDetails: extraData?.accusedDetails || regFormDetails?.accusedDetails || extractedData?.accusedDetails || null,
        victimDetails: extraData?.victimDetails || regFormDetails?.victimDetails || extractedData?.victimDetails || null,
        firContents: extraData?.firContents || regFormDetails?.firContents || extractedData?.firContents || null,
        files: extraData?.files || regFormDetails?.files || regFormDetails?.supporting_documents || extractedData?.supporting_documents || null
      };

      const result = await saveDraft(draftPayload);
      if (result && (result.case || result.caseRefNo)) {
        const savedRef = result.case?.caseRefNo || result.caseRefNo || targetRef;
        draftRefLock.current = savedRef;
        setCurrentDraftRef(savedRef);
        
        // Update URL if savedRef created a new draft ID initially
        const currentPath = location.pathname;
        if (savedRef && !currentPath.includes(encodeURIComponent(savedRef))) {
          if (currentPath.includes('/complaints/transcription')) {
            navigate(`/complaints/transcription/${encodeURIComponent(savedRef)}`, { replace: true });
          } else if (currentPath.includes('/complaints/letter')) {
            navigate(`/complaints/letter/${encodeURIComponent(savedRef)}`, { replace: true });
          } else if (currentPath.includes('/complaints/form')) {
            navigate(`/complaints/form/${encodeURIComponent(savedRef)}`, { replace: true });
          }
        }

        if (!isSilent) {
          setSaveSuccessMsg(
            language === 'kn'
              ? `ಕರಡು ಉಳಿಸಲಾಗಿದೆ (${savedRef})`
              : `Draft saved (${savedRef})`
          );
          setTimeout(() => setSaveSuccessMsg(''), 4000);
        }
        return result.case || { caseRefNo: savedRef };
      }
    } catch (err) {
      console.error("Save draft failed:", err);
      if (!isSilent) {
        alert(language === 'kn' ? 'ಕರಡು ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save draft complaint.');
      }
    } finally {
      if (!isSilent) {
        setLoading(false);
      }
    }
  };



  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const resumeRef = params.get('resumeDraft');
    if (resumeRef && cases && cases.length > 0) {
      const draft = cases.find(c => c.caseRefNo === resumeRef);
      if (draft) {
        setCurrentDraftRef(draft.caseRefNo);

        // 1. Hydrate Audio State
        if (draft.cleanedAudioPath) {
          setAudioUrl(`${API_BASE_URL}${draft.cleanedAudioPath}`);
          setPlaybackReady(true);
        }

        // 2. Hydrate Transcript State
        if (draft.rawTranscriptText) {
          setTranscriptText(draft.rawTranscriptText);
          setShowTranscriptView(true);
        }

        // 3. Hydrate Letter State
        if (draft.formalComplaintLetter) {
          setLetterText(draft.formalComplaintLetter);
          setExtractedData(prev => ({
            ...(prev || {}),
            complaintLetter: draft.formalComplaintLetter
          }));
        }

        // 4. Hydrate Form & Extracted Fields State
        const formObj = {
          complainantName: draft.complainantName || '',
          fatherHusbandName: draft.fatherHusbandName || '',
          complainantAge: draft.complainantAge || '',
          complainantSex: draft.complainantSex || '',
          complainantOccupation: draft.complainantOccupation || '',
          complainantReligion: draft.complainantReligion || '',
          complainantCaste: draft.complainantCaste || '',
          complainantPhone: draft.complainantPhone || '',
          complainantAddress: draft.complainantAddress || '',
          actAndSection: draft.actAndSection || '',
          occurrenceFromDate: draft.occurrenceFromDate || '',
          occurrenceFromTime: draft.occurrenceFromTime || '',
          placeOfOccurrence: draft.placeOfOccurrence || '',
          firContents: draft.firContents || ''
        };

        if (draft.complainantName || draft.placeOfOccurrence || draft.actAndSection) {
          setRegFormDetails(formObj);
          setExtractedData(prev => ({ ...(prev || {}), ...formObj }));
        }

        // 5. Jump directly to exact saved step (Step 1, 2, or 3)
        if (draft.draftStep) {
          setStep(draft.draftStep);
        }
      }
    }
  }, [cases]);


  const handleReset = () => {
    // Reset all parameters
    setSelectedFile(null);
    setAudioUrl(null);
    setPlaybackReady(false);
    setRecordTime(0);
    setTranscriptionModel("gemini-3.5-flash");
    setTranscriptionApproach("direct");
    setLetterModel("gemini-2.5-flash");
    setExtractionModel("gemini-2.5-flash");

    setTranscriptText('');
    setDetectedLanguage('');
    setShowTranscriptView(false);
    setLetterText('');
    setLetterError('');
    setExtractedData(null);
    setRegFormDetails(null);
    setFactList('');
    setWarningMessage('');
    setStickyAudioUrl(null);
    setStickyAudioFileName('');
    setCurrentDraftRef(null);
    draftRefLock.current = null;
    setStep(1);
    navigate('/complaints/new');
  };

  const handleAudioPreviewReady = (url, name) => {
    setStickyAudioUrl(url);
    if (name) setStickyAudioFileName(name);
  };

  const handleSTTSuccess = async (cleanedText, detLang, cleanedPath) => {
    setTranscriptText(cleanedText);
    setDetectedLanguage(detLang);
    setShowTranscriptView(true);
    setStep(1);

    const draftRes = await handleSaveDraft({
      rawTranscriptText: cleanedText,
      cleanedAudioPath: cleanedPath,
      draftStep: 1
    });

    const targetRef = draftRes?.caseRefNo || currentDraftRef || 'DRAFT_' + Date.now();
    setCurrentDraftRef(targetRef);
    navigate(`/complaints/transcription/${encodeURIComponent(targetRef)}`);
  };

  const handleTranscriptionComplete = async (finalTranscript, detLang, letterLang) => {
    setTranscriptText(finalTranscript);
    setDetectedLanguage(detLang);
    const resolvedLetterLang = letterLang || letterLanguage || 'kn';
    setLetterLanguage(resolvedLetterLang);
    setLetterError('');
    setLoading(true);
    setLoadingMode('letter');
    setLoadingMessage(language === 'kn' ? 'ದೂರು ಪತ್ರವನ್ನು ರಚಿಸಲಾಗುತ್ತಿದೆ...' : 'Generating Complaint Letter...');

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/complaint/generate_letter`,
        {
          transcript: finalTranscript,
          model: letterModel,
          station_name: user?.station || user?.stationKn || "",
          district_name: user?.district || user?.districtKn || "",
          letter_language: resolvedLetterLang
        },
        { timeout: 180000 }
      );
      if (response.data && response.data.status === "success") {
        const letter = response.data.complaint_letter;
        setLetterText(letter);
        setFactList(response.data.fact_list || "");
        setLetterLanguage(resolvedLetterLang);

        // Auto-save generated letter to PostgreSQL DB
        const draftRes = await handleSaveDraft({
          rawTranscriptText: finalTranscript,
          formalComplaintLetter: letter,
          letterLanguage: resolvedLetterLang,
          letter_language: resolvedLetterLang,
          draftStep: 2
        });

        // Immediately sync extractedData state so Step 2 receives non-stale data
        setExtractedData(prev => ({
          ...prev,
          ...draftRes,
          letterLanguage: resolvedLetterLang,
          letter_language: resolvedLetterLang,
          formalComplaintLetter: letter,
          complaintLetter: letter
        }));

        setStep(2);
        const targetRef = draftRes?.caseRefNo || currentDraftRef || activeRef;
        if (targetRef) setCurrentDraftRef(targetRef);
        navigate(`/complaints/letter/${encodeURIComponent(targetRef)}`);
      } else {
        throw new Error("Failed response status");
      }
    } catch (err) {
      console.error("Letter generation failed:", err);
      const isTimeout = err.code === 'ECONNABORTED' || err.message?.includes('timeout');
      const errorMsg = isTimeout
        ? (language === 'kn' ? 'ಸರ್ವರ್ ಪ್ರತಿಕ್ರಿಯಿಸಲು 3 ನಿಮಿಷಗಳಿಗಿಂತ ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿದೆ. ದಯವಿಟ್ಟು "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.' : 'Server taking longer than expected (3m timeout). Please click Retry to try again.')
        : err.message;
      setLetterError(language === 'kn' ? "ದೂರು ಪತ್ರ ರಚಿಸಲು ವಿಫಲವಾಗಿದೆ: " + errorMsg : "Letter generation failed: " + errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleLetterComplete = async (fullLetterText) => {
    setLetterText(fullLetterText);
    setLoading(true);
    setLoadingMode('extraction');
    setLoadingMessage(language === 'kn' ? 'ದೂರು ವಿವರಗಳನ್ನು ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...' : 'Extracting complaint details from approved letter...');
    setWarningMessage('');

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/complaint/extract_fields`,
        {
          // Extract ONLY from the approved complaint letter — transcript is NOT used
          complaint_letter: fullLetterText,
          model: extractionModel
        },
        { timeout: 180000 }
      );

      if (response.data && response.data.status === "success") {
        const fields = response.data.extracted_fields || {};
        setExtractedData(fields);
        setStep(3);

        // Auto-save extracted form fields to PostgreSQL DB
        const draftRes = await handleSaveDraft({
          formalComplaintLetter: fullLetterText,
          ...fields,
          draftStep: 3
        });
        const targetRef = draftRes?.caseRefNo || currentDraftRef || activeRef;
        if (targetRef) setCurrentDraftRef(targetRef);
        navigate(`/complaints/form/${encodeURIComponent(targetRef)}`);
      } else {
        throw new Error("Failed response status");
      }
    } catch (err) {
      console.error(err);
      const isTimeout = err.code === 'ECONNABORTED' || err.message?.includes('timeout');
      const msg = isTimeout
        ? (language === 'kn' ? 'ವಿವರಗಳ ವಿಶ್ಲೇಷಣೆ 3 ನಿಮಿಷ ಮೀರಿದೆ. ದಯವಿಟ್ಟು ವಿವರಗಳನ್ನು ಹಸ್ತಚಾಲಿತವಾಗಿ ಭರ್ತಿ ಮಾಡಿ ಅಥವಾ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Extraction timed out (3m). Please fill details manually or try again.')
        : (language === 'kn' ? 'ಸ್ವಯಂ-ಭರ್ತಿ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ವಿವರಗಳನ್ನು ಹಸ್ತಚಾಲಿತವಾಗಿ ಭರ್ತಿ ಮಾಡಿ.' : 'Auto-fill failed. Please fill in the details manually.');
      setWarningMessage(msg);
      setExtractedData({});
      setStep(3);
      const targetRef = currentDraftRef || activeRef || 'DRAFT_' + Date.now();
      navigate(`/complaints/form/${encodeURIComponent(targetRef)}`);
    } finally {
      setLoading(false);
    }
  };

  const getStepTracker = () => {
    return (
      <div className="step-tracker no-print">
        <div className="step-tracker-line"></div>
        
        {/* Step 1 */}
        <div className={`step-item ${step === 1 ? 'active' : step > 1 ? 'completed' : ''}`}>
          <div className="step-number">1</div>
          <span className="step-label">{t('complaint.step1')}</span>
        </div>

        {/* Step 2 */}
        <div className={`step-item ${step === 2 ? 'active' : step > 2 ? 'completed' : ''}`}>
          <div className="step-number">2</div>
          <span className="step-label">{t('complaint.step2')}</span>
        </div>

        {/* Step 3 */}
        <div className={`step-item ${step === 3 ? 'active' : step > 3 ? 'completed' : ''}`}>
          <div className="step-number">3</div>
          <span className="step-label">{t('complaint.step3')}</span>
        </div>
      </div>
    );
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Module Title */}
      <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', textAlign: 'left' }}>
        <Shield size={24} style={{ color: 'var(--color-navy)' }} />
        <div>
          <h1 style={{ fontSize: '20px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '2px' }}>
            {t('complaint.moduleTitle')}
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px' }}>
            {language === 'kn'
              ? 'ಮೌಖಿಕ ಹೇಳಿಕೆಗಳನ್ನು ಅಧಿಕೃತ ದೂರು ದಾಖಲೆಯಾಗಿ ಪರಿವರ್ತಿಸುವ ಸ್ವಯಂಚಾಲಿತ AI ವ್ಯವಸ್ಥೆ.'
              : 'AI-assisted pipeline to record oral statements, draft official letters, and index complaints.'}
          </p>
        </div>
      </div>

      {/* Save Success Banner */}
      {saveSuccessMsg && (
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          backgroundColor: '#f0fdf4',
          border: '1px solid #bbf7d0',
          color: '#15803d',
          padding: '0.4rem 0.85rem',
          borderRadius: '6px',
          marginBottom: '1rem',
          fontSize: '13px',
          fontWeight: '600'
        }}>
          <CheckCircle size={15} color="#16a34a" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Steps Indicator */}
      {step < 5 && getStepTracker()}

      {/* Sticky Audio Player Evidence Banner — sticky top:64px below TopNavbar */}
      {stickyAudioUrl && step < 4 && !loading && (
        <StickyAudioPlayer
          audioUrl={stickyAudioUrl}
          fileName={stickyAudioFileName}
          visible={true}
          isLoading={loading}
        />
      )}

      {/* Global Police Workstation Processing Overlay */}
      {loading && (
        <PoliceWorkstationLoading 
          mode={loadingMode} 
          message={loadingMessage} 
          audioUrl={stickyAudioUrl || audioUrl}
          audioFileName={stickyAudioFileName}
        />
      )}

      {/* Dynamic Step View Rendering */}
      {step === 1 && (
        <AudioCapture 
          setGlobalLoading={setLoading}
          setGlobalLoadingMode={setLoadingMode}
          onAudioPreviewReady={handleAudioPreviewReady}
          onSTTSuccess={handleSTTSuccess}
          onComplete={handleTranscriptionComplete}
          setExtractedData={setExtractedData}
          selectedFile={selectedFile}
          setSelectedFile={setSelectedFile}
          audioUrl={audioUrl}
          setAudioUrl={setAudioUrl}
          playbackReady={playbackReady}
          setPlaybackReady={setPlaybackReady}
          recordTime={recordTime}
          setRecordTime={setRecordTime}
          transcriptionModel={transcriptionModel}
          setTranscriptionModel={setTranscriptionModel}
          transcriptionApproach={transcriptionApproach}
          setTranscriptionApproach={setTranscriptionApproach}
          letterModel={letterModel}
          setLetterModel={setLetterModel}
          extractionModel={extractionModel}
          setExtractionModel={setExtractionModel}
          transcriptText={transcriptText}
          setTranscriptText={setTranscriptText}
          detectedLanguage={detectedLanguage}
          setDetectedLanguage={setDetectedLanguage}
          showTranscriptView={showTranscriptView}
          setShowTranscriptView={setShowTranscriptView}
          letterError={letterError}
          setLetterError={setLetterError}
          onSaveDraft={handleSaveDraft}
          transcriptionLanguage={transcriptionLanguage}
          setTranscriptionLanguage={setTranscriptionLanguage}
          letterLanguage={letterLanguage}
          setLetterLanguage={setLetterLanguage}
        />
      )}

      {step === 2 && (
        <ComplaintLetterDraft
          initialData={extractedData || { complaintLetter: letterText }}
          setExtractedData={setExtractedData}
          transcriptText={transcriptText}
          setTranscriptText={setTranscriptText}
          letterText={letterText}
          setLetterText={setLetterText}
          letterLanguage={letterLanguage || extractedData?.letterLanguage || extractedData?.letter_language || 'kn'}
          onBack={() => {
            setStep(1);
            const ref = activeRef || currentDraftRef;
            if (ref) {
              navigate(`/complaints/transcription/${encodeURIComponent(ref)}`);
            } else {
              navigate('/complaints/new');
            }
          }}
          onComplete={handleLetterComplete}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {step === 3 && (
        <div style={{ width: '100%' }}>
          {warningMessage && (
            <div style={{
              backgroundColor: 'var(--color-saffron-pale)',
              border: '1px solid rgba(212, 134, 11, 0.2)',
              color: 'var(--color-navy)',
              padding: '0.85rem 1.25rem',
              borderRadius: 'var(--border-radius)',
              marginBottom: '1.5rem',
              fontSize: '13px',
              fontWeight: '600',
              textAlign: 'left'
            }}>
              {warningMessage}
            </div>
          )}
          <RegistrationForm
            initialData={extractedData}
            letterText={letterText}
            transcriptText={transcriptText}
            letterLanguage={letterLanguage || 'kn'}
            regFormDetails={regFormDetails}
            setRegFormDetails={setRegFormDetails}
            onBack={() => { setStep(2); navigate(`/complaints/letter/${encodeURIComponent(activeRef || 'draft')}`); }}
            onComplete={async (payload) => {
              const draftRefToUse = activeRef || currentDraftRef || payload.caseRefNo || payload.complaintReferenceNumber || payload.draftRef;
              const finalPayload = {
                ...payload,
                caseRefNo: draftRefToUse,
                complaintReferenceNumber: draftRefToUse,
                draftRef: draftRefToUse
              };
              const savedCase = await addCase(finalPayload, selectedFile || audioUrl);
              if (savedCase) {
                const ref = savedCase.caseRefNo || savedCase.case_reference_number || 'REGISTERED';
                setRegisteredCase(savedCase);
                navigate(`/complaints/success/${encodeURIComponent(ref)}`, { replace: true });
              }
            }}
            onSaveDraft={handleSaveDraft}
          />
        </div>
      )}

      {(step === 4 || location.pathname.includes('/complaints/success')) && (
        <RegistrationDraftView
          regDetails={{ 
            ...regFormDetails, 
            ...registeredCase,
            caseRefNo: registeredCase?.caseRefNo || registeredCase?.complaintReferenceNumber || (urlRefId ? decodeURIComponent(urlRefId) : currentDraftRef),
            complaintReferenceNumber: registeredCase?.complaintReferenceNumber || registeredCase?.caseRefNo || (urlRefId ? decodeURIComponent(urlRefId) : currentDraftRef),
            cleanedAudioPath: audioUrl && typeof audioUrl === 'string'
              ? (audioUrl.includes('/api/v1/complaint/audio/')
                  ? audioUrl.substring(audioUrl.indexOf('/api/v1/complaint/audio/'))
                  : (audioUrl.includes('/storage/')
                      ? audioUrl.substring(audioUrl.indexOf('/storage/'))
                      : (audioUrl.includes('/uploads/')
                          ? audioUrl.substring(audioUrl.indexOf('/uploads/'))
                          : audioUrl)))
              : null
          }}
          onBack={() => { setStep(3); navigate(`/complaints/form/${encodeURIComponent(activeRef || 'draft')}`); }}
          onReset={handleReset}
          audioFile={selectedFile || audioUrl}
          registeredCase={registeredCase}
        />
      )}
    </div>
  );
};

export default ComplaintModule;
