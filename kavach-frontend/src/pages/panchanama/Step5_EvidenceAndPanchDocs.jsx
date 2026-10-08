import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import { openAuthenticatedPdf } from '../../utils/audioUtils';
import {
  FileCheck,
  FileText,
  Camera,
  Video,
  Mic,
  Trash2,
  AlertTriangle,
  X,
  RotateCcw,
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
  Edit3,
  Paperclip,
  FolderOpen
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
  const [copyToast, setCopyToast] = useState('');
  const [companionNoticeToast, setCompanionNoticeToast] = useState('');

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
    notice_title: draftData?.companion_docs?.notice_title || panchanamaRecord?.companion_docs?.notice_title || '-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-',
    consent_title: draftData?.companion_docs?.consent_title || panchanamaRecord?.companion_docs?.consent_title || 'ಒಪ್ಪಿಗೆ ಪತ್ರ',
    to_designation: draftData?.companion_docs?.to_designation || panchanamaRecord?.companion_docs?.to_designation || 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್',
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
          notice_title: c.notice_title || prev.notice_title,
          consent_title: c.consent_title || prev.consent_title,
          to_designation: c.to_designation || prev.to_designation,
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
          companion_docs: companionDocs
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
          supporting_documents: draftData?.supporting_documents || [],
          files: draftData?.files || draftData?.supporting_documents || [],
          draftStep: 5
        }, true);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [panchas, companionDocs, docket, ioDetails]);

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
          notice_title: syn.notice_title || prev.notice_title || '-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-',
          consent_title: syn.consent_title || prev.consent_title || 'ಒಪ್ಪಿಗೆ ಪತ್ರ',
          to_designation: syn.to_designation || prev.to_designation || 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್',
          notice_text_p1: cleanNoticeText(syn.notice_text_p1) || prev.notice_text_p1,
          notice_text_p2: cleanNoticeText(syn.notice_text_p2) || prev.notice_text_p2,
          consent_text_p1: cleanConsentText(syn.consent_text_p1) || prev.consent_text_p1,
          consent_text_p2: cleanConsentText(syn.consent_text_p2) || prev.consent_text_p2,
          notice_date: syn.notice_date || prev.notice_date,
          consent_date: syn.consent_date || prev.consent_date
        }));

        if (!isSilent) {
          setCompanionNoticeToast(language === 'kn' ? '✓ ಕಾನೂನು ವಾಕ್ಯಗಳನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಮರು-ರಚಿಸಲಾಗಿದೆ!' : '✓ Legal sentences successfully re-formed!');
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
        supporting_documents: draftData?.supporting_documents || [],
        files: draftData?.files || draftData?.supporting_documents || [],
        companion_docs: companionDocs,
        panchas: panchas
      }, true);
    }

    if (targetId) {
      const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/notice/${targetId}/${panchOrder}?_t=${Date.now()}`;
      openAuthenticatedPdf(pdfUrl, `Panchanama_Notice_${targetId}_Panch${panchOrder}`);
    } else {
      // Direct live preview
      previewPdfDirect('notice', {
        police_station: docket.police_station_name,
        station_area: docket.place || docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name || '—',
        notice_title: companionDocs.notice_title || '-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-',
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
        supporting_documents: draftData?.supporting_documents || [],
        files: draftData?.files || draftData?.supporting_documents || [],
        companion_docs: companionDocs,
        panchas: panchas
      }, true);
    }

    if (targetId) {
      const pdfUrl = `${API_BASE_URL}/api/v1/panchanama/pdf/consent/${targetId}/${panchOrder}?_t=${Date.now()}`;
      openAuthenticatedPdf(pdfUrl, `Panchanama_Consent_${targetId}_Panch${panchOrder}`);
    } else {
      previewPdfDirect('consent', {
        police_station: docket.police_station_name,
        consent_place: docket.place || docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name || '—',
        consent_title: companionDocs.consent_title || 'ಒಪ್ಪಿಗೆ ಪತ್ರ',
        to_designation: companionDocs.to_designation || 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್',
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
      const ioLine = ioDetails.name ? `\n(${ioDetails.name}) ${ioDetails.designation || ''}` : '';
      fullText = `${docket.police_station_name || docket.place}\nದಿನಾಂಕ: ${companionDocs.notice_date}\n\n${companionDocs.notice_title || '-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-'}\n\n${noticeBody}\n\n                                  ತನಿಖಾಧಿಕಾರಿಗಳು${ioLine}\n\nಇವರಿಗೆ,\n${p.full_name || ''}\n${p.address || ''}`;
    } else {
      const consentBody = activePanchOrder === 2 ? companionDocs.consent_text_p2 : companionDocs.consent_text_p1;
      const cleanStation = (docket.police_station_name || '').trim();
      const formattedStation = cleanStation.includes('ಠಾಣೆ') || cleanStation.toLowerCase().includes('police')
        ? cleanStation
        : `${cleanStation} ಪೊಲೀಸ್ ಠಾಣೆ`;
      const cleanSignName = p.full_name ? p.full_name.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ)\s+/g, '').trim() : '';

      fullText = `${companionDocs.consent_title || 'ಒಪ್ಪಿಗೆ ಪತ್ರ'}\n\nಗೆ,\n${companionDocs.to_designation || 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್'}\n${formattedStation}\n\n${consentBody}\n\n                                  ತಮ್ಮ ವಿಶ್ವಾಸಿ.\n                                  (${cleanSignName || '............................................'})\n\nಸ್ಥಳ: ${docket.place || docket.police_station_name}\nದಿನಾಂಕ: ${companionDocs.consent_date}`;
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
        supporting_documents: draftData?.supporting_documents || [],
        files: draftData?.files || draftData?.supporting_documents || [],
        companion_docs: companionDocs,
        panchas: panchas,
        draftStep: 5
      }, false);
    }
  };

  const handleProceedToEvidence = async () => {
    if (onSaveDraft) {
      await onSaveDraft({
        police_station_name: docket.police_station_name,
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        sections_of_law: docket.sections_of_law,
        complainant_name: docket.complainant_name,
        io_name: ioDetails.name,
        io_designation: ioDetails.designation,
        supporting_documents: draftData?.supporting_documents || [],
        files: draftData?.files || draftData?.supporting_documents || [],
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

        .draft-preview-panel {
          background-color: #1e293b !important;
          border: 1px solid #334155 !important;
          border-radius: 12px !important;
          padding: 1.5rem !important;
          box-shadow: var(--box-shadow-subtle) !important;
          display: flex !important;
          justify-content: center !important;
          align-items: flex-start !important;
          max-height: 80vh !important;
          overflow-y: auto !important;
          width: 100% !important;
        }

        .paper-document {
          background-color: #ffffff !important;
          color: #0f172a !important;
          padding: 3rem 2.5rem !important;
          width: 100% !important;
          max-width: 210mm !important;
          min-height: 297mm !important;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35) !important;
          font-family: 'Noto Sans Kannada', 'Noto Serif Kannada', 'Times New Roman', Times, serif !important;
          font-size: 13px !important;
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

      {/* ── Document Selector: 2 Clean Master Tabs (Notice & Consent) + Re-form Action ──────── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap'
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(200px, 1fr))',
          gap: '12px',
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          padding: '6px',
          borderRadius: '12px',
          boxShadow: 'var(--box-shadow-subtle)',
          flex: '1 1 500px'
        }}>
          <button
            type="button"
            onClick={() => setActiveDocTab('notice')}
            style={{
              border: activeDocTab === 'notice' ? '1.5px solid var(--color-saffron)' : '1px solid transparent',
              background: activeDocTab === 'notice' ? '#fffbeb' : '#ffffff',
              color: activeDocTab === 'notice' ? 'var(--color-navy)' : '#64748b',
              fontWeight: '800',
              fontSize: '13.5px',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: activeDocTab === 'notice' ? '0 2px 4px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <FileBadge size={17} style={{ color: activeDocTab === 'notice' ? 'var(--color-saffron)' : '#94a3b8' }} />
            <span>{language === 'kn' ? '1. ಪೊಲೀಸ್ ನೋಟೀಸ್ (Sec 179 BNSS)' : '1. Police Notice (Sec 179 BNSS)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDocTab('consent')}
            style={{
              border: activeDocTab === 'consent' ? '1.5px solid #16a34a' : '1px solid transparent',
              background: activeDocTab === 'consent' ? '#f0fdf4' : '#ffffff',
              color: activeDocTab === 'consent' ? 'var(--color-navy)' : '#64748b',
              fontWeight: '800',
              fontSize: '13.5px',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: activeDocTab === 'consent' ? '0 2px 4px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <FileText size={17} style={{ color: activeDocTab === 'consent' ? '#16a34a' : '#94a3b8' }} />
            <span>{language === 'kn' ? '2. ಒಪ್ಪಿಗೆ ಪತ್ರ (KSP Form 29)' : '2. Consent Letter (Form 29)'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleSynthesizeCompanionDocs(false)}
          disabled={isGeneratingCompanion}
          className="btn btn-outline"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0.75rem 1.25rem',
            fontSize: '13px',
            borderColor: 'var(--color-saffron)',
            color: 'var(--color-navy)',
            fontWeight: '700',
            background: isGeneratingCompanion ? '#fef3c7' : '#ffffff',
            boxShadow: 'var(--box-shadow-subtle)',
            borderRadius: '10px'
          }}
        >
          <RotateCcw size={15} style={{ color: 'var(--color-navy)' }} className={isGeneratingCompanion ? 'spin' : ''} />
          <span>
            {isGeneratingCompanion
              ? (language === 'kn' ? 'ವಾಕ್ಯ ರಚಿಸಲಾಗುತ್ತಿದೆ...' : 'Forming Sentences...')
              : (language === 'kn' ? 'ಪಂಚರ ದಾಖಲೆಗಳನ್ನು ಮರು-ರಚಿಸಿ' : 'Re-form Panch Documents')}
          </span>
        </button>
      </div>

      {/* ── Main Split-Screen Workstation Layout ──────────────────────────── */}
      <div className="step5-grid-container">

        {/* ── Left Editor Column: Section-by-Section Cards ──────────────────── */}
        <div className="step5-editor-panel">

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
                <span>{language === 'kn' ? 'ಪಂಚರು #1 (Panch 1)' : 'Panch #1'}</span>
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
                <span>{language === 'kn' ? 'ಪಂಚರು #2 (Panch 2)' : 'Panch #2'}</span>
              </button>
            </div>
          </div>

          {/* ── DYNAMIC 1:1 PREVIEW-MATCHING LEFT EDITOR ──────────────────── */}
          {activeDocTab === 'notice' ? (
                /* ══════════════════════════════════════════════════════════════════
                   POLICE NOTICE EDITOR: 1:1 EXACT MATCH WITH NOTICE PREVIEW
                   1. Station & Date (Top Right in Preview)
                   2. Notice Title Header (Top Center in Preview)
                   3. Requisition Body Prose (Center Body in Preview)
                   4. I.O. Authority Signature (Bottom Right in Preview)
                   5. To / Panch Addressee Details (Bottom Left in Preview)
                   ══════════════════════════════════════════════════════════════════ */
                <>
                  {/* ── NOTICE CARD 1: Station & Date (Top Right in Preview) ──────── */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Building size={16} style={{ color: 'var(--color-navy)' }} />
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? '1. ಠಾಣೆ & ದಿನಾಂಕ (ಮೇಲ್ಭಾಗದ ಬಲ ಮೂಲೆ)' : '1. Station & Date (Top Right)'}
                    </h4>
                  </div>
                  <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '700' }}>
                    {language === 'kn' ? '● ಮುನ್ನೋಟಕ್ಕೆ ಲೈವ್ ಸಿಂಕ್' : '● Live Sync'}
                  </span>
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
                      {language === 'kn' ? 'ನೋಟೀಸ್ ದಿನಾಂಕ:' : 'Notice Date (DD-MM-YYYY):'}
                    </label>
                    <input
                      type="text"
                      className="step5-input-field"
                      value={companionDocs.notice_date}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompanionDocs(prev => ({ ...prev, notice_date: val }));
                      }}
                      placeholder="DD-MM-YYYY"
                    />
                  </div>
                </div>
              </div>

              {/* ── NOTICE CARD 2: Notice Requisition Prose (Center Body in Preview) ─ */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Edit3 size={16} style={{ color: 'var(--color-navy)' }} />
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? `2. ಪಂಚ #${activePanchOrder} ರವರಿಗೆ ನೋಟೀಸ್ ಸವಿಸ್ತಾರ ಒಕ್ಕಣೆ` : `2. Panch #${activePanchOrder} Notice Requisition Body`}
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
                  placeholder="ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ಸದರಿ ಪ್ರಕರಣದ ತನಿಖೆಗಾಗಿ ಘಟನಾ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಿ ಸವಿಸ್ತಾರ ಪಂಚನಾಮೆಯನ್ನು ಬರೆಯಲು ನಿಮ್ಮನ್ನು ಸ್ವತಂತ್ರ ಪಂಚರನ್ನಾಗಿ ನಿಯೋಜಿಸಲಾಗಿದ್ದು, ಸ್ಥಳ ತನಿಖೆಯಲ್ಲಿ ಹಾಜರಿರಲು ಕೋರಲಾಗಿದೆ..."
                />
                <p style={{ margin: '6px 0 0 0', fontSize: '11px', color: '#64748b' }}>
                  {language === 'kn'
                    ? 'ಗಮನಿಸಿ: ಇಲ್ಲಿ ಬರೆದ ಒಕ್ಕಣೆಯು ಬಲಭಾಗದ ಅಧಿಕೃತ ಪೊಲೀಸ್ ನೋಟೀಸ್ ಹಾಳೆಯ ಮುಖ್ಯ ಪ್ಯಾರಾಗ್ರಾಫ್ ಆಗಿ ಮೂಡುತ್ತದೆ.'
                    : 'Note: This prose directly populates the main requisition paragraph in the live notice preview.'}
                </p>
              </div>

              {/* ── NOTICE CARD 3: Investigating Officer Authority (Bottom Right) ── */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
                  <UserCheck size={16} style={{ color: 'var(--color-navy)' }} />
                  <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                    {language === 'kn' ? '3. ತನಿಖಾಧಿಕಾರಿಗಳ ಸಹಿ ವಿವರ (ಕೆಳಭಾಗದ ಬಲ ಮೂಲೆ)' : '3. Investigating Officer Authority (Bottom Right)'}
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

              {/* ── NOTICE CARD 4: To / Panch Details (Bottom Left in Preview) ─── */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Users size={16} style={{ color: 'var(--color-navy)' }} />
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? `4. ಇವರಿಗೆ / ಪಂಚ #${activePanchOrder} ರವರ ವಿವರ (ಕೆಳಭಾಗದ ಎಡ ಮೂಲೆ)` : `4. To / Panch #${activePanchOrder} Details (Bottom Left)`}
                    </h4>
                  </div>
                  <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '700' }}>
                    {language === 'kn' ? '● ಮುನ್ನೋಟಕ್ಕೆ ಲೈವ್ ಸಿಂಕ್' : '● Live Sync'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem' }}>
                  <div>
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
            </>
          ) : (
            /* ══════════════════════════════════════════════════════════════════
               CONSENT LETTER EDITOR: 1:1 EXACT MATCH WITH CONSENT PREVIEW
               1. To Authority: Designation & Police Station (Top Left in Preview)
               2. Consent Declaration Body Prose (Center Body in Preview)
               3. Panch Sign-off / ತಮ್ಮ ವಿಶ್ವಾಸಿ (Bottom Right in Preview)
               4. Place & Date (Bottom Left in Preview)
               ══════════════════════════════════════════════════════════════════ */
            <>
              {/* ── CONSENT CARD 1: To Authority / ಗೆ, (Top Left in Preview) ──── */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Building size={16} style={{ color: 'var(--color-navy)' }} />
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? '1. ಸ್ವೀಕರಿಸುವ ಪ್ರಾಧಿಕಾರ / ಗೆ, (ಮೇಲ್ಭಾಗದ ಎಡ ಮೂಲೆ)' : '1. To Authority (Top Left)'}
                    </h4>
                  </div>
                  <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '700' }}>
                    {language === 'kn' ? '● ಮುನ್ನೋಟಕ್ಕೆ ಲೈವ್ ಸಿಂಕ್' : '● Live Sync'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                      {language === 'kn' ? 'ಸ್ವೀಕರಿಸುವ ಅಧಿಕಾರಿ ಪದನಾಮ:' : 'Addressee Designation:'}
                    </label>
                    <input
                      type="text"
                      className="step5-input-field"
                      value={companionDocs.to_designation || 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompanionDocs(prev => ({ ...prev, to_designation: val }));
                      }}
                      placeholder="ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್"
                      style={{ fontWeight: '700' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                      {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆಯ ಹೆಸರು:' : 'Police Station:'}
                    </label>
                    <input
                      type="text"
                      className="step5-input-field"
                      value={docket.police_station_name}
                      onChange={(e) => handleDocketFieldChange('police_station_name', e.target.value)}
                      placeholder="ದಕ್ಷಿಣ ಪೊಲೀಸ್ ಠಾಣೆ, ಬೆಳಗಾವಿ"
                    />
                  </div>
                </div>
              </div>

              {/* ── CONSENT CARD 2: Consent Prose (Center Body in Preview) ────── */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Edit3 size={16} style={{ color: 'var(--color-navy)' }} />
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? `2. ಪಂಚ #${activePanchOrder} ರವರ ಒಪ್ಪಿಗೆ ಪತ್ರದ ಸವಿಸ್ತಾರ ಒಕ್ಕಣೆ` : `2. Panch #${activePanchOrder} Consent Letter Text`}
                    </h4>
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    {currentProseText.length} {language === 'kn' ? 'ಅಕ್ಷರಗಳು' : 'characters'}
                  </span>
                </div>

                <textarea
                  rows={9}
                  className="step5-textarea-field"
                  value={currentProseText}
                  onChange={(e) => handleCurrentProseChange(e.target.value)}
                  placeholder="ನಾನು ಪಂಚರಾದ ಮೇಲೆ ತಿಳಿಸಿದ ವಿಳಾಸದವನಾಗಿದ್ದು, ಪೊಲೀಸರು ಕರೆದ ಮೇರೆಗೆ ಸದರಿ ಪ್ರಕರಣದ ಸ್ಥಳ ತನಿಖೆಯಲ್ಲಿ ಸ್ವಯಂಪ್ರೇರಿತನಾಗಿ ಹಾಜರಿದ್ದು, ಪಂಚನಾಮೆಯಲ್ಲಿ ದಾಖಲಿಸಿದ ಸತ್ಯ ಸಂಗತಿಗಳನ್ನು ಕಣ್ಣಾರೆ ಕಂಡು ಒಪ್ಪಿಗೆ ನೀಡಿರುತ್ತೇನೆ ಮತ್ತು ಅಗತ್ಯಬಿದ್ದಲ್ಲಿ ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಾಕ್ಷಿ ನುಡಿಯಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ."
                />
                <p style={{ margin: '6px 0 0 0', fontSize: '11px', color: '#64748b' }}>
                  {language === 'kn'
                    ? 'ಗಮನಿಸಿ: ಪಂಚರ ವಿವರಗಳು (ಹೆಸರು, ವಯಸ್ಸು, ಜಾತಿ, ಕಸುಬು, ವಿಳಾಸ) ಮತ್ತು ಪ್ರಕರಣದ ವಿವರಗಳು ಈ ಒಕ್ಕಣೆಯಲ್ಲಿಯೇ ಅಡಕವಾಗಿರುತ್ತವೆ.'
                    : 'Note: Panch demographics and case details are woven directly into this substantive declaration.'}
                </p>
              </div>

              {/* ── CONSENT CARD 3: Panch Sign-off (Bottom Right in Preview) ──── */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <UserCheck size={16} style={{ color: 'var(--color-navy)' }} />
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                      {language === 'kn' ? `3. ಪಂಚ #${activePanchOrder} ರವರ ಸಹಿ ವಿವರ / ತಮ್ಮ ವಿಶ್ವಾಸಿ (ಕೆಳಭಾಗದ ಬಲ ಮೂಲೆ)` : `3. Panch #${activePanchOrder} Sign-off (Bottom Right)`}
                    </h4>
                  </div>
                  <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '700' }}>
                    {language === 'kn' ? '● ಮುನ್ನೋಟಕ್ಕೆ ಲೈವ್ ಸಿಂಕ್' : '● Live Sync'}
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                    {language === 'kn' ? 'ಸಹಿದಾರ ಪಂಚರ ಹೆಸರು:' : 'Signatory Panch Name:'}
                  </label>
                  <input
                    type="text"
                    className="step5-input-field"
                    value={currentPanch.full_name || ''}
                    onChange={(e) => handlePanchFieldChange('full_name', e.target.value)}
                    placeholder="ಪಂಚರ ಹೆಸರು (ಉದಾ: ಸುರೇಶ ಶೆಟ್ಟಿ)"
                    style={{ fontWeight: '700' }}
                  />
                </div>
              </div>

              {/* ── CONSENT CARD 4: Place & Date (Bottom Left in Preview) ─────── */}
              <div className="step5-section-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
                  <Shield size={16} style={{ color: 'var(--color-navy)' }} />
                  <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                    {language === 'kn' ? '4. ಸ್ಥಳ ಮತ್ತು ದಿನಾಂಕ (ಕೆಳಭಾಗದ ಎಡ ಮೂಲೆ)' : '4. Place & Date (Bottom Left)'}
                  </h4>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                      {language === 'kn' ? 'ಸ್ಥಳ (Place):' : 'Place:'}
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
                      {language === 'kn' ? 'ಒಪ್ಪಿಗೆ ದಿನಾಂಕ:' : 'Consent Date (DD-MM-YYYY):'}
                    </label>
                    <input
                      type="text"
                      className="step5-input-field"
                      value={companionDocs.consent_date}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompanionDocs(prev => ({ ...prev, consent_date: val }));
                      }}
                      placeholder="DD-MM-YYYY"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

        </div>

        {/* ── Right Preview Column: Authentic White Paper Sheet (Exact Match to Step 4) ── */}
        <div className="draft-preview-panel">

          {/* ── THE PAPER DOCKET (100% PURE KANNADA OFFICIAL LEGAL LAYOUT) ───── */}
          <div className="paper-document">
            {activeDocTab === 'notice' ? (
              /* ── POLICE NOTICE DOCKET (EXACT 1:1 WITH PRINTED PDF) ── */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                <div>
                  {/* Top Right: Station & Date */}
                  <div style={{ textAlign: 'right', marginBottom: '2.5rem', lineHeight: '1.6' }}>
                    <div style={{ fontWeight: '700', fontSize: '13.5px' }}>{docket.police_station_name || docket.place}</div>
                    <div style={{ fontSize: '13px' }}>ದಿನಾಂಕ: <strong>{companionDocs.notice_date}</strong></div>
                  </div>

                  {/* Top Center Title */}
                  <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                    <h3 style={{
                      margin: 0,
                      fontSize: '17px',
                      fontWeight: '800',
                      letterSpacing: '0.04em',
                      textDecoration: 'underline',
                      display: 'inline-block'
                    }}>
                      {companionDocs.notice_title || '-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-'}
                    </h3>
                  </div>

                  {/* Substantive Requisition Paragraph */}
                  <div style={{
                    margin: '2rem 0 3.5rem 0',
                    lineHeight: '2.2',
                    textAlign: 'justify',
                    fontSize: '14px',
                    color: '#0f172a',
                    textIndent: '2.5rem'
                  }}>
                    {currentProseText || (
                      <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>
                        (ಪೊಲೀಸ್ ನೋಟೀಸ್ ಒಕ್ಕಣೆಯನ್ನು ಎಡಭಾಗದ ಕಾರ್ಡ್ 2 ರಲ್ಲಿ ಬರೆಯಿರಿ...)
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Sign-off & Addressee */}
                <div>
                  {/* Bottom Right IO Signature */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '3rem', marginBottom: '2.5rem' }}>
                    <div style={{ textAlign: 'center', minWidth: '180px' }}>
                      <div style={{ fontWeight: '800', fontSize: '14.5px', color: '#0f172a' }}>
                        ತನಿಖಾಧಿಕಾರಿಗಳು
                      </div>
                      {ioDetails.name && (
                        <div style={{ fontSize: '12.5px', fontWeight: '700', marginTop: '4px' }}>
                          ({ioDetails.name}) {ioDetails.designation ? `${ioDetails.designation}` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Left Addressee Block (Matching PDF Exactly) */}
                  <div style={{ marginTop: '2rem', fontSize: '13.5px', lineHeight: '1.7' }}>
                    <div style={{ fontWeight: '800', fontSize: '14.5px' }}>ಇವರಿಗೆ,</div>
                    <div style={{ fontWeight: '800', fontSize: '13.5px', marginTop: '3px' }}>
                      {currentPanch.full_name || '...................................................'}
                    </div>
                    {currentPanch.address && (
                      <div style={{ color: '#1e293b', whiteSpace: 'pre-line' }}>
                        {currentPanch.address}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* ── CONSENT DOCKET: ಒಪ್ಪಿಗೆ ಪತ್ರ (EXACT 1:1 WITH PRINTED PDF) ── */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                <div>
                  {/* Top Center Title */}
                  <div style={{ textAlign: 'center', margin: '1rem 0 2.5rem 0' }}>
                    <h3 style={{
                      margin: 0,
                      fontSize: '17px',
                      fontWeight: '800',
                      letterSpacing: '0.04em'
                    }}>
                      {companionDocs.consent_title || 'ಒಪ್ಪಿಗೆ ಪತ್ರ'}
                    </h3>
                  </div>

                  {/* Top Left To-Address Block */}
                  <div style={{ marginBottom: '1.75rem', fontSize: '13.5px', lineHeight: '1.6' }}>
                    <div style={{ fontWeight: '800' }}>ಗೆ,</div>
                    <div style={{ fontWeight: '700' }}>{companionDocs.to_designation || 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್'}</div>
                    <div style={{ fontWeight: '700' }}>
                      {docket.police_station_name.includes('ಠಾಣೆ') || docket.police_station_name.toLowerCase().includes('police')
                        ? docket.police_station_name
                        : `${docket.police_station_name} ಪೊಲೀಸ್ ಠಾಣೆ`}
                    </div>
                  </div>

                  {/* Substantive Undertaking Prose */}
                  <div style={{
                    margin: '1.75rem 0 3.5rem 0',
                    lineHeight: '2.2',
                    textAlign: 'justify',
                    fontSize: '14px',
                    color: '#0f172a',
                    textIndent: '3rem'
                  }}>
                    {currentProseText || (
                      <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>
                        (ಒಪ್ಪಿಗೆ ಪತ್ರದ ಒಕ್ಕಣೆಯನ್ನು ಎಡಭಾಗದ ಕಾರ್ಡ್ 2 ರಲ್ಲಿ ಬರೆಯಿರಿ...)
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Right Signature & Bottom Left Date/Place */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '2.5rem' }}>
                    <div style={{ textAlign: 'center', minWidth: '180px' }}>
                      <div style={{ fontWeight: '800', fontSize: '13.5px', color: '#0f172a' }}>ತಮ್ಮ ವಿಶ್ವಾಸಿ.</div>
                      <div style={{ fontWeight: '800', fontSize: '13.5px', marginTop: '35px' }}>
                        ({currentPanch.full_name ? currentPanch.full_name.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ)\s+/g, '') : '............................................'})
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: '13px', lineHeight: '1.7', fontWeight: '700' }}>
                    <div>ಸ್ಥಳ: {docket.place || docket.police_station_name}</div>
                    <div>ದಿನಾಂಕ: {companionDocs.consent_date}</div>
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
          <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ ಕರಡು ಕಡೆಗೆ' : 'Back to Draft Editor'}</span>
        </button>

        <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleCopyDocumentText}
            className="btn btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0.75rem 1rem' }}
            title={language === 'kn' ? 'ಮುನ್ನೋಟದ ಪಠ್ಯವನ್ನು ನಕಲಿಸಿ' : 'Copy Preview Text'}
          >
            <Copy size={15} />
            <span>{language === 'kn' ? 'ಪಠ್ಯ ನಕಲಿಸಿ' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => activeDocTab === 'notice' ? handlePrintNotice(activePanchOrder) : handlePrintConsent(activePanchOrder)}
            className="btn btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0.75rem 1rem', fontWeight: '700' }}
          >
            <Printer size={15} />
            <span>
              {activeDocTab === 'notice'
                ? (language === 'kn' ? 'ನೋಟೀಸ್ PDF' : 'Print Notice PDF')
                : (language === 'kn' ? 'ಒಪ್ಪಿಗೆ ಪತ್ರ PDF' : 'Print Consent PDF')}
            </span>
          </button>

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
            onClick={handleProceedToEvidence}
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
            <span>{language === 'kn' ? 'ಮುಂದೆ: ಘಟನಾ ಸ್ಥಳದ ಸಾಕ್ಷ್ಯಗಳು' : 'Next: Crime Scene Evidence'}</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>

    </div>
  );
};
