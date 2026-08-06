import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Mic, Upload, Play, Pause, Square, FileAudio, Trash2, ArrowLeft, Save, Volume2, SlidersHorizontal, CheckCircle2, Radio, FileText } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { CustomSelect } from '../common/CustomSelect';
import { PoliceWorkstationLoading } from '../common/PoliceWorkstationLoading';
// Custom Optically & Mathematically Centered Play SVG Icon
const PlayIcon = ({ size = 16, color = 'currentColor' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    style={{ display: 'block', pointerEvents: 'none' }}
  >
    <path d="M7.5 4.5C7.5 3.65 8.45 3.15 9.15 3.63L19.25 10.98C19.88 11.41 19.88 12.34 19.25 12.77L9.15 20.12C8.45 20.6 7.5 20.1 7.5 19.25V4.5Z" />
  </svg>
);

// Custom Optically & Mathematically Centered Pause SVG Icon
const PauseIcon = ({ size = 16, color = 'currentColor' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    style={{ display: 'block', pointerEvents: 'none' }}
  >
    <rect x="5.5" y="4" width="4.5" height="16" rx="1.5" />
    <rect x="14" y="4" width="4.5" height="16" rx="1.5" />
  </svg>
);

// Premium Audio Statement Player Component
const resolveAudioUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('blob:')) return url;
  let fullUrl = url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    fullUrl = `${API_BASE_URL}${cleanPath}`;
  }
  const token = localStorage.getItem('kavach_token');
  if (token && !fullUrl.includes('token=')) {
    fullUrl += `${fullUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  }
  return fullUrl;
};

const CustomAudioPlayer = ({ url, fileName, fileSize }) => {
  const resolvedSrc = resolveAudioUrl(url);
  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid var(--color-border)',
      borderRadius: '12px',
      padding: '1.25rem 1.5rem',
      boxShadow: 'var(--box-shadow-subtle)',
      width: '100%',
      boxSizing: 'border-box'
    }}>
      {/* Player Header Info */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(212, 134, 11, 0.12)', color: 'var(--color-saffron)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileAudio size={22} />
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)' }}>
              {fileName || 'recorded_statement.wav'}
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              {fileSize ? `${(fileSize / (1024 * 1024)).toFixed(2)} MB` : '16kHz PCM Audio'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{
            background: 'rgba(26, 122, 74, 0.1)',
            color: 'var(--color-success)',
            border: '1px solid rgba(26, 122, 74, 0.25)',
            padding: '3px 10px',
            borderRadius: '6px',
            fontSize: '11.5px',
            fontWeight: '700',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px'
          }}>
            <CheckCircle2 size={13} />
            <span>Voice Noise Enriched (DeepFilterNet 3)</span>
          </span>
        </div>
      </div>

      {/* Official Native Audio Console Box matching Complaint Registry Case Details */}
      <div style={{
        background: '#f8fafc',
        padding: '10px 14px',
        borderRadius: '8px',
        border: '1px solid var(--color-border)'
      }}>
        <audio
          controls
          preload="metadata"
          key={resolvedSrc}
          src={resolvedSrc}
          style={{ width: '100%', outline: 'none', height: '40px' }}
        >
          <source src={resolvedSrc} type="audio/mpeg" />
          <source src={resolvedSrc} type="audio/wav" />
        </audio>
      </div>
    </div>
  );
};

export const AudioCapture = ({
  onComplete,
  setExtractedData,
  selectedFile,
  setSelectedFile,
  audioUrl,
  setAudioUrl,
  playbackReady,
  setPlaybackReady,
  recordTime,
  setRecordTime,
  transcriptionModel,
  setTranscriptionModel,
  transcriptionApproach,
  setTranscriptionApproach,
  letterModel,
  setLetterModel,
  extractionModel,
  setExtractionModel,
  transcriptText,
  setTranscriptText,
  detectedLanguage,
  setDetectedLanguage,
  showTranscriptView,
  setShowTranscriptView,
  letterError,
  setLetterError,
  onSaveDraft,
  onAudioPreviewReady,
  onSTTSuccess,
  setGlobalLoading,
  setGlobalLoadingMode,
  transcriptionLanguage = 'kn',
  setTranscriptionLanguage,
  letterLanguage: parentLetterLanguage = 'kn',
  setLetterLanguage: parentSetLetterLanguage
}) => {
  const { language, t } = useLanguage();

  // Letter language local state (synced with parent)
  const [localLetterLanguage, setLocalLetterLanguage] = useState(parentLetterLanguage || 'kn');
  const setLetterLang = (lang) => {
    setLocalLetterLanguage(lang);
    if (parentSetLetterLanguage) parentSetLetterLanguage(lang);
  };
  
  // Local UI States
  const [isRecording, setIsRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [isPreprocessing, setIsPreprocessing] = useState(false);
  const [serverCleanedAudioPath, setServerCleanedAudioPath] = useState(''); // WAV (PATH A) or MP3 (PATH B) sent to transcription
  const [previewMp3ServerPath, setPreviewMp3ServerPath] = useState('');    // MP3 preview URL (both paths)
  const [applyCleaning, setApplyCleaning] = useState(false);               // checkbox: PATH A or PATH B
  const [cleaningDone, setCleaningDone] = useState(false);                 // PATH A: cleaning completed
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  
  const timerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // Recording Timer effect
  useEffect(() => {
    if (isRecording) {
      timerRef.current = setInterval(() => {
        setRecordTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording, setRecordTime]);

  // Sync showTranscriptView when transcriptText is loaded from DB on F5 refresh
  useEffect(() => {
    if (transcriptText && transcriptText.trim().length > 0) {
      setShowTranscriptView(true);
    }
  }, [transcriptText]);

  // Debounced auto-save to PostgreSQL DB whenever officer edits transcriptText
  useEffect(() => {
    if (!transcriptText || transcriptText.trim() === '' || !onSaveDraft) return;
    const saveTimer = setTimeout(() => {
      onSaveDraft({ rawTranscriptText: transcriptText, draftStep: 1 }, true);
    }, 1000);
    return () => clearTimeout(saveTimer);
  }, [transcriptText]);

  const handleStartRecording = async () => {
    // Clear previous audio and transcript
    setAudioUrl(null);
    setPlaybackReady(false);
    setRecordTime(0);
    setTranscriptText('');
    setDetectedLanguage('');
    setShowTranscriptView(false);
    setError('');
    if (setLetterError) setLetterError('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      
      const options = { mimeType: 'audio/webm' };
      let recorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch (e) {
        recorder = new MediaRecorder(stream);
      }
      
      mediaRecorderRef.current = recorder;
      
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const fileExt = (recorder.mimeType || 'audio/webm').split('/')[1]?.split(';')[0] || 'webm';
        const file = new File([audioBlob], `recording.${fileExt}`, { type: audioBlob.type });
        
        // Pass recorded audio through handleFile for immediate noise cleaning & 16kHz compression
        handleFile(file);
        
        // Stop all tracks on the stream to release microphone
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start(100);
      setIsRecording(true);
    } catch (err) {
      console.error("Microphone access denied:", err);
      alert(language === 'kn' ? 'ಮೈಕ್ರೋಫೋನ್ ಪ್ರವೇಶವನ್ನು ನಿರಾಕರಿಸಲಾಗಿದೆ.' : 'Microphone access denied.');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = async (file) => {
    // Reset all state — no auto-preprocessing
    setPlaybackReady(false);
    setIsRecording(false);
    setTranscriptText('');
    setDetectedLanguage('');
    setShowTranscriptView(false);
    setError('');
    setServerCleanedAudioPath('');
    setPreviewMp3ServerPath('');
    setCleaningDone(false);
    if (setLetterError) setLetterError('');

    // Show immediate local preview — user decides path via checkbox
    const localUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setAudioUrl(localUrl);
    setPlaybackReady(true);
    if (onAudioPreviewReady) {
      onAudioPreviewReady(localUrl, file.name || 'recorded_statement.mp3');
    }

    // Background pre-convert to seekable server MP3 proxy URL (enables 100% reliable Range seeking)
    try {
      const prepData = new FormData();
      prepData.append('file', file);
      prepData.append('apply_cleaning', 'false');
      const prepResp = await axios.post(`${API_BASE_URL}/api/v1/complaint/preprocess_audio`, prepData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000
      });
      if (prepResp.data && prepResp.data.status === 'success') {
        const mp3ProxyPath = prepResp.data.preview_audio_path;
        const serverMp3Url = `${API_BASE_URL}${mp3ProxyPath}`;
        setPreviewMp3ServerPath(mp3ProxyPath);
        setAudioUrl(serverMp3Url);
      }
    } catch (err) {
      console.warn('Background MP3 pre-conversion note:', err);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setServerCleanedAudioPath('');
    setPreviewMp3ServerPath('');
    setCleaningDone(false);
    setPlaybackReady(false);
    setAudioUrl(null);
    setRecordTime(0);
    setTranscriptText('');
    setDetectedLanguage('');
    setShowTranscriptView(false);
    setError('');
    if (setLetterError) setLetterError('');
  };

  // PATH A: DeepFilterNet cleaning — called when user clicks "Clean & Enhance Audio"
  const handleCleanAudio = async () => {
    if (!selectedFile) return;
    setIsPreprocessing(true);
    setError('');
    if (setLetterError) setLetterError('');
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('apply_cleaning', 'true');
    try {
      const response = await axios.post(`${API_BASE_URL}/api/v1/complaint/preprocess_audio`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000
      });
      if (response.data && response.data.status === 'success') {
        const wavPath = response.data.cleaned_audio_path;   // WAV → transcription
        const mp3Path = response.data.preview_audio_path;  // MP3 → preview player
        setServerCleanedAudioPath(wavPath);
        setPreviewMp3ServerPath(mp3Path);
        // Switch player to fast MP3 preview
        const mp3FullUrl = `${API_BASE_URL}${mp3Path}`;
        setAudioUrl(mp3FullUrl);
        const baseName = selectedFile.name ? selectedFile.name.replace(/\.[^/.]+$/, '') : 'audio';
        const cleanedName = `cleaned_${baseName}.mp3`;
        setSelectedFile(new File([selectedFile], cleanedName, { type: 'audio/mpeg' }));
        setCleaningDone(true);
        if (onAudioPreviewReady) {
          onAudioPreviewReady(mp3FullUrl, cleanedName);
        }
      }
    } catch (err) {
      console.error('Audio cleaning failed:', err);
      setError(language === 'kn' ? 'ಧ್ವನಿ ಶುದ್ಧೀಕರಣ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Audio cleaning failed. Please try again.');
    } finally {
      setIsPreprocessing(false);
    }
  };

  // Transcription handler — PATH A uses WAV, PATH B auto-converts to MP3 first
  const handleProcessAudio = async () => {
    if (!selectedFile && !serverCleanedAudioPath) return;

    // Immediately trigger sticky audio player preview at the top before loading screen appears
    if (onAudioPreviewReady) {
      const immediateUrl = audioUrl || (previewMp3ServerPath ? `${API_BASE_URL}${previewMp3ServerPath}` : null) || (selectedFile ? URL.createObjectURL(selectedFile) : null);
      if (immediateUrl) {
        onAudioPreviewReady(immediateUrl, selectedFile?.name || 'audio.mp3');
      }
    }

    setProcessing(true);
    if (setGlobalLoading) setGlobalLoading(true);
    if (setGlobalLoadingMode) setGlobalLoadingMode('transcription');
    setError('');
    if (setLetterError) setLetterError('');

    try {
      let finalCleanedPath = serverCleanedAudioPath;
      let finalPreviewPath = previewMp3ServerPath;

      // PATH B: No cleaning selected — convert original file to MP3 first
      if (!applyCleaning) {
        const prepData = new FormData();
        prepData.append('file', selectedFile);
        prepData.append('apply_cleaning', 'false');
        const prepResp = await axios.post(`${API_BASE_URL}/api/v1/complaint/preprocess_audio`, prepData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 180000
        });
        if (prepResp.data && prepResp.data.status === 'success') {
          finalCleanedPath = prepResp.data.cleaned_audio_path;
          finalPreviewPath = prepResp.data.preview_audio_path;
          setServerCleanedAudioPath(finalCleanedPath);
          setPreviewMp3ServerPath(finalPreviewPath);
        } else {
          throw new Error('Audio format conversion failed');
        }
      }

      // Transcribe using server audio path (WAV for PATH A, MP3 for PATH B)
      const formData = new FormData();
      if (finalCleanedPath) {
        formData.append('cleaned_audio_path', finalCleanedPath);
      } else if (selectedFile) {
        formData.append('audio_file', selectedFile);
      }
      formData.append('model_name', transcriptionModel);
      formData.append('transcription_language', transcriptionLanguage);

      const response = await axios.post(`${API_BASE_URL}/api/v1/complaint/transcribe`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000
      });

      if (response.data && response.data.status === 'success') {
        const data = response.data;
        const geminiText = data.transcript || data.results?.['google-gemini']?.transcript || '';

        if (data.cleaned_audio_path) {
          setServerCleanedAudioPath(data.cleaned_audio_path);
          // Update player to permanent MP3 (after WAV was deleted + compressed)
          const fullUrl = `${API_BASE_URL}${data.cleaned_audio_path}`;
          setAudioUrl(fullUrl);

          // Tell parent to show StickyAudioPlayer
          if (onAudioPreviewReady) {
            const playerUrl = finalPreviewPath
              ? `${API_BASE_URL}${finalPreviewPath}`
              : fullUrl;
            onAudioPreviewReady(playerUrl, selectedFile?.name || 'audio.mp3');
          }
        }

        const cleanedText = geminiText.replace(/\*\*/g, '');
        setTranscriptText(cleanedText);
        setDetectedLanguage(transcriptionLanguage);
        setShowTranscriptView(true);

        if (onSTTSuccess) {
          await onSTTSuccess(cleanedText, transcriptionLanguage, data.cleaned_audio_path || finalCleanedPath);
        } else if (onSaveDraft) {
          await onSaveDraft({
            rawTranscriptText: cleanedText,
            cleanedAudioPath: data.cleaned_audio_path || finalCleanedPath,
            draftStep: 1
          });
        }
      } else {
        throw new Error('Invalid response from server');
      }

    } catch (err) {
      console.error('Statement transcription failed:', err);
      const isTimeout = err.code === 'ECONNABORTED' || err.message?.includes('timeout');
      const errorMsg = isTimeout
        ? (language === 'kn' ? 'ಸರ್ವರ್ ಪ್ರತಿಕ್ರಿಯಿಸಲು 3 ನಿಮಿಷಗಳಿಗಿಂತ ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Server taking longer than expected (3m timeout). Please click to retry.')
        : err.message;
      setError(language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ವಿಫಲವಾಗಿದೆ: ' + errorMsg : 'Transcription failed: ' + errorMsg);
    } finally {
      setProcessing(false);
      if (setGlobalLoading) setGlobalLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="step-container">
      {isPreprocessing ? (
        <PoliceWorkstationLoading mode="audio" audioUrl={audioUrl} />
      ) : processing ? (
        <PoliceWorkstationLoading mode="transcription" audioUrl={audioUrl} />
      ) : showTranscriptView ? (
        <div className="transcript-display-section" style={{
          textAlign: 'left',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          width: '100%',
          marginBottom: '1.5rem'
        }}>
          
          {letterError && (
            <div style={{
              backgroundColor: 'rgba(185, 28, 28, 0.08)',
              borderLeft: '4px solid var(--color-error)',
              color: 'var(--color-error)',
              padding: '1rem',
              borderRadius: 'var(--border-radius)',
              marginBottom: '0.75rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexShrink: 0
            }}>
              <span style={{ fontSize: '13px', fontWeight: '500' }}>{letterError}</span>
              <button
                type="button"
                onClick={() => onComplete(transcriptText, detectedLanguage, localLetterLanguage)}
                className="btn btn-outline btn-sm"
                style={{ borderColor: 'var(--color-error)', color: 'var(--color-error)' }}
              >
                {language === 'kn' ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' : 'Retry'}
              </button>
            </div>
          )}

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem 1rem',
            marginBottom: '0.75rem',
            paddingBottom: '0.5rem',
            borderBottom: '1px solid var(--color-border)',
            flexShrink: 0
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <h2 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? 'ಪ್ರತಿಲಿಪಿ ಫಲಿತಾಂಶ' : 'Transcription Result'}
              </h2>
            </div>
            
            <div style={{ display: 'flex', gap: '8px', fontSize: '11.5px', fontWeight: '600' }}>
              <span style={{ background: '#f1f5f9', color: 'var(--color-navy)', padding: '2px 8px', borderRadius: '4px', border: '1px solid var(--color-border)' }}>
                {language === 'kn' ? `ಅಕ್ಷರಗಳು: ${transcriptText.length}` : `Characters: ${transcriptText.length}`}
              </span>
              <span style={{ background: '#f1f5f9', color: 'var(--color-navy)', padding: '2px 8px', borderRadius: '4px', border: '1px solid var(--color-border)' }}>
                {language === 'kn' ? `ಪದಗಳು: ${transcriptText.trim() === '' ? 0 : transcriptText.trim().split(/\s+/).length}` : `Words: ${transcriptText.trim() === '' ? 0 : transcriptText.trim().split(/\s+/).length}`}
              </span>
            </div>
          </div>
          

          <div className="form-group" style={{ flex: 1, minHeight: '220px', display: 'flex', flexDirection: 'column', marginBottom: '0.75rem' }}>
            <textarea
              value={transcriptText}
              onChange={(e) => setTranscriptText(e.target.value)}
              placeholder={language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಪಠ್ಯ ಇಲ್ಲಿದೆ...' : 'Transcript text...'}
              style={{
                width: '100%',
                flex: 1,
                minHeight: '220px',
                height: '100%',
                overflowY: 'auto',
                padding: '1.25rem',
                fontFamily: "'Noto Sans Kannada', sans-serif",
                fontSize: '14.5px',
                lineHeight: '1.8',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                resize: 'vertical',
                outline: 'none',
                backgroundColor: '#ffffff',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', fontStyle: 'italic', marginBottom: '0.85rem', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>* {language === 'kn'
              ? 'ದಯವಿಟ್ಟು ಪತ್ರವನ್ನು ರಚಿಸುವ ಮೊದಲು ಮೇಲಿನ ಪ್ರತಿಲಿಪಿಯನ್ನು ಪರಿಶೀಲಿಸಿ. ಇಲ್ಲಿ ಮಾಡುವ ತಿದ್ದುಪಡಿಗಳು ಪತ್ರದ ಗುಣಮಟ್ಟವನ್ನು ಸುಧಾರಿಸುತ್ತದೆ.'
              : 'Please verify the transcript above before generating the letter. Corrections made here will improve letter quality.'}
            </span>
          </div>

          <div className="action-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, marginTop: 'auto' }}>
            <button
              type="button"
              onClick={() => {
                setShowTranscriptView(false);
                setTranscriptText('');
                window.location.href = '/complaints/new';
              }}
              className="btn btn-outline"
            >
              <ArrowLeft size={16} />
              <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
            </button>

            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>

              {/* Letter Language Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f1f5f9', borderRadius: '8px', padding: '4px 8px', border: '1px solid var(--color-border)' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                  {language === 'kn' ? 'ಪತ್ರ ಭಾಷೆ:' : 'Letter:'}
                </span>
                {[{code:'kn',label:'ಕನ್ನಡ'},{code:'en',label:'English'},{code:'hi',label:'हिन्दी'}].map(opt => (
                  <button key={opt.code} type="button"
                    onClick={() => setLetterLang(opt.code)}
                    style={{
                      padding: '3px 10px', borderRadius: '5px', border: 'none', cursor: 'pointer',
                      fontSize: '11.5px', fontWeight: '700', transition: 'all 0.15s',
                      background: localLetterLanguage === opt.code ? 'var(--color-navy)' : 'transparent',
                      color: localLetterLanguage === opt.code ? '#fff' : 'var(--color-text-secondary)'
                    }}>
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  onComplete(transcriptText, detectedLanguage, localLetterLanguage);
                }}
                className="btn btn-secondary"
                disabled={!transcriptText || transcriptText.trim() === ''}
              >
                <span>{language === 'kn' ? 'ದೂರು ಪತ್ರ ಬರೆಯಿರಿ' : 'Write Letter'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        // Render Original Audio Recording/Uploading options
        <>
          {error && (
            <div style={{
              backgroundColor: 'rgba(185, 28, 28, 0.08)',
              borderLeft: '4px solid var(--color-error)',
              color: 'var(--color-error)',
              padding: '1rem',
              borderRadius: 'var(--border-radius)',
              marginBottom: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span style={{ fontSize: '13px', fontWeight: '500' }}>{error}</span>
              <button
                type="button"
                onClick={handleProcessAudio}
                className="btn btn-outline btn-sm"
                style={{ borderColor: 'var(--color-error)', color: 'var(--color-error)' }}
              >
                {language === 'kn' ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' : 'Retry'}
              </button>
            </div>
          )}

          <div className="audio-options-grid">
            {/* Card 1: Record Voice */}
            <div className={`audio-card ${isRecording ? 'recording-active' : ''}`}>
              <div className="audio-icon-wrapper">
                {isRecording && <div className="mic-pulse-ring" />}
                <Mic size={36} style={{ color: isRecording ? 'var(--color-error)' : 'inherit', zIndex: 2 }} />
              </div>
              <h3 className="audio-card-title">{t('complaint.recordAudio')}</h3>
              <p className="audio-card-desc">
                {language === 'kn'
                  ? 'ದೂರುದಾರರ ಮೌಖಿಕ ಹೇಳಿಕೆಯನ್ನು ಮೈಕ್ರೋಫೋನ್ ಮೂಲಕ ನೇರವಾಗಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ.'
                  : 'Record verbal statements directly from the complainant using station microphones.'}
              </p>
              
              {isRecording ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Radio size={16} className="spin" style={{ color: 'var(--color-error)' }} />
                    <span className="recording-timer">{formatTime(recordTime)}</span>
                  </div>
                  <button type="button" onClick={handleStopRecording} className="btn record-btn-pulsing" style={{ padding: '0.65rem 1.5rem', borderRadius: '8px', fontSize: '13px', fontWeight: '700' }}>
                    <Square size={16} />
                    <span>{language === 'kn' ? 'ರೆಕಾರ್ಡಿಂಗ್ ನಿಲ್ಲಿಸಿ' : 'Stop Recording'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartRecording}
                  className="btn btn-primary"
                  style={{ borderRadius: '8px', padding: '0.65rem 1.5rem', fontSize: '13.5px', fontWeight: '700' }}
                >
                  <Mic size={16} />
                  <span>{language === 'kn' ? 'ರೆಕಾರ್ಡಿಂಗ್ ಪ್ರಾರಂಭಿಸಿ' : 'Start Recording'}</span>
                </button>
              )}
            </div>

            {/* Card 2: Upload File */}
            <div className="audio-card">
              <div className="audio-icon-wrapper">
                <Upload size={36} />
              </div>
              <h3 className="audio-card-title">{t('complaint.uploadAudio')}</h3>
              <p className="audio-card-desc">
                {language === 'kn'
                  ? 'ಗಾಯ್ಸ್ ರೆಕಾರ್ಡರ್ ಅಥವಾ ಫೋನಿನಿಂದ ಸಂಗ್ರಹಿಸಿದ ಆಡಿಯೋ ಫೈಲ್ ಅನ್ನು ಇಲ್ಲಿ ಅಪ್ಲೋಡ್ ಮಾಡಿ.'
                  : 'Upload pre-recorded statements from local storage or field recording devices.'}
              </p>

              <div
                className={`upload-dropzone ${dragActive ? 'dragover' : ''}`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => document.getElementById('audio-upload-input').click()}
              >
                <input
                  type="file"
                  id="audio-upload-input"
                  style={{ display: 'none' }}
                  accept="audio/*"
                  onChange={handleFileChange}
                />
                <FileAudio size={28} style={{ color: 'var(--color-navy)', opacity: 0.7 }} />
                <span style={{ fontSize: '13px', color: 'var(--color-navy)', fontWeight: '700' }}>
                  {language === 'kn'
                    ? 'ಫೈಲ್ ಎಳೆದು ಹಾಕಿ ಅಥವಾ ಬ್ರೌಸ್ ಮಾಡಲು ಕ್ಲಿಕ್ ಮಾಡಿ'
                    : 'Drag & drop file here or click to browse'}
                </span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
                  {['MP3', 'WAV', 'M4A', 'OGG'].map(ext => (
                    <span key={ext} style={{ fontSize: '10px', background: 'rgba(13,33,55,0.06)', color: 'var(--color-navy)', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                      {ext}
                    </span>
                  ))}
                  <span style={{ fontSize: '10px', color: 'var(--color-text-secondary)', padding: '2px 4px' }}>Max 100MB</span>
                </div>
              </div>
            </div>
          </div>

          {/* Audio Player + Controls (shown after file selected) */}
          {selectedFile && audioUrl && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '14px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
              <CustomAudioPlayer
                url={audioUrl}
                fileName={selectedFile.name}
                fileSize={selectedFile.size}
              />

              {/* ── Voice Cleaning Checkbox ───────────────────────────── */}
              <label style={{
                display: 'flex', alignItems: 'flex-start', gap: '10px',
                cursor: 'pointer', padding: '12px 16px',
                border: `1px solid ${applyCleaning ? 'rgba(13,33,55,0.35)' : 'var(--color-border)'}`,
                borderRadius: '10px',
                background: applyCleaning ? 'rgba(13,33,55,0.04)' : '#f8fafc',
                transition: 'all 0.2s'
              }}>
                <input
                  type="checkbox"
                  checked={applyCleaning}
                  onChange={(e) => {
                    setApplyCleaning(e.target.checked);
                    if (!e.target.checked) setCleaningDone(false);
                  }}
                  style={{ marginTop: '2px', width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--color-navy)' }}
                />
                <div>
                  <div style={{ fontWeight: '700', fontSize: '13px', color: 'var(--color-navy)' }}>
                    {language === 'kn'
                      ? 'ಧ್ವನಿ ಶುದ್ಧೀಕರಣ ಮತ್ತು ಸುಧಾರಣೆ ಅಗತ್ಯವಿದೆ (DeepFilterNet AI)'
                      : 'Voice Cleaning & Enhancement Required (DeepFilterNet AI)'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '3px' }}>
                    {language === 'kn'
                      ? 'ಹಿನ್ನೆಲೆ ಶಬ್ದ ತೆಗೆದು ಧ್ವನಿ ಸ್ಪಷ್ಟತೆ ಹೆಚ್ಚಿಸಲು DeepFilterNet 3 AI ಬಳಸಲಾಗುತ್ತದೆ. ಶಬ್ದ ತೊಂದರೆ ಇದ್ದರೆ ಮಾತ್ರ ಆರಿಸಿ.'
                      : 'DeepFilterNet 3 AI removes background noise and enhances voice clarity. Enable only if audio has noise issues.'}
                  </div>
                </div>
              </label>

              {/* ── PATH A: Clean Audio button OR done badge ─────────── */}
              {applyCleaning && (
                cleaningDone ? (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '8px',
                    padding: '10px 16px',
                    background: 'rgba(26,122,74,0.08)',
                    border: '1px solid rgba(26,122,74,0.25)',
                    borderRadius: '8px',
                    color: 'var(--color-success)',
                    fontSize: '13px', fontWeight: '700'
                  }}>
                    <CheckCircle2 size={16} />
                    <span>
                      {language === 'kn'
                        ? 'DeepFilterNet AI ಧ್ವನಿ ಶುದ್ಧೀಕರಣ ಮತ್ತು ಸುಧಾರಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ'
                        : 'Voice Cleaned & Enhanced — DeepFilterNet 3 AI Complete'}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleCleanAudio}
                    disabled={isPreprocessing}
                    style={{
                      width: '100%', padding: '0.8rem', fontWeight: '700', fontSize: '14px',
                      borderRadius: '8px', border: 'none', cursor: 'pointer',
                      background: 'linear-gradient(135deg, #0b192c 0%, #1a3a5c 100%)',
                      color: '#ffffff', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', gap: '8px',
                      boxShadow: '0 4px 12px rgba(11,25,44,0.25)'
                    }}
                  >
                    <SlidersHorizontal size={16} />
                    <span>
                      {language === 'kn'
                        ? 'ಆಡಿಯೋ ಶುದ್ಧೀಕರಿಸಿ ಮತ್ತು ಸುಧಾರಿಸಿ'
                        : 'Clean & Enhance Audio'}
                    </span>
                  </button>
                )
              )}

              {/* ── Remove + Advanced buttons row ────────────────────── */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  title="Remove Audio File"
                  style={{
                    background: 'rgba(185, 28, 28, 0.08)',
                    border: '1px solid rgba(185, 28, 28, 0.2)',
                    borderRadius: '6px',
                    color: 'var(--color-error)',
                    cursor: 'pointer',
                    padding: '6px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: '700'
                  }}
                >
                  <Trash2 size={15} />
                  <span>{language === 'kn' ? 'ಆಡಿಯೋ ಫೈಲ್ ತೆಗೆದುಹಾಕಿ' : 'Remove Audio File'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-navy)',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontSize: '12px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    boxShadow: 'var(--box-shadow-subtle)'
                  }}
                >
                  <SlidersHorizontal size={14} style={{ color: 'var(--color-saffron)' }} />
                  <span>{language === 'kn' ? 'ಸುಧಾರಿತ ಸೆಟ್ಟಿಂಗ್‌ಗಳು' : 'Advanced Engine Configuration'}</span>
                  <span style={{ fontSize: '9px', verticalAlign: 'middle' }}>{showAdvancedSettings ? '▲' : '▼'}</span>
                </button>
              </div>

              {showAdvancedSettings && (
                <div className="transcription-settings-card" style={{ marginTop: '0.5rem', background: '#f8fafc', border: '1px solid var(--color-border)', borderRadius: '10px', padding: '1.25rem' }}>
                  <h4 className="settings-title" style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <SlidersHorizontal size={16} style={{ color: 'var(--color-saffron)' }} />
                    <span>{language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಮತ್ತು ವಿಶ್ಲೇಷಣೆ ಮಾದರಿ ಸಂರಚನೆ' : 'Voice ASR & Language Model Configuration'}</span>
                  </h4>
                  <div className="settings-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                    <div className="settings-field">
                      <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block', textTransform: 'uppercase' }}>
                        {language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಮಾದರಿ (ASR Engine)' : 'ASR Engine Model'}
                      </label>
                      <CustomSelect value={transcriptionModel} onChange={(val) => setTranscriptionModel(val)}
                        options={[
                          { value: 'gemini-3.5-flash', label: 'Google Gemini 3.5 Flash (Recommended)' },
                          { value: 'gemini-2.5-pro', label: 'Google Gemini 2.5 Pro' },
                          { value: 'gemini-2.5-flash', label: 'Google Gemini 2.5 Flash' }
                        ]}
                      />
                    </div>
                    <div className="settings-field">
                      <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block', textTransform: 'uppercase' }}>
                        {language === 'kn' ? 'ಪತ್ರ ರಚನೆ ಮಾದರಿ (Letter Model)' : 'Letter Gen Model'}
                      </label>
                      <CustomSelect value={letterModel} onChange={(val) => setLetterModel(val)}
                        options={[
                          { value: 'gemini-2.5-flash', label: 'Google Gemini 2.5 Flash (Recommended)' },
                          { value: 'gemini-3.5-flash', label: 'Google Gemini 3.5 Flash' },
                          { value: 'gemini-2.5-pro', label: 'Google Gemini 2.5 Pro' }
                        ]}
                      />
                    </div>
                    <div className="settings-field">
                      <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block', textTransform: 'uppercase' }}>
                        {language === 'kn' ? 'ವಿಶ್ಲೇಷಣೆ ಮಾದರಿ (Extraction Model)' : 'Extraction Model'}
                      </label>
                      <CustomSelect value={extractionModel} onChange={(val) => setExtractionModel(val)}
                        options={[
                          { value: 'gemini-2.5-flash', label: 'Google Gemini 2.5 Flash (Recommended)' },
                          { value: 'gemini-3.5-flash', label: 'Google Gemini 3.5 Flash' },
                          { value: 'gemini-2.5-pro', label: 'Google Gemini 2.5 Pro' }
                        ]}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Action Row: Process Statement — inside card, no floating gap on desktop */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px', paddingTop: '0.75rem', borderTop: '1px solid var(--color-border)' }}>
                {applyCleaning && !cleaningDone && (
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                    {language === 'kn' ? '← ಮೊದಲು "ಆಡಿಯೋ ಶುದ್ಧೀಕರಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ' : '← Click "Clean Audio" first'}
                  </span>
                )}
                {/* Transcription Language Selector */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f1f5f9', borderRadius: '8px', padding: '4px 8px', border: '1px solid var(--color-border)' }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                    {language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಭಾಷೆ:' : 'Transcribe to:'}
                  </span>
                  {[{code:'kn',label:'ಕನ್ನಡ'},{code:'en',label:'English'},{code:'hi',label:'हिन्दी'}].map(opt => (
                    <button key={opt.code} type="button"
                      onClick={() => setTranscriptionLanguage && setTranscriptionLanguage(opt.code)}
                      style={{
                        padding: '3px 10px', borderRadius: '5px', border: 'none', cursor: 'pointer',
                        fontSize: '11.5px', fontWeight: '700', transition: 'all 0.15s',
                        background: transcriptionLanguage === opt.code ? 'var(--color-saffron, #e67e22)' : 'transparent',
                        color: transcriptionLanguage === opt.code ? '#fff' : 'var(--color-text-secondary)'
                      }}>
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleProcessAudio}
                  className="btn btn-secondary"
                  disabled={applyCleaning && !cleaningDone}
                >
                  <span>{language === 'kn' ? 'ಆಡಿಯೋ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಿ' : 'Process Statement'}</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AudioCapture;
