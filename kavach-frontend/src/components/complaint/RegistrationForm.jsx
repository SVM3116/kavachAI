import React, { useState, useRef, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  ArrowLeft, Eye, Save, FileText, Camera, Video, Mic, Plus, Trash2,
  Shield, User, Calendar, MapPin, CheckCircle, FileCheck, ShieldCheck,
  Building2, Clock, Check, Printer, AlertTriangle
} from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { CustomTimePicker } from '../common/CustomTimePicker';
import { CustomSelect } from '../common/CustomSelect';
import { fmtIST } from '../../utils/istTime';
import { fetchMetaLookup, FALLBACK_INCIDENT_NATURES } from '../../utils/metaService';

export const RegistrationForm = ({ onBack, onComplete, initialData, letterText, transcriptText, letterLanguage, regFormDetails, setRegFormDetails, onSaveDraft, readOnly = false }) => {
  const { language } = useLanguage();
  const { user } = useAuth();

  const [uploadedFiles, setUploadedFiles] = useState(
    regFormDetails?.files || initialData?.files || initialData?.supporting_documents || initialData?.supportingDocs || []
  );
  const [evidenceFileObjects, setEvidenceFileObjects] = useState(
    regFormDetails?.evidenceFiles || initialData?.evidenceFiles || []
  );
  const [incidentNatures, setIncidentNatures] = useState(FALLBACK_INCIDENT_NATURES);

  const [fileErrorModal, setFileErrorModal] = useState({
    show: false,
    fileName: '',
    categoryName: '',
    allowedTypes: '',
    messageEn: '',
    messageKn: ''
  });

  useEffect(() => {
    fetchMetaLookup().then(meta => {
      if (meta.incidentNatures) setIncidentNatures(meta.incidentNatures);
    });
  }, []);

  // ── Helper: safely parse JSON string arrays (accused/victim may come as string from API) ──
  const safeParseArray = (val) => {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') { try { const p = JSON.parse(val); return Array.isArray(p) ? p : []; } catch { return []; } }
    return [];
  };

  // ── Helper: normalize date to YYYY-MM-DD for HTML date input ──
  const normDate = (val) => {
    if (!val || val === 'Not Available') return '';
    // Already YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
    // DD/MM/YYYY → YYYY-MM-DD
    const m = val.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return val;
  };

  // ── Helper: normalize time to HH:MM for HTML time input ──
  const normTime = (val) => {
    if (!val || val === 'Not Available') return '';
    // HH:MM:SS → HH:MM
    const m = val.match(/^(\d{2}:\d{2})(:\d{2})?$/);
    if (m) return m[1];
    return val;
  };

  // ── Helper: current datetime-local string for infoReceivedDateTime ──
  const nowDatetimeLocal = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}T${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  };

  const defaultRegValues = {
    complainantName: regFormDetails?.complainantName || initialData?.complainantName || '',
    fatherHusbandName: regFormDetails?.fatherHusbandName || initialData?.fatherHusbandName || '',
    complainantAge: regFormDetails?.complainantAge || initialData?.complainantAge || '',
    complainantSex: regFormDetails?.complainantSex || initialData?.complainantSex || '',
    complainantOccupation: regFormDetails?.complainantOccupation || initialData?.complainantOccupation || '',
    complainantReligion: regFormDetails?.complainantReligion || initialData?.complainantReligion || '',
    complainantCaste: regFormDetails?.complainantCaste || initialData?.complainantCaste || '',
    complainantEmail: regFormDetails?.complainantEmail || initialData?.complainantEmail || '',
    complainantPhone: regFormDetails?.complainantPhone || initialData?.complainantPhone || '',
    complainantAddress: regFormDetails?.complainantAddress || initialData?.complainantAddress || '',
    complainantSeenHeard: regFormDetails?.complainantSeenHeard || initialData?.complainantSeenHeard || '',
    actAndSection: regFormDetails?.actAndSection || initialData?.actAndSection || '',
    occurrenceDay: regFormDetails?.occurrenceDay || initialData?.occurrenceDay || '',
    occurrenceFromDate: normDate(regFormDetails?.occurrenceFromDate || initialData?.occurrenceFromDate || ''),
    occurrenceFromTime: normTime(regFormDetails?.occurrenceFromTime || initialData?.occurrenceFromTime || ''),
    occurrenceToDate: normDate(regFormDetails?.occurrenceToDate || initialData?.occurrenceToDate || ''),
    occurrenceToTime: normTime(regFormDetails?.occurrenceToTime || initialData?.occurrenceToTime || ''),
    delayReason: regFormDetails?.delayReason || initialData?.delayReason || '',
    placeOfOccurrence: regFormDetails?.placeOfOccurrence || initialData?.placeOfOccurrence || '',
    distanceFromPs: regFormDetails?.distanceFromPs || initialData?.distanceFromPs || '',
    villageArea: regFormDetails?.villageArea || initialData?.villageArea || '',
    beatName: regFormDetails?.beatName || initialData?.beatName || '',
    gdEntryNoTime: regFormDetails?.gdEntryNoTime || initialData?.gdEntryNoTime || '',
    accusedDetails: safeParseArray(regFormDetails?.accusedDetails || initialData?.accusedDetails),
    victimDetails: safeParseArray(regFormDetails?.victimDetails || initialData?.victimDetails),
    propertyStolenDetails: regFormDetails?.propertyStolenDetails || initialData?.propertyStolenDetails || '',
    propertyTotalValue: regFormDetails?.propertyTotalValue || initialData?.propertyTotalValue || '',
    firContents: regFormDetails?.firContents || initialData?.firContents || '',
    infoReceivedDateTime: regFormDetails?.infoReceivedDateTime || initialData?.infoReceivedDateTime || nowDatetimeLocal(),
    infoWrittenOral: regFormDetails?.infoWrittenOral || initialData?.infoWrittenOral || '',
    complainantNationality: regFormDetails?.complainantNationality || initialData?.complainantNationality || 'India',
    complainantPassportNo: regFormDetails?.complainantPassportNo || initialData?.complainantPassportNo || '',
    complainantPassportDateOfIssue: regFormDetails?.complainantPassportDateOfIssue || initialData?.complainantPassportDateOfIssue || '',
    otherJurisdictionPs: regFormDetails?.otherJurisdictionPs || initialData?.otherJurisdictionPs || '',
    otherJurisdictionDistrict: regFormDetails?.otherJurisdictionDistrict || initialData?.otherJurisdictionDistrict || '',
    inquestReportNo: regFormDetails?.inquestReportNo || initialData?.inquestReportNo || '',
    actionTaken: regFormDetails?.actionTaken || initialData?.actionTaken || 'Investigation',
    firReadOver: regFormDetails?.firReadOver || initialData?.firReadOver || 'Yes',
    declineReason: regFormDetails?.declineReason || initialData?.declineReason || '',
    courtDispatchDateTime: regFormDetails?.courtDispatchDateTime || initialData?.courtDispatchDateTime || '',
    carriedByName: regFormDetails?.carriedByName || initialData?.carriedByName || '',
  };

  const {
    register: _register,
    handleSubmit,
    control,
    watch,
    reset,
    setValue,
    formState: { errors }
  } = useForm({
    defaultValues: defaultRegValues
  });

  // Wrap register to auto-add disabled={readOnly} for all inputs
  const register = (name, options) => ({
    ..._register(name, options),
    disabled: readOnly
  });

  // ── Reset form when initialData changes (e.g. after AI extraction completes) ──
  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0) {
      reset({
        ...defaultRegValues,
        complainantName: initialData.complainantName || defaultRegValues.complainantName,
        fatherHusbandName: initialData.fatherHusbandName || defaultRegValues.fatherHusbandName,
        complainantAge: initialData.complainantAge || defaultRegValues.complainantAge,
        complainantSex: initialData.complainantSex || defaultRegValues.complainantSex,
        complainantOccupation: initialData.complainantOccupation || defaultRegValues.complainantOccupation,
        complainantReligion: initialData.complainantReligion || defaultRegValues.complainantReligion,
        complainantCaste: initialData.complainantCaste || defaultRegValues.complainantCaste,
        complainantEmail: initialData.complainantEmail || defaultRegValues.complainantEmail,
        complainantPhone: initialData.complainantPhone || defaultRegValues.complainantPhone,
        complainantAddress: initialData.complainantAddress || defaultRegValues.complainantAddress,
        complainantSeenHeard: initialData.complainantSeenHeard || defaultRegValues.complainantSeenHeard,
        actAndSection: initialData.actAndSection || defaultRegValues.actAndSection,
        occurrenceDay: initialData.occurrenceDay || defaultRegValues.occurrenceDay,
        occurrenceFromDate: initialData.occurrenceFromDate || defaultRegValues.occurrenceFromDate,
        occurrenceFromTime: initialData.occurrenceFromTime || defaultRegValues.occurrenceFromTime,
        occurrenceToDate: initialData.occurrenceToDate || defaultRegValues.occurrenceToDate,
        occurrenceToTime: initialData.occurrenceToTime || defaultRegValues.occurrenceToTime,
        delayReason: initialData.delayReason || defaultRegValues.delayReason,
        placeOfOccurrence: initialData.placeOfOccurrence || defaultRegValues.placeOfOccurrence,
        accusedDetails: safeParseArray(initialData.accusedDetails),
        victimDetails: safeParseArray(initialData.victimDetails),
        propertyStolenDetails: initialData.propertyStolenDetails || defaultRegValues.propertyStolenDetails,
        propertyTotalValue: initialData.propertyTotalValue || defaultRegValues.propertyTotalValue,
        firContents: initialData.firContents || defaultRegValues.firContents,
      });
    }
  }, [initialData]);

  const watchAddress = watch('complainantAddress');

  // Debounced auto-save to PostgreSQL DB whenever officer edits form fields (text data only)
  const watchedFormValues = watch();
  useEffect(() => {
    if (!onSaveDraft || readOnly) return;
    const saveTimer = setTimeout(() => {
      onSaveDraft({ ...watchedFormValues, draftStep: 3 }, true);
    }, 1000);
    return () => clearTimeout(saveTimer);
  }, [JSON.stringify(watchedFormValues)]);

  const fileInputRef = useRef(null);
  const [activeCategory, setActiveCategory] = useState('documents');

  // ── Reusable style objects for FIR form fields ──
  const readOnlyInputStyle = readOnly ? { background: '#f8fafc', border: '1px solid #e2e8f0', color: '#1e293b', cursor: 'default', pointerEvents: 'none' } : {};
  const labelStyle = { fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' };
  const inputStyle = { width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box', ...readOnlyInputStyle };
  const thStyle = { padding: '10px 12px', textAlign: 'left', fontWeight: '700', color: '#ffffff', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' };
  const tdStyle = { padding: '6px 8px', verticalAlign: 'middle' };
  const cellInputStyle = { width: '100%', height: '36px', border: '1px solid #e2e8f0', borderRadius: '5px', padding: '6px 10px', fontSize: '13px', boxSizing: 'border-box', background: '#ffffff', transition: 'border-color 0.2s, box-shadow 0.2s', outline: 'none', ...readOnlyInputStyle };

  const handleCategoryUploadClick = (cat) => {
    setActiveCategory(cat);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const getAcceptTypes = () => {
    switch (activeCategory) {
      case 'documents': return 'application/pdf,.pdf';
      case 'images': return 'image/jpeg,image/png,image/jpg,image/webp,.jpg,.jpeg,.png,.webp';
      case 'videos': return 'video/mp4,video/webm,video/mkv,video/avi,video/quicktime,.mp4,.webm,.mkv,.avi,.mov';
      case 'audio': return 'audio/mp3,audio/wav,audio/mpeg,audio/ogg,audio/m4a,video/mp4,.mp3,.wav,.m4a,.ogg,.mp4';
      default: return 'application/pdf,.pdf';
    }
  };

  const handleAddEvidenceFiles = async (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const newRawFiles = Array.from(e.target.files);
      const validFileItems = [];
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
        const token = localStorage.getItem('kavach_token');
        const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

        const newUploadedItems = [];
        for (const item of validRawFiles) {
          try {
            const formData = new FormData();
            formData.append("file", item.file, item.file.name);
            formData.append("category", item.category);

            const res = await axios.post(`${API_BASE_URL}/api/cases/upload-evidence`, formData, {
              headers: { ...authHeaders, 'Content-Type': 'multipart/form-data' }
            });

            if (res.data && res.data.file) {
              newUploadedItems.push(res.data.file);
            } else {
              newUploadedItems.push({
                name: item.file.name,
                category: item.category,
                size: item.file.size
              });
            }
          } catch (err) {
            console.error("Evidence upload error fallback:", err);
            newUploadedItems.push({
              name: item.file.name,
              category: item.category,
              size: item.file.size
            });
          }
        }

        if (newUploadedItems.length > 0) {
          const updatedList = [...uploadedFiles, ...newUploadedItems];
          setUploadedFiles(updatedList);
          setEvidenceFileObjects(prev => [...prev, ...validRawFiles.map(r => r.file)]);
          if (onSaveDraft) {
            onSaveDraft({ ...watchedFormValues, files: updatedList, draftStep: 3 }, true);
          }
        }
      }
    }
  };

  const handleRemoveEvidenceFile = (indexToRemove) => {
    const updatedList = uploadedFiles.filter((_, idx) => idx !== indexToRemove);
    setUploadedFiles(updatedList);
    setEvidenceFileObjects(prev => prev.filter((_, idx) => idx !== indexToRemove));
    if (onSaveDraft) {
      onSaveDraft({ ...watchedFormValues, files: updatedList, draftStep: 3 }, true);
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (data) => {
    const formalLetter = letterText || regFormDetails?.formalComplaintLetter || regFormDetails?.complaintLetter || initialData?.complaintLetter || initialData?.formalComplaintLetter || '';
    const transcript = transcriptText || regFormDetails?.rawTranscriptText || regFormDetails?.transcript || '';

    const payload = {
      ...data,
      caseRefNo: regFormDetails?.caseRefNo || initialData?.caseRefNo || initialData?.complaintReferenceNumber || '',
      complaintReferenceNumber: regFormDetails?.complaintReferenceNumber || initialData?.complaintReferenceNumber || initialData?.caseRefNo || '',
      draftRef: regFormDetails?.caseRefNo || initialData?.caseRefNo || initialData?.complaintReferenceNumber || '',
      files: uploadedFiles,
      evidenceFiles: evidenceFileObjects,
      stationName: user?.station,
      stationCode: user?.stationCode,
      district: user?.district || user?.station?.district || '',
      districtKn: user?.districtKn || user?.district || '',
      receivingOfficer: user?.name,
      receivingOfficerKgid: user?.kgidNumber || user?.kgidNumber,
      receivingOfficerDesignation: user?.designation,
      formalComplaintLetter: formalLetter,
      letterLanguage: letterLanguage || regFormDetails?.letterLanguage || initialData?.letterLanguage || initialData?.letter_language || 'kn',
      letter_language: letterLanguage || regFormDetails?.letter_language || regFormDetails?.letterLanguage || initialData?.letter_language || 'kn',
      cleanedAudioPath: (() => {
        const rawPath = regFormDetails?.cleanedAudioPath || initialData?.cleanedAudioPath || '';
        return rawPath && !rawPath.startsWith('blob:') ? rawPath : '';
      })()
    };

    setRegFormDetails(payload);
    setIsSubmitting(true);
    try {
      if (onComplete) {
        await onComplete(payload);
      }
    } catch (err) {
      console.error("Error submitting complaint:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentDateTimeString = fmtIST(new Date());

  const handlePrintPdf = async () => {
    let pdfWindow = null;
    try {
      pdfWindow = window.open('about:blank', '_blank');
      if (pdfWindow) {
        pdfWindow.document.title = language === 'kn' ? 'ಕರಡು ಪರಿಶೀಲನೆ | ಕವಚ AI' : 'Draft Preview | Kavach AI';
      }
    } catch (_) {}

    try {
      const currentValues = watch();
      const token = localStorage.getItem('kavach_token');
      const previewFiles = uploadedFiles.map(f => ({
        name: f.name || f.filename || 'Attachment',
        category: f.category || 'documents',
        size: f.size || 0
      }));
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/complaint/pdf/registration`,
        {
          ...currentValues,
          stationName: user?.station,
          stationCode: user?.stationCode,
          district: user?.district || user?.station?.district || '',
          receivingOfficer: user?.name,
          receivingOfficerKgid: user?.kgidNumber || user?.kgidNumber,
          receivingOfficerDesignation: user?.designation,
          formalComplaintLetter: letterText || regFormDetails?.formalComplaintLetter || initialData?.complaintLetter || '',
          files: previewFiles,
          attachedDocuments: previewFiles,
          receivedOn: currentDateTimeString,
          caseRefNo: language === 'kn' ? 'ನೋಂದಣಿ ಸಮಯದಲ್ಲಿ ರಚಿಸಲಾಗುವುದು' : 'Will be generated on registration',
          language: 'kn',
          letterLanguage: 'kn',
          isPreview: true
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          responseType: 'blob'
        }
      );

      const file = new Blob([response.data], { type: 'application/pdf' });
      const fileURL = URL.createObjectURL(file);

      if (pdfWindow && !pdfWindow.closed) {
        pdfWindow.location.replace(fileURL);
      } else {
        window.open(fileURL, '_blank');
      }
    } catch (err) {
      if (pdfWindow && !pdfWindow.closed) {
        try { pdfWindow.close(); } catch (_) {}
      }
      console.error("PDF draft generation failed:", err);
      alert(language === 'kn' ? "ಪಿಡಿಎಫ್ ಕರಡು ಪ್ರತಿ ಮುದ್ರಿಸಲು ವಿಫಲವಾಗಿದೆ." : "Failed to generate PDF draft.");
    }
  };

  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.25rem 0', textAlign: 'left' }}>
      <form onSubmit={handleSubmit(onSubmit)}>

        {/* ── Sleek Light-Themed Official Metadata Bar ────────────────────────────── */}
        <div style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderLeft: '4px solid var(--color-saffron)',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          boxShadow: 'var(--box-shadow-subtle)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justify: 'space-between',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-navy)', fontSize: '13px', fontWeight: '700' }}>
              <Building2 size={16} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? user?.stationKn : user?.station}</span>
              <span style={{ color: 'var(--color-text-secondary)', fontWeight: '500', fontSize: '12px' }}>({user?.stationCode || 'BGM-UDY-001'})</span>
            </div>

            <span style={{ color: 'var(--color-border)' }}>|</span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-navy)', fontSize: '13px', fontWeight: '600' }}>
              <User size={16} style={{ color: 'var(--color-navy)' }} />
              <span>{language === 'kn' ? user?.designationKn : user?.designation} {language === 'kn' ? user?.nameKn : user?.name}</span>
              <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>{user?.kgidNumber || user?.kgidNumber || 'KGID-OFFICER'}</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--color-text-secondary)' }}>
              <Clock size={14} style={{ color: 'var(--color-saffron)' }} />
              <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>{currentDateTimeString}</span>
            </div>
            <span style={{ fontSize: '11px', background: 'rgba(11, 25, 44, 0.05)', color: 'var(--color-navy)', padding: '3px 8px', borderRadius: '4px', fontWeight: '700' }}>
              REF: AUTO-GENERATED
            </span>
          </div>
        </div>

        {/* ── Full-Width Sequential Sections Workspace ───────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 1: District / Sub-Division / PS / Crime No / FIR Date  (Auto-filled from login)
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <Building2 size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '1. ಜಿಲ್ಲೆ / ವೃತ್ತ / ಠಾಣೆ / ಅಪರಾಧ ಸಂಖ್ಯೆ' : '1. District / Circle / PS / Crime No / FIR Date'}
              </h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>DISTRICT</label>
                <div style={{ ...inputStyle, background: '#f8fafc', color: 'var(--color-navy)', fontWeight: '600', cursor: 'default' }}>
                  {user?.district || initialData?.district || '—'}
                </div>
              </div>
              <div className="form-group">
                <label style={labelStyle}>CIRCLE / SUB-DIVISION</label>
                <div style={{ ...inputStyle, background: '#f8fafc', color: 'var(--color-navy)', fontWeight: '600', cursor: 'default' }}>
                  {user?.circleSubDivision || initialData?.circleSubDivision || '—'}
                </div>
              </div>
              <div className="form-group">
                <label style={labelStyle}>PS (POLICE STATION)</label>
                <div style={{ ...inputStyle, background: '#f8fafc', color: 'var(--color-navy)', fontWeight: '600', cursor: 'default' }}>
                  {user?.station || initialData?.policeStation || '—'}
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>CRIME NO.</label>
                <div style={{ ...inputStyle, background: '#f8fafc', color: 'var(--color-navy)', fontWeight: '600', cursor: 'default' }}>
                  {initialData?.crimeNo || regFormDetails?.crimeNo || 'Auto-generated on finalization'}
                </div>
              </div>
              <div className="form-group">
                <label style={labelStyle}>FIR DATE</label>
                <div style={{ ...inputStyle, background: '#f8fafc', color: 'var(--color-navy)', fontWeight: '600', cursor: 'default' }}>
                  {initialData?.firDate || regFormDetails?.firDate || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                </div>
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 2: Act & Section
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <Shield size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '2. ಕಾಯ್ದೆ ಮತ್ತು ಕಲಂ' : '2. Act & Section'}
              </h3>
            </div>
            <div className="form-group">
              <label style={labelStyle}>
                {language === 'kn' ? 'ಕಾಯ್ದೆ ಮತ್ತು ಕಲಂ' : 'ACT & SECTION'}
              </label>
              <input type="text" {...register('actAndSection')} placeholder="e.g. THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 281,125(a),125(b))" style={inputStyle} />
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 3: Occurrence of Offence
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <Calendar size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '3. ಅಪರಾಧದ ಸಂಭವ' : '3. Occurrence of Offence'}
              </h3>
            </div>

            {/* 3(a) Day, From Date/Time, To Date/Time */}
            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>(a)</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label style={labelStyle}>OCCURRENCE DAY</label>
                <Controller control={control} name="occurrenceDay"
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect value={value} onChange={onChange}
                      options={['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(d => ({ value: d, label: d }))}
                      placeholder="Select Day..." />
                  )} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>FROM DATE *</label>
                <input type="date" {...register('occurrenceFromDate', { required: 'Date required' })} style={inputStyle}
                  onClick={(e) => { try { e.target.showPicker(); } catch(err) {} }} />
                {errors.occurrenceFromDate && <span className="error-message">{errors.occurrenceFromDate.message}</span>}
              </div>
              <div className="form-group">
                <label style={labelStyle}>TO DATE</label>
                <input type="date" {...register('occurrenceToDate')} style={inputStyle}
                  onClick={(e) => { try { e.target.showPicker(); } catch(err) {} }} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>FROM TIME *</label>
                <Controller control={control} name="occurrenceFromTime" rules={{ required: 'Time required' }}
                  render={({ field: { value, onChange } }) => (
                    <CustomTimePicker value={value} onChange={onChange} />
                  )} />
                {errors.occurrenceFromTime && <span className="error-message">{errors.occurrenceFromTime.message}</span>}
              </div>
              <div className="form-group">
                <label style={labelStyle}>TO TIME</label>
                <Controller control={control} name="occurrenceToTime"
                  render={({ field: { value, onChange } }) => (
                    <CustomTimePicker value={value} onChange={onChange} />
                  )} />
              </div>
            </div>

            {/* 3(b) Information received at PS */}
            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>(b) Information received at the PS</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label style={labelStyle}>DATE & TIME RECEIVED</label>
                <input type="datetime-local" {...register('infoReceivedDateTime')} style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>WRITTEN / ORAL</label>
                <Controller control={control} name="infoWrittenOral"
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect value={value} onChange={onChange}
                      options={[{ value: 'Written', label: 'Written' }, { value: 'Oral', label: 'Oral' }]}
                      placeholder="Select..." />
                  )} />
              </div>
            </div>

            {/* 3(c) Delay Reason */}
            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>(c) Reasons for Delay in reporting by the Complainant / Informant</span>
            </div>
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <textarea rows={2} {...register('delayReason')} placeholder={language === 'kn' ? 'ತಡವಾಗಿ ದೂರು ನೀಡಿದ ಕಾರಣ' : 'Reason for delay in filing complaint...'} style={{ ...inputStyle, minHeight: '60px', resize: 'vertical' }} />
            </div>

            {/* 3(d) GD Entry */}
            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>(d) General Diary reference Entry No. & Time</span>
            </div>
            <div className="form-group">
              <input type="text" {...register('gdEntryNoTime')} placeholder="e.g. 10, 18:26:00" style={inputStyle} />
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 4: Place of Occurrence
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <MapPin size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '4. ಘಟನೆ ನಡೆದ ಸ್ಥಳ' : '4. Place of Occurrence'}
              </h3>
            </div>

            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>(a) Place of occurrence with full address</span>
            </div>
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <textarea rows={2} {...register('placeOfOccurrence', { required: 'Place of occurrence is required' })} placeholder="Full address of place of occurrence" style={{ ...inputStyle, minHeight: '60px', resize: 'vertical' }} />
              {errors.placeOfOccurrence && <span className="error-message">{errors.placeOfOccurrence.message}</span>}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(b) DISTANCE FROM PS</label>
                <input type="text" {...register('distanceFromPs')} placeholder="e.g. Towards North 4.0 Km" style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>(c) VILLAGE</label>
                <input type="text" {...register('villageArea')} placeholder="Village name" style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>BEAT NAME</label>
                <input type="text" {...register('beatName')} placeholder="Beat name" style={inputStyle} />
              </div>
            </div>

            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>(d) If the place belongs to another jurisdiction</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>PS NAME</label>
                <input type="text" {...register('otherJurisdictionPs')} placeholder="PS Name (if applicable)" style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>DISTRICT</label>
                <input type="text" {...register('otherJurisdictionDistrict')} placeholder="District (if applicable)" style={inputStyle} />
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 5: Complainant / Informant
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <User size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '5. ಫಿರ್ಯಾದಿದಾರ / ಮಾಹಿತಿದಾರ' : '5. Complainant / Informant'}
              </h3>
            </div>

            {/* Row 1: Name, Father's Name */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(a) NAME *</label>
                <input type="text" {...register('complainantName', { required: 'Name required' })} placeholder="Full Name" style={inputStyle} />
                {errors.complainantName && <span className="error-message">{errors.complainantName.message}</span>}
              </div>
              <div className="form-group">
                <label style={labelStyle}>FATHER'S / HUSBAND'S NAME</label>
                <input type="text" {...register('fatherHusbandName')} placeholder="Father or Husband's Name" style={inputStyle} />
              </div>
            </div>

            {/* Row 2: Age, Occupation */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(b) AGE</label>
                <input type="number" {...register('complainantAge')} min="0" max="120" placeholder="e.g. 25" style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>(c) OCCUPATION</label>
                <input type="text" {...register('complainantOccupation')} placeholder="Occupation" style={inputStyle} />
              </div>
            </div>

            {/* Row 3: Religion, Caste */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(d) RELIGION</label>
                <input type="text" {...register('complainantReligion')} placeholder="Religion" style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>(e) CASTE</label>
                <input type="text" {...register('complainantCaste')} placeholder="Caste" style={inputStyle} />
              </div>
            </div>

            {/* Row 4: Email, Phone */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(f) EMAIL</label>
                <input type="email" {...register('complainantEmail')} placeholder="Email address" style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>(g) PHONE NO.</label>
                <input type="tel" maxLength={10} inputMode="numeric"
                  {...register('complainantPhone', {
                    pattern: { value: /^[0-9]{10}$/, message: 'Must be 10 digits' },
                    onChange: (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); }
                  })}
                  placeholder="10-digit phone number" style={inputStyle} />
                {errors.complainantPhone && <span className="error-message">{errors.complainantPhone.message}</span>}
              </div>
            </div>

            {/* Row 5: Sex, Nationality */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(h) SEX</label>
                <Controller control={control} name="complainantSex"
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect value={value} onChange={onChange}
                      options={[
                        { value: 'Male', label: 'Male' },
                        { value: 'Female', label: 'Female' },
                        { value: 'Other', label: 'Other' }
                      ]} placeholder="Select..." />
                  )} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>(i) NATIONALITY</label>
                <input type="text" {...register('complainantNationality')} placeholder="e.g. India" defaultValue="India" style={inputStyle} />
              </div>
            </div>

            {/* Row 6: Passport No, Date of Issue */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(j) PASSPORT NO.</label>
                <input type="text" {...register('complainantPassportNo')} placeholder="Passport number (if any)" style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>DATE OF ISSUE</label>
                <input type="date" {...register('complainantPassportDateOfIssue')} style={inputStyle}
                  onClick={(e) => { try { e.target.showPicker(); } catch(err) {} }} />
              </div>
            </div>

            {/* Row 7: Address */}
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={labelStyle}>(k) ADDRESS *</label>
              <textarea rows={2} {...register('complainantAddress', { required: 'Address required' })} placeholder="Full residential address" style={{ ...inputStyle, minHeight: '60px', resize: 'vertical' }} />
              {errors.complainantAddress && <span className="error-message">{errors.complainantAddress.message}</span>}
              {/\d+[\u0c95-\u0cb9](?![\u0c82\u0c83\u0cbe-\u0ccd])/.test(watchAddress || '') && (
                <span style={{ color: 'var(--color-warning)', fontSize: '12px', fontWeight: '500', marginTop: '0.25rem', display: 'block' }}>
                  ⚠️ {language === 'kn' ? 'ಲಿಪ್ಯಂತರ ದೋಷವಿರಬಹುದು, ಪರಿಶೀಲಿಸಿ.' : 'Please verify for transcription accuracy.'}
                </span>
              )}
            </div>

            {/* Row 8: Seen or Heard — AI extracted text, editable */}
            <div className="form-group">
              <label style={labelStyle}>(l) WHETHER COMPLAINANT HAS SEEN THE OCCURRENCE OR MERELY HEARD OF IT</label>
              <input type="text" {...register('complainantSeenHeard')} placeholder={language === 'kn' ? 'ಉದಾ: ಕಣ್ಣಾರೆ ಕಂಡಿದ್ದಾರೆ / ಇತರರಿಂದ ಕೇಳಿದ್ದಾರೆ' : 'e.g. Seen / Heard'} style={inputStyle} />
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 6: Details of Accused
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} style={{ color: 'var(--color-navy)' }} />
                <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                  {language === 'kn' ? '6. ಆರೋಪಿಗಳ ವಿವರಗಳು' : '6. Details of Known/Suspected/Unknown Accused'}
                </h3>
              </div>
              {!readOnly && (
              <button type="button" onClick={() => {
                const curr = watch('accusedDetails') || [];
                setValue('accusedDetails', [...curr, { name: '', fatherName: '', type: 'Accused', personType: '', sex: '', age: '', address: '', occupation: '' }]);
              }} style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--color-navy)', color: '#fff', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                <Plus size={14} /> Add Accused
              </button>
              )}
            </div>

            {(watch('accusedDetails') || []).length > 0 ? (
              <>
                {/* Desktop Table View */}
                <div className="desktop-only-table" style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: 'linear-gradient(135deg, #0b192c 0%, #1e3a5f 100%)' }}>
                        <th style={{ ...thStyle, width: '50px', textAlign: 'center' }}>#</th>
                        <th style={{ ...thStyle, minWidth: '140px' }}>Name</th>
                        <th style={{ ...thStyle, minWidth: '130px' }}>Father Name</th>
                        <th style={{ ...thStyle, minWidth: '160px' }}>Address</th>
                        <th style={{ ...thStyle, width: '90px' }}>Type</th>
                        <th style={{ ...thStyle, width: '70px' }}>Sex</th>
                        <th style={{ ...thStyle, width: '60px' }}>Age</th>
                        <th style={{ ...thStyle, minWidth: '110px' }}>Occupation</th>
                        <th style={{ ...thStyle, width: '44px', textAlign: 'center' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(watch('accusedDetails') || []).map((acc, idx) => (
                        <tr key={idx} style={{ background: idx % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s' }}>
                          <td style={{ ...tdStyle, textAlign: 'center', fontWeight: '700', color: '#64748b', fontSize: '13px' }}>{idx + 1}</td>
                          <td style={tdStyle}><input type="text" value={acc.name || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], name: e.target.value}; setValue('accusedDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Full name" /></td>
                          <td style={tdStyle}><input type="text" value={acc.fatherName || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], fatherName: e.target.value}; setValue('accusedDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Father/Husband" /></td>
                          <td style={tdStyle}><input type="text" value={acc.address || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], address: e.target.value}; setValue('accusedDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Address" /></td>
                          <td style={tdStyle}><input type="text" value={acc.type || 'Accused'} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], type: e.target.value}; setValue('accusedDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} /></td>
                          <td style={tdStyle}><input type="text" value={acc.sex || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], sex: e.target.value}; setValue('accusedDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="M/F" /></td>
                          <td style={tdStyle}><input type="text" value={acc.age || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], age: e.target.value}; setValue('accusedDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Age" /></td>
                          <td style={tdStyle}><input type="text" value={acc.occupation || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], occupation: e.target.value}; setValue('accusedDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Occupation" /></td>
                          {!readOnly && (
                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                            <button type="button" onClick={() => {
                              const curr = [...(watch('accusedDetails') || [])];
                              curr.splice(idx, 1);
                              setValue('accusedDetails', curr);
                            }} style={{ background: '#fef2f2', border: '1px solid #fecaca', cursor: 'pointer', color: '#dc2626', borderRadius: '6px', width: '32px', height: '32px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}
                              onMouseEnter={e => { e.currentTarget.style.background='#fee2e2'; e.currentTarget.style.borderColor='#fca5a5'; }}
                              onMouseLeave={e => { e.currentTarget.style.background='#fef2f2'; e.currentTarget.style.borderColor='#fecaca'; }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View */}
                <div className="mobile-only-cards" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {(watch('accusedDetails') || []).map((acc, idx) => (
                    <div key={idx} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '13px' }}>
                          #{idx + 1} {language === 'kn' ? 'ಆರೋಪಿ' : 'Accused'}
                        </span>
                        {!readOnly && (
                          <button type="button" onClick={() => {
                            const curr = [...(watch('accusedDetails') || [])];
                            curr.splice(idx, 1);
                            setValue('accusedDetails', curr);
                          }} style={{ background: '#fee2e2', border: '1px solid #fca5a5', cursor: 'pointer', color: '#dc2626', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px' }}>
                        <div>
                          <label className="ksp-field-label">Name</label>
                          <input type="text" value={acc.name || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], name: e.target.value}; setValue('accusedDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Full name" />
                        </div>
                        <div>
                          <label className="ksp-field-label">Father/Husband Name</label>
                          <input type="text" value={acc.fatherName || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], fatherName: e.target.value}; setValue('accusedDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Father/Husband" />
                        </div>
                        <div>
                          <label className="ksp-field-label">Address</label>
                          <input type="text" value={acc.address || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], address: e.target.value}; setValue('accusedDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Address" />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
                          <div>
                            <label className="ksp-field-label">Sex</label>
                            <input type="text" value={acc.sex || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], sex: e.target.value}; setValue('accusedDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="M/F" />
                          </div>
                          <div>
                            <label className="ksp-field-label">Age</label>
                            <input type="text" value={acc.age || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], age: e.target.value}; setValue('accusedDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Age" />
                          </div>
                          <div>
                            <label className="ksp-field-label">Type</label>
                            <input type="text" value={acc.type || 'Accused'} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], type: e.target.value}; setValue('accusedDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} />
                          </div>
                        </div>
                        <div>
                          <label className="ksp-field-label">Occupation</label>
                          <input type="text" value={acc.occupation || ''} onChange={e => { const arr = [...(watch('accusedDetails'))]; arr[idx] = {...arr[idx], occupation: e.target.value}; setValue('accusedDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Occupation" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ padding: '1.5rem', border: '1px dashed #cbd5e1', borderRadius: '8px', textAlign: 'center' }}>
                <p style={{ color: '#94a3b8', fontSize: '13px', margin: 0 }}>
                  {language === 'kn' ? 'ಆರೋಪಿಗಳ ವಿವರಗಳು AI ನಿಂದ ಸ್ವಯಂ-ಭರ್ತಿಯಾಗುತ್ತವೆ' : 'Accused details will be auto-populated from AI extraction. Click "+ Add Accused" to add manually.'}
                </p>
              </div>
            )}
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 7: Details of Victims
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <User size={18} style={{ color: 'var(--color-navy)' }} />
                <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                  {language === 'kn' ? '7. ಗಾಯಾಳುಗಳ ವಿವರಗಳು' : '7. Details of Victims with Full Particulars'}
                </h3>
              </div>
              {!readOnly && (
              <button type="button" onClick={() => {
                const curr = watch('victimDetails') || [];
                setValue('victimDetails', [...curr, { name: '', address: '', injuryType: '', sex: '', age: '', occupation: '' }]);
              }} style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--color-navy)', color: '#fff', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                <Plus size={14} /> Add Victim
              </button>
              )}
            </div>

            {(watch('victimDetails') || []).length > 0 ? (
              <>
                {/* Desktop Table View */}
                <div className="desktop-only-table" style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: 'linear-gradient(135deg, #0b192c 0%, #1e3a5f 100%)' }}>
                        <th style={{ ...thStyle, width: '50px', textAlign: 'center' }}>#</th>
                        <th style={{ ...thStyle, minWidth: '150px' }}>Name</th>
                        <th style={{ ...thStyle, minWidth: '180px' }}>Address</th>
                        <th style={{ ...thStyle, width: '100px' }}>Injury Type</th>
                        <th style={{ ...thStyle, width: '70px' }}>Sex</th>
                        <th style={{ ...thStyle, width: '60px' }}>Age</th>
                        <th style={{ ...thStyle, minWidth: '110px' }}>Occupation</th>
                        <th style={{ ...thStyle, width: '44px', textAlign: 'center' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(watch('victimDetails') || []).map((vic, idx) => (
                        <tr key={idx} style={{ background: idx % 2 === 0 ? '#ffffff' : '#f8fafc', borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s' }}>
                          <td style={{ ...tdStyle, textAlign: 'center', fontWeight: '700', color: '#64748b', fontSize: '13px' }}>{idx + 1}</td>
                          <td style={tdStyle}><input type="text" value={vic.name || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], name: e.target.value}; setValue('victimDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Full name" /></td>
                          <td style={tdStyle}><input type="text" value={vic.address || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], address: e.target.value}; setValue('victimDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Address" /></td>
                          <td style={tdStyle}><input type="text" value={vic.injuryType || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], injuryType: e.target.value}; setValue('victimDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Type" /></td>
                          <td style={tdStyle}><input type="text" value={vic.sex || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], sex: e.target.value}; setValue('victimDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="M/F" /></td>
                          <td style={tdStyle}><input type="text" value={vic.age || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], age: e.target.value}; setValue('victimDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Age" /></td>
                          <td style={tdStyle}><input type="text" value={vic.occupation || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], occupation: e.target.value}; setValue('victimDetails', arr); }} onFocus={e => { e.target.style.borderColor='#3b82f6'; e.target.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'; }} onBlur={e => { e.target.style.borderColor='#e2e8f0'; e.target.style.boxShadow='none'; }} style={cellInputStyle} placeholder="Occupation" /></td>
                          {!readOnly && (
                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                            <button type="button" onClick={() => {
                              const curr = [...(watch('victimDetails') || [])];
                              curr.splice(idx, 1);
                              setValue('victimDetails', curr);
                            }} style={{ background: '#fef2f2', border: '1px solid #fecaca', cursor: 'pointer', color: '#dc2626', borderRadius: '6px', width: '32px', height: '32px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}
                              onMouseEnter={e => { e.currentTarget.style.background='#fee2e2'; e.currentTarget.style.borderColor='#fca5a5'; }}
                              onMouseLeave={e => { e.currentTarget.style.background='#fef2f2'; e.currentTarget.style.borderColor='#fecaca'; }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View */}
                <div className="mobile-only-cards" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {(watch('victimDetails') || []).map((vic, idx) => (
                    <div key={idx} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '13px' }}>
                          #{idx + 1} {language === 'kn' ? 'ಗಾಯಾಳು / ಸಂತ್ರಸ್ತ' : 'Victim'}
                        </span>
                        {!readOnly && (
                          <button type="button" onClick={() => {
                            const curr = [...(watch('victimDetails') || [])];
                            curr.splice(idx, 1);
                            setValue('victimDetails', curr);
                          }} style={{ background: '#fee2e2', border: '1px solid #fca5a5', cursor: 'pointer', color: '#dc2626', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px' }}>
                        <div>
                          <label className="ksp-field-label">Name</label>
                          <input type="text" value={vic.name || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], name: e.target.value}; setValue('victimDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Full name" />
                        </div>
                        <div>
                          <label className="ksp-field-label">Address</label>
                          <input type="text" value={vic.address || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], address: e.target.value}; setValue('victimDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Address" />
                        </div>
                        <div>
                          <label className="ksp-field-label">Injury Type</label>
                          <input type="text" value={vic.injuryType || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], injuryType: e.target.value}; setValue('victimDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Type of injury" />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                          <div>
                            <label className="ksp-field-label">Sex</label>
                            <input type="text" value={vic.sex || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], sex: e.target.value}; setValue('victimDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="M/F" />
                          </div>
                          <div>
                            <label className="ksp-field-label">Age</label>
                            <input type="text" value={vic.age || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], age: e.target.value}; setValue('victimDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Age" />
                          </div>
                        </div>
                        <div>
                          <label className="ksp-field-label">Occupation</label>
                          <input type="text" value={vic.occupation || ''} onChange={e => { const arr = [...(watch('victimDetails'))]; arr[idx] = {...arr[idx], occupation: e.target.value}; setValue('victimDetails', arr); }} style={{ ...cellInputStyle, width: '100%' }} placeholder="Occupation" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ padding: '1.5rem', border: '1px dashed #cbd5e1', borderRadius: '8px', textAlign: 'center' }}>
                <p style={{ color: '#94a3b8', fontSize: '13px', margin: 0 }}>
                  {language === 'kn' ? 'ಗಾಯಾಳುಗಳ ವಿವರಗಳು AI ನಿಂದ ಸ್ವಯಂ-ಭರ್ತಿಯಾಗುತ್ತವೆ' : 'Victim details will be auto-populated from AI extraction. Click "+ Add Victim" to add manually.'}
                </p>
              </div>
            )}
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 8: Property Stolen / Involved
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <FileText size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '8. ಕಳ್ಳತನಕ್ಕೊಳಗಾದ ಆಸ್ತಿಯ ವಿವರ' : '8. Particulars of Property Stolen / Involved'}
              </h3>
            </div>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={labelStyle}>PROPERTY DETAILS</label>
              <textarea rows={2} {...register('propertyStolenDetails')} placeholder="Details of property stolen/involved" style={{ ...inputStyle, minHeight: '60px', resize: 'vertical' }} />
            </div>
            <div className="form-group">
              <label style={labelStyle}>TOTAL VALUE OF PROPERTY STOLEN / INVOLVED</label>
              <input type="text" {...register('propertyTotalValue')} placeholder="e.g. Rs. 50,000/-" style={inputStyle} />
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 9: Inquest Report
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <FileText size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '9. ವಿಚಾರಣಾ ವರದಿ' : '9. Inquest Report / U.D. Case No. if any'}
              </h3>
            </div>
            <div className="form-group">
              <input type="text" {...register('inquestReportNo')} placeholder="U.D. Case No. (if applicable)" style={inputStyle} />
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 10: FIR Contents
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <FileText size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '10. ಪ್ರಥಮ ಮಾಹಿತಿ ವರದಿ ವಿಷಯ' : '10. FIR Contents'}
              </h3>
            </div>
            <div className="form-group">
              <textarea
                rows={12}
                {...register('firContents', { required: 'FIR contents are required' })}
                placeholder={language === 'kn' ? 'ಘಟನೆಯ ಸಂಪೂರ್ಣ ವಿವರವನ್ನು ಇಲ್ಲಿ ದಾಖಲಿಸಿ...' : 'Full chronological details of the complaint...'}
                style={{
                  width: '100%',
                  minHeight: '280px',
                  fontSize: '14.5px',
                  lineHeight: '1.8',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  resize: 'vertical',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box'
                }}
              />
              {errors.firContents && <span className="error-message">{errors.firContents.message}</span>}
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 11: Action Taken
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <Shield size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '11. ಕ್ರಮ ಕೈಗೊಳ್ಳಲಾಗಿದೆ' : '11. Action Taken: Since the above report reveals commission of offence(s) u/s as mentioned at Item No. 2'}
              </h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>(a) ACTION TAKEN</label>
                <Controller control={control} name="actionTaken" defaultValue="Investigation"
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect value={value} onChange={onChange}
                      options={[
                        { value: 'Investigation', label: 'Investigation' },
                        { value: 'Registered & Referred to Court', label: 'Registered & Referred to Court' },
                        { value: 'Referred to concerned PS', label: 'Referred to concerned PS' },
                        { value: 'FIR Registered', label: 'FIR Registered' },
                        { value: 'Preliminary Enquiry', label: 'Preliminary Enquiry' }
                      ]}
                      placeholder="Select action..." />
                  )} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>(b) IS THE FIR READ OVER AND EXPLAINED TO THE COMPLAINANT AND A COPY GIVEN FREE OF COST?</label>
                <Controller control={control} name="firReadOver" defaultValue="Yes"
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect value={value} onChange={onChange}
                      options={[
                        { value: 'Yes', label: 'Yes' },
                        { value: 'No', label: 'No' }
                      ]}
                      placeholder="Select..." />
                  )} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>(c) IF OFFICER DECLINES TO INVESTIGATE U/S 157 Cr.PC — REASONS</label>
                <textarea rows={3} {...register('declineReason')} placeholder={language === 'kn' ? 'ಕಾರಣಗಳನ್ನು ದಾಖಲಿಸಿ (ಅನ್ವಯಿಸಿದರೆ)' : 'Type reasons if applicable...'} style={{ ...inputStyle, minHeight: '80px', resize: 'vertical' }} />
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 12: Signature / Thumb Impression of Complainant
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <Check size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '12. ಫಿರ್ಯಾದಿದಾರರ ಸಹಿ / ಹೆಬ್ಬೆರಳಿನ ಗುರುತು' : '12. Signature / Thumb Impression of the Complainant'}
              </h3>
            </div>
            <div style={{ padding: '1rem', border: '1px dashed #cbd5e1', borderRadius: '8px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ಸಹಿ / ಹೆಬ್ಬೆರಳಿನ ಗುರುತು — ನೋಂದಣಿ ಸಮಯದಲ್ಲಿ ಪಡೆಯಲಾಗುವುದು' : 'Complainant signature / thumb impression — obtained during registration'}
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SECTION 13: Date & Time of Dispatch to Court + PC/HC Details
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <Calendar size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '13. ನ್ಯಾಯಾಲಯಕ್ಕೆ ರವಾನೆ ವಿವರ' : '13. Court Dispatch Details'}
              </h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label style={labelStyle}>DATE & TIME OF DISPATCH TO COURT</label>
                <input type="datetime-local" {...register('courtDispatchDateTime')} style={inputStyle} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>NAME OF PC/HC WHO CARRIED FIR TO COURT</label>
                <input type="text" {...register('carriedByName')} placeholder="e.g. S B KOPPAD - HC, 1259" style={inputStyle} />
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              SUPPORTING EVIDENCE & ATTACHMENTS (System Feature - Not Part of Official FIR)
              ════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <FileCheck size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? 'ಪೂರಕ ಸಾಕ್ಷ್ಯಗಳು ಮತ್ತು ದಾಖಲೆಗಳು' : 'Supporting Evidence & Attachments'}
              </h3>
            </div>

            {!readOnly && (
            <>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAddEvidenceFiles}
              accept={getAcceptTypes()}
              multiple
              style={{ display: 'none' }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <button type="button" onClick={() => handleCategoryUploadClick('documents')} className="btn btn-outline" style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <FileText size={14} style={{ color: '#0284c7' }} />
                <span>{language === 'kn' ? '+ ದಾಖಲೆ / PDF ಸೇರಿಸಿ' : '+ Add Document / PDF'}</span>
              </button>
              <button type="button" onClick={() => handleCategoryUploadClick('images')} className="btn btn-outline" style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Camera size={14} style={{ color: '#16a34a' }} />
                <span>{language === 'kn' ? '+ ಫೋಟೋ ಸೇರಿಸಿ' : '+ Add Photo'}</span>
              </button>
              <button type="button" onClick={() => handleCategoryUploadClick('videos')} className="btn btn-outline" style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Video size={14} style={{ color: '#dc2626' }} />
                <span>{language === 'kn' ? '+ CCTV ವೀಡಿಯೊ ಸೇರಿಸಿ' : '+ Add CCTV Video'}</span>
              </button>
              <button type="button" onClick={() => handleCategoryUploadClick('audio')} className="btn btn-outline" style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Mic size={14} style={{ color: '#9333ea' }} />
                <span>{language === 'kn' ? '+ ಆಡಿಯೋ ಕ್ಲಿಪ್ ಸೇರಿಸಿ' : '+ Add Audio Clip'}</span>
              </button>
            </div>
            </>
            )}

            {uploadedFiles.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                {uploadedFiles.map((f, i) => {
                  const cat = f.category || 'documents';
                  let badgeBg = '#e0f2fe';
                  let badgeText = '#0369a1';
                  let IconComp = FileText;
                  if (cat === 'images') { badgeBg = '#dcfce7'; badgeText = '#15803d'; IconComp = Camera; }
                  else if (cat === 'videos') { badgeBg = '#fee2e2'; badgeText = '#b91c1c'; IconComp = Video; }
                  else if (cat === 'audio') { badgeBg = '#f3e8ff'; badgeText = '#7e22ce'; IconComp = Mic; }
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', justify: 'space-between', backgroundColor: 'var(--color-off-white)', border: '1px solid var(--color-border)', padding: '0.55rem 0.85rem', borderRadius: '8px', fontSize: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ backgroundColor: badgeBg, color: badgeText, padding: '0.2rem 0.4rem', borderRadius: '4px', fontSize: '10px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          <IconComp size={12} />{cat.toUpperCase()}
                        </span>
                        <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>{f.name}</span>
                        <span style={{ color: '#64748b', fontSize: '11px' }}>({(f.size / 1024).toFixed(1)} KB)</span>
                      </div>
                      <button type="button" onClick={() => handleRemoveEvidenceFile(i)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '11px', fontWeight: '600' }}>
                        <Trash2 size={14} /><span>{language === 'kn' ? 'ತೆಗೆದುಹಾಕಿ' : 'Remove'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '0.85rem', border: '1px dashed var(--color-border)', borderRadius: '8px', fontSize: '12px', color: '#64748b', textAlign: 'center' }}>
                {language === 'kn' ? 'ಯಾವುದೇ ಪೂರಕ ದಾಖಲೆಗಳು/ಮಾಧ್ಯಮಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಲಾಗಿಲ್ಲ (ಐಚ್ಛಿಕ)' : 'No supporting evidence attached yet (Optional). Pick files above to upload.'}
              </div>
            )}
          </div>

        </div>

        {/* ── Prominent Bottom Action Dock Bar (Clean Left-Right Balance) ───────── */}
        {/* ── Action Dock (hidden in readOnly mode) ──────────────────────────────── */}
        {!readOnly && (
        <div className="mobile-action-dock" style={{
          marginTop: '2rem',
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
          <button type="button" onClick={onBack} className="btn btn-outline" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <ArrowLeft size={16} />
            <span>{language === 'kn' ? 'ದೂರು ಪತ್ರಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Draft Letter'}</span>
          </button>

          <div className="mobile-action-group" style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '0.75rem 1.1rem' }}
            >
              <Printer size={16} style={{ color: 'var(--color-navy)' }} />
              <span>{language === 'kn' ? 'ಕರಡು ಪ್ರತಿ ಪರಿಶೀಲಿಸಿ / ಮುದ್ರಿಸಿ' : 'View / Print Draft PDF'}</span>
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-secondary"
              style={{
                background: isSubmitting ? '#cbd5e1' : 'var(--color-saffron)',
                color: isSubmitting ? '#64748b' : '#0b192c',
                fontWeight: '800',
                padding: '0.85rem 1.75rem',
                fontSize: '14.5px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                border: 'none',
                borderRadius: '8px',
                boxShadow: isSubmitting ? 'none' : '0 4px 14px rgba(240, 140, 50, 0.35)',
                cursor: isSubmitting ? 'not-allowed' : 'pointer'
              }}
            >
              {isSubmitting ? <CheckCircle size={18} className="spin" /> : <ShieldCheck size={18} />}
              <span>{isSubmitting ? (language === 'kn' ? 'ನೋಂದಾಯಿಸಲಾಗುತ್ತಿದೆ...' : 'Registering Complaint...') : (language === 'kn' ? 'ಖಚಿತಪಡಿಸಿ ಮತ್ತು ದೂರು ನೋಂದಾಯಿಸಿ' : 'Confirm & Finalize Complaint Registration')}</span>
            </button>
          </div>
        </div>
        )}

      </form>

      {/* ── Sleek Professional KSP Theme Matched File Type Error Modal ────────────────────────────── */}
      {fileErrorModal.show && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(11, 25, 44, 0.65)',
          backdropFilter: 'blur(5px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.25rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '12px',
            maxWidth: '440px',
            width: '100%',
            padding: '1.5rem',
            boxShadow: '0 20px 40px -15px rgba(11, 25, 44, 0.3)',
            border: '1px solid #cbd5e1',
            borderTop: '4px solid var(--color-saffron)',
            textAlign: 'center',
            position: 'relative'
          }}>
            <div style={{
              width: '50px',
              height: '50px',
              borderRadius: '50%',
              background: '#fff7ed',
              border: '1.5px solid #fed7aa',
              color: '#d97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem'
            }}>
              <AlertTriangle size={24} />
            </div>

            <h3 style={{ fontSize: '17px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 0.4rem 0' }}>
              {language === 'kn' ? 'ಅನೂರ್ಜಿತ ಫೈಲ್ ರೂಪಾಂತರ' : 'Invalid File Format'}
            </h3>

            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '0.65rem 0.85rem',
              margin: '0.85rem 0',
              fontSize: '12.5px',
              color: '#334155',
              wordBreak: 'break-all'
            }}>
              <span style={{ fontWeight: '700', color: '#c2410c', display: 'block', fontSize: '11px', textTransform: 'uppercase', marginBottom: '2px' }}>
                {language === 'kn' ? 'ಆಯ್ಕೆಮಾಡಿದ ಫೈಲ್:' : 'Selected File:'}
              </span>
              📁 {fileErrorModal.fileName}
            </div>

            <p style={{ fontSize: '13.5px', lineHeight: '1.5', color: '#475569', margin: '0 0 1rem 0' }}>
              {fileErrorModal.messageEn}
              {language === 'kn' && (
                <span style={{ display: 'block', marginTop: '4px', fontWeight: '500', color: '#1e293b' }}>
                  {fileErrorModal.messageKn}
                </span>
              )}
            </p>

            <div style={{
              background: '#fff7ed',
              border: '1px solid #fed7aa',
              borderRadius: '6px',
              padding: '0.5rem 0.75rem',
              fontSize: '12px',
              color: '#9a3412',
              fontWeight: '600',
              marginBottom: '1.25rem'
            }}>
              💡 {language === 'kn' ? 'ಅನುಮತಿಸಲಾದ ಮಾದರಿಗಳು:' : 'Allowed Formats:'} {fileErrorModal.allowedTypes}
            </div>

            <button
              type="button"
              onClick={() => setFileErrorModal({ ...fileErrorModal, show: false })}
              style={{
                width: '100%',
                padding: '0.65rem 1.25rem',
                background: 'var(--color-navy)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontWeight: '700',
                fontSize: '13.5px',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(11, 25, 44, 0.25)',
                transition: 'all 0.15s ease'
              }}
            >
              {language === 'kn' ? 'ಸರಿ (ಅರ್ಥವಾಯಿತು)' : 'Acknowledge & Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RegistrationForm;
