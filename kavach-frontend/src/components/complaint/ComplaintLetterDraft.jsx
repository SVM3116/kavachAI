import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { INCIDENT_NATURES } from '../../data/hardcoded';
import { Printer, ArrowLeft, ArrowRight, AlertCircle, Save, FileText, CheckCircle, CheckCircle2, UserCheck, Building, MapPin, Tag, Edit3, Mic, Upload, Plus, RefreshCw, Loader2, Volume2, X, PlusCircle, Sparkles } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { PoliceWorkstationLoading } from '../common/PoliceWorkstationLoading';
import { fmtISTDate } from '../../utils/istTime';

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

export const ComplaintLetterDraft = ({ onBack, onComplete, initialData, setExtractedData, onSaveDraft, letterText, setLetterText, transcriptText, setTranscriptText, letterLanguage = 'kn' }) => {
  const { language, t } = useLanguage();
  const { user } = useAuth();

  // Language-aware section labels for the letter structure
  const LABELS = {
    kn: {
      place: 'ಸ್ಥಳ',
      date: 'ದಿನಾಂಕ',
      to: 'ಗೆ,',
      complainant: 'ಫಿರ್ಯಾದಿದಾರರು:',
      salutation: 'ಮಾನ್ಯರೇ,',
      subject: 'ವಿಷಯ:',
      thanking: 'ಧನ್ಯವಾದಗಳೊಂದಿಗೆ,',
      closing: 'ತಮ್ಮ ವಿಶ್ವಾಸಿ,',
    },
    en: {
      place: 'Place',
      date: 'Date',
      to: 'To,',
      complainant: 'Complainant:',
      salutation: 'Sir/Madam,',
      subject: 'Subject:',
      thanking: 'Thanking you,',
      closing: 'Yours faithfully,',
    },
    hi: {
      place: 'स्थान',
      date: 'दिनांक',
      to: 'सेवा में,',
      complainant: 'फरियादी:',
      salutation: 'मान्यवर,',
      subject: 'विषय:',
      thanking: 'धन्यवाद सहित,',
      closing: 'आपका विश्वासी,',
    },
  };
  const effectiveLang = initialData?.letterLanguage || initialData?.letter_language || letterLanguage || 'kn';
  const L = LABELS[effectiveLang] || LABELS.kn;
  
  const [printTriggered, setPrintTriggered] = useState(false);
  const [activeSection, setActiveSection] = useState(null);

  // ── Supplementary Audio & Letter Amendment State ─────────────────────────
  const [showAppendModal, setShowAppendModal] = useState(false);
  const [suppRecording, setSuppRecording] = useState(false);
  const [suppAudioBlob, setSuppAudioBlob] = useState(null);
  const [suppAudioUrl, setSuppAudioUrl] = useState('');
  const [suppTranscript, setSuppTranscript] = useState('');
  const [isTranscribingSupp, setIsTranscribingSupp] = useState(false);
  const [isAmendingLetter, setIsAmendingLetter] = useState(false);
  const [suppError, setSuppError] = useState('');
  const [suppSuccessMsg, setSuppSuccessMsg] = useState('');
  const [suppRecordTime, setSuppRecordTime] = useState(0);
  const [suppTotalDuration, setSuppTotalDuration] = useState(0);
  const [suppPlaybackTime, setSuppPlaybackTime] = useState(0);

  useEffect(() => {
    let timer;
    if (suppRecording) {
      setSuppRecordTime(0);
      setSuppPlaybackTime(0);
      timer = setInterval(() => {
        setSuppRecordTime(prev => {
          const next = prev + 1;
          setSuppTotalDuration(next);
          return next;
        });
      }, 1000);
    } else {
      clearInterval(timer);
    }
    return () => clearInterval(timer);
  }, [suppRecording]);

  const formatTime = (secs) => {
    if (!secs || isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleAudioLoadedMetadata = (e) => {
    const audio = e.target;
    if (!audio) return;
    if (audio.duration === Infinity) {
      audio.currentTime = 1e101;
      audio.ontimeupdate = () => {
        audio.ontimeupdate = (ev) => {
          setSuppPlaybackTime(Math.floor(ev.target.currentTime));
        };
        audio.currentTime = 0;
        if (audio.duration && isFinite(audio.duration)) {
          setSuppTotalDuration(Math.round(audio.duration));
        }
      };
    } else if (audio.duration && isFinite(audio.duration)) {
      setSuppTotalDuration(Math.round(audio.duration));
    }
  };

  const suppMediaRecorderRef = useRef(null);
  const suppAudioChunksRef = useRef([]);
  const suppStreamRef = useRef(null);

  const startSuppRecording = async () => {
    try {
      setSuppError('');
      setSuppAudioBlob(null);
      setSuppAudioUrl('');
      setSuppPlaybackTime(0);
      setSuppTotalDuration(0);
      setSuppTranscript('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      suppStreamRef.current = stream;
      suppAudioChunksRef.current = [];

      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      } catch (e) {
        recorder = new MediaRecorder(stream);
      }
      suppMediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          suppAudioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const ext = mime.includes('webm') ? 'webm' : (mime.includes('ogg') ? 'ogg' : 'wav');
        const audioBlob = new Blob(suppAudioChunksRef.current, { type: mime });
        const audioUrl = URL.createObjectURL(audioBlob);
        setSuppAudioBlob(audioBlob);
        setSuppAudioUrl(audioUrl);
        setSuppPlaybackTime(0);
        setSuppTotalDuration(prev => prev > 0 ? prev : suppRecordTime);
        transcribeSupplementaryAudio(audioBlob, ext);

        // Safely release microphone tracks inside onstop after all data chunks are captured!
        if (suppStreamRef.current) {
          suppStreamRef.current.getTracks().forEach(track => track.stop());
          suppStreamRef.current = null;
        }
      };

      // Continuous 100ms chunking ensures zero audio data loss in buffers
      recorder.start(100);
      setSuppRecording(true);
    } catch (err) {
      console.error('Recording failed:', err);
      setSuppError(language === 'kn' ? 'ಮೈಕ್ರೋಫೋನ್ ಪ್ರವೇಶಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.' : 'Could not access microphone.');
    }
  };

  const stopSuppRecording = () => {
    if (suppMediaRecorderRef.current && suppRecording) {
      suppMediaRecorderRef.current.stop();
      setSuppRecording(false);
      // NOTE: Stream tracks are stopped inside onstop callback to prevent cutting off audio!
    }
  };

  const transcribeSupplementaryAudio = async (blob, fileExt = 'webm') => {
    if (!blob) return;
    try {
      setIsTranscribingSupp(true);
      setSuppError('');
      const filename = `supplementary_audio.${fileExt}`;
      const formData = new FormData();
      formData.append('audio_file', blob, filename);
      formData.append('file', blob, filename);
      formData.append('apply_cleaning', 'true');
      formData.append('transcription_language', effectiveLang);

      const transcribeRes = await axios.post(`${API_BASE_URL}/api/v1/complaint/transcribe`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const transcript = transcribeRes.data?.transcript || transcribeRes.data?.raw_transcript || '';
      if (transcript) {
        setSuppTranscript(transcript);
      }
      if (transcribeRes.data?.cleaned_audio_path) {
        const serverMp3Url = resolveAudioUrl(transcribeRes.data.cleaned_audio_path);
        setSuppAudioUrl(serverMp3Url);
      }
    } catch (err) {
      console.error('Supplementary transcribe error:', err);
      setSuppError(language === 'kn' ? 'ಧ್ವನಿ ಪರಿವರ್ತನೆ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಪಠ್ಯವನ್ನು ನೇರವಾಗಿ ಟೈಪ್ ಮಾಡಿ.' : 'Transcription failed. Please enter the statement text directly.');
    } finally {
      setIsTranscribingSupp(false);
    }
  };

  const handleSuppFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const ext = file.name ? file.name.split('.').pop().toLowerCase() : 'mp3';
      const audioUrl = URL.createObjectURL(file);
      setSuppAudioBlob(file);
      setSuppAudioUrl(audioUrl);
      setSuppError('');
      setSuppPlaybackTime(0);

      const tempAudio = new Audio(audioUrl);
      tempAudio.onloadedmetadata = () => {
        if (tempAudio.duration && isFinite(tempAudio.duration)) {
          setSuppTotalDuration(Math.round(tempAudio.duration));
        } else if (tempAudio.duration === Infinity) {
          tempAudio.currentTime = 1e101;
          tempAudio.ontimeupdate = () => {
            tempAudio.ontimeupdate = null;
            tempAudio.currentTime = 0;
            if (tempAudio.duration && isFinite(tempAudio.duration)) {
              setSuppTotalDuration(Math.round(tempAudio.duration));
            }
          };
        }
      };

      transcribeSupplementaryAudio(file, ext);
    }
  };

  const handleAmendLetterProcess = async () => {
    try {
      setSuppError('');
      let finalSuppTranscript = suppTranscript;

      if (suppAudioBlob && (!finalSuppTranscript || !finalSuppTranscript.trim())) {
        setIsTranscribingSupp(true);
        const mime = suppAudioBlob.type || '';
        const ext = mime.includes('webm') ? 'webm' : (mime.includes('ogg') ? 'ogg' : (mime.includes('wav') ? 'wav' : 'mp3'));
        const filename = `supplementary_audio.${ext}`;
        const formData = new FormData();
        formData.append('audio_file', suppAudioBlob, filename);
        formData.append('file', suppAudioBlob, filename);
        formData.append('apply_cleaning', 'true');
        formData.append('transcription_language', effectiveLang);

        const transcribeRes = await axios.post(`${API_BASE_URL}/api/v1/complaint/transcribe`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        finalSuppTranscript = transcribeRes.data?.transcript || transcribeRes.data?.raw_transcript || '';
        setSuppTranscript(finalSuppTranscript);
        setIsTranscribingSupp(false);
      }

      if (!finalSuppTranscript || !finalSuppTranscript.trim()) {
        setSuppError(language === 'kn' ? 'ದಯವಿಟ್ಟು ಧ್ವನಿ ಧ್ವನಿಮುದ್ರಿಸಿ ಅಥವಾ ಪಠ್ಯ ನಮೂದಿಸಿ' : 'Please record audio or enter text.');
        setIsTranscribingSupp(false);
        return;
      }

      setIsAmendingLetter(true);
      const currentLetter = compileFullLetter();

      const amendRes = await axios.post(`${API_BASE_URL}/api/v1/complaint/amend_letter`, {
        existing_letter: currentLetter,
        supplementary_transcript: finalSuppTranscript,
        letter_language: effectiveLang,
        model: 'gemini-3.5-flash'
      });

      const amendedText = amendRes.data?.amended_letter || amendRes.data?.formal_complaint_letter;
      if (amendedText) {
        prevRawTextRef.current = amendedText;
        setLetterText(amendedText);

        const fresh = parseLetterSections(amendedText);
        if (fresh.narrativeBody) setNarrativeBody(fresh.narrativeBody);
        if (fresh.complainantLine) setComplainantLine(fresh.complainantLine);
        if (fresh.subjectText) setSubjectText(fresh.subjectText);
        if (fresh.recipientInfo) setRecipientText(fresh.recipientInfo);
        if (fresh.place) setMetaPlace(fresh.place);
        if (fresh.date) setMetaDate(fresh.date);
        if (fresh.signatoryName) setSignatoryName(fresh.signatoryName);

        if (setExtractedData) {
          setExtractedData(prev => ({
            ...prev,
            formalComplaintLetter: amendedText,
            complaintLetter: amendedText,
            firContents: fresh.narrativeBody || prev?.firContents
          }));
        }

        if (setTranscriptText && transcriptText) {
          const updatedFullTranscript = `${transcriptText}\n\n[SUPPLEMENTARY STATEMENT - ${fmtISTDate(new Date())}]:\n${finalSuppTranscript}`;
          setTranscriptText(updatedFullTranscript);
        }

        setSuppSuccessMsg(language === 'kn' ? '✓ ದೂರು ಪತ್ರವನ್ನು ಯಶಸ್ವಿಯಾಗಿ ನವೀಕರಿಸಲಾಗಿದೆ!' : '✓ Formal complaint letter updated successfully!');
        setTimeout(() => {
          setShowAppendModal(false);
          setSuppAudioBlob(null);
          setSuppAudioUrl('');
          setSuppTranscript('');
          setSuppSuccessMsg('');
        }, 1200);
      }
    } catch (err) {
      console.error('Amend letter error:', err);
      setSuppError(err.response?.data?.detail || err.message || 'Failed to update complaint letter.');
    } finally {
      setIsTranscribingSupp(false);
      setIsAmendingLetter(false);
    }
  };

  // Helper to parse AI generated raw complaint letter into exact clean section fields
  const parseLetterSections = (overrideText = null) => {
    let rawText = overrideText || letterText || initialData?.formalComplaintLetter || initialData?.complaintLetter || '';
    // Strip markdown bolding and headings from rawText for clean, resilient section parsing
    const cleanRaw = rawText ? rawText.replace(/\*\*/g, '').replace(/^#+\s*/gm, '') : '';
    
    // Default fallback values if complaintLetter is absent
    const name = initialData?.complainantName || '__________________';
    const age = initialData?.age || '___';
    const address = initialData?.address || '____________________________________';
    const desc = initialData?.firContents || '__________________________________________________________________';
    
    const natureObj = INCIDENT_NATURES.find(n => n.value === initialData?.incidentNature);
    const nature = natureObj ? (language === 'kn' ? natureObj.labelKn : natureObj.label) : null;

    const station = language === 'kn' ? user?.stationKn : user?.station;
    const district = language === 'kn' ? user?.districtKn : user?.district;
    const defaultPlace = language === 'kn' ? 'ಉದ್ಯಮಬಾಗ' : 'Station Area';
    const placeClean = station ? station.replace("ಪೊಲೀಸ್ ಠಾಣೆ", "").replace("Police Station", "").replace("ಠಾಣೆ", "").trim() : defaultPlace;
    const currentDate = fmtISTDate(new Date());

    let place = placeClean;
    let date = currentDate;
    // Language-aware default fallback values (used only when cleanRaw is absent or has no subject)
    let recipientInfo;
    let complainantLine;
    let subjectText;
    if (effectiveLang === 'en') {
      recipientInfo = `The Police Inspector / Sub-Inspector,\n${station || 'Police Station'},\n${district || ''}.`;
      complainantLine = `${name}, Age: ${age}, (Residence / Address): ${address}`;
      subjectText = nature ? `Complaint regarding ${nature}.` : 'Complaint petition regarding the incident.';
    } else if (effectiveLang === 'hi') {
      recipientInfo = `मान्य थानाधिकारी / पुलिस इंस्पेक्टर,\n${station || 'पुलिस थाना'},\n${district || ''}।`;
      complainantLine = `${name}, आयु: ${age}, (निवास / पता): ${address}`;
      subjectText = nature ? `${nature} के संबंध में शिकायत पत्र।` : 'घटना के संबंध में शिकायत पत्र।';
    } else {
      recipientInfo = `ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿಗಳು / ಪೊಲೀಸ್ ಇನ್‌ಸ್ಪೆಕ್ಟರ್,\n${station || 'ಪೊಲೀಸ್ ಠಾಣೆ'},\n${district ? `${district} ರವರಿಗೆ.` : 'ರವರಗೆ.'}`;
      complainantLine = `${name}, ವಯಸ್ಸು: ${age}, (ವಾಸಸ್ಥಳ / ವಿಳಾಸ): ${address}`;
      subjectText = nature ? `${nature} ಘಟನೆಯ ಬಗ್ಗೆ ದೂರು ಅರ್ಜಿ.` : 'ಘಟನೆಯ ಬಗ್ಗೆ ದೂರು ಅರ್ಜಿ.';
    }
    let narrativeBody = desc;
    let signatoryName = name;

    if (cleanRaw && cleanRaw.trim().length > 0) {
      // 1. Meta (Place & Date) — Kannada | English | Hindi
      const placeMatch = cleanRaw.match(/(?:ಸ್ಥಳ|Place|स्थान)\s*[:\-–—]\s*([^\n\r]+)/i);
      if (placeMatch) place = placeMatch[1].trim();

      const dateMatch = cleanRaw.match(/(?:ದಿನಾಂಕ|Date|दिनांक)\s*[:\-–—]\s*([^\n\r]+)/i);
      if (dateMatch) date = dateMatch[1].trim();

      // 2. Recipient Info — Kannada: 'ಗೆ,' | English: 'To,' | Hindi: 'सेवा में,'
      const recipientMatchKn = cleanRaw.match(/ಗೆ,?\s*\n([\s\S]*?)(?=\n(?:ಫಿರ್ಯಾದಿದಾರರು|ಮಾನ್ಯರೇ|ವಿಷಯ)\s*[:\-–—]?)/i);
      const recipientMatchEn = cleanRaw.match(/^To,?\s*\n([\s\S]*?)(?=\n(?:Complainant|Sir\/Madam|Subject)\s*[:\-–—]?)/im);
      const recipientMatchHi = cleanRaw.match(/सेवा में,?\s*\n([\s\S]*?)(?=\n(?:फरियादी|मान्यवर|विषय)\s*[:\-–—]?)/i);
      if (recipientMatchKn) recipientInfo = recipientMatchKn[1].trim();
      else if (recipientMatchEn) recipientInfo = recipientMatchEn[1].trim();
      else if (recipientMatchHi) recipientInfo = recipientMatchHi[1].trim();

      // 3. Complainant Line — Kannada | English | Hindi
      const complainantMatchKn = cleanRaw.match(/ಫಿರ್ಯಾದಿದಾರರು\s*[:\-–—]\s*([^\n\r]+)/i);
      const complainantMatchEn = cleanRaw.match(/Complainant\s*[:\-–—]\s*([^\n\r]+)/i);
      const complainantMatchHi = cleanRaw.match(/फरियादी\s*[:\-–—]\s*([^\n\r]+)/i);
      if (complainantMatchKn) complainantLine = complainantMatchKn[1].trim();
      else if (complainantMatchEn) complainantLine = complainantMatchEn[1].trim();
      else if (complainantMatchHi) complainantLine = complainantMatchHi[1].trim();

      // 4. Subject Line — Kannada: 'ವಿಷಯ:' | English: 'Subject:' | Hindi: 'विषय:'
      const subjectMatchKn = cleanRaw.match(/(?:^|\n)\s*ವಿಷಯ\s*[:\-–—]\s*([^\n\r]+)/i);
      const subjectMatchEn = cleanRaw.match(/(?:^|\n)\s*Subject\s*[:\-–—]\s*([^\n\r]+)/i);
      const subjectMatchHi = cleanRaw.match(/(?:^|\n)\s*विषय\s*[:\-–—]\s*([^\n\r]+)/i);
      if (subjectMatchKn) subjectText = subjectMatchKn[1].replace(/\*{1,3}$/, '').trim();
      else if (subjectMatchEn) subjectText = subjectMatchEn[1].replace(/\*{1,3}$/, '').trim();
      else if (subjectMatchHi) subjectText = subjectMatchHi[1].replace(/\*{1,3}$/, '').trim();

      // 5. Narrative Body — cut after Subject & Salutation, cut before Closing
      let bodyText = cleanRaw;

      // Find the end of subject line in cleanRaw
      const subMatch = cleanRaw.match(/(?:^|\n)\s*(?:ವಿಷಯ|Subject|विषय)\s*[:\-–—]\s*[^\n\r]+/i);
      let subEndIdx = -1;
      if (subMatch) {
        subEndIdx = subMatch.index + subMatch[0].length;
      }

      // Find the end of salutation in cleanRaw
      const salMatch = cleanRaw.match(/(?:^|\n)\s*(?:ಮಾನ್ಯರೇ|Sir\/Madam|मान्यवर)\s*,?\s*/i);
      let salEndIdx = -1;
      if (salMatch) {
        salEndIdx = salMatch.index + salMatch[0].length;
      }

      // Narrative body starts after whichever appears later between Subject and Salutation
      const maxCutIdx = Math.max(subEndIdx, salEndIdx);
      if (maxCutIdx > 0) {
        bodyText = cleanRaw.substring(maxCutIdx);
      }

      // Strip any residual leading salutation, subject line, or newlines
      bodyText = bodyText
        .replace(/^\s*(?:ಮಾನ್ಯರೇ|Sir\/Madam|मान्यवर)\s*,?\s*\n*/i, '')
        .replace(/^\s*(?:ವಿಷಯ|Subject|विषय)\s*[:\-–—]\s*[^\n\r]+\n*/i, '')
        .replace(/^\s*(?:ಮಾನ್ಯರೇ|Sir\/Madam|मान्यवर)\s*,?\s*\n*/i, '');

      // Determine closing cut-off — ALL languages, ALL variants
      const closingIndex = bodyText.search(
        /(?:ಧನ್ಯವಾದಗಳೊಂದಿಗೆ|ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ|ತಮ್ಮ ವಿಶ್ವಾಸಿ|Yours faithfully|Yours sincerely|Thanking [Yy]ou|Thanks|धन्यवाद सहित|धन्यवाद|आपका विश्वासी)/i
      );
      if (closingIndex !== -1) bodyText = bodyText.substring(0, closingIndex);

      bodyText = bodyText.trim();
      narrativeBody = bodyText.length > 0 ? bodyText : cleanRaw;

      // 6. Signatory Name — Kannada | English | Hindi
      const signatoryMatchKn = cleanRaw.match(/(?:ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ|ತಮ್ಮ ವಿಶ್ವಾಸಿ),?\s*\n(?:\((.*?)\)|([^\n\r]+))/i);
      const signatoryMatchEn = cleanRaw.match(/Yours faithfully,?\s*\n[\s\S]*?\n(?:\((.*?)\)|([^\n\r(]+))/i);
      const signatoryMatchHi = cleanRaw.match(/आपका विश्वासी,?\s*\n[\s\S]*?\n(?:\((.*?)\)|([^\n\r(]+))/i);
      if (signatoryMatchKn) {
        signatoryName = (signatoryMatchKn[1] || signatoryMatchKn[2] || name).replace(/[()]/g, '').trim();
      } else if (signatoryMatchEn) {
        signatoryName = (signatoryMatchEn[1] || signatoryMatchEn[2] || name).replace(/[()]/g, '').trim();
      } else if (signatoryMatchHi) {
        signatoryName = (signatoryMatchHi[1] || signatoryMatchHi[2] || name).replace(/[()]/g, '').trim();
      }
    }

    return {
      place,
      date,
      recipientInfo,
      complainantLine,
      subjectText,
      narrativeBody,
      signatoryName
    };
  };

  const parsed = parseLetterSections();
  const [metaPlace, setMetaPlace] = useState(parsed.place);
  const [metaDate, setMetaDate] = useState(parsed.date);
  const [recipientText, setRecipientText] = useState(parsed.recipientInfo);
  const [complainantLine, setComplainantLine] = useState(parsed.complainantLine);
  const [subjectText, setSubjectText] = useState(parsed.subjectText);
  const [narrativeBody, setNarrativeBody] = useState(parsed.narrativeBody);
  const [signatoryName, setSignatoryName] = useState(parsed.signatoryName);

  const prevRawTextRef = useRef('');

  // Synchronize state when a new raw letter text arrives (e.g. from Gemini API or amendment)
  useEffect(() => {
    const rawText = letterText || initialData?.formalComplaintLetter || initialData?.complaintLetter || '';
    if (!rawText || rawText.trim() === '' || rawText === prevRawTextRef.current) return;
    
    prevRawTextRef.current = rawText;

    const fresh = parseLetterSections(rawText);
    if (fresh.narrativeBody) setNarrativeBody(fresh.narrativeBody);
    if (fresh.complainantLine) setComplainantLine(fresh.complainantLine);
    if (fresh.subjectText) setSubjectText(fresh.subjectText);
    if (fresh.recipientInfo) setRecipientText(fresh.recipientInfo);
    if (fresh.place) setMetaPlace(fresh.place);
    if (fresh.date) setMetaDate(fresh.date);
    if (fresh.signatoryName) setSignatoryName(fresh.signatoryName);
  }, [letterText, initialData?.formalComplaintLetter, initialData?.complaintLetter]);

  // Compile full official complaint letter text dynamically — language-aware
  const compileFullLetter = () => {
    return `${L.place}: ${metaPlace}\n${L.date}: ${metaDate}\n\n${L.to}\n${recipientText}\n\n${L.complainant} ${complainantLine}\n\n${L.salutation}\n\n${L.subject} ${subjectText}\n\n${narrativeBody}\n\n${L.thanking}\n\n${L.closing}\n\n(${signatoryName})`;
  };

  // Debounced auto-save to PostgreSQL DB whenever officer edits letter text
  useEffect(() => {
    if (!onSaveDraft) return;
    const fullText = compileFullLetter();
    if (!fullText || fullText.trim() === '') return;
    const saveTimer = setTimeout(() => {
      onSaveDraft({ formalComplaintLetter: fullText, letterLanguage: effectiveLang, draftStep: 2 }, true);
    }, 1000);
    return () => clearTimeout(saveTimer);
  }, [metaPlace, metaDate, recipientText, complainantLine, subjectText, narrativeBody, signatoryName]);

  const [isApproved, setIsApproved] = useState(false);

  const handleApprove = () => {
    setIsApproved(true);
  };

  const handleEditLetter = () => {
    setIsApproved(false);
  };

  const handleNext = () => {
    const fullText = compileFullLetter();
    if (setExtractedData) {
      setExtractedData({
        ...initialData,
        complaintLetter: fullText,
        complainantName: signatoryName || initialData?.complainantName
      });
    }
    onComplete(fullText);
  };

  const isLetterFilled = () => {
    return metaPlace && metaDate && recipientText && complainantLine && subjectText && narrativeBody;
  };

  return (
    <div className="step-container" style={{ width: '100%' }}>
      <style>{`
        .letter-grid-container {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
          width: 100%;
          align-items: start;
        }

        .section-editor-panel {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          max-height: 78vh;
          overflow-y: auto;
          padding-right: 0.5rem;
        }

        .section-card {
          background-color: var(--color-white);
          border: 1.5px solid #e2e8f0;
          border-radius: 10px;
          padding: 1.25rem;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
          transition: all 0.2s ease;
          text-align: left;
        }

        .section-card:hover, .section-card.active-section {
          border-color: var(--color-saffron);
          box-shadow: 0 4px 12px rgba(212, 134, 11, 0.12);
        }

        .section-card.disabled-section {
          background-color: #f8fafc;
          border-color: #cbd5e1;
          opacity: 0.85;
        }

        .section-header {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-weight: 700;
          font-size: 14px;
          color: var(--color-navy);
          margin-bottom: 0.75rem;
          border-bottom: 1px solid #f1f5f9;
          padding-bottom: 0.5rem;
        }

        .section-input-group {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .section-label {
          font-size: 12px;
          font-weight: 600;
          color: var(--color-text-secondary);
        }

        .section-field-input, .section-field-textarea {
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 0.55rem 0.75rem;
          font-size: 13px;
          font-family: 'Noto Sans Kannada', sans-serif;
          color: var(--color-text-primary);
          background-color: #f8fafc;
          transition: border-color 0.2s;
        }

        .section-field-input:disabled, .section-field-textarea:disabled, .section-field-textarea-large:disabled {
          background-color: #f1f5f9 !important;
          color: #475569 !important;
          cursor: not-allowed !important;
          border-color: #cbd5e1 !important;
          opacity: 0.85;
        }

        .section-field-input:focus, .section-field-textarea:focus {
          outline: none;
          border-color: var(--color-saffron);
          background-color: #ffffff;
        }

        .section-field-textarea {
          resize: vertical;
          min-height: 95px;
          height: 100px;
          font-size: 13.5px;
          line-height: 1.6;
          padding: 8px 12px;
        }

        .section-field-textarea-large {
          resize: vertical;
          min-height: 220px;
          font-size: 14px;
          line-height: 1.8;
          padding: 10px 12px;
        }

        .draft-preview-panel {
          background-color: #1e293b !important;
          border: 1px solid #334155 !important;
          border-radius: 12px !important;
          padding: 1.5rem !important;
          box-shadow: var(--box-shadow-subtle) !important;
          display: flex !important;
          justify-content: center !important;
          align-items: flex-start !important;
          max-height: 78vh !important;
          overflow-y: auto !important;
          width: 100% !important;
        }

        .paper-document {
          background-color: #ffffff !important;
          color: #0f172a !important;
          padding: 3.5rem 2.75rem !important;
          width: 100% !important;
          max-width: 210mm !important;
          min-height: 297mm !important;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35) !important;
          font-family: 'Noto Sans Kannada', sans-serif !important;
          font-size: 14px !important;
          line-height: 1.8 !important;
          text-align: left !important;
          box-sizing: border-box !important;
          border-radius: 4px;
        }

        @media (max-width: 1024px) {
          .letter-grid-container {
            grid-template-columns: 1fr;
          }
          .section-editor-panel {
            max-height: none;
          }
        }

        @media (max-width: 768px) {
          .draft-preview-panel {
            padding: 0.5rem 0.25rem !important;
            border-radius: 8px !important;
            max-height: none !important;
          }
          .paper-document {
            padding: 1.5rem 1rem !important;
            min-height: auto !important;
            font-size: 12.5px !important;
            line-height: 1.7 !important;
            box-shadow: none !important;
            border-radius: 6px !important;
          }
          .a4-paper-sheet {
            padding: 16px 12px !important;
            font-size: 12px !important;
            border-radius: 6px !important;
          }
          .action-bar {
            flex-direction: column-reverse !important;
            align-items: stretch !important;
            gap: 1rem !important;
          }
          .action-bar > div {
            width: 100% !important;
            flex-direction: column !important;
            align-items: stretch !important;
          }
          .action-bar button {
            width: 100% !important;
            justify-content: center !important;
          }
        }
      `}</style>

      {/* Top Guidance Alert Banner */}
      <div className="no-print" style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '0.75rem',
        backgroundColor: isApproved ? '#f0fdf4' : 'var(--color-saffron-pale)', 
        border: `1px solid ${isApproved ? '#bbf7d0' : 'rgba(212, 134, 11, 0.2)'}`, 
        padding: '0.85rem 1.25rem', 
        borderRadius: 'var(--border-radius)',
        marginBottom: '1rem'
      }}>
        {isApproved ? (
          <CheckCircle size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
        ) : (
          <AlertCircle size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
        )}
        <span style={{ fontSize: '13px', fontWeight: '600', color: isApproved ? '#15803d' : 'var(--color-navy)', textAlign: 'left' }}>
          {isApproved ? (
            language === 'kn' 
              ? '✓ ದೂರು ಪತ್ರವನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ. ಎಡಭಾಗದ ವಿವರಗಳನ್ನು ಮುಚ್ಚಲಾಗಿದೆ. ಮುಂದುವರಿಯಲು "ಮುಂದೆ" ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ಮಾರ್ಪಡಿಸಲು "ತಿದ್ದುಪಡಿ ಮಾಡಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.'
              : '✓ Complaint letter has been approved. Input fields are locked. Click "Next" to proceed, or click "Edit Letter" to modify fields.'
          ) : (
            language === 'kn' 
              ? 'ಅಧಿಕೃತ ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ದೂರು ಅರ್ಜಿ ಮಾದರಿ. ಎಡಭಾಗದಲ್ಲಿ ಅಗತ್ಯ ವಿಭಾಗ ತಿದ್ದುಪಡಿ ಮಾಡಿ, ನಂತರ "ಪತ್ರ ಅನುಮೋದಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.' 
              : 'Official Karnataka Police complaint format. Edit sections on the left, then click "Approve Letter" to lock & enable Next.'
          )}
        </span>
      </div>

      {/* Main 2-Column Grid View */}
      <div className="letter-grid-container">
        
        {/* LEFT COLUMN: Section Editor Cards */}
        <div className="section-editor-panel">
          
          {/* Section 1: Meta (Place & Date) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'meta' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('meta')}
          >
            <div className="section-header">
              <MapPin size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>1. {language === 'kn' ? 'ಸ್ಥಳ ಮತ್ತು ದಿನಾಂಕ' : 'Place & Date'}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div className="section-input-group">
                <label className="section-label">{language === 'kn' ? 'ಸ್ಥಳ (Place)' : 'Place'}</label>
                <input 
                  type="text" 
                  className="section-field-input" 
                  disabled={isApproved}
                  value={metaPlace} 
                  onChange={(e) => setMetaPlace(e.target.value)} 
                  placeholder="ಉದಾ: ಉದ್ಯಮಬಾಗ"
                />
              </div>
              <div className="section-input-group">
                <label className="section-label">{language === 'kn' ? 'ದಿನಾಂಕ (Date)' : 'Date'}</label>
                <input 
                  type="text" 
                  className="section-field-input" 
                  disabled={isApproved}
                  value={metaDate} 
                  onChange={(e) => setMetaDate(e.target.value)} 
                  placeholder="DD/MM/YYYY"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Recipient Station (ಗೆ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'recipient' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('recipient')}
          >
            <div className="section-header">
              <Building size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>2. {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣಾ ವಿವರ (ಗೆ)' : 'Recipient Police Station (To)'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಗೆ ವಿವರಣೆ (ಅಧಿಕಾರಿ ಹುದ್ದೆ, ಠಾಣೆ, ಜಿಲ್ಲೆ)' : 'Recipient Address'}</label>
              <textarea 
                className="section-field-textarea" 
                rows={3} 
                disabled={isApproved}
                value={recipientText} 
                onChange={(e) => setRecipientText(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 3: Complainant Line (ಫಿರ್ಯಾದಿದಾರರು) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'complainant' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('complainant')}
          >
            <div className="section-header">
              <UserCheck size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>3. {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ವಿವರಣೆ ಸಾಲು' : 'Complainant Details Line'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು: ನಂತರ ಬರುವ ವಿವರಗಳು' : 'Complainant Line Content'}</label>
              <textarea 
                className="section-field-textarea" 
                rows={3} 
                disabled={isApproved}
                value={complainantLine} 
                onChange={(e) => setComplainantLine(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 4: Subject Line (ವಿಷಯ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'subject' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('subject')}
          >
            <div className="section-header">
              <Tag size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>4. {language === 'kn' ? 'ವಿಷಯ ಸಾಲು' : 'Subject Line'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ವಿಷಯ: ನಂತರ ಬರುವ ಸಾಲು' : 'Subject Line Text'}</label>
              <input 
                type="text" 
                className="section-field-input" 
                disabled={isApproved}
                value={subjectText} 
                onChange={(e) => setSubjectText(e.target.value)} 
                placeholder={language === 'kn' ? 'ಉದಾ: ಘಟನೆಯ ಬಗ್ಗೆ ದೂರು ಅರ್ಜಿ' : 'e.g. Complaint petition regarding incident'}
              />
            </div>
          </div>

          {/* Section 5: Narrative Body & List (ಮಾನ್ಯರೇ & ದೂರಿನ ವಿಷಯ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'narrative' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('narrative')}
          >
            <div className="section-header">
              <FileText size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>5. {language === 'kn' ? 'ದೂರಿನ ಮುಖ್ಯ ವಿಷಯ & ವಿವರಣೆ' : 'Narrative Body & Itemized List'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಘಟನೆ ವಿವರಣೆ ಮತ್ತು ವಿನಂತಿ ಭಾಗ' : 'Only Main Story & Request Body'}</label>
              <textarea 
                className="section-field-textarea-large" 
                rows={10} 
                disabled={isApproved}
                value={narrativeBody} 
                onChange={(e) => setNarrativeBody(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 6: Signatory (ತಮ್ಮ ವಿಶ್ವಾಸಿ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'signatory' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('signatory')}
          >
            <div className="section-header">
              <CheckCircle2 size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>6. {language === 'kn' ? 'ಸಹಿ ಹೆಸರು' : 'Signatory Complainant Name'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ಸಹಿ ಹೆಸರು' : 'Signatory Name'}</label>
              <input 
                type="text" 
                className="section-field-input" 
                disabled={isApproved}
                value={signatoryName} 
                onChange={(e) => setSignatoryName(e.target.value)} 
              />
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Real-Time Live Official A4 Paper Preview */}
        <div className="draft-preview-panel">
          <div className="paper-document print-container">
            
            {/* Meta Header (Right Aligned) */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginBottom: '2rem', fontSize: '14px' }}>
              <div><strong>{L.place}:</strong> {metaPlace}</div>
              <div style={{ marginTop: '0.25rem' }}><strong>{L.date}:</strong> {metaDate}</div>
            </div>

            {/* Recipient To Block */}
            <div style={{ marginBottom: '1.75rem', fontSize: '14px' }}>
              <div style={{ fontWeight: '700' }}>{L.to}</div>
              <div style={{ whiteSpace: 'pre-wrap', marginTop: '0.25rem' }}>
                {recipientText}
              </div>
            </div>

            {/* Complainant Line */}
            <div style={{ marginBottom: '1.75rem', fontSize: '14px', lineHeight: '1.8' }}>
              <strong>{L.complainant}</strong> {complainantLine}
            </div>

            {/* Salutation */}
            <div style={{ fontWeight: '700', marginBottom: '1.25rem', fontSize: '14px' }}>
              {L.salutation}
            </div>

            {/* Subject Line */}
            <div style={{ fontWeight: '700', marginBottom: '1.75rem', fontSize: '14px' }}>
              {L.subject} {subjectText}
            </div>

            {/* Narrative Body & Itemized List */}
            <div style={{ whiteSpace: 'pre-wrap', marginBottom: '2.5rem', textAlign: 'justify', lineHeight: '1.9', fontSize: '14px' }}>
              {narrativeBody}
            </div>

            {/* Centered Thanks Line */}
            <div style={{ textAlign: 'center', marginTop: '2rem', marginBottom: '2rem', fontSize: '14px', fontWeight: '700' }}>
              {L.thanking}
            </div>

            {/* Right-Aligned Signature */}
            <div style={{ textAlign: 'right', marginTop: '1.5rem', fontSize: '14px' }}>
              <div style={{ fontWeight: '700' }}>{L.closing}</div>
              <div style={{ height: '2.5rem' }}></div>
              <div style={{ fontWeight: '700' }}>({signatoryName})</div>
            </div>

          </div>
        </div>

      </div>

      {/* Bottom Action Bar */}
      <div className="action-bar no-print mobile-action-dock" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '1.5rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
          <button type="button" onClick={onBack} className="btn btn-outline">
            <ArrowLeft size={16} />
            <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
          </button>
          {printTriggered && (
            <span className="print-success-message" style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '0.5rem', fontWeight: '500' }}>
              {language === 'kn' 
                ? 'ದೂರು ಪತ್ರ ಮುದ್ರಣಗೊಂಡಿದೆ. ದೂರು ನೋಂದಣಿಗೆ ಮುಂದುವರಿಯಿರಿ.' 
                : 'Letter printed. Proceed to register complaint?'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Add Supplementary Audio Statement Button */}
          <button
            type="button"
            onClick={() => setShowAppendModal(true)}
            className="btn btn-outline"
            style={{ 
              borderColor: 'var(--color-saffron)', 
              color: 'var(--color-navy)',
              backgroundColor: '#fffbeb',
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.5rem',
              fontWeight: '700',
              borderRadius: '8px',
              boxShadow: '0 1px 3px rgba(212, 134, 11, 0.15)'
            }}
          >
            <Mic size={16} style={{ color: 'var(--color-saffron)' }} />
            <span>{language === 'kn' ? '+ ಹೆಚ್ಚುವರಿ ಧ್ವನಿ ಹೇಳಿಕೆ' : '+ Add Supplementary Audio'}</span>
          </button>

          {isApproved ? (
            <>
              {/* Approved Badge */}
              <div
                className="btn"
                style={{ 
                  backgroundColor: '#16a34a', 
                  color: '#ffffff', 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: '0.5rem',
                  fontWeight: '700',
                  cursor: 'default'
                }}
              >
                <CheckCircle size={16} />
                <span>{language === 'kn' ? '✓ ಪತ್ರ ಅನುಮೋದಿಸಲಾಗಿದೆ' : '✓ Letter Approved'}</span>
              </div>

              {/* Re-edit Letter Button (Unlocks fields & locks Next button again) */}
              <button
                type="button"
                onClick={handleEditLetter}
                className="btn btn-outline"
                style={{ 
                  borderColor: 'var(--color-saffron)', 
                  color: 'var(--color-navy)', 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: '0.5rem',
                  fontWeight: '600'
                }}
              >
                <Edit3 size={15} style={{ color: 'var(--color-saffron)' }} />
                <span>{language === 'kn' ? 'ತಿದ್ದುಪಡಿ ಮಾಡಿ' : 'Edit Letter'}</span>
              </button>
            </>
          ) : (
            /* Approve Letter Button */
            <button
              type="button"
              onClick={handleApprove}
              className="btn btn-primary"
              disabled={!isLetterFilled()}
              style={{ 
                backgroundColor: 'var(--color-saffron)', 
                color: 'var(--color-navy)', 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '0.5rem',
                fontWeight: '700'
              }}
            >
              <CheckCircle size={16} />
              <span>{language === 'kn' ? 'ಪತ್ರ ಅನುಮೋದಿಸಿ' : 'Approve Letter'}</span>
            </button>
          )}

          {/* Next Button (Locked when isApproved is false, Unlocked when isApproved is true) */}
          <button
            type="button"
            onClick={handleNext}
            className="btn btn-secondary"
            disabled={!isApproved}
            style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.5rem',
              backgroundColor: isApproved ? 'var(--color-navy)' : '#94a3b8',
              cursor: isApproved ? 'pointer' : 'not-allowed',
              opacity: isApproved ? 1 : 0.6
            }}
          >
            <span>{language === 'kn' ? 'ಮುಂದೆ' : 'Next'}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* Supplementary Audio Modal */}
      {showAppendModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem',
          backdropFilter: 'blur(4px)'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '580px',
            boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.4)',
            position: 'relative',
            overflow: 'hidden',
            border: '1px solid #cbd5e1'
          }}>
            {/* Police Workstation Navy Header Bar */}
            <div style={{
              backgroundColor: 'var(--color-navy)',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '2px solid var(--color-saffron)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--color-saffron)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(212, 134, 11, 0.4)'
                }}>
                  <Mic size={20} style={{ color: 'var(--color-navy)' }} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '700', color: '#ffffff', letterSpacing: '0.2px' }}>
                    {language === 'kn' ? 'ಹೆಚ್ಚುವರಿ ಧ್ವನಿ ಹೇಳಿಕೆ ಸೇರಿಸಿ' : 'Add Supplementary Statement'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>
                    {language === 'kn' ? 'ದೂರುದಾರರ ಹೆಚ್ಚುವರಿ ಧ್ವನಿ ಹೇಳಿಕೆಯನ್ನು ಧ್ವನಿಮುದ್ರಿಸಿ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.' : 'Record or upload an additional audio statement clip to update the letter.'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowAppendModal(false)}
                style={{
                  border: 'none',
                  background: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#ffffff'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Body Form */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {isTranscribingSupp ? (
                <div style={{ padding: '1rem 0' }}>
                  <PoliceWorkstationLoading mode="transcription" />
                </div>
              ) : isAmendingLetter ? (
                <div style={{ padding: '1rem 0' }}>
                  <PoliceWorkstationLoading
                    mode="letter"
                    message={language === 'kn' ? 'ಹೆಚ್ಚುವರಿ ದೂರು ಪತ್ರ ನವೀಕರಿಸಲಾಗುತ್ತಿದೆ...' : 'Amending Formal Complaint Letter...'}
                    subMessage={language === 'kn' ? 'ಹೊಸ ಮೌಖಿಕ ವಿವರಗಳನ್ನು ವಿಲೀನಗೊಳಿಸಿ ಪತ್ರವನ್ನು ಮರುರಚಿಸಲಾಗುತ್ತಿದೆ...' : 'Merging new supplementary facts into existing formal letter...'}
                  />
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    {/* Record Button */}
                    {!suppRecording ? (
                      <button
                        onClick={startSuppRecording}
                        className="btn"
                        style={{
                          flex: 1,
                          backgroundColor: 'var(--color-saffron)',
                          color: 'var(--color-navy)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.5rem',
                          fontWeight: '700',
                          padding: '0.75rem',
                          borderRadius: '8px',
                          boxShadow: '0 2px 6px rgba(212, 134, 11, 0.25)'
                        }}
                      >
                        <Mic size={18} />
                        <span>{language === 'kn' ? 'ಧ್ವನಿಮುದ್ರಿಸಿ (Record)' : 'Record Audio'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={stopSuppRecording}
                        className="btn"
                        style={{
                          flex: 1,
                          backgroundColor: '#dc2626',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.5rem',
                          fontWeight: '700',
                          padding: '0.75rem',
                          borderRadius: '8px'
                        }}
                      >
                        <X size={18} />
                        <span>{language === 'kn' ? 'ನಿಲ್ಲಿಸಿ (Stop Recording)' : 'Stop Recording'}</span>
                      </button>
                    )}

                    {/* Upload Button */}
                    <label className="btn btn-outline" style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      cursor: 'pointer',
                      borderColor: 'var(--color-saffron)',
                      color: 'var(--color-navy)',
                      fontWeight: '700',
                      padding: '0.75rem',
                      borderRadius: '8px'
                    }}>
                      <Upload size={18} style={{ color: 'var(--color-saffron)' }} />
                      <span>{language === 'kn' ? 'ಆಡಿಯೋ ಅಪ್‌ಲೋಡ್' : 'Upload Audio'}</span>
                      <input type="file" accept="audio/*" onChange={handleSuppFileUpload} style={{ display: 'none' }} />
                    </label>
                  </div>

                  {/* Live Recording Timeline & Professional Waveform Bar */}
                  {suppRecording && (
                    <div style={{
                      padding: '1rem 1.25rem',
                      backgroundColor: '#f8fafc',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      borderLeft: '4px solid var(--color-saffron)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '50%',
                            backgroundColor: '#ef4444',
                            display: 'inline-block',
                            boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.25)'
                          }} />
                          <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-navy)', letterSpacing: '0.2px' }}>
                            {language === 'kn' ? 'ಧ್ವನಿಮುದ್ರಿಸಲಾಗುತ್ತಿದೆ...' : 'Recording Audio Statement...'}
                          </span>
                        </div>

                        {/* Monospace Navy Badge Timer */}
                        <div style={{
                          backgroundColor: 'var(--color-navy)',
                          color: 'var(--color-saffron)',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '6px',
                          fontSize: '13px',
                          fontWeight: '800',
                          fontFamily: 'monospace',
                          letterSpacing: '1px',
                          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.2)'
                        }}>
                          {formatTime(suppRecordTime)}
                        </div>
                      </div>

                      {/* Animated Gold Saffron Live Waveform Audio Bar */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', height: '24px', width: '100%', justifyContent: 'center' }}>
                        {[35, 65, 30, 85, 50, 100, 40, 75, 45, 90, 30, 65, 80, 35, 60, 85, 45, 70, 30, 80, 35, 65, 90, 50, 75].map((h, idx) => (
                          <span
                            key={idx}
                            style={{
                              width: '3.5px',
                              height: `${h}%`,
                              backgroundColor: 'var(--color-saffron)',
                              borderRadius: '2px',
                              opacity: 0.9
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Audio Player Preview */}
                  {suppAudioUrl && !suppRecording && (
                    <div style={{ padding: '0.85rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-navy)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
                        <Volume2 size={15} style={{ color: 'var(--color-saffron)' }} />
                        <span>{language === 'kn' ? 'ಹೆಚ್ಚುವರಿ ಆಡಿಯೋ ಮುನ್ನೋಟ:' : 'Supplementary Audio Preview:'}</span>
                      </div>
                      <audio
                        key={suppAudioUrl}
                        src={suppAudioUrl}
                        controls
                        preload="auto"
                        onLoadedMetadata={handleAudioLoadedMetadata}
                        style={{ width: '100%', height: '38px' }}
                      />
                    </div>
                  )}

                  {/* Supplementary Text Transcript Editor */}
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.4rem' }}>
                      {language === 'kn' ? 'ಹೆಚ್ಚುವರಿ ಹೇಳಿಕೆ ಪಠ್ಯ (ಸಂಪಾದಿಸಬಹುದು):' : 'Supplementary Statement Text (Editable):'}
                    </label>
                    <textarea
                      value={suppTranscript}
                      onChange={(e) => setSuppTranscript(e.target.value)}
                      rows={3}
                      placeholder={language === 'kn' ? 'ಉದಾ: ಹಾಗೂ ಆರೋಪಿಯು ಕಪ್ಪು ಬಣ್ಣದ ಹೆಲ್ಮೆಟ್ ಧರಿಸಿದ್ದನು ಮತ್ತು ರೈಲ್ವೆ ನಿಲ್ದಾಣದ ಕಡೆಗೆ ಓಡಿಹೋದನು...' : 'e.g., Complainant stated that the suspect had a silver watch and fled towards Railway Station...'}
                      style={{
                        width: '100%',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        padding: '0.75rem',
                        fontSize: '13px',
                        boxSizing: 'border-box',
                        fontFamily: "'Noto Sans Kannada', 'Inter', sans-serif"
                      }}
                    />
                  </div>

                  {/* Error / Success Messages */}
                  {suppError && (
                    <div style={{ fontSize: '12px', color: '#dc2626', fontWeight: '600', backgroundColor: '#fef2f2', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #fecaca' }}>
                      ⚠️ {suppError}
                    </div>
                  )}
                  {suppSuccessMsg && (
                    <div style={{ fontSize: '13px', color: '#15803d', fontWeight: '700', backgroundColor: '#f0fdf4', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                      {suppSuccessMsg}
                    </div>
                  )}

                  {/* Footer Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button
                      onClick={() => setShowAppendModal(false)}
                      className="btn btn-outline"
                      disabled={isTranscribingSupp || isAmendingLetter}
                      style={{ borderRadius: '8px' }}
                    >
                      {language === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
                    </button>
                    <button
                      onClick={handleAmendLetterProcess}
                      className="btn btn-primary"
                      disabled={isTranscribingSupp || isAmendingLetter || (!suppAudioBlob && !suppTranscript.trim())}
                      style={{
                        backgroundColor: 'var(--color-saffron)',
                        color: 'var(--color-navy)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontWeight: '700',
                        borderRadius: '8px',
                        padding: '0.65rem 1.25rem'
                      }}
                    >
                      <Sparkles size={16} />
                      <span>{language === 'kn' ? 'ಪತ್ರ ನವೀಕರಿಸಿ' : 'Update & Amend Letter'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ComplaintLetterDraft;
