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
  Info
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

  // ── Substantive Body Paragraph Cleaners ──────────────────────────────────────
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

  // ── Section B & C: Companion Panch Documents States ────────────────────────
  const rawNoticeP1 = draftData?.companion_docs?.notice_text_p1 || panchanamaRecord?.companion_docs?.notice_text_p1 || '';
  const rawNoticeP2 = draftData?.companion_docs?.notice_text_p2 || panchanamaRecord?.companion_docs?.notice_text_p2 || '';
  const rawConsentP1 = draftData?.companion_docs?.consent_text_p1 || panchanamaRecord?.companion_docs?.consent_text_p1 || '';
  const rawConsentP2 = draftData?.companion_docs?.consent_text_p2 || panchanamaRecord?.companion_docs?.consent_text_p2 || '';

  const initialCompanion = {
    notice_text_p1: cleanNoticeText(rawNoticeP1),
    notice_text_p2: cleanNoticeText(rawNoticeP2),
    consent_text_p1: cleanConsentText(rawConsentP1),
    consent_text_p2: cleanConsentText(rawConsentP2),
    notice_date: draftData?.companion_docs?.notice_date || draftData?.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
    consent_date: draftData?.companion_docs?.consent_date || draftData?.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-')
  };

  const [companionDocs, setCompanionDocs] = useState(initialCompanion);
  const [activeNoticePanch, setActiveNoticePanch] = useState(1);
  const [activeConsentPanch, setActiveConsentPanch] = useState(1);
  const [isGeneratingCompanion, setIsGeneratingCompanion] = useState(false);
  const [companionNoticeToast, setCompanionNoticeToast] = useState('');

  // Extract Panch Details
  const panchasList = draftData?.panchas || panchanamaRecord?.panchas || [];
  const p1 = panchasList[0] || {};
  const p2 = panchasList[1] || {};

  // ── Dynamic Panch Name Extraction from Editor Textareas ───────────────────
  const extractPanchNameFromConsent = (text) => {
    if (!text) return null;
    const clean = String(text).trim();
    const mKn = clean.match(/^(?:ನಾನು|ನನ್ನ ಹೆಸರು)\s+(?:ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+ವಯಸ್ಸು|\s+ಆದ|\s+ಜಾತಿ|\s+ಉದ್ಯೋಗ|\s+ಸಾಕಿನ್|\s+ತಮಗೆ|\s+ಎಂಬ|\.|$|\n)/i);
    if (mKn && mKn[1]?.trim()) return mKn[1].trim();
    const mEn = clean.match(/^I,?\s+(?:Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+age|\s+residing|\s+s\/o|\s+d\/o|\s+w\/o|\.|$|\n)/i);
    if (mEn && mEn[1]?.trim()) return mEn[1].trim();
    return null;
  };

  const extractPanchNameFromNotice = (text) => {
    if (!text) return null;
    const clean = String(text).trim();
    const mAddressee = clean.match(/(?:ಇವರಿಗೆ|ರಿಗೆ)[,:]?\s*\n+([^\n,]+)/);
    if (mAddressee && mAddressee[1]?.trim()) return mAddressee[1].trim();
    const m = clean.match(/(?:ಪಂಚರಾದ|ಪಂಚರು\s+|ಇವರಿಗೆ[,:]?\s*|ರಿಗೆ[,:]?\s*|ಶ್ರೀ|ಶ್ರೀಮತಿ)\s*([^\n,:]+?)(?:,\s*|ರವರಿಗೆ|ಅವರಿಗೆ|\s+ವಾಸ|\s+ಇವರಿಗೆ|\s+ಆದ|\s+ತಮಗೆ|$|\n)/);
    if (m && m[1]?.trim()) return m[1].trim();
    return null;
  };

  const consentP1Name = extractPanchNameFromConsent(companionDocs.consent_text_p1);
  const noticeP1Name = extractPanchNameFromNotice(companionDocs.notice_text_p1);
  const dynamicP1Name = consentP1Name || noticeP1Name || p1.full_name || '';

  const consentP2Name = extractPanchNameFromConsent(companionDocs.consent_text_p2);
  const noticeP2Name = extractPanchNameFromNotice(companionDocs.notice_text_p2);
  const dynamicP2Name = consentP2Name || noticeP2Name || p2.full_name || '';

  // Notice-specific active names (Notice editor box has primary precedence)
  const noticeActiveName = (activeNoticePanch === 2 ? (noticeP2Name || consentP2Name || p2.full_name) : (noticeP1Name || consentP1Name || p1.full_name)) || '—';

  // Consent-specific active names (Consent editor box has primary precedence)
  const consentActiveName = (activeConsentPanch === 2 ? (consentP2Name || noticeP2Name || p2.full_name) : (consentP1Name || noticeP1Name || p1.full_name)) || '—';

  // ── Sync Companion Docs from parent draftData if populated asynchronously ────
  useEffect(() => {
    const parentDocs = draftData?.companion_docs || panchanamaRecord?.companion_docs;
    if (parentDocs && (parentDocs.notice_text_p1 || parentDocs.consent_text_p1)) {
      setCompanionDocs(prev => {
        const updated = { ...prev };
        let changed = false;
        if (parentDocs.notice_text_p1) {
          const cleaned = cleanNoticeText(parentDocs.notice_text_p1);
          if (cleaned && cleaned !== prev.notice_text_p1) {
            updated.notice_text_p1 = cleaned;
            changed = true;
          }
        }
        if (parentDocs.notice_text_p2) {
          const cleaned = cleanNoticeText(parentDocs.notice_text_p2);
          if (cleaned && cleaned !== prev.notice_text_p2) {
            updated.notice_text_p2 = cleaned;
            changed = true;
          }
        }
        if (parentDocs.consent_text_p1) {
          const cleaned = cleanConsentText(parentDocs.consent_text_p1);
          if (cleaned && cleaned !== prev.consent_text_p1) {
            updated.consent_text_p1 = cleaned;
            changed = true;
          }
        }
        if (parentDocs.consent_text_p2) {
          const cleaned = cleanConsentText(parentDocs.consent_text_p2);
          if (cleaned && cleaned !== prev.consent_text_p2) {
            updated.consent_text_p2 = cleaned;
            changed = true;
          }
        }
        if (!prev.notice_date && parentDocs.notice_date) {
          updated.notice_date = parentDocs.notice_date;
          changed = true;
        }
        if (!prev.consent_date && parentDocs.consent_date) {
          updated.consent_date = parentDocs.consent_date;
          changed = true;
        }
        return changed ? updated : prev;
      });
    }
  }, [draftData?.companion_docs, panchanamaRecord?.companion_docs]);

  // Keep parent draftData synchronized with media and companion docs
  useEffect(() => {
    const updatedPanchas = [
      { ...p1, full_name: dynamicP1Name || p1.full_name, name: dynamicP1Name || p1.full_name },
      { ...p2, full_name: dynamicP2Name || p2.full_name, name: dynamicP2Name || p2.full_name }
    ];
    setDraftData(prev => ({
      ...prev,
      supporting_documents: uploadedFiles,
      files: uploadedFiles,
      companion_docs: companionDocs,
      panchas: updatedPanchas
    }));
  }, [uploadedFiles, companionDocs, dynamicP1Name, dynamicP2Name]);

  // ── File Upload Handlers (1:1 with Complaint RegistrationForm) ────────────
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
      const validRawFiles = [];

      const docExts = ['pdf'];
      const imgExts = ['jpg', 'jpeg', 'png', 'webp'];
      const vidExts = ['mp4', 'webm', 'mkv', 'avi', 'mov'];
      const audExts = ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac', 'mp4'];

      for (const f of newRawFiles) {
        const ext = f.name.split('.').pop().toLowerCase();

        if (activeCategory === 'documents') {
          if (!docExts.includes(ext)) {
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
        } else if (activeCategory === 'images') {
          if (!imgExts.includes(ext)) {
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
        } else if (activeCategory === 'videos') {
          if (!vidExts.includes(ext)) {
            setFileErrorModal({
              show: true,
              fileName: f.name,
              categoryName: 'CCTV Video',
              allowedTypes: 'MP4, WEBM, MKV, AVI, MOV',
              messageEn: `Only Video files (.mp4, .webm, .mkv, .avi) can be uploaded under CCTV Videos.`,
              messageKn: `ಸಿಸಿಟಿವಿ ವೀಡಿಯೊಗಳ ವಿಭಾಗದಲ್ಲಿ ವೀಡಿಯೊ ಫೈಲ್‌ಗಳನ್ನು (.mp4, .mkv, .avi) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`
            });
            continue;
          }
        } else if (activeCategory === 'audio') {
          if (!audExts.includes(ext)) {
            setFileErrorModal({
              show: true,
              fileName: f.name,
              categoryName: 'Audio Clip',
              allowedTypes: 'MP3, WAV, M4A, MP4, OGG',
              messageEn: `Only Audio files (.mp3, .wav, .m4a, .mp4) can be uploaded under Audio Clips.`,
              messageKn: `ಆಡಿಯೋ ವಿಭಾಗದಲ್ಲಿ ಧ್ವನಿ ಫೈಲ್‌ಗಳನ್ನು (.mp3, .wav, .m4a, .mp4) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`
            });
            continue;
          }
        }

        validRawFiles.push({ file: f, category: activeCategory });
      }

      if (validRawFiles.length > 0) {
        setIsUploading(true);
        const token = localStorage.getItem('kavach_token');
        const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

        const newUploadedItems = [];
        for (const item of validRawFiles) {
          try {
            const formData = new FormData();
            formData.append("file", item.file, item.file.name);
            formData.append("category", item.category);

            const res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/upload-evidence`, formData, {
              headers: { ...authHeaders, 'Content-Type': 'multipart/form-data' }
            });

            if (res.data && res.data.file) {
              newUploadedItems.push(res.data.file);
            } else {
              newUploadedItems.push({
                name: item.file.name,
                category: item.category,
                size: item.file.size,
                type: item.file.type
              });
            }
          } catch (err) {
            console.error('Evidence file upload error:', err);
            newUploadedItems.push({
              name: item.file.name,
              category: item.category,
              size: item.file.size,
              type: item.file.type
            });
          }
        }

        const updated = [...uploadedFiles, ...newUploadedItems];
        setUploadedFiles(updated);
        setIsUploading(false);

        // Auto save to database
        if (onSaveDraft) {
          onSaveDraft({
            supporting_documents: updated,
            files: updated,
            companion_docs: companionDocs
          }, true);
        }
      }
    }
  };

  const handleRemoveEvidenceFile = (indexToRemove) => {
    const updated = uploadedFiles.filter((_, idx) => idx !== indexToRemove);
    setUploadedFiles(updated);
    if (onSaveDraft) {
      onSaveDraft({
        supporting_documents: updated,
        files: updated,
        companion_docs: companionDocs
      }, true);
    }
  };

  // ── AI Companion Sentence Synthesis ────────────────────────────────────────
  const handleSynthesizeCompanionDocs = async (isSilent = false) => {
    if (!isSilent) setIsGeneratingCompanion(true);
    try {
      const token = localStorage.getItem('kavach_token');
      const payload = {
        fir_metadata: {
          police_station: draftData?.police_station_name,
          crime_number: draftData?.crime_number,
          crime_year: draftData?.crime_year,
          sections_of_law: draftData?.sections_of_law,
          complainant_name: draftData?.complainant_name || draftData?.complainant_info,
          inspection_date: draftData?.inspection_date
        },
        panchas: draftData?.panchas || [],
        panchanama_type: draftData?.panchanama_type || 'spot_panchanama',
        complaint_letter: draftData?.complaint_letter_text || '',
        transcript_text: draftData?.raw_transcript_text || '',
        officer_details: {
          name: draftData?.io_name || '',
          designation: draftData?.io_designation || '',
          station: draftData?.police_station_name || ''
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

  // ── PDF Print / Preview Handlers ──────────────────────────────────────────
  const handlePrintNotice = async (panchOrder) => {
    const targetId = panchanamaId || panchanamaRecord?.id;
    const token = localStorage.getItem('kavach_token');
    const effP1 = noticeP1Name || dynamicP1Name || p1?.full_name;
    const effP2 = noticeP2Name || dynamicP2Name || p2?.full_name;
    const updatedPanchas = [
      { ...(p1 || {}), full_name: effP1, name: effP1 },
      { ...(p2 || {}), full_name: effP2, name: effP2 }
    ];

    if (onSaveDraft) {
      await onSaveDraft({
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        panchas: updatedPanchas
      }, true);
    }

    if (targetId) {
      const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/notice/${targetId}/${panchOrder}?token=${encodeURIComponent(token || '')}&_t=${Date.now()}`;
      window.open(pdfUrl, '_blank');
    } else {
      // Direct live preview
      const targetPanch = panchOrder === 2 ? p2 : p1;
      const noticeText = panchOrder === 2 ? companionDocs.notice_text_p2 : companionDocs.notice_text_p1;
      const dynName = panchOrder === 2 ? effP2 : effP1;
      previewPdfDirect('notice', {
        police_station: draftData?.police_station_name,
        station_area: draftData?.police_station_name,
        crime_number: draftData?.crime_number,
        crime_year: draftData?.crime_year,
        sections_of_law: draftData?.sections_of_law,
        complainant_name: draftData?.complainant_name || '—',
        notice_date: companionDocs.notice_date,
        target_panch: panchOrder,
        dynamic_panch_name: dynName,
        panch_name: dynName,
        panch_1: { ...p1, full_name: effP1, name: effP1 },
        panch_2: { ...p2, full_name: effP2, name: effP2 },
        notice_text: noticeText
      });
    }
  };

  const handlePrintConsent = async (panchOrder) => {
    const targetId = panchanamaId || panchanamaRecord?.id;
    const token = localStorage.getItem('kavach_token');
    const effP1 = consentP1Name || dynamicP1Name || p1?.full_name;
    const effP2 = consentP2Name || dynamicP2Name || p2?.full_name;
    const updatedPanchas = [
      { ...(p1 || {}), full_name: effP1, name: effP1 },
      { ...(p2 || {}), full_name: effP2, name: effP2 }
    ];

    if (onSaveDraft) {
      await onSaveDraft({
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        panchas: updatedPanchas
      }, true);
    }

    if (targetId) {
      const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/consent/${targetId}/${panchOrder}?token=${encodeURIComponent(token || '')}&_t=${Date.now()}`;
      window.open(pdfUrl, '_blank');
    } else {
      const targetPanch = panchOrder === 2 ? p2 : p1;
      const consentText = panchOrder === 2 ? companionDocs.consent_text_p2 : companionDocs.consent_text_p1;
      const dynName = panchOrder === 2 ? effP2 : effP1;
      previewPdfDirect('consent', {
        police_station: draftData?.police_station_name,
        consent_place: draftData?.police_station_name,
        crime_number: draftData?.crime_number,
        crime_year: draftData?.crime_year,
        sections_of_law: draftData?.sections_of_law,
        complainant_name: draftData?.complainant_name || '—',
        consent_date: companionDocs.consent_date,
        target_panch: panchOrder,
        dynamic_panch_name: dynName,
        panch_name: dynName,
        panch_1: { ...p1, full_name: effP1, name: effP1 },
        panch_2: { ...p2, full_name: effP2, name: effP2 },
        consent_text: consentText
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

  const handleManualSave = async () => {
    if (onSaveDraft) {
      await onSaveDraft({
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        draftStep: 5
      }, false);
    }
  };

  const handleProceedToFinalize = async () => {
    if (onSaveDraft) {
      await onSaveDraft({
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        companion_docs: companionDocs,
        draftStep: 6
      }, true);
    }
    if (onNext) onNext();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', width: '100%' }}>

      {/* ── Section Title Banner ────────────────────────────────────────────── */}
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
              {language === 'kn' ? 'ಹಂತ ೫: ಸಾಕ್ಷ್ಯಗಳು ಮತ್ತು ಪಂಚರ ಶಾಸನಬದ್ಧ ದಾಖಲೆಗಳು' : 'Step 5: Evidence Media & Panch Statutory Documents'}
            </h2>
            <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
              {language === 'kn'
                ? 'ಘಟನಾ ಸ್ಥಳದ ಫೋಟೋ, ಸಿಸಿಟಿವಿ ವಿಡಿಯೋ, ಪೂರಕ ಸಾಕ್ಷ್ಯಗಳು ಹಾಗೂ ಪಂಚರಿಗೆ ನೀಡುವ ನೋಟಿಸ್ ಮತ್ತು ಒಪ್ಪಿಗೆ ಪತ್ರಗಳ ನಿರ್ವಹಣೆ.'
                : 'Upload supporting scene evidence and review AI-formed Section 179 BNSS Notices and Form 29 Panch Consent letters.'}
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

      {/* ════════════════════════════════════════════════════════════════════════
          SECTION A: SUPPORTING EVIDENCE & ATTACHMENTS (1:1 with Complaint Module)
          ════════════════════════════════════════════════════════════════════════ */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.5rem',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justify: 'space-between', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCheck size={18} style={{ color: 'var(--color-navy)' }} />
            <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? 'ಭಾಗ ಎ: ಪೂರಕ ಸಾಕ್ಷ್ಯಗಳು ಮತ್ತು ಮಾಧ್ಯಮಗಳು' : 'Section A: Supporting Evidence & Media Attachments'}
            </h3>
          </div>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            {uploadedFiles.length} {language === 'kn' ? 'ಸಾಕ್ಷ್ಯಗಳು ಲಗತ್ತಿಸಲಾಗಿದೆ' : 'files attached'}
          </span>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleAddEvidenceFiles}
          accept={getAcceptTypes()}
          multiple
          style={{ display: 'none' }}
        />

        {/* 4 Category Upload Buttons matching Complaint Module */}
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

        {/* Evidence List */}
        {uploadedFiles.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.5rem' }}>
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
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    flexWrap: 'wrap',
                    gap: '0.5rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '220px' }}>
                    <span style={{ backgroundColor: badgeBg, color: badgeText, padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <IconComp size={13} />
                      {String(cat).toUpperCase()}
                    </span>
                    <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>{f.name || f.filename}</span>
                    <span style={{ color: '#64748b', fontSize: '11px' }}>
                      ({f.size ? (f.size > 1024 * 1024 ? `${(f.size / (1024 * 1024)).toFixed(2)} MB` : `${(f.size / 1024).toFixed(1)} KB`) : 'File'})
                    </span>
                    {shaShort && (
                      <span style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '0.15rem 0.4rem', borderRadius: '4px', fontSize: '10px', fontFamily: 'monospace', color: '#475569' }} title={`SHA-256: ${f.sha256_hash}`}>
                        SHA-256: {shaShort}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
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
                      <Trash2 size={14} />
                      <span>{language === 'kn' ? 'ತೆಗೆದುಹಾಕಿ' : 'Remove'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '1.25rem', border: '1px dashed var(--color-border)', borderRadius: '8px', fontSize: '12.5px', color: '#64748b', textAlign: 'center', background: '#fafafa' }}>
            {language === 'kn'
              ? 'ಯಾವುದೇ ಪೂರಕ ದಾಖಲೆಗಳು / ಫೋಟೋಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ (ಐಚ್ಛಿಕ). ಮೇಲಿನ ಬಟನ್‌ಗಳನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
              : 'No supporting evidence attached yet (Optional). Click the buttons above to upload.'}
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════════════════
          SECTION B: POLICE NOTICE TO PANCHAS (SECTION 179 BNSS / 100(4) CrPC)
          ════════════════════════════════════════════════════════════════════════ */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.5rem',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileBadge size={18} style={{ color: 'var(--color-navy)' }} />
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? 'ಭಾಗ ಬಿ: ಪಂಚರಿಗೆ ನೀಡಿದ ನೋಟಿಸ್' : 'Section B: Police Notice to Panch Witnesses'}
              </h3>
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                {language === 'kn' ? 'ಕಲಂ ೧೭೯ ಬಿಎನ್‌ಎಸ್‌ಎಸ್, ೨೦೨೩ (ಹಿಂದಿನ ಕಲಂ ೧೦೦(೪) ಸಿಆರ್‌ಪಿಸಿ)' : 'Under Section 179 BNSS, 2023 (formerly Sec 100(4) CrPC)'}
              </span>
            </div>
          </div>

          {/* Panch 1 / Panch 2 Tabs */}
          <div style={{ display: 'flex', gap: '6px', background: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
            <button
              type="button"
              onClick={() => setActiveNoticePanch(1)}
              style={{
                border: 'none',
                background: activeNoticePanch === 1 ? '#ffffff' : 'transparent',
                color: activeNoticePanch === 1 ? 'var(--color-navy)' : '#64748b',
                fontWeight: '700',
                fontSize: '12px',
                padding: '0.4rem 0.85rem',
                borderRadius: '6px',
                cursor: 'pointer',
                boxShadow: activeNoticePanch === 1 ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              {language === 'kn' ? 'ಮೊದಲನೇ ಪಂಚರು (Panch #1)' : 'Panch #1 Notice'}
            </button>
            <button
              type="button"
              onClick={() => setActiveNoticePanch(2)}
              style={{
                border: 'none',
                background: activeNoticePanch === 2 ? '#ffffff' : 'transparent',
                color: activeNoticePanch === 2 ? 'var(--color-navy)' : '#64748b',
                fontWeight: '700',
                fontSize: '12px',
                padding: '0.4rem 0.85rem',
                borderRadius: '6px',
                cursor: 'pointer',
                boxShadow: activeNoticePanch === 2 ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              {language === 'kn' ? 'ಎರಡನೇ ಪಂಚರು (Panch #2)' : 'Panch #2 Notice'}
            </button>
          </div>
        </div>

        {/* Selected Panch Details Summary Card */}
        {/* Selected Panch Details Summary Card */}
        {(() => {
          const currentPanch = activeNoticePanch === 2 ? p2 : p1;
          const currentDynName = activeNoticePanch === 2 ? dynamicP2Name : dynamicP1Name;
          return (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '0.85rem 1.15rem',
              marginBottom: '1rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.75rem',
              fontSize: '12px'
            }}>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ಪಂಚರ ಹೆಸರು:' : 'Panch Name:'}</strong>{' '}
                <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{currentDynName || currentPanch.full_name || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ವಯಸ್ಸು & ಉದ್ಯೋಗ:' : 'Age & Occupation:'}</strong>{' '}
                <span>{currentPanch.age ? `${currentPanch.age} ವರ್ಷ` : '—'} / {currentPanch.occupation || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ವಾಸಸ್ಥಳ ವಿಳಾಸ:' : 'Address:'}</strong>{' '}
                <span>{currentPanch.address || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ:' : 'Mobile:'}</strong>{' '}
                <span>{currentPanch.mobile_number || '—'}</span>
              </div>
            </div>
          );
        })()}

        {/* Requisition Prose Textarea (Kannada) */}
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '6px' }}>
            {language === 'kn'
              ? `ಪಂಚ #${activeNoticePanch} ರವರಿಗೆ ಪೊಲೀಸ್ ನೋಟೀಸ್ ವಾಕ್ಯಗಳು (ಕನ್ನಡದಲ್ಲಿ):`
              : `Police Notice Requisition Text for Panch #${activeNoticePanch} (Kannada):`}
          </label>
          <textarea
            rows={5}
            value={activeNoticePanch === 1 ? companionDocs.notice_text_p1 : companionDocs.notice_text_p2}
            onChange={(e) => {
              const val = e.target.value;
              setCompanionDocs(prev => ({
                ...prev,
                [activeNoticePanch === 1 ? 'notice_text_p1' : 'notice_text_p2']: val
              }));
            }}
            placeholder="ಪಂಚರಿಗೆ ನೀಡುವ ಅಧಿಕೃತ ನೋಟಿಸ್ ಒಕ್ಕಣೆ..."
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              fontSize: '13.5px',
              lineHeight: '1.7',
              fontFamily: 'inherit',
              resize: 'vertical',
              backgroundColor: '#ffffff'
            }}
          />
        </div>

        {/* Dynamic Addressee & Signature Preview for Section B Notice */}
        <div style={{
          marginBottom: '1rem',
          padding: '0.75rem 1.25rem',
          background: '#f8fafc',
          border: '1px dashed #cbd5e1',
          borderRadius: '8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div>
            <span style={{ fontSize: '11.5px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
              <CheckCircle size={14} style={{ color: '#16a34a' }} />
              <span>{language === 'kn' ? 'ನೋಟಿಸ್ ಸ್ವೀಕರಿಸುವವರ ವಿವರ (Addressee):' : 'Notice Addressee Name (Dynamic):'}</span>
            </span>
            <div style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
              ಇವರಿಗೆ, {noticeActiveName}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748b', marginBottom: '4px' }}>
              {language === 'kn' ? 'ಪಂಚರ ಸ್ವೀಕೃತಿ ಸಹಿ ಬ್ಲಾಕ್ (Live Signature):' : 'Panch Acknowledgment Signature:'}
            </div>
            <div style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
              ({noticeActiveName !== '—' ? noticeActiveName.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)\s+/g, '') : '......................'})
            </div>
          </div>
        </div>

        {/* Action Buttons: Preview & Print Notice PDF */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => handlePrintNotice(activeNoticePanch)}
            className="btn btn-outline"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '0.45rem 1rem',
              fontSize: '12.5px',
              fontWeight: '700'
            }}
          >
            <Printer size={15} style={{ color: 'var(--color-navy)' }} />
            <span>{language === 'kn' ? `ಪಂಚ #${activeNoticePanch} ನೋಟಿಸ್ PDF ಮುದ್ರಿಸಿ / ಪರಿಶೀಲಿಸಿ` : `View / Print Panch #${activeNoticePanch} Notice PDF`}</span>
          </button>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════════
          SECTION C: PANCH CONSENT LETTER / OPPIGE PATRA (KSP FORM 29 / SEC 190(2) BNSS)
          ════════════════════════════════════════════════════════════════════════ */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.5rem',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--color-navy)' }} />
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? 'ಭಾಗ ಸಿ: ಪಂಚರ ಒಪ್ಪಿಗೆ ಪತ್ರ' : 'Section C: Panch Consent Letter'}
              </h3>
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                {language === 'kn' ? 'ನಮೂನೆ ಸಂಖ್ಯೆ: ೨೯ (KSP FORM 29) - ಕಲಂ ೧೯೦(೨) ಬಿಎನ್‌ಎಸ್‌ಎಸ್, ೨೦೨೩' : 'KSP Form 29 / Section 190(2) BNSS, 2023 (formerly Sec 175 CrPC)'}
              </span>
            </div>
          </div>

          {/* Panch 1 / Panch 2 Tabs */}
          <div style={{ display: 'flex', gap: '6px', background: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
            <button
              type="button"
              onClick={() => setActiveConsentPanch(1)}
              style={{
                border: 'none',
                background: activeConsentPanch === 1 ? '#ffffff' : 'transparent',
                color: activeConsentPanch === 1 ? 'var(--color-navy)' : '#64748b',
                fontWeight: '700',
                fontSize: '12px',
                padding: '0.4rem 0.85rem',
                borderRadius: '6px',
                cursor: 'pointer',
                boxShadow: activeConsentPanch === 1 ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              {language === 'kn' ? 'ಮೊದಲನೇ ಪಂಚರು (Panch #1)' : 'Panch #1 Consent'}
            </button>
            <button
              type="button"
              onClick={() => setActiveConsentPanch(2)}
              style={{
                border: 'none',
                background: activeConsentPanch === 2 ? '#ffffff' : 'transparent',
                color: activeConsentPanch === 2 ? 'var(--color-navy)' : '#64748b',
                fontWeight: '700',
                fontSize: '12px',
                padding: '0.4rem 0.85rem',
                borderRadius: '6px',
                cursor: 'pointer',
                boxShadow: activeConsentPanch === 2 ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              {language === 'kn' ? 'ಎರಡನೇ ಪಂಚರು (Panch #2)' : 'Panch #2 Consent'}
            </button>
          </div>
        </div>

        {/* Form 29 Official Precedent Banner */}
        <div style={{
          background: 'rgba(240, 140, 50, 0.08)',
          border: '1px solid rgba(240, 140, 50, 0.3)',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          marginBottom: '1rem',
          fontSize: '12px',
          color: '#854d0e',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <Info size={16} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
          <span>
            {language === 'kn'
              ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಕೈಪಿಡಿ (KPM) ನಮೂನೆ ೨೯ ರ ಪ್ರಕಾರ, ಪಂಚರು ತನಿಖೆಯಲ್ಲಿ ಭಾಗವಹಿಸಲು ಹಾಗೂ ನ್ಯಾಯಾಲಯದಲ್ಲಿ ಸಾಕ್ಷಿ ನುಡಿಯಲು ಸ್ವಯಂಪ್ರೇರಿತರಾಗಿ ಒಪ್ಪಿಗೆ ಪತ್ರ ನೀಡಬೇಕಾಗುತ್ತದೆ.'
              : 'Pursuant to Karnataka Police Manual Form 29, the panch witness declares willing consent to inspect the spot and binds themselves to testify before court.'}
          </span>
        </div>

        {/* Selected Panch Details Summary Card */}
        {(() => {
          const currentPanch = activeConsentPanch === 2 ? p2 : p1;
          const currentDynName = activeConsentPanch === 2 ? dynamicP2Name : dynamicP1Name;
          return (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '0.85rem 1.15rem',
              marginBottom: '1rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.75rem',
              fontSize: '12px'
            }}>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ಪಂಚರ ಹೆಸರು:' : 'Panch Name:'}</strong>{' '}
                <span style={{ fontWeight: '700', color: 'var(--color-navy)' }}>{currentDynName || currentPanch.full_name || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ವಯಸ್ಸು & ಉದ್ಯೋಗ:' : 'Age & Occupation:'}</strong>{' '}
                <span>{currentPanch.age ? `${currentPanch.age} ವರ್ಷ` : '—'} / {currentPanch.occupation || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ವಾಸಸ್ಥಳ ವಿಳಾಸ:' : 'Address:'}</strong>{' '}
                <span>{currentPanch.address || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#475569' }}>{language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ:' : 'Mobile:'}</strong>{' '}
                <span>{currentPanch.mobile_number || '—'}</span>
              </div>
            </div>
          );
        })()}

        {/* Consent Prose Textarea (Kannada) */}
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '6px' }}>
            {language === 'kn'
              ? `ಪಂಚ #${activeConsentPanch} ರವರ ಒಪ್ಪಿಗೆ ಪತ್ರದ ಹೇಳಿಕೆ (ಕನ್ನಡದಲ್ಲಿ):`
              : `Consent Declaration Text for Panch #${activeConsentPanch} (Kannada):`}
          </label>
          <textarea
            rows={5}
            value={activeConsentPanch === 1 ? companionDocs.consent_text_p1 : companionDocs.consent_text_p2}
            onChange={(e) => {
              const val = e.target.value;
              setCompanionDocs(prev => ({
                ...prev,
                [activeConsentPanch === 1 ? 'consent_text_p1' : 'consent_text_p2']: val
              }));
            }}
            placeholder="ನಾನು ಪಂಚರಾದ ... ತಮಗೆ ಹೇಳಿ ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಒಪ್ಪಿಗೆ ಪತ್ರವೇನೆಂದರೆ..."
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              fontSize: '13.5px',
              lineHeight: '1.7',
              fontFamily: 'inherit',
              resize: 'vertical',
              backgroundColor: '#ffffff'
            }}
          />
        </div>

        {/* Dynamic Signature Block Preview for Section C Consent */}
        <div style={{
          marginBottom: '1rem',
          padding: '0.75rem 1.25rem',
          background: '#f8fafc',
          border: '1px dashed #cbd5e1',
          borderRadius: '8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem'
        }}>
          <span style={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle size={15} style={{ color: '#16a34a' }} />
            <span>{language === 'kn' ? 'ಮುದ್ರಣ ಸಹಿ ಬ್ಲಾಕ್ ಮುನ್ನೋಟ (Live Signature Block):' : 'Live Signature Block Preview:'}</span>
          </span>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>
              ತಮ್ಮ ವಿಶ್ವಾಸಿ,
            </div>
            <div style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
              ({consentActiveName !== '—' ? consentActiveName.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)\s+/g, '') : '......................'})
            </div>
          </div>
        </div>

        {/* Action Buttons: Preview & Print Consent PDF */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => handlePrintConsent(activeConsentPanch)}
            className="btn btn-outline"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '0.45rem 1rem',
              fontSize: '12.5px',
              fontWeight: '700'
            }}
          >
            <Printer size={15} style={{ color: 'var(--color-navy)' }} />
            <span>{language === 'kn' ? `ಪಂಚ #${activeConsentPanch} ಒಪ್ಪಿಗೆ ಪತ್ರ PDF ಮುದ್ರಿಸಿ / ಪರಿಶೀಲಿಸಿ` : `View / Print Panch #${activeConsentPanch} Consent PDF`}</span>
          </button>
        </div>
      </div>

      {/* ── Bottom Action Dock Bar ────────────────────────────────────────── */}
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

      {/* ── File Type Error Modal (Exact Match to Complaint Module) ───────── */}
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
