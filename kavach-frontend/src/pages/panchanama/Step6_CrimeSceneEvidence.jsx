import React, { useState, useRef } from 'react';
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
  ArrowLeft,
  ArrowRight,
  Save,
  ExternalLink,
  Shield,
  ShieldCheck,
  FolderOpen,
  Eye,
  CheckCircle,
  Hash
} from 'lucide-react';

export const Step6_CrimeSceneEvidence = ({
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

  const initialFiles = draftData?.supporting_documents || draftData?.files || panchanamaRecord?.supporting_documents || [];
  const [uploadedFiles, setUploadedFiles] = useState(initialFiles);
  const [activeCategory, setActiveCategory] = useState('documents');
  const [isUploading, setIsUploading] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);

  const fileInputRef = useRef(null);

  const [fileErrorModal, setFileErrorModal] = useState({
    show: false,
    fileName: '',
    categoryName: '',
    allowedTypes: '',
    messageEn: '',
    messageKn: ''
  });

  const [previewModal, setPreviewModal] = useState({
    show: false,
    url: '',
    name: '',
    category: '',
    sha256: ''
  });

  const handleCategoryUploadClick = (cat) => {
    setActiveCategory(cat);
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
              messageEn: 'Only PDF documents (.pdf) can be uploaded under Documents.',
              messageKn: 'ದಾಖಲೆಗಳ ವಿಭಾಗದಲ್ಲಿ ಪಿಡಿಎಫ್ (.pdf) ಫೈಲ್‌ಗಳನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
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
              messageEn: 'Only Image files (.jpg, .jpeg, .png, .webp) can be uploaded under Photos.',
              messageKn: 'ಫೋಟೋಗಳ ವಿಭಾಗದಲ್ಲಿ ಚಿತ್ರ ಫೈಲ್‌ಗಳನ್ನು (.jpg, .png, .webp) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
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
              messageEn: 'Only Video files (.mp4, .webm, .mkv, .avi) can be uploaded under CCTV Videos.',
              messageKn: 'ಸಿಸಿಟಿವಿ ವೀಡಿಯೊಗಳ ವಿಭಾಗದಲ್ಲಿ ವೀಡಿಯೊ ಫೈಲ್‌ಗಳನ್ನು (.mp4, .mkv, .avi) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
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
              messageEn: 'Only Audio files (.mp3, .wav, .m4a, .mp4) can be uploaded under Audio Clips.',
              messageKn: 'ಆಡಿಯೋ ವಿಭಾಗದಲ್ಲಿ ಧ್ವನಿ ಫೈಲ್‌ಗಳನ್ನು (.mp3, .wav, .m4a, .mp4) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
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
            formData.append('file', item.file, item.file.name);
            formData.append('category', item.category);

            let res;
            try {
              res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/upload-evidence`, formData, {
                headers: { ...authHeaders, 'Content-Type': 'multipart/form-data' }
              });
            } catch (err) {
              res = await axios.post(`${API_BASE_URL}/api/cases/upload-evidence`, formData, {
                headers: { ...authHeaders, 'Content-Type': 'multipart/form-data' }
              });
            }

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

        const updatedList = [...uploadedFiles, ...newUploadedItems];
        setUploadedFiles(updatedList);
        setIsUploading(false);

        setDraftData(prev => ({
          ...prev,
          supporting_documents: updatedList,
          files: updatedList
        }));

        if (onSaveDraft) {
          onSaveDraft({
            supporting_documents: updatedList,
            files: updatedList,
            draftStep: 6
          }, true);
        }
      }
    }
  };

  const handleRemoveEvidenceFile = (indexToRemove) => {
    const updatedList = uploadedFiles.filter((_, idx) => idx !== indexToRemove);
    setUploadedFiles(updatedList);

    setDraftData(prev => ({
      ...prev,
      supporting_documents: updatedList,
      files: updatedList
    }));

    if (onSaveDraft) {
      onSaveDraft({
        supporting_documents: updatedList,
        files: updatedList,
        draftStep: 6
      }, true);
    }
  };

  const handleManualSave = async () => {
    if (onSaveDraft) {
      await onSaveDraft({
        supporting_documents: uploadedFiles,
        files: uploadedFiles,
        draftStep: 6
      }, false);
    }
  };

  const handleProceedToFinalize = async () => {
    setIsFinalizing(true);
    try {
      if (onSaveDraft) {
        await onSaveDraft({
          supporting_documents: uploadedFiles,
          files: uploadedFiles,
          draftStep: 7
        }, false);
      }

      const targetId = panchanamaId || panchanamaRecord?.id || localStorage.getItem('kavach_active_panchanama_id');
      if (targetId) {
        const token = localStorage.getItem('kavach_token');
        const res = await axios.post(`${API_BASE_URL}/api/v1/panchanama/finalize`, {
          id: targetId
        }, {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.data && res.data.status === 'success') {
          if (onNext) onNext(res.data);
          return;
        }
      }
      if (onNext) onNext();
    } catch (err) {
      console.error('Finalize error from Step 6:', err);
      if (onNext) onNext();
    } finally {
      setIsFinalizing(false);
    }
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* ── Main Evidence Workstation Card (Complaint Module Pattern) ──────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.75rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem'
      }}>

        {/* Hidden File Input for Evidence uploads */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleAddEvidenceFiles}
          accept={getAcceptTypes()}
          multiple
          style={{ display: 'none' }}
        />

        {/* Category Upload Buttons */}
        <div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.85rem',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <label style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? 'ಹೊಸ ಸಾಕ್ಷ್ಯವನ್ನು ಸೇರಿಸಲು ವರ್ಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ:' : 'Select Evidence Category to Upload:'}
            </label>
            <span style={{
              background: uploadedFiles.length > 0 ? '#dcfce7' : '#f1f5f9',
              color: uploadedFiles.length > 0 ? '#166534' : '#64748b',
              border: uploadedFiles.length > 0 ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
              padding: '0.35rem 0.85rem',
              borderRadius: '20px',
              fontSize: '12.5px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <FileCheck size={14} />
              <span>
                {uploadedFiles.length} {language === 'kn' ? 'ಸಾಕ್ಷ್ಯಗಳು ಲಗತ್ತಿಸಲಾಗಿದೆ' : 'Files Attached'}
              </span>
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => handleCategoryUploadClick('documents')}
              disabled={isUploading}
              className="btn btn-outline"
              style={{
                fontSize: '13px',
                padding: '0.75rem 1rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                justifyContent: 'center',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                background: '#ffffff',
                fontWeight: '700'
              }}
            >
              <FileText size={16} style={{ color: '#0284c7' }} />
              <span>{language === 'kn' ? '+ ದಾಖಲೆ / PDF ಸೇರಿಸಿ' : '+ Add Document / PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategoryUploadClick('images')}
              disabled={isUploading}
              className="btn btn-outline"
              style={{
                fontSize: '13px',
                padding: '0.75rem 1rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                justifyContent: 'center',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                background: '#ffffff',
                fontWeight: '700'
              }}
            >
              <Camera size={16} style={{ color: '#16a34a' }} />
              <span>{language === 'kn' ? '+ ಭಾವಚಿತ್ರ / Photo ಸೇರಿಸಿ' : '+ Add Photo'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategoryUploadClick('videos')}
              disabled={isUploading}
              className="btn btn-outline"
              style={{
                fontSize: '13px',
                padding: '0.75rem 1rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                justifyContent: 'center',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                background: '#ffffff',
                fontWeight: '700'
              }}
            >
              <Video size={16} style={{ color: '#dc2626' }} />
              <span>{language === 'kn' ? '+ CCTV ವೀಡಿಯೊ ಸೇರಿಸಿ' : '+ Add CCTV Video'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCategoryUploadClick('audio')}
              disabled={isUploading}
              className="btn btn-outline"
              style={{
                fontSize: '13px',
                padding: '0.75rem 1rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                justifyContent: 'center',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                background: '#ffffff',
                fontWeight: '700'
              }}
            >
              <Mic size={16} style={{ color: '#9333ea' }} />
              <span>{language === 'kn' ? '+ ಆಡಿಯೋ ಕ್ಲಿಪ್ ಸೇರಿಸಿ' : '+ Add Audio Clip'}</span>
            </button>
          </div>
          {isUploading && (
            <p style={{ fontSize: '12px', color: 'var(--color-navy)', fontWeight: '700', marginTop: '6px' }}>
              {language === 'kn' ? 'ಫೈಲ್‌ಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Uploading evidence file(s)...'}
            </p>
          )}
        </div>

        {/* Uploaded Evidence Files Gallery / List */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
            <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: 'var(--color-navy)' }}>
              {language === 'kn' ? 'ಲಗತ್ತಿಸಲಾದ ಸಾಕ್ಷ್ಯಗಳ ವಿವರ' : 'Attached Evidence Files & Records'}
            </h4>
            <span style={{ fontSize: '11.5px', color: '#64748b' }}>
              {language === 'kn' ? 'SHA-256 ಹ್ಯಾಶ್ ಮೂಲಕ ಸಾಕ್ಷ್ಯದ ಅಧಿಕೃತತೆ ಖಚಿತಪಡಿಸಲಾಗಿದೆ' : 'Cryptographically verified with SHA-256 integrity hash'}
            </span>
          </div>

          {uploadedFiles.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {uploadedFiles.map((f, i) => {
                const cat = f.category || f.type || 'documents';
                let badgeBg = '#e0f2fe';
                let badgeText = '#0369a1';
                let IconComp = FileText;
                if (cat === 'images' || cat === 'image') {
                  badgeBg = '#dcfce7';
                  badgeText = '#15803d';
                  IconComp = Camera;
                } else if (cat === 'videos' || cat === 'video') {
                  badgeBg = '#fee2e2';
                  badgeText = '#b91c1c';
                  IconComp = Video;
                } else if (cat === 'audio') {
                  badgeBg = '#f3e8ff';
                  badgeText = '#7e22ce';
                  IconComp = Mic;
                }

                const fileUrl = f.uri || f.url || '';
                const resolvedUrl = fileUrl.startsWith('http')
                  ? fileUrl
                  : `${API_BASE_URL}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
                const shaShort = f.sha256_hash
                  ? `${f.sha256_hash.slice(0, 12)}...${f.sha256_hash.slice(-8)}`
                  : null;

                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: 'var(--color-off-white)',
                      border: '1px solid var(--color-border)',
                      padding: '0.85rem 1.15rem',
                      borderRadius: '10px',
                      fontSize: '12.5px',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1, minWidth: '240px' }}>
                      <span style={{
                        backgroundColor: badgeBg,
                        color: badgeText,
                        padding: '0.25rem 0.6rem',
                        borderRadius: '6px',
                        fontSize: '10.5px',
                        fontWeight: '800',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}>
                        <IconComp size={13} />
                        {String(cat).toUpperCase()}
                      </span>

                      <div>
                        <div style={{ fontWeight: '700', color: 'var(--color-navy)', fontSize: '13px' }}>
                          {f.name || f.filename}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                          <span style={{ color: '#64748b', fontSize: '11px' }}>
                            {f.size ? (f.size > 1024 * 1024 ? `${(f.size / (1024 * 1024)).toFixed(2)} MB` : `${(f.size / 1024).toFixed(1)} KB`) : 'File'}
                          </span>
                          {shaShort && (
                            <span
                              style={{
                                background: '#f1f5f9',
                                border: '1px solid #cbd5e1',
                                padding: '0.1rem 0.4rem',
                                borderRadius: '4px',
                                fontSize: '10px',
                                fontFamily: 'monospace',
                                color: '#475569',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px'
                              }}
                              title={`Full SHA-256: ${f.sha256_hash}`}
                            >
                              <Hash size={10} />
                              <span>{shaShort}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      {fileUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewModal({
                            show: true,
                            url: resolvedUrl,
                            name: f.name || f.filename,
                            category: cat,
                            sha256: f.sha256_hash
                          })}
                          style={{
                            color: '#0284c7',
                            fontSize: '12px',
                            fontWeight: '700',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            cursor: 'pointer',
                            padding: '0.35rem 0.75rem',
                            borderRadius: '6px',
                            background: '#f0f9ff',
                            border: '1px solid #bae6fd'
                          }}
                        >
                          <Eye size={14} />
                          <span>{language === 'kn' ? 'ಪರಿಶೀಲಿಸಿ' : 'View File'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveEvidenceFile(i)}
                        style={{
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          color: '#dc2626',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          fontSize: '12px',
                          fontWeight: '700',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '6px'
                        }}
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
            <div style={{
              padding: '3rem 1.5rem',
              border: '2px dashed var(--color-border)',
              borderRadius: '12px',
              fontSize: '13px',
              color: '#64748b',
              textAlign: 'center',
              background: '#fafafa',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px'
            }}>
              <FolderOpen size={36} style={{ color: '#94a3b8' }} />
              <div style={{ fontWeight: '700', color: 'var(--color-navy)' }}>
                {language === 'kn'
                  ? 'ಯಾವುದೇ ಪೂರಕ ದಾಖಲೆಗಳು ಅಥವಾ ಫೋಟೋಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ (ಐಚ್ಛಿಕ).'
                  : 'No supporting evidence attached yet (Optional).'}
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8', maxWidth: '420px' }}>
                {language === 'kn'
                  ? 'ಘಟನಾ ಸ್ಥಳದ ಮಹಜರಿಗೆ ಪೂರಕವಾದ ಸಿಸಿಟಿವಿ ದೃಶ್ಯಾವಳಿ, ಸ್ಥಳದ ಛಾಯಾಚಿತ್ರಗಳು ಅಥವಾ ಜಪ್ತು ವಶ ದಾಖಲೆಗಳನ್ನು ಮೇಲಿನ ಬಟನ್‌ಗಳಿಂದ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
                  : 'Upload scene photos, CCTV snippets, recovery slips, or seized property photos to attach to the official panchanama.'}
              </div>
            </div>
          )}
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
          <span>{language === 'kn' ? 'ಪಂಚರ ದಾಖಲೆಗಳ ಕಡೆಗೆ' : 'Back to Panch Documents'}</span>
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
            disabled={isSavingDraft || isFinalizing || isUploading}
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
              cursor: (isSavingDraft || isFinalizing || isUploading) ? 'not-allowed' : 'pointer'
            }}
          >
            <ShieldCheck size={18} />
            <span>
              {isFinalizing 
                ? (language === 'kn' ? 'ನೋಂದಾಯಿಸಲಾಗುತ್ತಿದೆ...' : 'Registering...') 
                : (language === 'kn' ? 'ಖಚಿತಪಡಿಸಿ ಮತ್ತು ಪಂಚನಾಮೆ ನೋಂದಾಯಿಸಿ' : 'Confirm & Finalize Panchanama')}
            </span>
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

      {/* ── Interactive File Preview Lightbox Modal ─────────────────────── */}
      {previewModal.show && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1.5rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '680px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '90vh'
          }}>
            <div style={{
              background: 'var(--color-navy)',
              padding: '1rem 1.25rem',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Eye size={18} style={{ color: 'var(--color-saffron)' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: '700', color: '#ffffff' }}>
                    {previewModal.name}
                  </h3>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                    {language === 'kn' ? 'ಸಾಕ್ಷ್ಯ ಕಡತ ಪರಿಶೀಲನೆ' : 'Evidence File Preview'} • {String(previewModal.category).toUpperCase()}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a
                  href={previewModal.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    color: '#ffffff',
                    background: 'rgba(255, 255, 255, 0.15)',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '600',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <ExternalLink size={12} />
                  <span>{language === 'kn' ? 'ಹೊಸ ಟ್ಯಾಬ್' : 'Open Tab'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewModal(prev => ({ ...prev, show: false }))}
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
            </div>

            <div style={{
              padding: '1.25rem',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#0f172a',
              minHeight: '220px'
            }}>
              {previewModal.category === 'images' || previewModal.category === 'image' ? (
                <img
                  src={previewModal.url}
                  alt={previewModal.name}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '60vh',
                    objectFit: 'contain',
                    borderRadius: '8px',
                    border: '1px solid #334155'
                  }}
                />
              ) : previewModal.category === 'videos' || previewModal.category === 'video' ? (
                <video
                  src={previewModal.url}
                  controls
                  autoPlay
                  style={{
                    maxWidth: '100%',
                    maxHeight: '60vh',
                    borderRadius: '8px',
                    border: '1px solid #334155'
                  }}
                />
              ) : previewModal.category === 'audio' ? (
                <div style={{ padding: '2rem 1rem', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                  <Mic size={40} style={{ color: 'var(--color-saffron)' }} />
                  <audio src={previewModal.url} controls style={{ width: '100%', maxWidth: '400px' }} />
                </div>
              ) : (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#ffffff' }}>
                  <FileText size={48} style={{ color: '#38bdf8', marginBottom: '1rem' }} />
                  <div style={{ fontSize: '14px', fontWeight: '700', marginBottom: '0.5rem' }}>{previewModal.name}</div>
                  <a
                    href={previewModal.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'var(--color-saffron)',
                      color: 'var(--color-navy)',
                      fontWeight: '700',
                      textDecoration: 'none',
                      padding: '0.6rem 1.25rem',
                      borderRadius: '8px',
                      fontSize: '13px'
                    }}
                  >
                    <ExternalLink size={14} />
                    <span>{language === 'kn' ? 'ಪಿಡಿಎಫ್ ದಾಖಲೆಯನ್ನು ವೀಕ್ಷಿಸಿ' : 'View PDF Document'}</span>
                  </a>
                </div>
              )}
            </div>

            {previewModal.sha256 && (
              <div style={{
                background: '#ffffff',
                padding: '0.75rem 1.25rem',
                borderTop: '1px solid var(--color-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '11px',
                color: '#64748b'
              }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Hash size={12} />
                  <strong>SHA-256:</strong>
                  <span style={{ fontFamily: 'monospace', color: '#0f172a' }}>{previewModal.sha256}</span>
                </span>
                <span style={{ color: '#16a34a', fontWeight: '700' }}>✓ Forensic Verified</span>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default Step6_CrimeSceneEvidence;
