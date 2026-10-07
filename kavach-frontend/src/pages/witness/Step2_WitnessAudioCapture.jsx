import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  Mic,
  Upload,
  Square,
  FileAudio,
  Trash2,
  ArrowLeft,
  SlidersHorizontal,
  CheckCircle2,
  Radio,
  Globe
} from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { PoliceWorkstationLoading } from '../../components/common/PoliceWorkstationLoading';
import { formatAudioDisplayName } from '../../utils/audioUtils';

// Audio URL Resolver (matches Inquest & Panchanama modules)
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

// Custom Audio Player component matching Police Workstation design system
const CustomAudioPlayer = ({ url, fileName, fileSize, cleaningDone }) => {
  const resolvedSrc = resolveAudioUrl(url);
  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        boxShadow: 'var(--box-shadow-subtle)',
        width: '100%',
        boxSizing: 'border-box'
      }}
    >
      {/* Player Header Info */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1rem',
          flexWrap: 'wrap',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: 'rgba(212, 134, 11, 0.12)',
              color: 'var(--color-saffron)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <FileAudio size={22} />
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-navy)' }}>
              {formatAudioDisplayName(fileName, 'witness')}
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              {fileSize ? `${(fileSize / (1024 * 1024)).toFixed(2)} MB` : '16kHz PCM Audio'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {cleaningDone ? (
            <span
              style={{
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
              }}
            >
              <CheckCircle2 size={13} />
              <span>Voice Cleaned (DeepFilterNet 3 AI)</span>
            </span>
          ) : (
            <span
              style={{
                background: 'rgba(11, 25, 44, 0.05)',
                color: 'var(--color-navy)',
                border: '1px solid var(--color-border)',
                padding: '3px 10px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: '600',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Radio size={13} style={{ color: 'var(--color-saffron)' }} />
              <span>Original Audio (Path B - Direct Mode)</span>
            </span>
          )}
        </div>
      </div>

      {/* Native Audio Console Box with Range Scrubbing */}
      <div
        style={{
          background: '#f8fafc',
          padding: '10px 14px',
          borderRadius: '8px',
          border: '1px solid var(--color-border)'
        }}
      >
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

export const Step2_WitnessAudioCapture = ({
  audioFile,
  setAudioFile,
  audioUrl,
  setAudioUrl,
  onBack,
  onTranscribeComplete,
  setGlobalLoading,
  setGlobalLoadingMessage
}) => {
  const { language } = useLanguage();

  // Local UI & Processing States
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [isPreprocessing, setIsPreprocessing] = useState(false);
  const [serverCleanedAudioPath, setServerCleanedAudioPath] = useState('');
  const [previewMp3ServerPath, setPreviewMp3ServerPath] = useState('');
  const [applyCleaning, setApplyCleaning] = useState(false);
  const [cleaningDone, setCleaningDone] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [transcriptionLanguage, setTranscriptionLanguage] = useState('kn');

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
  }, [isRecording]);

  // Synchronize incoming audioUrl
  useEffect(() => {
    if (audioUrl && !serverCleanedAudioPath) {
      setServerCleanedAudioPath(audioUrl);
    }
  }, [audioUrl]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // ── Microphone Recording ───────────────────────────────────────────────────
  const handleStartRecording = async () => {
    setAudioUrl(null);
    setAudioFile(null);
    setRecordTime(0);
    setError('');
    setServerCleanedAudioPath('');
    setPreviewMp3ServerPath('');
    setCleaningDone(false);

    try {
      const options = { mimeType: 'audio/webm' };
      let recorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch (e) {
        recorder = new MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const fileExt = (recorder.mimeType || 'audio/webm').split('/')[1]?.split(';')[0] || 'webm';
        const file = new File([audioBlob], `witness_recorded_${Date.now()}.${fileExt}`, { type: audioBlob.type });

        handleFile(file);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start(100);
      setIsRecording(true);
    } catch (err) {
      console.error('Microphone access denied:', err);
      setError(
        language === 'kn'
          ? 'ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ.'
          : 'Microphone permission denied. Please allow microphone access in browser settings.'
      );
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // ── Drag & Drop Handlers ───────────────────────────────────────────────────
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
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

  // ── File Intake & MP3 Background Pre-conversion ────────────────────────────
  const handleFile = async (file) => {
    setError('');
    setServerCleanedAudioPath('');
    setPreviewMp3ServerPath('');
    setCleaningDone(false);

    // Show immediate local preview
    const localUrl = URL.createObjectURL(file);
    setAudioFile(file);
    setAudioUrl(localUrl);

    // Background pre-convert to seekable server MP3 proxy URL (enables 100% reliable Range seeking)
    try {
      const token = localStorage.getItem('kavach_token');
      const prepData = new FormData();
      prepData.append('file', file);
      prepData.append('apply_cleaning', 'false');
      const prepResp = await axios.post(`${API_BASE_URL}/api/v1/witness/preprocess_audio`, prepData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: token ? `Bearer ${token}` : ''
        },
        timeout: 600000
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
    setAudioFile(null);
    setAudioUrl(null);
    setServerCleanedAudioPath('');
    setPreviewMp3ServerPath('');
    setCleaningDone(false);
    setRecordTime(0);
    setError('');
  };

  // ── DeepFilterNet cleaning — calls /api/v1/witness/preprocess_audio ────────
  const handleCleanAudio = async () => {
    if (!audioFile) return;
    setIsPreprocessing(true);
    setError('');
    const token = localStorage.getItem('kavach_token');
    const formData = new FormData();
    formData.append('file', audioFile);
    formData.append('apply_cleaning', 'true');

    try {
      const response = await axios.post(`${API_BASE_URL}/api/v1/witness/preprocess_audio`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: token ? `Bearer ${token}` : ''
        },
        timeout: 600000
      });
      if (response.data && response.data.status === 'success') {
        const wavPath = response.data.cleaned_audio_path;
        const mp3Path = response.data.preview_audio_path;
        setServerCleanedAudioPath(wavPath);
        setPreviewMp3ServerPath(mp3Path);

        const mp3FullUrl = `${API_BASE_URL}${mp3Path}`;
        setAudioUrl(mp3FullUrl);
        const baseName = audioFile.name ? audioFile.name.replace(/\.[^/.]+$/, '') : 'audio';
        const cleanedName = `cleaned_${baseName}.mp3`;
        setAudioFile(new File([audioFile], cleanedName, { type: 'audio/mpeg' }));
        setCleaningDone(true);
      }
    } catch (err) {
      console.error('Witness audio cleaning failed:', err);
      setError(
        language === 'kn'
          ? 'ಧ್ವನಿ ಶುದ್ಧೀಕರಣ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Audio cleaning failed. Please try again.'
      );
    } finally {
      setIsPreprocessing(false);
    }
  };

  // ── Process Statement: Transcribe using /api/v1/witness/transcribe ─────────
  const handleProcessAudio = async () => {
    const activePath = serverCleanedAudioPath || audioUrl;
    if (!audioFile && !activePath) return;

    setProcessing(true);
    setError('');

    try {
      let finalCleanedPath = serverCleanedAudioPath || (audioUrl && !audioUrl.startsWith('blob:') ? audioUrl : '');
      let finalPreviewPath = previewMp3ServerPath;
      const token = localStorage.getItem('kavach_token');

      // If no cleaning selected — convert original file to seekable MP3 first
      if (!applyCleaning && !finalCleanedPath && audioFile) {
        const prepData = new FormData();
        prepData.append('file', audioFile);
        prepData.append('apply_cleaning', 'false');
        const prepResp = await axios.post(`${API_BASE_URL}/api/v1/witness/preprocess_audio`, prepData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: token ? `Bearer ${token}` : ''
          },
          timeout: 600000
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

      // Transcribe using server audio path
      const formData = new FormData();
      if (finalCleanedPath) {
        let cleanPath = finalCleanedPath;
        if (cleanPath && typeof cleanPath === 'string' && cleanPath.includes('/api/v1/witness/audio/')) {
          cleanPath = cleanPath.substring(cleanPath.indexOf('/api/v1/witness/audio/'));
        }
        formData.append('cleaned_audio_path', cleanPath);
      }
      if (audioFile) {
        formData.append('audio_file', audioFile);
      }
      formData.append('model_name', 'gemini-3.5-flash');
      formData.append('transcription_language', transcriptionLanguage);

      const response = await axios.post(`${API_BASE_URL}/api/v1/witness/transcribe`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: token ? `Bearer ${token}` : ''
        },
        timeout: 600000
      });

      if (response.data && response.data.status === 'success') {
        const data = response.data;
        const geminiText = data.transcript || data.results?.['google-gemini']?.transcript || '';

        const rawPermanent = data.cleaned_audio_path || finalPreviewPath || finalCleanedPath;
        const permanentAudio =
          rawPermanent && typeof rawPermanent === 'string' && !rawPermanent.startsWith('blob:')
            ? rawPermanent
            : data.cleaned_audio_path || '';
        if (permanentAudio) {
          const fullUrl = permanentAudio.startsWith('http')
            ? permanentAudio
            : `${API_BASE_URL}${permanentAudio.startsWith('/') ? '' : '/'}${permanentAudio}`;
          setAudioUrl(fullUrl);
        }

        const cleanedText = geminiText.replace(/\*\*/g, '').replace(/\*/g, '');
        onTranscribeComplete(cleanedText, permanentAudio);
      } else {
        throw new Error('Invalid response from server');
      }
    } catch (err) {
      console.error('Witness statement transcription failed:', err);
      const isTimeout = err.code === 'ECONNABORTED' || err.message?.includes('timeout');
      const errorMsg = isTimeout
        ? language === 'kn'
          ? 'ಸರ್ವರ್ ಪ್ರತಿಕ್ರಿಯಿಸಲು ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿದೆ (10 ನಿಮಿಷ ಮೀರಿದೆ). ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Server taking longer than expected (10m timeout). Please click to retry.'
        : err.response?.data?.detail || err.message;
      setError(
        language === 'kn'
          ? 'ಲಿಪ್ಯಂತರ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ವಿಫಲವಾಗಿದೆ: ' + errorMsg
          : 'Transcription failed: ' + errorMsg
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="step-container" style={{ width: '100%', boxSizing: 'border-box' }}>
      {/* ── Rich Loading Modals ────────────────────────────────────────────── */}
      {isPreprocessing ? (
        <PoliceWorkstationLoading mode="audio" />
      ) : processing ? (
        <PoliceWorkstationLoading mode="transcription" />
      ) : (
        <>
          {/* Error Alert Box */}
          {error && (
            <div
              style={{
                backgroundColor: 'rgba(185, 28, 28, 0.08)',
                borderLeft: '4px solid var(--color-error)',
                color: 'var(--color-error)',
                padding: '1rem',
                borderRadius: 'var(--border-radius)',
                marginBottom: '1.5rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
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

          {/* ── Dual Options Grid: Exact AudioCapture Design ──────────────────── */}
          <div className="audio-options-grid">
            {/* Card 1: Record Live Mic */}
            <div className={`audio-card ${isRecording ? 'recording-active' : ''}`}>
              <div className="audio-icon-wrapper">
                {isRecording && <div className="mic-pulse-ring" />}
                <Mic size={36} style={{ color: isRecording ? 'var(--color-error)' : 'inherit', zIndex: 2 }} />
              </div>
              <h3 className="audio-card-title">
                {language === 'kn' ? 'ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ' : 'Record Audio'}
              </h3>
              <p className="audio-card-desc">
                {language === 'kn'
                  ? 'ಸಾಕ್ಷಿದಾರರ ಮೌಖಿಕ ಹೇಳಿಕೆಯನ್ನು ನೇರವಾಗಿ ಮೈಕ್ರೋಫೋನ್ ಮೂಲಕ ರೆಕಾರ್ಡ್ ಮಾಡಿ.'
                  : 'Record verbal statement directly from the witness using microphone.'}
              </p>

              {isRecording ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.75rem',
                    width: '100%'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Radio size={16} className="spin" style={{ color: 'var(--color-error)' }} />
                    <span className="recording-timer">{formatTime(recordTime)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="btn record-btn-pulsing"
                    style={{ padding: '0.65rem 1.5rem', borderRadius: '8px', fontSize: '13px', fontWeight: '700' }}
                  >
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

            {/* Card 2: Upload File Dropzone */}
            <div className="audio-card">
              <div className="audio-icon-wrapper">
                <Upload size={36} />
              </div>
              <h3 className="audio-card-title">
                {language === 'kn' ? 'ಆಡಿಯೋ ಫೈಲ್ ಅಪ್ಲೋಡ್ ಮಾಡಿ' : 'Upload Audio'}
              </h3>
              <p className="audio-card-desc">
                {language === 'kn'
                  ? 'ಸಾಕ್ಷಿದಾರರಿಂದ ಮೊಬೈಲ್ ಅಥವಾ ರೆಕಾರ್ಡರ್ ಮುಖಾಂತರ ದಾಖಲಿಸಿದ ಫೈಲ್ ಅಪ್ಲೋಡ್ ಮಾಡಿ.'
                  : 'Upload pre-recorded statements from field recording devices or mobile audio.'}
              </p>

              <div
                className={`upload-dropzone ${dragActive ? 'dragover' : ''}`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => document.getElementById('witness-audio-upload-input').click()}
              >
                <input
                  type="file"
                  id="witness-audio-upload-input"
                  style={{ display: 'none' }}
                  accept="audio/*,video/*"
                  onChange={handleFileChange}
                />
                <FileAudio size={28} style={{ color: 'var(--color-navy)', opacity: 0.7 }} />
                <span style={{ fontSize: '13px', color: 'var(--color-navy)', fontWeight: '700' }}>
                  {language === 'kn'
                    ? 'ಫೈಲ್ ಎಳೆದು ಹಾಕಿ ಅಥವಾ ಬ್ರೌಸ್ ಮಾಡಲು ಕ್ಲಿಕ್ ಮಾಡಿ'
                    : 'Drag & drop file here or click to browse'}
                </span>
                <div
                  style={{
                    display: 'flex',
                    gap: '6px',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    marginTop: '4px'
                  }}
                >
                  {['MP3', 'WAV', 'M4A', 'OGG', 'MP4'].map((ext) => (
                    <span
                      key={ext}
                      style={{
                        fontSize: '10px',
                        background: 'rgba(13,33,55,0.06)',
                        color: 'var(--color-navy)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontWeight: '700'
                      }}
                    >
                      {ext}
                    </span>
                  ))}
                  <span style={{ fontSize: '10px', color: 'var(--color-text-secondary)', padding: '2px 4px' }}>
                    Max 100MB
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Audio Player + Controls Card ──────────────────────────────────── */}
          {(audioFile || audioUrl) && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                background: '#ffffff',
                border: '1px solid var(--color-border)',
                borderRadius: '14px',
                padding: '1.5rem',
                boxShadow: 'var(--box-shadow-subtle)',
                marginTop: '1.5rem'
              }}
            >
              <CustomAudioPlayer
                url={audioUrl}
                fileName={audioFile?.name || 'witness_statement.wav'}
                fileSize={audioFile?.size || null}
                cleaningDone={cleaningDone}
              />

              {/* ── Voice Cleaning Checkbox ──────────────────────────────── */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  cursor: 'pointer',
                  padding: '12px 16px',
                  border: `1px solid ${applyCleaning ? 'rgba(13,33,55,0.35)' : 'var(--color-border)'}`,
                  borderRadius: '10px',
                  background: applyCleaning ? 'rgba(13,33,55,0.04)' : '#f8fafc',
                  transition: 'all 0.2s'
                }}
              >
                <input
                  type="checkbox"
                  checked={applyCleaning}
                  onChange={(e) => {
                    setApplyCleaning(e.target.checked);
                    if (!e.target.checked) setCleaningDone(false);
                  }}
                  style={{
                    marginTop: '2px',
                    width: '16px',
                    height: '16px',
                    cursor: 'pointer',
                    accentColor: 'var(--color-navy)'
                  }}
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

              {/* ── Clean Audio Button OR Done Badge ──────────────────────── */}
              {applyCleaning &&
                (cleaningDone ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 16px',
                      background: 'rgba(26,122,74,0.08)',
                      border: '1px solid rgba(26,122,74,0.25)',
                      borderRadius: '8px',
                      color: 'var(--color-success)',
                      fontSize: '13px',
                      fontWeight: '700'
                    }}
                  >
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
                      width: '100%',
                      padding: '0.8rem',
                      fontWeight: '700',
                      fontSize: '14px',
                      borderRadius: '8px',
                      border: 'none',
                      cursor: 'pointer',
                      background: 'linear-gradient(135deg, #0b192c 0%, #1a3a5c 100%)',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 12px rgba(11,25,44,0.25)'
                    }}
                  >
                    <SlidersHorizontal size={16} />
                    <span>
                      {language === 'kn' ? 'ಆಡಿಯೋ ಶುದ್ಧೀಕರಿಸಿ ಮತ್ತು ಸುಧಾರಿಸಿ' : 'Clean & Enhance Audio'}
                    </span>
                  </button>
                ))}

              {/* ── Action Row: Remove + Transcribe Language Selector + Process Statement ── */}
              <div
                className="mobile-action-dock"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid var(--color-border)'
                }}
              >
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

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  {applyCleaning && !cleaningDone && (
                    <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                      {language === 'kn' ? '← ಮೊದಲು "ಆಡಿಯೋ ಶುದ್ಧೀಕರಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ' : '← Click "Clean Audio" first'}
                    </span>
                  )}

                  {/* Transcription Language Selector */}
                  <div className="language-pill-group">
                    <div className="language-pill-label">
                      <Globe size={13} style={{ color: 'var(--color-saffron)' }} />
                      <span>{language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಭಾಷೆ:' : 'TRANSCRIBE TO:'}</span>
                    </div>
                    <div className="language-pill-options">
                      {[
                        { code: 'kn', label: 'ಕನ್ನಡ' },
                        { code: 'en', label: 'English' },
                        { code: 'hi', label: 'हिन्दी' }
                      ].map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setTranscriptionLanguage(opt.code)}
                          className={transcriptionLanguage === opt.code ? 'active' : ''}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleProcessAudio}
                    className="btn btn-secondary"
                    disabled={applyCleaning && !cleaningDone}
                    style={{
                      padding: '0.65rem 1.5rem',
                      fontSize: '13.5px',
                      fontWeight: '700'
                    }}
                  >
                    <span>{language === 'kn' ? 'ಹೇಳಿಕೆ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಿ' : 'Process Statement'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Back Navigation Button ────────────────────────────────────────── */}
          <div
            className="action-bar mobile-action-dock"
            style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', marginTop: '1.5rem' }}
          >
            <button type="button" onClick={onBack} className="btn btn-outline">
              <ArrowLeft size={16} />
              <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default Step2_WitnessAudioCapture;
