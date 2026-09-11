import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import {
  FileCheck,
  FileText,
  Camera,
  Video,
  Mic,
  Trash2,
  AlertTriangle,
  X,
  Sparkles,
  Printer,
  ArrowLeft,
  ArrowRight,
  Save,
  Users,
  Shield,
  FileBadge,
  CheckCircle,
  ExternalLink,
  Info,
  Copy,
  ChevronDown,
  ChevronUp,
  MapPin,
  Calendar,
  Building,
  UserCheck,
  Clock,
  Edit3
} from 'lucide-react';

export const Step5_EvidenceAndPanchDocs = ({
  panchanamaId,
  panchanamaRecord,
  draftData,
  setDraftData,
  onBack,
  onNext,
  onSaveDraft,
  isSavingDraft
}) => {
  const { language } = useLanguage();

  // ── Document and Panch Mode Switchers ─────────────────────────────────────
  const [activeDocTab, setActiveDocTab] = useState('notice'); // 'notice' | 'consent'
  const [activePanchOrder, setActivePanchOrder] = useState(1); // 1 | 2
  const [isEvidenceCollapsed, setIsEvidenceCollapsed] = useState(true);
  const [copyToast, setCopyToast] = useState('');
  const [companionNoticeToast, setCompanionNoticeToast] = useState('');

  // ── Section A: Media & Evidence States ────────────────────────────────────
  const initialFiles = draftData?.supporting_documents || draftData?.files || panchanamaRecord?.supporting_documents || [];
  const [uploadedFiles, setUploadedFiles] = useState(initialFiles);
  const [activeCategory, setActiveCategory] = useState('documents');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  const [fileErrorModal, setFileErrorModal] = useState({
    show: false,
    fileName: '',
    categoryName: '',
    allowedTypes: '',
    messageEn: '',
    messageKn: ''
  });

  // ── Substantive Body Paragraph Cleaners ───────────────────────────────────
  const cleanNoticeText = (text) => {
    if (!text) return '';
    let t = String(text).trim();
    const idx = t.indexOf('ಈ ಮೂಲಕ');
    if (idx !== -1) {
      t = t.substring(idx);
    } else {
      const lines = t.split('\n');
      const cleaned = [];
      let skip = true;
      for (const line of lines) {
        const l = line.trim();
        if (!l) continue;
        if (skip) {
          if (['ಪೊಲೀಸ್ ಠಾಣೆ', 'ದಿನಾಂಕ:', 'ಪಂಚರ ನೋಟಿಸ್', 'ನೋಟೀಸ್', 'Notice', 'BNSS', 'CrPC', 'ಗೆ,', 'ಇವರಿಗೆ,', 'ವಿಷಯ:'].some(kw => l.includes(kw))) {
            continue;
          }
          if (/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ)\s+.*(?:ವಯಸ್ಸು|ವಾಸ:)/.test(l)) {
            continue;
          }
          skip = false;
        }
        cleaned.push(l);
      }
      t = cleaned.join(' ');
    }
    return t.replace(/\n*(?:ತನಿಖಾಧಿಕಾರಿ|ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು|PSI|Police Sub-Inspector)[\s\S]*$/i, '').trim();
  };

  const cleanConsentText = (text) => {
    if (!text) return '';
    let t = String(text).trim();
    const m = t.match(/(ನಾನು\s+[\s\S]+)/);
    if (m) {
      t = m[1].trim();
    } else {
      const lines = t.split('\n');
      const cleaned = [];
      let skip = true;
      for (const line of lines) {
        const l = line.trim();
        if (!l) continue;
        if (skip) {
          if (['ಒಪ್ಪಿಗೆ ಪತ್ರ', 'KSP Form', 'ಫಾರ್ಮ್', 'BNSS', 'CrPC', 'ಕಲಂ 190', 'ಗೆ,', 'ಮಾನ್ಯ ಪೊಲೀಸ್'].some(kw => l.includes(kw))) {
            continue;
          }
          skip = false;
        }
        cleaned.push(l);
      }
      t = cleaned.join(' ');
    }
    return t.replace(/\n*(?:ಸ್ಥಳ:|ದಿನಾಂಕ:|ತಮ್ಮ ವಿಶ್ವಾಸಿ)[\s\S]*$/, '').trim();
  };

  // ── Extract Panch Details & State ─────────────────────────────────────────
  const initialPanchasList = draftData?.panchas && draftData.panchas.length > 0 ? draftData.panchas : [
    {
      panch_order: 1,
      full_name: '',
      father_name: '',
      age: '',
      caste: '',
      occupation: '',
      address: '',
      mobile_number: ''
    },
    {
      panch_order: 2,
      full_name: '',
      father_name: '',
      age: '',
      caste: '',
      occupation: '',
      address: '',
      mobile_number: ''
    }
  ];

  const [panchas, setPanchas] = useState(initialPanchasList);

  // ── Companion Panch Documents Text States ─────────────────────────────────
  const rawNoticeP1 = draftData?.companion_docs?.notice_text_p1 || panchanamaRecord?.companion_docs?.notice_text_p1 || '';
  const rawNoticeP2 = draftData?.companion_docs?.notice_text_p2 || panchanamaRecord?.companion_docs?.notice_text_p2 || '';
  const rawConsentP1 = draftData?.companion_docs?.consent_text_p1 || panchanamaRecord?.companion_docs?.consent_text_p1 || '';
  const rawConsentP2 = draftData?.companion_docs?.consent_text_p2 || panchanamaRecord?.companion_docs?.consent_text_p2 || '';

  const initialCompanion = {
    notice_text_p1: cleanNoticeText(rawNoticeP1) || `ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ಸದರಿ ಪ್ರಕರಣದ ತನಿಖೆಗಾಗಿ ಘಟನಾ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಿ ಸವಿಸ್ತಾರ ಪಂಚನಾಮೆಯನ್ನು ಬರೆಯಲು ನಿಮ್ಮನ್ನು ಸ್ವತಂತ್ರ ಪಂಚರನ್ನಾಗಿ ನಿಯೋಜಿಸಲಾಗಿದ್ದು, ಸ್ಥಳ ತನಿಖೆಯಲ್ಲಿ ಹಾಜರಿರಲು ಕೋರಲಾಗಿದೆ.`,
    notice_text_p2: cleanNoticeText(rawNoticeP2) || `ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ಸದರಿ ಪ್ರಕರಣದ ತನಿಖೆಗಾಗಿ ಘಟನಾ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಿ ಸವಿಸ್ತಾರ ಪಂಚನಾಮೆಯನ್ನು ಬರೆಯಲು ನಿಮ್ಮನ್ನು ಸ್ವತಂತ್ರ ಪಂಚರನ್ನಾಗಿ ನಿಯೋಜಿಸಲಾಗಿದ್ದು, ಸ್ಥಳ ತನಿಖೆಯಲ್ಲಿ ಹಾಜರಿರಲು ಕೋರಲಾಗಿದೆ.`,
    consent_text_p1: cleanConsentText(rawConsentP1) || `ನಾನು ಪಂಚರಾದ ಮೇಲೆ ತಿಳಿಸಿದ ವಿಳಾಸದವನಾಗಿದ್ದು, ಪೊಲೀಸರು ಕರೆದ ಮೇರೆಗೆ ಸದರಿ ಪ್ರಕರಣದ ಸ್ಥಳ ತನಿಖೆಯಲ್ಲಿ ಸ್ವಯಂಪ್ರೇರಿತನಾಗಿ ಹಾಜರಿದ್ದು, ಪಂಚನಾಮೆಯಲ್ಲಿ ದಾಖಲಿಸಿದ ಸತ್ಯ ಸಂಗತಿಗಳನ್ನು ಕಣ್ಣಾರೆ ಕಂಡು ಒಪ್ಪಿಗೆ ನೀಡಿರುತ್ತೇನೆ.`,
    consent_text_p2: cleanConsentText(rawConsentP2) || `ನಾನು ಪಂಚರಾದ ಮೇಲೆ ತಿಳಿಸಿದ ವಿಳಾಸದವನಾಗಿದ್ದು, ಪೊಲೀಸರು ಕರೆದ ಮೇರೆಗೆ ಸದರಿ ಪ್ರಕರಣದ ಸ್ಥಳ ತನಿಖೆಯಲ್ಲಿ ಸ್ವಯಂಪ್ರೇರಿತನಾಗಿ ಹಾಜರಿದ್ದು, ಪಂಚನಾಮೆಯಲ್ಲಿ ದಾಖಲಿಸಿದ ಸತ್ಯ ಸಂಗತಿಗಳನ್ನು ಕಣ್ಣಾರೆ ಕಂಡು ಒಪ್ಪಿಗೆ ನೀಡಿರುತ್ತೇನೆ.`,
    notice_date: draftData?.companion_docs?.notice_date || draftData?.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
    consent_date: draftData?.companion_docs?.consent_date || draftData?.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-')
  };

  const [companionDocs, setCompanionDocs] = useState(initialCompanion);

  // ── Station, Place, Case Docket & IO States ───────────────────────────────
  const [docket, setDocket] = useState({
    police_station_name: draftData?.police_station_name || 'ದಕ್ಷಿಣ ಪೊಲೀಸ್ ಠಾಣೆ, ಬೆಳಗಾವಿ',
    place: draftData?.police_station_name || 'ಬೆಳಗಾವಿ',
    crime_number: draftData?.crime_number || '128',
    crime_year: draftData?.crime_year || new Date().getFullYear(),
    sections_of_law: draftData?.sections_of_law || 'ಕಲಂ 303(2), 317(2) ಬಿಎನ್‌ಎಸ್‌ಎಸ್, 2023',
    complainant_name: draftData?.complainant_name || draftData?.complainant_info || 'ರಾಜು ಶಿಂಧೆ'
  });

  const [ioDetails, setIoDetails] = useState({
    name: draftData?.io_name || 'ಎಸ್. ಬಿ. ಪಾಟೀಲ',
    designation: draftData?.io_designation || 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)',
    station_name: draftData?.police_station_name || 'ದಕ್ಷಿಣ ಪೊಲೀಸ್ ಠಾಣೆ, ಬೆಳಗಾವಿ'
  });

  const [isGeneratingCompanion, setIsGeneratingCompanion] = useState(false);

  // Synchronize from parent draftData if updated
  useEffect(() => {
    if (draftData) {
      if (draftData.panchas && Array.isArray(draftData.panchas) && draftData.panchas.length > 0) {
        setPanchas(draftData.panchas);
      }
      setDocket(prev => ({
        ...prev,
        police_station_name: draftData.police_station_name || prev.police_station_name,
        crime_number: draftData.crime_number || prev.crime_number,
        crime_year: draftData.crime_year || prev.crime_year,
        sections_of_law: draftData.sections_of_law || prev.sections_of_law,
        complainant_name: draftData.complainant_name || draftData.complainant_info || prev.complainant_name
      }));
      if (draftData.io_name || draftData.io_designation) {
        setIoDetails(prev => ({
          ...prev,
          name: draftData.io_name || prev.name,
          designation: draftData.io_designation || prev.designation,
          station_name: draftData.police_station_name || prev.station_name
        }));
      }
      if (draftData.companion_docs) {
        const c = draftData.companion_docs;
        setCompanionDocs(prev => ({
          ...prev,
          notice_text_p1: c.notice_text_p1 ? cleanNoticeText(c.notice_text_p1) : prev.notice_text_p1,
          notice_text_p2: c.notice_text_p2 ? cleanNoticeText(c.notice_text_p2) : prev.notice_text_p2,
          consent_text_p1: c.consent_text_p1 ? cleanConsentText(c.consent_text_p1) : prev.consent_text_p1,
          consent_text_p2: c.consent_text_p2 ? cleanConsentText(c.consent_text_p2) : prev.consent_text_p2,
          notice_date: c.notice_date || prev.notice_date,
          consent_date: c.consent_date || prev.consent_date
        }));
      }
    }
  }, [draftData?.id]);

  // Current active Panch
  const currentPanchIndex = activePanchOrder - 1;
  const currentPanch = panchas[currentPanchIndex] || { panch_order: activePanchOrder };

  // Helper to update active Panch field
  const handlePanchFieldChange = (field, value) => {
    setPanchas(prev => {
      const copy = [...prev];
      if (!copy[currentPanchIndex]) {
        copy[currentPanchIndex] = { panch_order: activePanchOrder };
      }
      copy[currentPanchIndex] = {
        ...copy[currentPanchIndex],
        [field]: value
      };
      return copy;
    });
  };

  // Helper to update Docket field
  const handleDocketFieldChange = (field, value) => {
    setDocket(prev => ({ ...prev, [field]: value }));
  };

  // Helper to update IO field
  const handleIoFieldChange = (field, value) => {
    setIoDetails(prev => ({ ...prev, [field]: value }));
  };

  // Auto-save debounce effect to keep parent draftData and storage in sync
  useEffect(() => {
    const timer = setTimeout(() => {
      if (setDraftData) {
        setDraftData(prev => ({
          ...prev,
          police_station_name: docket.police_station_name,
          crime_number: docket.crime_number,
          crime_year: docket.crime_year,
          sections_of_law: docket.sections_of_law,
          complainant_name: docket.complainant_name,
          io_name: ioDetails.name,
          io_designation: ioDetails.designation,
          panchas: panchas,
          companion_docs: companionDocs,
          supporting_documents: uploadedFiles,
          files: uploadedFiles
        }));
      }
      if (onSaveDraft) {
        onSaveDraft({
          police_station_name: docket.police_station_name,
          crime_number: docket.crime_number,
          crime_year: docket.crime_year,
          sections_of_law: docket.sections_of_law,
          complainant_name: docket.complainant_name,
          io_name: ioDetails.name,
          io_designation: ioDetails.designation,
          panchas: panchas,
          companion_docs: companionDocs,
          supporting_documents: uploadedFiles,
          files: uploadedFiles,
          draftStep: 5
        }, true);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [panchas, companionDocs, docket, ioDetails, uploadedFiles]);

  // ── File Upload Handlers (1:1 with Complaint Module) ──────────────────────
  const handleCategoryUploadClick = (category) => {
    setActiveCategory(category);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const getAcceptTypes = () => {
    switch (activeCategory) {
      case 'documents':
        return 'application/pdf,.pdf';
      case 'images':
        return 'image/jpeg,image/png,image/jpg,image/webp,.jpg,.jpeg,.png,.webp';
      case 'videos':
        return 'video/mp4,video/webm,video/mkv,video/avi,video/quicktime,.mp4,.webm,.mkv,.avi,.mov';
      case 'audio':
        return 'audio/mp3,audio/wav,audio/mpeg,audio/ogg,audio/m4a,video/mp4,.mp3,.wav,.m4a,.ogg,.mp4';
      default:
        return 'application/pdf,.pdf';
    }
  };

  const handleAddEvidenceFiles = async (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const newRawFiles = Array.from(e.target.files);
      const docExts = ['pdf'];
      const imgExts = ['jpg', 'jpeg', 'png', 'webp'];
      const vidExts = ['mp4', 'webm', 'mkv', 'avi', 'mov'];
      const audExts = ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac', 'mp4'];
      const validRawFiles = [];

      for (const f of newRawFiles) {
        const ext = f.name.split('.').pop().toLowerCase();
        if (activeCategory === 'documents' && !docExts.includes(ext)) {
          setFileErrorModal({
            show: true,
            fileName: f.name,
            categoryName: 'Documents / PDF',
            allowedTypes: 'PDF (.pdf)',
            messageEn: `Only PDF documents (.pdf) can be uploaded under Documents.`,
            messageKn: `ದಾಖಲೆಗಳ ವಿಭಾಗದಲ್ಲಿ ಪಿಡಿಎಫ್ (.pdf) ಫೈಲ್‌ಗಳನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`
          });
          continue;
        }
        if (activeCategory === 'images' && !imgExts.includes(ext)) {
          setFileErrorModal({
            show: true,
            fileName: f.name,
            categoryName: 'Photos',
            allowedTypes: 'JPG, PNG, WEBP',
            messageEn: `Only Image files (.jpg, .jpeg, .png, .webp) can be uploaded under Photos.`,
            messageKn: `ಫೋಟೋಗಳ ವಿಭಾಗದಲ್ಲಿ ಚಿತ್ರ ಫೈಲ್‌ಗಳನ್ನು (.jpg, .png, .webp) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`
          });
          continue;
        }
        if (activeCategory === 'videos' && !vidExts.includes(ext)) {
          setFileErrorModal({
            show: true,
            fileName: f.name,
            categoryName: 'CCTV Videos',
            allowedTypes: 'MP4, WEBM, MKV, AVI, MOV',
            messageEn: `Only Video files (.mp4, .webm, .mkv, .avi, .mov) can be uploaded under CCTV Videos.`,
            messageKn: `ವೀಡಿಯೊ ವಿಭಾಗದಲ್ಲಿ ಮಾನ್ಯ ವೀಡಿಯೊ ಫೈಲ್‌ಗಳನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`
          });
          continue;
        }
        if (activeCategory === 'audio' && !audExts.includes(ext)) {
          setFileErrorModal({
            show: true,
            fileName: f.name,
            categoryName: 'Audio Recordings',
            allowedTypes: 'MP3, WAV, M4A, OGG',
            messageEn: `Only Audio files (.mp3, .wav, .m4a, .ogg) can be uploaded under Audio.`,
            messageKn: `ಆಡಿಯೋ ವಿಭಾಗದಲ್ಲಿ ಮಾನ್ಯ ಧ್ವನಿಮುದ್ರಣ ಫೈಲ್‌ಗಳನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`
          });
          continue;
        }
        validRawFiles.push(f);
      }

      if (validRawFiles.length === 0) return;
      setIsUploading(true);
      try {
        const token = localStorage.getItem('kavach_token');
        const formData = new FormData();
        validRawFiles.forEach(f => formData.append('files', f));
        formData.append('category', activeCategory);

        const res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/upload-evidence`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        });

        if (res.data && res.data.uploaded_files) {
          const formatted = res.data.uploaded_files.map(uf => ({
            name: uf.filename,
            filename: uf.filename,
            category: uf.category || activeCategory,
            type: uf.category || activeCategory,
            size: uf.size,
            uri: uf.url,
            url: uf.url,
            sha256_hash: uf.sha256_hash
          }));
          const updated = [...uploadedFiles, ...formatted];
          setUploadedFiles(updated);
        }
      } catch (err) {
        console.error('Evidence upload failed:', err);
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleRemoveEvidenceFile = (indexToRemove) => {
    const updated = uploadedFiles.filter((_, idx) => idx !== indexToRemove);
    setUploadedFiles(updated);
  };

  // ── AI Companion Sentence Synthesis ───────────────────────────────────────
  const handleSynthesizeCompanionDocs = async (isSilent = false) => {
    if (!isSilent) setIsGeneratingCompanion(true);
    try {
      const token = localStorage.getItem('kavach_token');
      const payload = {
        fir_metadata: {
          police_station: docket.police_station_name,
          crime_number: docket.crime_number,
          crime_year: docket.crime_year,
          sections_of_law: docket.sections_of_law,
          complainant_name: docket.complainant_name,
          inspection_date: companionDocs.notice_date
        },
        panchas: panchas,
        panchanama_type: draftData?.panchanama_type || 'spot_panchanama',
        complaint_letter: draftData?.complaint_letter_text || '',
        transcript_text: draftData?.raw_transcript_text || '',
        officer_details: {
          name: ioDetails.name,
          designation: ioDetails.designation,
          station: ioDetails.station_name
        }
      };

      const res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/generate-companion-docs`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (res.data && res.data.companion_docs) {
        const syn = res.data.companion_docs;
        setCompanionDocs(prev => ({
          ...prev,
          notice_text_p1: cleanNoticeText(syn.notice_text_p1) || prev.notice_text_p1,
          notice_text_p2: cleanNoticeText(syn.notice_text_p2) || prev.notice_text_p2,
          consent_text_p1: cleanConsentText(syn.consent_text_p1) || prev.consent_text_p1,
          consent_text_p2: cleanConsentText(syn.consent_text_p2) || prev.consent_text_p2,
          notice_date: syn.notice_date || prev.notice_date,
          consent_date: syn.consent_date || prev.consent_date
        }));

        if (!isSilent) {
          setCompanionNoticeToast(language === 'kn' ? '✓ AI ಕಾನೂನು ವಾಕ್ಯಗಳನ್ನು ಯಶಸ್ವಿಯಾಗಿ ರಚಿಸಿದೆ!' : '✓ AI successfully formed legal sentences!');
          setTimeout(() => setCompanionNoticeToast(''), 3000);
        }
      }
    } catch (err) {
      console.error('Failed to synthesize companion docs:', err);
    } finally {
      if (!isSilent) setIsGeneratingCompanion(false);
    }
  };

  // ── PDF Print / Preview Handlers ─────────────────────────────────────────
  const handlePrintNotice = async (panchOrder) => {
    const targetId = panchanamaId || panchanamaRecord?.id;
    const token = localStorage.getItem('kavach_token');
    const targetPanch = panchas[panchOrder - 1] || {};
    const noticeText = panchOrder === 2 ? companionDocs.notice_text_p2 : companionDocs.notice_text_p1;

    if (onSaveDraft) {
      await onSaveDraft({
        police_station_name: docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name,
        io_name: ioDetails.name,
        io_designation: ioDetails.designation,
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        panchas: panchas
      }, true);
    }

    if (targetId) {
      const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/notice/${targetId}/${panchOrder}?token=${encodeURIComponent(token || '')}&_t=${Date.now()}`;
      window.open(pdfUrl, '_blank');
    } else {
      // Direct live preview
      previewPdfDirect('notice', {
        police_station: docket.police_station_name,
        station_area: docket.place || docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name || '—',
        notice_date: companionDocs.notice_date,
        target_panch: panchOrder,
        dynamic_panch_name: targetPanch.full_name,
        panch_name: targetPanch.full_name,
        panch_1: panchas[0],
        panch_2: panchas[1],
        notice_text: noticeText,
        io_name: ioDetails.name,
        io_designation: ioDetails.designation
      });
    }
  };

  const handlePrintConsent = async (panchOrder) => {
    const targetId = panchanamaId || panchanamaRecord?.id;
    const token = localStorage.getItem('kavach_token');
    const targetPanch = panchas[panchOrder - 1] || {};
    const consentText = panchOrder === 2 ? companionDocs.consent_text_p2 : companionDocs.consent_text_p1;

    if (onSaveDraft) {
      await onSaveDraft({
        police_station_name: docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name,
        io_name: ioDetails.name,
        io_designation: ioDetails.designation,
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        panchas: panchas
      }, true);
    }

    if (targetId) {
      const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/consent/${targetId}/${panchOrder}?token=${encodeURIComponent(token || '')}&_t=${Date.now()}`;
      window.open(pdfUrl, '_blank');
    } else {
      previewPdfDirect('consent', {
        police_station: docket.police_station_name,
        consent_place: docket.place || docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name || '—',
        consent_date: companionDocs.consent_date,
        target_panch: panchOrder,
        dynamic_panch_name: targetPanch.full_name,
        panch_name: targetPanch.full_name,
        panch_1: panchas[0],
        panch_2: panchas[1],
        consent_text: consentText,
        io_name: ioDetails.name,
        io_designation: ioDetails.designation
      });
    }
  };

  const previewPdfDirect = async (docType, data) => {
    try {
      const token = localStorage.getItem('kavach_token');
      const endpoint = `${API_BASE_URL}/api/v1/panchanama/pdf/preview-${docType}`;
      const res = await axios.post(endpoint, data, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        responseType: 'blob'
      });
      const file = new Blob([res.data], { type: 'application/pdf' });
      const fileURL = URL.createObjectURL(file);
      window.open(fileURL, '_blank');
    } catch (err) {
      console.error('Failed to preview PDF:', err);
    }
  };

  const handleCopyDocumentText = () => {
    let fullText = '';
    const p = currentPanch;
    if (activeDocTab === 'notice') {
      const noticeBody = activePanchOrder === 2 ? companionDocs.notice_text_p2 : companionDocs.notice_text_p1;
      fullText = `${docket.police_station_name}\nದಿನಾಂಕ: ${companionDocs.notice_date}\nಸ್ಥಳ: ${docket.place}\n\n-: ಪಂಚರಿಗೆ ನೀಡಿದ ನೋಟೀಸ್ :-\n(ಕಲಂ ೧೭೯ ಬಿಎನ್‌ಎಸ್‌ಎಸ್, ೨೦೨೩ / ಕಲಂ ೧೦೦(೪) ಸಿಆರ್‌ಪಿಸಿ)\n\nಇವರಿಗೆ,\nಶ್ರೀ/ಶ್ರೀಮತಿ ${p.full_name || '—'}, ತಂದೆ/ಗಂಡ: ${p.father_name || '—'}, ವಯಸ್ಸು: ${p.age || '—'} ವರ್ಷ, ಜಾತಿ: ${p.caste || '—'}, ಕಸುಬು: ${p.occupation || '—'}, ವಾಸ: ${p.address || '—'}, ಮೊಬೈಲ್: ${p.mobile_number || '—'}.\n\nವಿಷಯ: ${docket.police_station_name} ಠಾಣಾ ಗುನ್ನೆ ಸಂಖ್ಯೆ: ${docket.crime_number}/${docket.crime_year} ಕಲಂ: ${docket.sections_of_law} ಪ್ರಕರಣದಲ್ಲಿ ಪಂಚರಾಗಿ ಹಾಜರಿರಲು ನೋಟೀಸ್.\nಉಲ್ಲೇಖ: ಫಿರ್ಯಾದುದಾರರಾದ ${docket.complainant_name} ರವರ ದೂರು.\n\n${noticeBody}\n\nತಮ್ಮ ನಂಬಿಕೆಯ,\nತನಿಖಾಧಿಕಾರಿಗಳು / ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು,\n${ioDetails.name} (${ioDetails.designation}),\n${ioDetails.station_name}`;
    } else {
      const consentBody = activePanchOrder === 2 ? companionDocs.consent_text_p2 : companionDocs.consent_text_p1;
      fullText = `ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್\nನಮೂನೆ ಸಂಖ್ಯೆ: ೨೯ (KSP FORM 29)\n-: ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರ :-\n[ಕಲಂ ೧೯೦(೨) ಬಿಎನ್‌ಎಸ್‌ಎಸ್, ೨೦೨೩ / ಕಲಂ ೧೭೦(೨) ಸಿಆರ್‌ಪಿಸಿ]\n\nಗೆ,\nಮಾನ್ಯ ತನಿಖಾಧಿಕಾರಿಗಳಿಗೆ / ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು,\n${docket.police_station_name}.\n\nಪಂಚರಾದ ನಾನು: ಶ್ರೀ/ಶ್ರೀಮತಿ ${p.full_name || '—'}, ತಂದೆ/ಗಂಡ: ${p.father_name || '—'}, ವಯಸ್ಸು: ${p.age || '—'} ವರ್ಷ, ಜಾತಿ: ${p.caste || '—'}, ಕಸುಬು: ${p.occupation || '—'}, ವಾಸ: ${p.address || '—'}, ಮೊಬೈಲ್: ${p.mobile_number || '—'}.\n\nವಿಷಯ: ${docket.police_station_name} ಗುನ್ನೆ ಸಂಖ್ಯೆ: ${docket.crime_number}/${docket.crime_year} ಕಲಂ: ${docket.sections_of_law} ಪ್ರಕರಣದಲ್ಲಿ ಪಂಚರಾಗಿ ಹಾಜರಿರಲು ಒಪ್ಪಿಗೆ ನೀಡುವ ಬಗ್ಗೆ.\n\n${consentBody}\n\nಸ್ಥಳ: ${docket.place}\nದಿನಾಂಕ: ${companionDocs.consent_date}\n\nತಮ್ಮ ವಿಶ್ವಾಸಿ,\nಪಂಚರ ಸಹಿ: (${p.full_name || '...................'})\n\nನನ್ನ ಸಮಕ್ಷಮ ಸಹಿ ಮಾಡಲಾಯಿತು:\nತನಿಖಾಧಿಕಾರಿಗಳ ಸಹಿ: (${ioDetails.name}, ${ioDetails.designation})`;
    }

    navigator.clipboard.writeText(fullText);
    setCopyToast(language === 'kn' ? '✓ ಪಠ್ಯವನ್ನು ನಕಲಿಸಲಾಗಿದೆ (Copied)!' : '✓ Document text copied!');
    setTimeout(() => setCopyToast(''), 3000);
  };

  const handleManualSave = async () => {
    if (onSaveDraft) {
      await onSaveDraft({
        police_station_name: docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name,
        io_name: ioDetails.name,
        io_designation: ioDetails.designation,
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        panchas: panchas,
        draftStep: 5
      }, false);
    }
  };

  const handleProceedToFinalize = async () => {
    if (onSaveDraft) {
      await onSaveDraft({
        police_station_name: docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name,
        io_name: ioDetails.name,
        io_designation: ioDetails.designation,
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        panchas: panchas,
        draftStep: 6
      }, true);
    }
    if (onNext) onNext();
  };

  // Active Prose Text getter and setter
  const currentProseText = activeDocTab === 'notice'
    ? (activePanchOrder === 1 ? companionDocs.notice_text_p1 : companionDocs.notice_text_p2)
    : (activePanchOrder === 1 ? companionDocs.consent_text_p1 : companionDocs.consent_text_p2);

  const handleCurrentProseChange = (val) => {
    if (activeDocTab === 'notice') {
      setCompanionDocs(prev => ({
        ...prev,
        [activePanchOrder === 1 ? 'notice_text_p1' : 'notice_text_p2']: val
      }));
    } else {
      setCompanionDocs(prev => ({
        ...prev,
        [activePanchOrder === 1 ? 'consent_text_p1' : 'consent_text_p2']: val
      }));
    }
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <style>{`
        .step5-grid-container {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.18fr);
          gap: 1.5rem;
          align-items: start;
        }

        .step5-editor-panel {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          max-height: 82vh;
          overflow-y: auto;
          padding-right: 6px;
        }

        .step5-section-card {
          background: #ffffff;
          border: 1px solid var(--color-border);
          border-radius: 12px;
          padding: 1.25rem;
          box-shadow: var(--box-shadow-subtle);
          transition: all 0.2s ease;
        }

        .step5-preview-panel {
          background-color: #1e293b !important;
          border: 1px solid #334155 !important;
          border-radius: 12px !important;
          padding: 1.5rem !important;
          box-shadow: var(--box-shadow-subtle) !important;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          max-height: 82vh !important;
          overflow-y: auto !important;
          width: 100% !important;
        }

        .step5-paper-document {
          background-color: #ffffff !important;
          color: #0f172a !important;
          padding: 3rem 2.5rem !important;
          width: 100% !important;
          max-width: 210mm !important;
          min-height: 297mm !important;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35) !important;
          font-family: 'Noto Sans Kannada', 'Noto Serif Kannada', 'Times New Roman', Times, serif !important;
          font-size: 13.5px !important;
          line-height: 1.8 !important;
          text-align: left !important;
          box-sizing: border-box !important;
          border-radius: 4px;
        }

        .step5-input-field {
          width: 100%;
          padding: 0.55rem 0.75rem;
          font-size: 13px;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          background: #ffffff;
          color: #0f172a;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s;
        }

        .step5-input-field:focus {
          border-color: var(--color-navy);
          box-shadow: 0 0 0 2px rgba(15, 23, 42, 0.08);
        }

        .step5-textarea-field {
          width: 100%;
          padding: 0.75rem;
          font-size: 13.5px;
          line-height: 1.75;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          background: #ffffff;
          color: #0f172a;
          outline: none;
          box-sizing: border-box;
          resize: vertical;
          font-family: inherit;
        }

        .step5-textarea-field:focus {
          border-color: var(--color-navy);
          box-shadow: 0 0 0 2px rgba(15, 23, 42, 0.08);
        }

        @media (max-width: 1100px) {
          .step5-grid-container {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* ── Top Header Banner ────────────────────────────────────────────────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'var(--color-navy)',
            color: 'var(--color-saffron)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '18px',
            fontWeight: '800'
          }}>
            5
          </div>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? 'ಹಂತ ೫: ಪಂಚರ ಶಾಸನಬದ್ಧ ನೋಟಿಸ್ & ಒಪ್ಪಿಗೆ ಪತ್ರಗಳ ಕಾರ್ಯಸ್ಥಳ' : 'Step 5: Panch Statutory Notices & Consent Forms Workstation'}
            </h2>
            <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
              {language === 'kn'
                ? 'ಕಲಂ ೧೭೯ BNSS ಪಂಚರ ನೋಟಿಸ್ ಹಾಗೂ KSP ನಮೂನೆ ೨೯ ಒಪ್ಪಿಗೆ ಪತ್ರಗಳನ್ನು ಎಡಭಾಗದಲ್ಲಿ ತಿದ್ದಿ, ಬಲಭಾಗದಲ್ಲಿ ಅಧಿಕೃತ ಪೊಲೀಸ್ ಮುದ್ರಣ ಹಾಳೆಯನ್ನು ನೈಜ ಸಮಯದಲ್ಲಿ ವೀಕ್ಷಿಸಿ.'
                : 'Edit statutory Panch notices (Sec 179 BNSS) and consent forms (Form 29) on the left, previewing the live authentic docket on the right.'}
            </p>
          </div>
        </div>

        {/* Global AI Re-synthesize Sentences Button */}
        <button
          type="button"
          onClick={() => handleSynthesizeCompanionDocs(false)}
          disabled={isGeneratingCompanion}
          className="btn btn-outline"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0.6rem 1.1rem',
            fontSize: '13px',
            borderColor: 'var(--color-saffron)',
            color: 'var(--color-navy)',
            fontWeight: '700',
            background: isGeneratingCompanion ? '#fef3c7' : '#ffffff'
          }}
        >
          <Sparkles size={16} style={{ color: 'var(--color-saffron)' }} className={isGeneratingCompanion ? 'spin' : ''} />
          <span>
            {isGeneratingCompanion
              ? (language === 'kn' ? 'AI ವಾಕ್ಯ ರಚಿಸಲಾಗುತ್ತಿದೆ...' : 'Forming Sentences...')
              : (language === 'kn' ? 'AI ಮೂಲಕ ಪಂಚರ ದಾಖಲೆಗಳನ್ನು ಮರು-ರಚಿಸಿ' : 'Re-form Panch Documents with AI')}
          </span>
        </button>
      </div>

      {companionNoticeToast && (
        <div style={{
          background: '#ecfdf5',
          border: '1px solid #a7f3d0',
          color: '#065f46',
          padding: '0.75rem 1.25rem',
          borderRadius: '8px',
          fontSize: '13px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <CheckCircle size={16} />
          <span>{companionNoticeToast}</span>
        </div>
      )}

      {copyToast && (
        <div style={{
          background: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#1e40af',
          padding: '0.75rem 1.25rem',
          borderRadius: '8px',
          fontSize: '13px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <CheckCircle size={16} />
          <span>{copyToast}</span>
        </div>
      )}

      {/* ── Collapsible Section A: Supporting Evidence & Media Attachments ────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        <div
          onClick={() => setIsEvidenceCollapsed(!isEvidenceCollapsed)}
          style={{
            padding: '1rem 1.5rem',
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            borderBottom: isEvidenceCollapsed ? 'none' : '1px solid var(--color-border)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck size={18} style={{ color: 'var(--color-navy)' }} />
            <h3 style={{ fontSize: '14.5px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? 'ಭಾಗ ಎ: ಪೂರಕ ಸಾಕ್ಷ್ಯಗಳು ಮತ್ತು ಮಾಧ್ಯಮಗಳು (ಫೋಟೋ, CCTV, ಆಡಿಯೋ, ದಾಖಲೆಗಳು)' : 'Section A: Supporting Evidence & Media Attachments'}
            </h3>
            <span style={{
              background: uploadedFiles.length > 0 ? '#dbeafe' : '#f1f5f9',
              color: uploadedFiles.length > 0 ? '#1e40af' : '#64748b',
              padding: '0.2rem 0.6rem',
              borderRadius: '12px',
              fontSize: '11px',
              fontWeight: '700'
            }}>
              {uploadedFiles.length} {language === 'kn' ? 'ಸಾಕ್ಷ್ಯಗಳು' : 'files'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#64748b', fontSize: '12px', fontWeight: '600' }}>
            <span>{isEvidenceCollapsed ? (language === 'kn' ? 'ವಿಸ್ತರಿಸಿ ನೋಡಿ' : 'Expand') : (language === 'kn' ? 'ಮರೆಮಾಡಿ' : 'Collapse')}</span>
            {isEvidenceCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </div>
        </div>

        {!isEvidenceCollapsed && (
          <div style={{ padding: '1.25rem 1.5rem' }}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAddEvidenceFiles}
              accept={getAcceptTypes()}
              multiple
              style={{ display: 'none' }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <button
                type="button"
                onClick={() => handleCategoryUploadClick('documents')}
                className="btn btn-outline"
                style={{ fontSize: '12px', padding: '0.5rem 0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <FileText size={15} style={{ color: '#0284c7' }} />
                <span>{language === 'kn' ? '+ ದಾಖಲೆ / PDF ಸೇರಿಸಿ' : '+ Add Document / PDF'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryUploadClick('images')}
                className="btn btn-outline"
                style={{ fontSize: '12px', padding: '0.5rem 0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <Camera size={15} style={{ color: '#16a34a' }} />
                <span>{language === 'kn' ? '+ ಫೋಟೋ ಸೇರಿಸಿ' : '+ Add Photo'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryUploadClick('videos')}
                className="btn btn-outline"
                style={{ fontSize: '12px', padding: '0.5rem 0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <Video size={15} style={{ color: '#dc2626' }} />
                <span>{language === 'kn' ? '+ CCTV ವೀಡಿಯೊ ಸೇರಿಸಿ' : '+ Add CCTV Video'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryUploadClick('audio')}
                className="btn btn-outline"
                style={{ fontSize: '12px', padding: '0.5rem 0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <Mic size={15} style={{ color: '#9333ea' }} />
                <span>{language === 'kn' ? '+ ಆಡಿಯೋ ಕ್ಲಿಪ್ ಸೇರಿಸಿ' : '+ Add Audio Clip'}</span>
              </button>
            </div>

            {uploadedFiles.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {uploadedFiles.map((f, i) => {
                  const cat = f.category || f.type || 'documents';
                  let badgeBg = '#e0f2fe';
                  let badgeText = '#0369a1';
                  let IconComp = FileText;
                  if (cat === 'images' || cat === 'image') { badgeBg = '#dcfce7'; badgeText = '#15803d'; IconComp = Camera; }
                  else if (cat === 'videos' || cat === 'video') { badgeBg = '#fee2e2'; badgeText = '#b91c1c'; IconComp = Video; }
                  else if (cat === 'audio') { badgeBg = '#f3e8ff'; badgeText = '#7e22ce'; IconComp = Mic; }

                  const fileUrl = f.uri || f.url || '';
                  const resolvedUrl = fileUrl.startsWith('http') ? fileUrl : `${API_BASE_URL}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
                  const shaShort = f.sha256_hash ? `${f.sha256_hash.slice(0, 10)}...${f.sha256_hash.slice(-8)}` : null;

                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: 'var(--color-off-white)',
                        border: '1px solid var(--color-border)',
                        padding: '0.65rem 0.95rem',
                        borderRadius: '8px',
                        fontSize: '12px',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '220px' }}>
                        <span style={{ backgroundColor: badgeBg, color: badgeText, padding: '0.2rem 0.45rem', borderRadius: '4px', fontSize: '10px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <IconComp size={12} />
                          {String(cat).toUpperCase()}
                        </span>
                        <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>{f.name || f.filename}</span>
                        <span style={{ color: '#64748b', fontSize: '11px' }}>
                          ({f.size ? (f.size > 1024 * 1024 ? `${(f.size / (1024 * 1024)).toFixed(2)} MB` : `${(f.size / 1024).toFixed(1)} KB`) : 'File'})
                        </span>
                        {shaShort && (
                          <span style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '0.15rem 0.35rem', borderRadius: '4px', fontSize: '9.5px', fontFamily: 'monospace', color: '#475569' }}>
                            SHA-256: {shaShort}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        {fileUrl && (
                          <a
                            href={resolvedUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#0284c7', fontSize: '11.5px', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none' }}
                          >
                            <ExternalLink size={13} />
                            <span>{language === 'kn' ? 'ಪರಿಶೀಲಿಸಿ' : 'View'}</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveEvidenceFile(i)}
                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '11.5px', fontWeight: '600' }}
                        >
                          <Trash2 size={13} />
                          <span>{language === 'kn' ? 'ತೆಗೆದುಹಾಕಿ' : 'Remove'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '1rem', border: '1px dashed var(--color-border)', borderRadius: '8px', fontSize: '12px', color: '#64748b', textAlign: 'center', background: '#fafafa' }}>
                {language === 'kn'
                  ? 'ಯಾವುದೇ ಪೂರಕ ದಾಖಲೆಗಳು / ಫೋಟೋಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ (ಐಚ್ಛಿಕ).'
                  : 'No supporting evidence attached yet (Optional).'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Main Split-Screen Workstation Layout (Matching Step 4) ──────────── */}
      <div className="step5-grid-container">

        {/* ── Left Editor Column: Section-by-Section Cards ──────────────────── */}
        <div className="step5-editor-panel">

          {/* Mode Switcher: Notice vs Consent Tabs */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            background: '#e2e8f0',
            padding: '4px',
            borderRadius: '10px'
          }}>
            <button
              type="button"
              onClick={() => setActiveDocTab('notice')}
              style={{
                border: 'none',
                background: activeDocTab === 'notice' ? '#ffffff' : 'transparent',
                color: activeDocTab === 'notice' ? 'var(--color-navy)' : '#475569',
                fontWeight: '800',
                fontSize: '13px',
                padding: '0.65rem 0.5rem',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: activeDocTab === 'notice' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <FileBadge size={16} style={{ color: activeDocTab === 'notice' ? 'var(--color-saffron)' : '#64748b' }} />
              <span>{language === 'kn' ? 'ಪಂಚರಿಗೆ ನೋಟೀಸ್ (Sec 179 BNSS)' : 'Panch Notice (Sec 179)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveDocTab('consent')}
              style={{
                border: 'none',
                background: activeDocTab === 'consent' ? '#ffffff' : 'transparent',
                color: activeDocTab === 'consent' ? 'var(--color-navy)' : '#475569',
                fontWeight: '800',
                fontSize: '13px',
                padding: '0.65rem 0.5rem',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: activeDocTab === 'consent' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <FileText size={16} style={{ color: activeDocTab === 'consent' ? '#16a34a' : '#64748b' }} />
              <span>{language === 'kn' ? 'ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರ (KSP Form 29)' : 'Panch Consent (Form 29)'}</span>
            </button>
          </div>

          {/* Panch Witness Sub-Selector (Panch 1 vs Panch 2) */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: '10px',
            padding: '0.75rem 1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={16} style={{ color: 'var(--color-navy)' }} />
              <span style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
                {language === 'kn' ? 'ಪಂಚರ ಆಯ್ಕೆ:' : 'Active Witness:'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setActivePanchOrder(1)}
                style={{
                  border: 'none',
                  background: activePanchOrder === 1 ? 'var(--color-navy)' : '#f1f5f9',
                  color: activePanchOrder === 1 ? '#ffffff' : '#334155',
                  fontWeight: '700',
                  fontSize: '12px',
                  padding: '0.45rem 1rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease'
                }}
              >
                <UserCheck size={14} />
                <span>{language === 'kn' ? 'ಪಂಚರು #೧ (Panch 1)' : 'Panch #1'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActivePanchOrder(2)}
                style={{
                  border: 'none',
                  background: activePanchOrder === 2 ? 'var(--color-navy)' : '#f1f5f9',
                  color: activePanchOrder === 2 ? '#ffffff' : '#334155',
                  fontWeight: '700',
                  fontSize: '12px',
                  padding: '0.45rem 1rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease'
                }}
              >
                <UserCheck size={14} />
                <span>{language === 'kn' ? 'ಪಂಚರು #೨ (Panch 2)' : 'Panch #2'}</span>
              </button>
            </div>
          </div>

          {/* ── CARD 1: Police Station, Place & Issue Date ──────────────────── */}
          <div className="step5-section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
              <Building size={16} style={{ color: 'var(--color-navy)' }} />
              <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                {language === 'kn' ? '೧. ಠಾಣೆ, ಸ್ಥಳ & ದಿನಾಂಕ (Station, Place & Date)' : '1. Police Station, Place & Date'}
              </h4>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆಯ ಹೆಸರು:' : 'Police Station Name:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={docket.police_station_name}
                  onChange={(e) => handleDocketFieldChange('police_station_name', e.target.value)}
                  placeholder="ಉದಾ: ದಕ್ಷಿಣ ಪೊಲೀಸ್ ಠಾಣೆ, ಬೆಳಗಾವಿ"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಸ್ಥಳ (Issue Place):' : 'Place:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={docket.place}
                  onChange={(e) => handleDocketFieldChange('place', e.target.value)}
                  placeholder="ಉದಾ: ಬೆಳಗಾವಿ"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ನೋಟಿಸ್ / ಒಪ್ಪಿಗೆ ದಿನಾಂಕ:' : 'Date (DD-MM-YYYY):'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={activeDocTab === 'notice' ? companionDocs.notice_date : companionDocs.consent_date}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCompanionDocs(prev => ({
                      ...prev,
                      [activeDocTab === 'notice' ? 'notice_date' : 'consent_date']: val
                    }));
                  }}
                  placeholder="DD-MM-YYYY"
                />
              </div>
            </div>
          </div>

          {/* ── CARD 2: Panch Witness Demographics (Syncs Live with Right Preview) ─ */}
          <div className="step5-section-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Users size={16} style={{ color: 'var(--color-navy)' }} />
                <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                  {language === 'kn' ? `೨. ಪಂಚರು #${activePanchOrder} ರವರ ವೈಯಕ್ತಿಕ ವಿವರ` : `2. Panch #${activePanchOrder} Full Demographics`}
                </h4>
              </div>
              <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '700' }}>
                {language === 'kn' ? '● ಲೈವ್ ಸಿಂಕ್ ಸಕ್ರಿಯವಾಗಿದೆ' : '● Live-syncs to preview'}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಪಂಚರ ಪೂರ್ಣ ಹೆಸರು (Full Name):' : 'Panch Full Name:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={currentPanch.full_name || ''}
                  onChange={(e) => handlePanchFieldChange('full_name', e.target.value)}
                  placeholder="ಶ್ರೀ/ಶ್ರೀಮತಿ ಹೆಸರು"
                  style={{ fontWeight: '700' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ತಂದೆ / ಗಂಡನ ಹೆಸರು:' : 'Father / Husband Name:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={currentPanch.father_name || ''}
                  onChange={(e) => handlePanchFieldChange('father_name', e.target.value)}
                  placeholder="ತಂದೆಯ ಹೆಸರು"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ವಯಸ್ಸು (Age):' : 'Age:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={currentPanch.age || ''}
                  onChange={(e) => handlePanchFieldChange('age', e.target.value)}
                  placeholder="ಉದಾ: 35"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಜಾತಿ (Caste):' : 'Caste:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={currentPanch.caste || ''}
                  onChange={(e) => handlePanchFieldChange('caste', e.target.value)}
                  placeholder="ಉದಾ: ಹಿಂದೂ ಲಿಂಗಾಯತ"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಕಸುಬು / ಉದ್ಯೋಗ (Occupation):' : 'Occupation:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={currentPanch.occupation || ''}
                  onChange={(e) => handlePanchFieldChange('occupation', e.target.value)}
                  placeholder="ಉದಾ: ವ್ಯಾಪಾರ / ಕೂಲಿ"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (Mobile No):' : 'Mobile Number:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={currentPanch.mobile_number || ''}
                  onChange={(e) => handlePanchFieldChange('mobile_number', e.target.value)}
                  placeholder="10-digit mobile"
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ವಾಸಸ್ಥಳ ವಿಳಾಸ (Residential Address):' : 'Full Residential Address:'}
                </label>
                <textarea
                  rows={2}
                  className="step5-input-field"
                  value={currentPanch.address || ''}
                  onChange={(e) => handlePanchFieldChange('address', e.target.value)}
                  placeholder="ಮನೆ ಸಂಖ್ಯೆ, ಓಣಿ, ಗ್ರಾಮ/ನಗರ, ತಾಲೂಕು, ಜಿಲ್ಲೆ"
                  style={{ resize: 'vertical' }}
                />
              </div>
            </div>
          </div>

          {/* ── CARD 3: Case Information ────────────────────────────────────── */}
          <div className="step5-section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
              <Shield size={16} style={{ color: 'var(--color-navy)' }} />
              <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                {language === 'kn' ? '೩. ಪ್ರಕರಣದ ವಿವರ (Case Meta)' : '3. Case & Crime Details'}
              </h4>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಅಪರಾಧ ಸಂಖ್ಯೆ (Crime No):' : 'Crime Number:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={docket.crime_number}
                  onChange={(e) => handleDocketFieldChange('crime_number', e.target.value)}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಅಪರಾಧ ವರ್ಷ (Year):' : 'Crime Year:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={docket.crime_year}
                  onChange={(e) => handleDocketFieldChange('crime_year', e.target.value)}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಕಾನೂನು ಕಲಂಗಳು (Sections of Law):' : 'Sections of Law:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={docket.sections_of_law}
                  onChange={(e) => handleDocketFieldChange('sections_of_law', e.target.value)}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಫಿರ್ಯಾದುದಾರರ ಹೆಸರು (Complainant Name):' : 'Complainant Name:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={docket.complainant_name}
                  onChange={(e) => handleDocketFieldChange('complainant_name', e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* ── CARD 4: Substantive Requisition / Consent Prose ─────────────── */}
          <div className="step5-section-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Edit3 size={16} style={{ color: 'var(--color-navy)' }} />
                <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                  {activeDocTab === 'notice'
                    ? (language === 'kn' ? `೪. ಪಂಚ #${activePanchOrder} ರವರಿಗೆ ನೋಟೀಸ್ ಆದೇಶ ಒಕ್ಕಣೆ` : `4. Panch #${activePanchOrder} Notice Requisition Prose`)
                    : (language === 'kn' ? `೪. ಪಂಚ #${activePanchOrder} ರವರ ಒಪ್ಪಿಗೆ ಮುಚ್ಚಳಿಕೆ ಒಕ್ಕಣೆ` : `4. Panch #${activePanchOrder} Consent Undertaking Prose`)}
                </h4>
              </div>
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                {currentProseText.length} {language === 'kn' ? 'ಅಕ್ಷರಗಳು' : 'characters'}
              </span>
            </div>

            <textarea
              rows={8}
              className="step5-textarea-field"
              value={currentProseText}
              onChange={(e) => handleCurrentProseChange(e.target.value)}
              placeholder={activeDocTab === 'notice' ? 'ಪಂಚರಿಗೆ ನೀಡುವ ಆದೇಶ ಹಾಗೂ ಹಾಜರಾತಿ ಒಕ್ಕಣೆ...' : 'ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರದ ಸವಿಸ್ತಾರ ಮುಚ್ಚಳಿಕೆ...'}
            />
            <p style={{ margin: '6px 0 0 0', fontSize: '11px', color: '#64748b' }}>
              {activeDocTab === 'notice'
                ? 'ಗಮನಿಸಿ: ಇಲ್ಲಿ ಬರೆದ ಪಠ್ಯವು ಬಲಭಾಗದ ಅಧಿಕೃತ ನೋಟೀಸ್ ಹಾಳೆಯ ಕೇಂದ್ರ ಭಾಗದಲ್ಲಿ ನೈಜ ಸಮಯದಲ್ಲಿ ಮೂಡುತ್ತದೆ.'
                : 'ಗಮನಿಸಿ: ಇಲ್ಲಿ ಬರೆದ ಪಠ್ಯವು ಬಲಭಾಗದ KSP ನಮೂನೆ ೨೯ ಒಪ್ಪಿಗೆ ಪತ್ರದ ಮುಖ್ಯ ಒಕ್ಕಣೆಯಾಗಿ ಮೂಡುತ್ತದೆ.'}
            </p>
          </div>

          {/* ── CARD 5: Investigating Officer & Signature Authority ─────────── */}
          <div className="step5-section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
              <UserCheck size={16} style={{ color: 'var(--color-navy)' }} />
              <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                {language === 'kn' ? '೫. ತನಿಖಾಧಿಕಾರಿಗಳು / ಸಹಿ ಪ್ರಾಧಿಕಾರದ ವಿವರ' : '5. Investigating Officer Authority'}
              </h4>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಅಧಿಕಾರಿಯ ಹೆಸರು (I.O. Name):' : 'Officer Name:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={ioDetails.name}
                  onChange={(e) => handleIoFieldChange('name', e.target.value)}
                  placeholder="ಎಸ್. ಬಿ. ಪಾಟೀಲ"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಪದನಾಮ (Designation):' : 'Designation:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={ioDetails.designation}
                  onChange={(e) => handleIoFieldChange('designation', e.target.value)}
                  placeholder="ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಠಾಣೆಯ ವಿವರ (Station):' : 'Station:'}
                </label>
                <input
                  type="text"
                  className="step5-input-field"
                  value={ioDetails.station_name}
                  onChange={(e) => handleIoFieldChange('station_name', e.target.value)}
                  placeholder="ದಕ್ಷಿಣ ಪೊಲೀಸ್ ಠಾಣೆ, ಬೆಳಗಾವಿ ನಗರ"
                />
              </div>
            </div>
          </div>

        </div>

        {/* ── Right Preview Column: Authentic White Paper Sheet ────────────── */}
        <div className="step5-preview-panel">

          {/* Quick Action Toolbar */}
          <div style={{
            width: '100%',
            maxWidth: '210mm',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <div style={{
              background: activeDocTab === 'notice' ? 'rgba(240, 140, 50, 0.15)' : 'rgba(34, 197, 94, 0.15)',
              border: activeDocTab === 'notice' ? '1px solid var(--color-saffron)' : '1px solid #22c55e',
              color: '#ffffff',
              padding: '0.35rem 0.85rem',
              borderRadius: '20px',
              fontSize: '12px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              {activeDocTab === 'notice' ? <FileBadge size={14} color="var(--color-saffron)" /> : <FileText size={14} color="#22c55e" />}
              <span>
                {activeDocTab === 'notice'
                  ? (language === 'kn' ? `ಅಧಿಕೃತ ನೋಟೀಸ್ ಮುನ್ನೋಟ • ಪಂಚರು #${activePanchOrder}` : `Official Notice Preview • Panch #${activePanchOrder}`)
                  : (language === 'kn' ? `ನಮೂನೆ ೨೯ ಒಪ್ಪಿಗೆ ಪತ್ರ ಮುನ್ನೋಟ • ಪಂಚರು #${activePanchOrder}` : `Form 29 Consent Preview • Panch #${activePanchOrder}`)}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button
                type="button"
                onClick={handleCopyDocumentText}
                style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  color: '#ffffff',
                  padding: '0.4rem 0.85rem',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Copy size={13} />
                <span>{language === 'kn' ? 'ಪಠ್ಯ ನಕಲಿಸಿ' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={() => activeDocTab === 'notice' ? handlePrintNotice(activePanchOrder) : handlePrintConsent(activePanchOrder)}
                style={{
                  background: 'var(--color-saffron)',
                  border: 'none',
                  color: 'var(--color-navy)',
                  padding: '0.4rem 1rem',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 6px rgba(240, 140, 50, 0.4)'
                }}
              >
                <Printer size={14} />
                <span>
                  {activeDocTab === 'notice'
                    ? (language === 'kn' ? `ನೋಟೀಸ್ PDF ಮುದ್ರಿಸಿ` : `Print Notice PDF`)
                    : (language === 'kn' ? `ಒಪ್ಪಿಗೆ ಪತ್ರ PDF ಮುದ್ರಿಸಿ` : `Print Consent PDF`)}
                </span>
              </button>
            </div>
          </div>

          {/* ── THE PAPER DOCKET (100% PURE KANNADA OFFICIAL LEGAL LAYOUT) ───── */}
          <div className="step5-paper-document">
            {activeDocTab === 'notice' ? (
              /* ── NOTICE DOCKET (VTU PAGE 2 AUTHENTIC STANDARD) ── */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                <div>
                  {/* Top Right: Station & Date */}
                  <div style={{ textAlign: 'right', marginBottom: '2rem', lineHeight: '1.6' }}>
                    <div style={{ fontWeight: '700', fontSize: '13.5px' }}>{docket.police_station_name || docket.place}</div>
                    <div style={{ fontSize: '13px' }}>ದಿನಾಂಕ: <strong>{companionDocs.notice_date}</strong></div>
                    <div style={{ fontSize: '12.5px', color: '#475569' }}>ಸ್ಥಳ: {docket.place}</div>
                  </div>

                  {/* Top Center Title */}
                  <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                    <h3 style={{
                      margin: '0 0 4px 0',
                      fontSize: '17px',
                      fontWeight: '800',
                      letterSpacing: '0.04em',
                      textDecoration: 'underline'
                    }}>
                      -: ಪಂಚರಿಗೆ ನೀಡಿದ ನೋಟೀಸ್ :-
                    </h3>
                    <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#334155' }}>
                      (ಕಲಂ ೧೭೯ ಬಿಎನ್‌ಎಸ್‌ಎಸ್, ೨೦೨೩ / ಕಲಂ ೧೦೦(೪) ಸಿಆರ್‌ಪಿಸಿ)
                    </div>
                  </div>

                  {/* Case Reference Line */}
                  <div style={{
                    background: '#f8fafc',
                    borderLeft: '3px solid var(--color-navy)',
                    padding: '0.6rem 0.85rem',
                    marginBottom: '1.5rem',
                    fontSize: '12.5px',
                    lineHeight: '1.6'
                  }}>
                    <div><strong>ವಿಷಯ:</strong> {docket.police_station_name} ಅಪರಾಧ ಸಂಖ್ಯೆ: <strong>{docket.crime_number}/{docket.crime_year}</strong> ಕಲಂ: <strong>{docket.sections_of_law}</strong> ನೇದ್ದರಲ್ಲಿ ಪಂಚರಾಗಿ ಹಾಜರಿರುವ ಬಗ್ಗೆ.</div>
                    <div><strong>ಉಲ್ಲೇಖ:</strong> ಫಿರ್ಯಾದುದಾರರಾದ <strong>{docket.complainant_name}</strong> ರವರ ದೂರು.</div>
                  </div>

                  {/* Substantive Requisition Paragraph */}
                  <div style={{
                    margin: '1.5rem 0 2.5rem 0',
                    lineHeight: '2.1',
                    textAlign: 'justify',
                    fontSize: '14px',
                    color: '#0f172a'
                  }}>
                    {currentProseText || (
                      <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>
                        (ಪಂಚರಿಗೆ ನೀಡುವ ಆದೇಶ ಹಾಗೂ ಹಾಜರಾತಿ ವಿವರಣೆಯನ್ನು ಎಡಭಾಗದ ಕಾರ್ಡ್ ೪ ರಲ್ಲಿ ಬರೆಯಿರಿ...)
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Sign-off & Addressee */}
                <div>
                  {/* Top of bottom: Right side IO signature */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '3rem' }}>
                    <div style={{ textAlign: 'center', minWidth: '220px' }}>
                      <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '35px' }}>ತಮ್ಮ ನಂಬಿಕೆಯ,</div>
                      <div style={{ fontWeight: '800', fontSize: '14.5px', color: 'var(--color-navy)' }}>ತನಿಖಾಧಿಕಾರಿಗಳು</div>
                      <div style={{ fontSize: '13px', fontWeight: '700' }}>({ioDetails.name})</div>
                      <div style={{ fontSize: '12px', color: '#334155' }}>{ioDetails.designation}</div>
                      <div style={{ fontSize: '11.5px', color: '#475569' }}>{ioDetails.station_name}</div>
                    </div>
                  </div>

                  {/* Bottom Left Addressee Block (VTU Standard) */}
                  <div style={{ borderTop: '1px dashed #cbd5e1', paddingTop: '1.25rem', fontSize: '12.5px', lineHeight: '1.7' }}>
                    <div style={{ fontWeight: '800', fontSize: '13.5px', color: 'var(--color-navy)', marginBottom: '4px' }}>
                      ಇವರಿಗೆ:
                    </div>
                    <div style={{ fontWeight: '700', fontSize: '13.5px' }}>
                      {currentPanch.full_name || '...................................................'}
                    </div>
                    {currentPanch.father_name && <div>ತಂದೆ / ಗಂಡ: {currentPanch.father_name}</div>}
                    <div>
                      {currentPanch.age ? `ವಯಸ್ಸು: ${currentPanch.age} ವರ್ಷ` : 'ವಯಸ್ಸು: ........ ವರ್ಷ'},{' '}
                      {currentPanch.caste ? `ಜಾತಿ: ${currentPanch.caste}` : 'ಜಾತಿ: ........'},{' '}
                      {currentPanch.occupation ? `ಕಸುಬು: ${currentPanch.occupation}` : 'ಕಸುಬು: ........'}
                    </div>
                    <div>ವಾಸ: {currentPanch.address || '...............................................................................................'}</div>
                    {currentPanch.mobile_number && <div>ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: {currentPanch.mobile_number}</div>}
                  </div>
                </div>
              </div>
            ) : (
              /* ── CONSENT DOCKET (VTU PAGE 3 AUTHENTIC KSP FORM 29) ── */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                <div>
                  {/* Top Center Title */}
                  <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <div style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '0.08em', color: '#475569' }}>
                      ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್
                    </div>
                    <div style={{ fontSize: '12.5px', fontWeight: '800', color: 'var(--color-navy)', marginTop: '2px' }}>
                      ನಮೂನೆ ಸಂಖ್ಯೆ: ೨೯ (KSP FORM 29)
                    </div>
                    <h3 style={{
                      margin: '6px 0 4px 0',
                      fontSize: '17px',
                      fontWeight: '800',
                      letterSpacing: '0.04em',
                      textDecoration: 'underline'
                    }}>
                      -: ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರ :-
                    </h3>
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>
                      [ಕಲಂ ೧೯೦(೨) ಬಿಎನ್‌ಎಸ್‌ಎಸ್, ೨೦೨೩ / ಕಲಂ ೧೭೦(೨) ಸಿಆರ್‌ಪಿಸಿ]
                    </div>
                  </div>

                  {/* To Addressee Block */}
                  <div style={{ marginBottom: '1.25rem', fontSize: '13px', lineHeight: '1.6' }}>
                    <div style={{ fontWeight: '800' }}>ಗೆ,</div>
                    <div style={{ fontWeight: '700' }}>ಮಾನ್ಯ ತನಿಖಾಧಿಕಾರಿಗಳು / ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು,</div>
                    <div>{docket.police_station_name}.</div>
                  </div>

                  {/* Declarant Preamble */}
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    padding: '0.75rem 1rem',
                    marginBottom: '1.25rem',
                    fontSize: '13px',
                    lineHeight: '1.7'
                  }}>
                    <div>
                      <strong>ಪಂಚರಾದ ನಾನು:</strong>{' '}
                      <span style={{ fontWeight: '800', color: 'var(--color-navy)' }}>
                        {currentPanch.full_name || '...................................................'}
                      </span>
                      {currentPanch.father_name ? `, ತಂದೆ: ${currentPanch.father_name}` : ''}, ವಯಸ್ಸು:{' '}
                      {currentPanch.age ? `${currentPanch.age} ವರ್ಷ` : '........'}, ಜಾತಿ:{' '}
                      {currentPanch.caste || '........'}, ಕಸುಬು:{' '}
                      {currentPanch.occupation || '........'}, ಸಾಕಿನ್:{' '}
                      {currentPanch.address || '....................................................................'}
                      {currentPanch.mobile_number ? `, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: ${currentPanch.mobile_number}` : ''}.
                    </div>
                  </div>

                  {/* Case Reference Subject */}
                  <div style={{
                    borderLeft: '3px solid #16a34a',
                    padding: '0.45rem 0.75rem',
                    marginBottom: '1.5rem',
                    fontSize: '12.5px',
                    lineHeight: '1.6',
                    background: '#f0fdf4'
                  }}>
                    <div>
                      <strong>ವಿಷಯ:</strong> {docket.police_station_name} ಅಪರಾಧ ಸಂಖ್ಯೆ:{' '}
                      <strong>{docket.crime_number}/{docket.crime_year}</strong> ಕಲಂ:{' '}
                      <strong>{docket.sections_of_law}</strong> ನೇದ್ದರ ತನಿಖೆಯಲ್ಲಿ ಪಂಚರಾಗಿ ಸ್ವಯಂಪ್ರೇರಿತನಾಗಿ ಹಾಜರಿದ್ದು ಸಾಕ್ಷ್ಯ ನುಡಿಯಲು ಒಪ್ಪಿಗೆ ನೀಡುವ ಬಗ್ಗೆ.
                    </div>
                  </div>

                  {/* Substantive Undertaking Prose */}
                  <div style={{
                    margin: '1.5rem 0 2.5rem 0',
                    lineHeight: '2.1',
                    textAlign: 'justify',
                    fontSize: '14px',
                    color: '#0f172a'
                  }}>
                    {currentProseText || (
                      <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>
                        (ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರದ ಸವಿಸ್ತಾರ ಮುಚ್ಚಳಿಕೆಯನ್ನು ಎಡಭಾಗದ ಕಾರ್ಡ್ ೪ ರಲ್ಲಿ ಬರೆಯಿರಿ...)
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Attestation and Signatures */}
                <div>
                  {/* Attestation Note */}
                  <div style={{
                    background: '#fafaf9',
                    border: '1px solid #e7e5e4',
                    padding: '0.65rem 0.95rem',
                    borderRadius: '4px',
                    fontSize: '11.5px',
                    lineHeight: '1.6',
                    textAlign: 'center',
                    marginBottom: '2rem',
                    color: '#44403c',
                    fontStyle: 'italic'
                  }}>
                    "ಈ ಮೇಲ್ಕಂಡ ಒಪ್ಪಿಗೆ ಪತ್ರವನ್ನು ನಾನು ಖುದ್ದಾಗಿ ಓದಿ / ನನಗೆ ಕನ್ನಡದಲ್ಲಿ ಓದಿ ಹೇಳಿ ತಿಳಿಸಲಾಗಿದ್ದು, ಎಲ್ಲ ವಿವರಗಳು ಸತ್ಯವೆಂದು ಒಪ್ಪಿ ನನ್ನ ಸ್ವಂತ ಸಹಿ ಮಾಡಿರುತ್ತೇನೆ."
                  </div>

                  {/* Bottom Dual Signatures & Location */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
                    <div style={{ fontSize: '13px', lineHeight: '1.7' }}>
                      <div>ಸ್ಥಳ: <strong>{docket.place}</strong></div>
                      <div>ದಿನಾಂಕ: <strong>{companionDocs.consent_date}</strong></div>
                    </div>

                    <div style={{ textAlign: 'center', minWidth: '200px' }}>
                      <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '35px' }}>ತಮ್ಮ ವಿಶ್ವಾಸಿ,</div>
                      <div style={{ fontWeight: '800', fontSize: '13.5px', color: 'var(--color-navy)' }}>ಪಂಚರ ಸಹಿ</div>
                      <div style={{ fontSize: '12.5px', fontWeight: '700' }}>
                        ({currentPanch.full_name ? currentPanch.full_name.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ)\s+/g, '') : '......................'})
                      </div>
                    </div>
                  </div>

                  {/* IO Verification / Receipt */}
                  <div style={{ marginTop: '2rem', paddingTop: '1rem', borderTop: '1px dashed #cbd5e1', display: 'flex', justifyContent: 'flex-end' }}>
                    <div style={{ textAlign: 'center', minWidth: '220px' }}>
                      <div style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '25px' }}>ನನ್ನ ಸಮಕ್ಷಮ ಸ್ವೀಕರಿಸಲಾಯಿತು:</div>
                      <div style={{ fontWeight: '800', fontSize: '13px', color: 'var(--color-navy)' }}>ತನಿಖಾಧಿಕಾರಿಗಳ ಸಹಿ</div>
                      <div style={{ fontSize: '12px', fontWeight: '700' }}>({ioDetails.name}, {ioDetails.designation})</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* ── Bottom Action Dock Bar ──────────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        <button
          type="button"
          onClick={onBack}
          className="btn btn-outline"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
        >
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಹಂತ ೪: ಪಂಚನಾಮೆ ಕರಡು ಕಡೆಗೆ' : 'Back to Step 4: Draft Editor'}</span>
        </button>

        <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleManualSave}
            disabled={isSavingDraft}
            className="btn btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '0.75rem 1.1rem' }}
          >
            <Save size={16} />
            <span>{isSavingDraft ? (language === 'kn' ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving...') : (language === 'kn' ? 'ಕರಡು ಉಳಿಸಿ' : 'Save Draft')}</span>
          </button>

          <button
            type="button"
            onClick={handleProceedToFinalize}
            className="btn btn-primary"
            style={{
              backgroundColor: 'var(--color-saffron)',
              color: 'var(--color-navy)',
              fontWeight: '800',
              padding: '0.85rem 1.75rem',
              fontSize: '14.5px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              border: 'none',
              borderRadius: '8px',
              boxShadow: '0 4px 14px rgba(240, 140, 50, 0.35)',
              cursor: 'pointer'
            }}
          >
            <span>{language === 'kn' ? 'ಮುಂದೆ: ಅಂತಿಮಗೊಳಿಸಿ ಮತ್ತು ಮುದ್ರಿಸಿ (ಹಂತ ೬) ->' : 'Next: Finalize & Print Case Docket (Step 6) ->'}</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>

      {/* ── File Type Error Modal (Exact Match to Complaint Module) ─────────── */}
      {fileErrorModal.show && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
            overflow: 'hidden',
            animation: 'fadeInScale 0.2s ease-out'
          }}>
            <div style={{
              background: 'linear-gradient(135deg, #b91c1c 0%, #991b1b 100%)',
              padding: '1.25rem 1.5rem',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  borderRadius: '8px',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <AlertTriangle size={18} color="#ffffff" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: '#ffffff' }}>
                    {language === 'kn' ? 'ಅಮಾನ್ಯ ಫೈಲ್ ಮಾದರಿ' : 'Invalid File Type'}
                  </h3>
                  <span style={{ fontSize: '11px', color: '#fca5a5' }}>
                    {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ತಂತ್ರಾಂಶ ನಿರ್ಬಂಧ' : 'Karnataka Police System Rule'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFileErrorModal(prev => ({ ...prev, show: false }))}
                style={{
                  background: 'rgba(255, 255, 255, 0.15)',
                  border: 'none',
                  borderRadius: '6px',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex'
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: '10px', padding: '0.85rem 1rem' }}>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#991b1b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>
                  {language === 'kn' ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಫೈಲ್' : 'Selected File'}
                </div>
                <div style={{ fontSize: '13px', fontWeight: '600', color: '#7f1d1d', wordBreak: 'break-all' }}>
                  {fileErrorModal.fileName}
                </div>
              </div>

              <div style={{ fontSize: '13px', color: '#334155', lineHeight: '1.5' }}>
                <p style={{ margin: '0 0 0.5rem 0', fontWeight: '500' }}>
                  {language === 'kn' ? fileErrorModal.messageKn : fileErrorModal.messageEn}
                </p>
                <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                  {language === 'kn'
                    ? `ದಯವಿಟ್ಟು ${fileErrorModal.allowedTypes} ಫೈಲ್‌ಗಳನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.`
                    : `Please upload only ${fileErrorModal.allowedTypes} files.`}
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setFileErrorModal(prev => ({ ...prev, show: false }))}
                  className="btn btn-primary"
                  style={{
                    backgroundColor: 'var(--color-navy)',
                    color: '#ffffff',
                    padding: '0.6rem 1.5rem',
                    fontSize: '13px',
                    fontWeight: '600',
                    borderRadius: '8px'
                  }}
                >
                  {language === 'kn' ? 'ಸರಿ, ಅರ್ಥವಾಯಿತು' : 'Understood'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
