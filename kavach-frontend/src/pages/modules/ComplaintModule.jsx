import React, { useState } from 'react';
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

  // Step 2: Letter Generation States
  const [letterText, setLetterText] = useState('');
  const [letterError, setLetterError] = useState('');

  // Step 3: Registration Form and Fields States
  const [extractedData, setExtractedData] = useState(null);
  const [regFormDetails, setRegFormDetails] = useState(null);
  const [factList, setFactList] = useState('');

  const { cases, saveDraft } = useComplaints();

  const [currentDraftRef, setCurrentDraftRef] = useState(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Global Pipeline orchestration states
  const [loading, setLoading] = useState(false);
  const [loadingMode, setLoadingMode] = useState('letter'); // 'audio', 'transcription', 'letter', 'extraction', 'register'
  const [loadingMessage, setLoadingMessage] = useState('');
  const [warningMessage, setWarningMessage] = useState('');

  // Sticky Audio Player state — persists from transcription until registration complete
  const [stickyAudioUrl, setStickyAudioUrl] = useState(null);
  const [stickyAudioFileName, setStickyAudioFileName] = useState('');

  const handleSaveDraft = async (extraData = {}) => {
    try {
      setLoading(true);
      setLoadingMode('register');
      setLoadingMessage(language === 'kn' ? 'ಕರಡು ಉಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving draft complaint to database...');
      
      let relativeAudioPath = null;
      if (audioUrl && typeof audioUrl === 'string') {
        if (audioUrl.includes('/api/v1/complaint/audio/')) {
          relativeAudioPath = audioUrl.substring(audioUrl.indexOf('/api/v1/complaint/audio/'));
        } else if (audioUrl.includes('/storage/')) {
          relativeAudioPath = audioUrl.substring(audioUrl.indexOf('/storage/'));
        } else if (audioUrl.includes('/uploads/')) {
          relativeAudioPath = audioUrl.substring(audioUrl.indexOf('/uploads/'));
        } else {
          relativeAudioPath = audioUrl;
        }
      }

      if (extraData && extraData.rawTranscriptText) {
        setTranscriptText(extraData.rawTranscriptText);
      }
      if (extraData && extraData.formalComplaintLetter) {
        setLetterText(extraData.formalComplaintLetter);
      }

      const draftPayload = {
        caseRefNo: currentDraftRef,
        draftStep: extraData?.draftStep || step,
        cleanedAudioPath: relativeAudioPath,
        rawTranscriptText: extraData?.rawTranscriptText || transcriptText || null,
        formalComplaintLetter: extraData?.formalComplaintLetter || letterText || null,
        complainantName: extraData?.complainantName || regFormDetails?.complainantName || extractedData?.complainantName || null,
        fatherOrHusbandName: extraData?.fatherOrHusbandName || regFormDetails?.fatherOrHusbandName || extractedData?.fatherOrHusbandName || null,
        age: extraData?.age || regFormDetails?.age || extractedData?.age || null,
        gender: extraData?.gender || regFormDetails?.gender || extractedData?.gender || null,
        address: extraData?.address || regFormDetails?.address || extractedData?.address || null,
        mobileNumber: extraData?.mobileNumber || regFormDetails?.mobileNumber || extractedData?.mobileNumber || null,
        aadhaarNumber: extraData?.aadhaarNumber || regFormDetails?.aadhaarNumber || extractedData?.aadhaarNumber || null,
        incidentDate: extraData?.incidentDate || regFormDetails?.incidentDate || extractedData?.incidentDate || null,
        incidentTime: extraData?.incidentTime || regFormDetails?.incidentTime || extractedData?.incidentTime || null,
        incidentLocation: extraData?.incidentLocation || regFormDetails?.incidentLocation || extractedData?.incidentLocation || null,
        incidentNature: extraData?.incidentNature || regFormDetails?.incidentNature || extractedData?.incidentNature || null,
        incidentDescription: extraData?.incidentDescription || regFormDetails?.incidentDescription || extractedData?.incidentDescription || null,
      };

      const result = await saveDraft(draftPayload);
      if (result && result.case) {
        setCurrentDraftRef(result.case.caseRefNo);
        setSaveSuccessMsg(
          language === 'kn'
            ? `ಕರಡು (${result.case.caseRefNo}) ಅನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ!`
            : `Draft (${result.case.caseRefNo}) saved successfully to database!`
        );
        setTimeout(() => setSaveSuccessMsg(''), 5000);
      }
    } catch (err) {
      console.error("Save draft failed:", err);
      alert(language === 'kn' ? 'ಕರಡು ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save draft complaint.');
    } finally {
      setLoading(false);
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
          fatherOrHusbandName: draft.fatherOrHusbandName || '',
          age: draft.age || '',
          gender: draft.gender || '',
          address: draft.address || '',
          mobileNumber: draft.mobileNumber || '',
          aadhaarNumber: draft.aadhaarNumber || '',
          incidentDate: draft.incidentDate || '',
          incidentTime: draft.incidentTime || '',
          incidentLocation: draft.incidentLocation || '',
          incidentNature: draft.incidentNature || '',
          incidentDescription: draft.incidentDescription || ''
        };

        if (draft.complainantName || draft.incidentLocation || draft.incidentNature) {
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
    setStep(1);
  };

  const handleAudioPreviewReady = (url, name) => {
    setStickyAudioUrl(url);
    if (name) setStickyAudioFileName(name);
  };

  const handleTranscriptionComplete = async (finalTranscript, detLang) => {
    setTranscriptText(finalTranscript);
    setDetectedLanguage(detLang);
    setLetterError('');
    setLoading(true);
    setLoadingMode('letter');
    setLoadingMessage(language === 'kn' ? 'ದೂರು ಪತ್ರವನ್ನು ರಚಿಸಲಾಗುತ್ತಿದೆ...' : 'Generating Complaint Letter... AI is drafting the official Kannada letter from the transcript.');

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/complaint/generate_letter`,
        {
          transcript: finalTranscript,
          model: letterModel,
          station_name: user?.stationKn || user?.station || "",
          district_name: user?.districtKn || user?.district || ""
        },
        { timeout: 180000 }
      );
      if (response.data && response.data.status === "success") {
        setLetterText(response.data.complaint_letter);
        setFactList(response.data.fact_list || "");
        setStep(2);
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
        setExtractedData(response.data.extracted_fields);
        setStep(3);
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
        <div className={`step-item ${step >= 3 ? 'active' : ''}`}>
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
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          backgroundColor: '#064e3b',
          border: '1px solid #10b981',
          color: '#a7f3d0',
          padding: '0.85rem 1.25rem',
          borderRadius: '8px',
          marginBottom: '1.25rem',
          fontSize: '14px',
          fontWeight: '600'
        }}>
          <CheckCircle size={20} color="#34d399" />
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
        />
      )}

      {step === 2 && (
        <ComplaintLetterDraft
          initialData={extractedData || { complaintLetter: letterText }}
          setExtractedData={setExtractedData}
          transcriptText={transcriptText}
          letterText={letterText}
          setLetterText={setLetterText}
          onBack={() => setStep(1)}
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
            regFormDetails={regFormDetails}
            setRegFormDetails={setRegFormDetails}
            onBack={() => setStep(2)}
            onComplete={() => setStep(4)}
            onSaveDraft={handleSaveDraft}
          />
        </div>
      )}

      {step === 4 && (
        <RegistrationDraftView
          regDetails={{ 
            ...regFormDetails, 
            caseRefNo: currentDraftRef,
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
          onBack={() => setStep(3)}
          onReset={handleReset}
          audioFile={selectedFile || audioUrl}
        />
      )}
    </div>
  );
};

export default ComplaintModule;
