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

export const RegistrationForm = ({ onBack, onComplete, initialData, letterText, transcriptText, letterLanguage, regFormDetails, setRegFormDetails, onSaveDraft }) => {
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

  const defaultRegValues = {
    complainantName: regFormDetails?.complainantName || initialData?.complainantName || '',
    fatherOrHusbandName: regFormDetails?.fatherOrHusbandName || initialData?.fatherOrHusbandName || '',
    age: regFormDetails?.age || initialData?.age || '',
    gender: regFormDetails?.gender || initialData?.gender || '',
    aadhaarNumber: regFormDetails?.aadhaarNumber || initialData?.aadhaarNumber || '',
    address: regFormDetails?.address || initialData?.address || '',
    mobileNumber: regFormDetails?.mobileNumber || initialData?.mobileNumber || '',
    incidentDate: regFormDetails?.incidentDate || initialData?.incidentDate || '',
    incidentTime: regFormDetails?.incidentTime || initialData?.incidentTime || '',
    incidentLocation: regFormDetails?.incidentLocation || initialData?.incidentLocation || '',
    incidentDescription: regFormDetails?.incidentDescription || initialData?.incidentDescription || '',
    jurisdictionConfirmed: (regFormDetails?.jurisdictionConfirmed === 'yes' || regFormDetails?.jurisdictionConfirmed === 'no') ? regFormDetails.jurisdictionConfirmed : '',
    incidentNature: regFormDetails?.incidentNature || initialData?.incidentNature || ''
  };

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors }
  } = useForm({
    defaultValues: defaultRegValues
  });

  const watchAddress = watch('address');

  // Debounced auto-save to PostgreSQL DB whenever officer edits form fields (text data only)
  const watchedFormValues = watch();
  useEffect(() => {
    if (!onSaveDraft) return;
    const saveTimer = setTimeout(() => {
      onSaveDraft({ ...watchedFormValues, draftStep: 3 }, true);
    }, 1000);
    return () => clearTimeout(saveTimer);
  }, [JSON.stringify(watchedFormValues)]);

  const fileInputRef = useRef(null);
  const [activeCategory, setActiveCategory] = useState('documents');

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
    if (!data.jurisdictionConfirmed || (data.jurisdictionConfirmed !== 'yes' && data.jurisdictionConfirmed !== 'no')) {
      setError('jurisdictionConfirmed', {
        type: 'manual',
        message: language === 'kn' ? 'ಠಾಣಾ ವ್ಯಾಪ್ತಿ ದೃಢೀಕರಣ ಕಡ್ಡಾಯವಾಗಿದೆ' : 'Jurisdiction confirmation is required'
      });
      return;
    }

    const formalLetter = letterText || regFormDetails?.formalComplaintLetter || regFormDetails?.complaintLetter || initialData?.complaintLetter || initialData?.formalComplaintLetter || '';
    const transcript = transcriptText || regFormDetails?.rawTranscriptText || regFormDetails?.transcript || '';

    const payload = {
      ...data,
      caseRefNo: regFormDetails?.caseRefNo || initialData?.caseRefNo || initialData?.complaintReferenceNumber || '',
      complaintReferenceNumber: regFormDetails?.complaintReferenceNumber || initialData?.complaintReferenceNumber || initialData?.caseRefNo || '',
      draftRef: regFormDetails?.caseRefNo || initialData?.caseRefNo || initialData?.complaintReferenceNumber || '',
      incidentDateTime: data.incidentDate && data.incidentTime ? `${data.incidentDate}T${data.incidentTime}` : data.incidentDate || '',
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

      const pdfWindow = window.open();
      if (pdfWindow) {
        pdfWindow.location.href = fileURL;
      } else {
        const link = document.createElement('a');
        link.href = fileURL;
        link.download = `complaint_draft_${Date.now()}.pdf`;
        link.click();
      }
    } catch (err) {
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

          {/* CARD 1: Complainant Particulars */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <User size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '೧. ಫಿರ್ಯಾದಿದಾರರ ವೈಯಕ್ತಿಕ ವಿವರಗಳು' : '1. Complainant Particulars'}
              </h3>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ಹೆಸರು' : 'COMPLAINANT NAME'} *
                </label>
                <input type="text" {...register('complainantName', { required: 'Name is required' })} placeholder={language === 'kn' ? 'ಹೆಸರನ್ನು ನಮೂದಿಸಿ' : 'Full Name of Complainant'} style={{ width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box' }} />
                {errors.complainantName && <span className="error-message">{errors.complainantName.message}</span>}
              </div>

              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'MOBILE NUMBER'} *
                </label>
                <input 
                  type="tel"
                  maxLength={10}
                  inputMode="numeric"
                  {...register('mobileNumber', { 
                    required: language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಅಗತ್ಯವಿದೆ' : 'Mobile number is required',
                    pattern: {
                      value: /^[0-9]{10}$/,
                      message: language === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯು ಕಟ್ಟುನಿಟ್ಟಾಗಿ 10 ಅಂಕಿಗಳನ್ನು ಹೊಂದಿರಬೇಕು' : 'Mobile number must contain exactly 10 numeric digits'
                    },
                    onChange: (e) => {
                      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
                    }
                  })} 
                  placeholder={language === 'kn' ? '10-ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : '10-digit mobile number'} 
                  style={{ width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box' }} 
                />
                {errors.mobileNumber && <span className="error-message">{errors.mobileNumber.message}</span>}
              </div>

              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ತಂದೆ / ಪತಿಯ ಹೆಸರು' : "FATHER'S / HUSBAND'S NAME"}
                </label>
                <input type="text" {...register('fatherOrHusbandName')} placeholder={language === 'kn' ? 'ತಂದೆ ಅಥವಾ ಪತಿಯ ಹೆಸರು' : "Father or Husband's Name"} style={{ width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ವಯಸ್ಸು' : 'AGE'}
                </label>
                <input type="number" {...register('age')} min="0" max="120" placeholder="e.g. 35" style={{ width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box' }} />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಲಿಂಗ' : 'GENDER'}
                </label>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect
                      value={value}
                      onChange={onChange}
                      options={[
                        { value: 'Male', label: language === 'kn' ? 'ಪುರುಷ (Male)' : 'Male' },
                        { value: 'Female', label: language === 'kn' ? 'ಮಹಿಳೆ (Female)' : 'Female' },
                        { value: 'Other', label: language === 'kn' ? 'ಇತರೆ (Other)' : 'Other' }
                      ]}
                      placeholder={language === 'kn' ? '-- ಲಿಂಗ ಆಯ್ಕೆಮಾಡಿ --' : '-- Select Gender --'}
                    />
                  )}
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಗುರುತಿನ ಚೀಟಿ ಸಂಖ್ಯೆ' : 'IDENTIFICATION / AADHAAR NO.'}
                </label>
                <input type="text" {...register('aadhaarNumber')} placeholder={language === 'kn' ? 'ಉದಾ: 1234 5678 9012' : 'e.g. 1234 5678 9012'} style={{ width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box' }} />
              </div>
            </div>

            <div className="form-group">
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                {language === 'kn' ? 'ನಿವಾಸದ ಪೂರ್ಣ ವಿಳಾಸ' : 'RESIDENTIAL ADDRESS'} *
              </label>
              <textarea rows={2} {...register('address', { required: 'Address is required' })} placeholder={language === 'kn' ? 'ಮನೆ ಸಂಖ್ಯೆ, ಬೀದಿ, ಗ್ರಾಮ/ನಗರ, ತಾಲೂಕು' : 'House No, Street, Village/Town, Taluk'} style={{ width: '100%', resize: 'vertical', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontFamily: 'inherit' }} />
              {errors.address && <span className="error-message">{errors.address.message}</span>}
              {/\d+[\u0c95-\u0cb9](?![\u0c82\u0c83\u0cbe-\u0ccd])/.test(watchAddress || '') && (
                <span style={{ color: 'var(--color-warning)', fontSize: '12px', fontWeight: '500', marginTop: '0.25rem', display: 'block' }}>
                  ⚠️ {language === 'kn' 
                    ? 'ಗಮನಿಸಿ: ಈ ಕ್ಷೇತ್ರದಲ್ಲಿ ಲಿಪ್ಯಂತರ ದೋಷವಿರಬಹುದು, ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.' 
                    : 'Please verify this field for transcription accuracy.'}
                </span>
              )}
            </div>
          </div>

          {/* CARD 2: Incident Details & Legal Narrative */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <FileText size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '೨. ಘಟನೆಯ ವಿವರಗಳು & ಕಾನೂನಾತ್ಮಕ ವಿವರಣೆ' : '2. Incident Particulars & Legal Narrative'}
              </h3>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಘಟನೆ ನಡೆದ ದಿನಾಂಕ' : 'INCIDENT DATE'} *
                </label>
                <input
                  type="date"
                  {...register('incidentDate', { required: 'Incident date is required' })}
                  style={{ width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box' }}
                  onClick={(e) => {
                    try {
                      e.target.showPicker();
                    } catch (err) {
                      console.warn("showPicker not supported", err);
                    }
                  }}
                />
                {errors.incidentDate && <span className="error-message">{errors.incidentDate.message}</span>}
              </div>

              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಘಟನೆ ನಡೆದ ಸಮಯ' : 'INCIDENT TIME'} *
                </label>
                <Controller
                  control={control}
                  name="incidentTime"
                  rules={{ required: 'Incident time is required' }}
                  render={({ field: { value, onChange } }) => (
                    <CustomTimePicker
                      value={value}
                      onChange={onChange}
                    />
                  )}
                />
                {errors.incidentTime && <span className="error-message">{errors.incidentTime.message}</span>}
              </div>

              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಘಟನೆಯ ಸ್ವರೂಪ' : 'NATURE OF INCIDENT'}
                </label>
                <Controller
                  control={control}
                  name="incidentNature"
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect
                      value={value}
                      onChange={onChange}
                      options={incidentNatures.map(n => ({
                        value: n.value,
                        label: language === 'kn' ? (n.labelKn || n.label) : n.label
                      }))}
                      placeholder="Select nature..."
                    />
                  )}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಘಟನೆ ನಡೆದ ಸ್ಥಳ' : 'INCIDENT LOCATION'} *
                </label>
                <input type="text" {...register('incidentLocation', { required: 'Incident location is required' })} placeholder={language === 'kn' ? 'ಘಟನೆ ನಡೆದ ಸ್ಥಳದ ಹೆಸರು' : 'Exact Location of Incident'} style={{ width: '100%', height: '44px', minHeight: '44px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.65rem 0.85rem', fontSize: '13.5px', boxSizing: 'border-box' }} />
                {errors.incidentLocation && <span className="error-message">{errors.incidentLocation.message}</span>}
              </div>

              <div className="form-group">
                <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                  {language === 'kn' ? 'ಠಾಣಾ ವ್ಯಾಪ್ತಿ ದೃಢೀಕರಣ' : 'JURISDICTION CONFIRMED'} *
                </label>
                <Controller
                  control={control}
                  name="jurisdictionConfirmed"
                  rules={{ required: language === 'kn' ? 'ಠಾಣಾ ವ್ಯಾಪ್ತಿ ದೃಢೀಕರಣ ಕಡ್ಡಾಯವಾಗಿದೆ' : 'Jurisdiction confirmation is required' }}
                  render={({ field: { value, onChange } }) => (
                    <CustomSelect
                      value={value}
                      onChange={onChange}
                      hasError={!!errors.jurisdictionConfirmed}
                      options={[
                        { value: 'yes', label: language === 'kn' ? 'ಹೌದು (ಈ ಠಾಣಾ ವ್ಯಾಪ್ತಿ)' : 'Yes (Inside Station Jurisdiction)' },
                        { value: 'no', label: language === 'kn' ? 'ಇಲ್ಲ (ಇತರ ಠಾಣಾ ವರ್ಗಾವಣೆ)' : 'No (Transfer to Other Station)' }
                      ]}
                      placeholder={language === 'kn' ? 'ವ್ಯಾಪ್ತಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ...' : 'Select jurisdiction...'}
                    />
                  )}
                />
                {errors.jurisdictionConfirmed && <span className="error-message">{errors.jurisdictionConfirmed.message}</span>}
              </div>
            </div>

            <div className="form-group">
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#1e293b', letterSpacing: '0.03em', textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                {language === 'kn' ? 'ಘಟನೆಯ ಪೂರ್ಣ ವಿವರಣೆ' : 'INCIDENT DESCRIPTION / NARRATIVE'} *
              </label>
              <textarea
                rows={10}
                {...register('incidentDescription', { required: 'Description is required' })}
                placeholder={language === 'kn' ? 'ಘಟನೆಯ ಸಂಪೂರ್ಣ ವಿವರವನ್ನು ಇಲ್ಲಿದಾಖಲಿಸಿ...' : 'Full chronological details of the complaint...'}
                style={{
                  width: '100%',
                  minHeight: '240px',
                  fontSize: '14.5px',
                  lineHeight: '1.8',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  resize: 'vertical',
                  fontFamily: 'inherit'
                }}
              />
              {errors.incidentDescription && <span className="error-message">{errors.incidentDescription.message}</span>}
            </div>
          </div>

          {/* CARD 3: Supporting Evidence & Attachments */}
          <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.5rem', boxShadow: 'var(--box-shadow-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <FileCheck size={18} style={{ color: 'var(--color-navy)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: 0 }}>
                {language === 'kn' ? '೩. ಪೂರಕ ಸಾಕ್ಷ್ಯಗಳು ಮತ್ತು ದಾಖಲೆಗಳು' : '3. Supporting Evidence & Attachments'}
              </h3>
            </div>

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
                style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <FileText size={14} style={{ color: '#0284c7' }} />
                <span>{language === 'kn' ? '+ ದಾಖಲೆ / PDF ಸೇರಿಸಿ' : '+ Add Document / PDF'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryUploadClick('images')}
                className="btn btn-outline"
                style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Camera size={14} style={{ color: '#16a34a' }} />
                <span>{language === 'kn' ? '+ ಫೋಟೋ ಸೇರಿಸಿ' : '+ Add Photo'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryUploadClick('videos')}
                className="btn btn-outline"
                style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Video size={14} style={{ color: '#dc2626' }} />
                <span>{language === 'kn' ? '+ CCTV ವೀಡಿಯೊ ಸೇರಿಸಿ' : '+ Add CCTV Video'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryUploadClick('audio')}
                className="btn btn-outline"
                style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Mic size={14} style={{ color: '#9333ea' }} />
                <span>{language === 'kn' ? '+ ಆಡಿಯೋ ಕ್ಲಿಪ್ ಸೇರಿಸಿ' : '+ Add Audio Clip'}</span>
              </button>
            </div>

            {uploadedFiles.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                {uploadedFiles.map((f, i) => {
                  const cat = f.category || 'documents';
                  let badgeBg = '#e0f2fe';
                  let badgeText = '#0369a1';
                  let IconComp = FileText;

                  if (cat === 'images') {
                    badgeBg = '#dcfce7';
                    badgeText = '#15803d';
                    IconComp = Camera;
                  } else if (cat === 'videos') {
                    badgeBg = '#fee2e2';
                    badgeText = '#b91c1c';
                    IconComp = Video;
                  } else if (cat === 'audio') {
                    badgeBg = '#f3e8ff';
                    badgeText = '#7e22ce';
                    IconComp = Mic;
                  }

                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justify: 'space-between',
                        backgroundColor: 'var(--color-off-white)',
                        border: '1px solid var(--color-border)',
                        padding: '0.55rem 0.85rem',
                        borderRadius: '8px',
                        fontSize: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ backgroundColor: badgeBg, color: badgeText, padding: '0.2rem 0.4rem', borderRadius: '4px', fontSize: '10px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          <IconComp size={12} />
                          {cat.toUpperCase()}
                        </span>
                        <span style={{ fontWeight: '600', color: 'var(--color-navy)' }}>{f.name}</span>
                        <span style={{ color: '#64748b', fontSize: '11px' }}>({(f.size / 1024).toFixed(1)} KB)</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveEvidenceFile(i)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#ef4444',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          fontSize: '11px',
                          fontWeight: '600'
                        }}
                      >
                        <Trash2 size={14} />
                        <span>{language === 'kn' ? 'ತೆಗೆದುಹಾಕಿ' : 'Remove'}</span>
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
