import React, { useState, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveDistrictKn } from '../../utils/metaService';
import { resolveAuthenticatedMediaUrl } from '../../utils/audioUtils';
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
  Shield,
  ShieldCheck,
  Eye,
  CheckCircle,
  ExternalLink
} from 'lucide-react';

export const Step5_InquestEvidencePreview = ({
  inquestId,
  inquestRecord,
  draftData,
  setDraftData,
  onBack,
  onNext,
  onSaveDraft,
  isSavingDraft
}) => {
  const { language } = useLanguage();
  const { user } = useAuth();

  const rawDistrict = draftData?.district || inquestRecord?.district || user?.districtKn || user?.district || '';
  const districtKn = resolveDistrictKn(rawDistrict) || rawDistrict;
  const districtEn = user?.district || (rawDistrict && !rawDistrict.match(/[\u0C80-\u0CFF]/) ? rawDistrict : '');
  const displayTitleKn = districtKn ? `${districtKn} ಜಿಲ್ಲಾ ಪೊಲೀಸ್` : 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್';
  const displayTitleEn = districtEn ? `${districtEn.toUpperCase()} DISTRICT POLICE` : 'KARNATAKA STATE POLICE';

  const initialFiles =
    draftData?.supporting_documents ||
    draftData?.files ||
    inquestRecord?.supporting_documents ||
    [];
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

  const [deleteModal, setDeleteModal] = useState({
    show: false,
    index: null,
    fileName: ''
  });

  const handleCategoryUploadClick = cat => {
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

  const handleAddEvidenceFiles = async e => {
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
              categoryName: 'Documents / PM Reports (PDF)',
              allowedTypes: 'PDF (.pdf)',
              messageEn: 'Only PDF documents (.pdf) such as PM Report or Doctor Requisition can be uploaded under Documents.',
              messageKn: 'ದಾಖಲೆಗಳ ವಿಭಾಗದಲ್ಲಿ ಮರಣೋತ್ತರ ವರದಿ (PM Report) ಸೇರಿದಂತೆ ಪಿಡಿಎಫ್ (.pdf) ಫೈಲ್‌ಗಳನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
            });
            continue;
          }
        } else if (activeCategory === 'images') {
          if (!imgExts.includes(ext)) {
            setFileErrorModal({
              show: true,
              fileName: f.name,
              categoryName: 'Photos / Mortuary Images',
              allowedTypes: 'JPG, PNG, WEBP',
              messageEn: 'Only Image files (.jpg, .jpeg, .png, .webp) can be uploaded under Photos.',
              messageKn: 'ಫೋಟೋಗಳ ವಿಭಾಗದಲ್ಲಿ ಶವದ ಭಾವಚಿತ್ರಗಳು (.jpg, .png, .webp) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
            });
            continue;
          }
        } else if (activeCategory === 'videos') {
          if (!vidExts.includes(ext)) {
            setFileErrorModal({
              show: true,
              fileName: f.name,
              categoryName: 'CCTV / Scene Video',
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
              categoryName: 'Audio Clip / Witness Recording',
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
            formData.append('file', item.file);
            formData.append('category', item.category);
            formData.append('label', item.file.name);

            const res = await axios.post(`${API_BASE_URL}/api/v1/inquest/upload-evidence`, formData, {
              headers: {
                ...authHeaders,
                'Content-Type': 'multipart/form-data'
              }
            });

            if (res.data && res.data.file) {
              const fileObj = res.data.file;
              newUploadedItems.push({
                name: fileObj.name || item.file.name,
                stored_name: fileObj.stored_name,
                path: fileObj.path,
                local_path: fileObj.local_path,
                size: fileObj.size_bytes || item.file.size,
                category: fileObj.category || item.category,
                label: fileObj.label || item.file.name,
                sha256_hash: fileObj.hash_sha256 || fileObj.sha256 || '',
                uploaded_at: fileObj.uploaded_at || new Date().toISOString()
              });
            } else {
              newUploadedItems.push({
                name: item.file.name,
                size: item.file.size,
                category: item.category,
                sha256_hash: '',
                uploaded_at: new Date().toISOString()
              });
            }
          } catch (err) {
            console.error('Evidence upload error:', err);
            newUploadedItems.push({
              name: item.file.name,
              size: item.file.size,
              category: item.category,
              sha256_hash: '',
              uploaded_at: new Date().toISOString()
            });
          }
        }

        setIsUploading(false);
        const updatedList = [...uploadedFiles, ...newUploadedItems];
        setUploadedFiles(updatedList);

        setDraftData(prev => ({
          ...prev,
          supporting_documents: updatedList,
          files: updatedList
        }));

        if (onSaveDraft) {
          onSaveDraft(
            {
              supporting_documents: updatedList,
              files: updatedList,
              draftStep: 5
            },
            true
          );
        }
      }
    }
  };

  const handleConfirmDelete = () => {
    if (deleteModal.index === null) return;
    const updatedList = uploadedFiles.filter((_, idx) => idx !== deleteModal.index);
    setUploadedFiles(updatedList);

    setDraftData(prev => ({
      ...prev,
      supporting_documents: updatedList,
      files: updatedList
    }));

    if (onSaveDraft) {
      onSaveDraft(
        {
          supporting_documents: updatedList,
          files: updatedList,
          draftStep: 5
        },
        true
      );
    }
    setDeleteModal({ show: false, index: null, fileName: '' });
  };

  const handleManualSave = async () => {
    if (onSaveDraft) {
      await onSaveDraft(
        {
          supporting_documents: uploadedFiles,
          files: uploadedFiles,
          draftStep: 5
        },
        false
      );
    }
  };

  const handleProceedToFinalize = async () => {
    setIsFinalizing(true);
    try {
      if (onSaveDraft) {
        await onSaveDraft(
          {
            supporting_documents: uploadedFiles,
            files: uploadedFiles,
            draftStep: 6
          },
          false
        );
      }

      const targetId =
        inquestId ||
        inquestRecord?.id ||
        localStorage.getItem('kavach_active_inquest_id');
      if (targetId) {
        const token = localStorage.getItem('kavach_token');
        const res = await axios.post(
          `${API_BASE_URL}/api/v1/inquest/finalize`,
          { id: targetId },
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        );
        if (res.data && res.data.status === 'success') {
          localStorage.removeItem('kavach_active_inquest_id');
          if (onNext) onNext(res.data);
          return;
        }
      }
      if (onNext) onNext();
    } catch (err) {
      console.error('Finalize error from Step 5:', err);
      if (onNext) onNext();
    } finally {
      setIsFinalizing(false);
    }
  };

  const openPreview = file => {
    const rawPath = file.path || file.file_url || file.url || file.uri || '';
    const resolvedUrl = resolveAuthenticatedMediaUrl(rawPath);

    setPreviewModal({
      show: true,
      url: resolvedUrl,
      name: file.name || file.label || 'Evidence File',
      category: file.category || 'documents',
      sha256: file.sha256_hash || file.sha256 || ''
    });
  };

  // Extract Form 145 Q&A & Metadata for Paper Preview
  const fData = draftData?.form_145_data || inquestRecord?.form_145_data || {};
  const panchas = draftData?.panchas || inquestRecord?.panchas || [];
  const p1 = panchas[0] || {};
  const p2 = panchas[1] || {};

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <style>{`
        .letter-grid-container {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 1.5rem;
          align-items: start;
        }

        .section-editor-panel {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          max-height: 82vh;
          overflow-y: auto;
          padding-right: 6px;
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
          max-height: 82vh !important;
          overflow-y: auto !important;
          width: 100% !important;
        }

        .paper-document {
          background-color: #ffffff !important;
          color: #000000 !important;
          padding: 3rem 2.5rem !important;
          width: 100% !important;
          max-width: 210mm !important;
          min-height: 297mm !important;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35) !important;
          font-family: 'Noto Sans Kannada', 'Noto Serif Kannada', 'Times New Roman', Times, serif !important;
          font-size: 14px !important;
          line-height: 1.8 !important;
          text-align: left !important;
          box-sizing: border-box !important;
          border-radius: 4px;
        }

        .preview-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #000000;
          font-size: 12px;
          margin-top: 6px;
        }

        .preview-table th, .preview-table td {
          border: 1px solid #000000;
          padding: 6px 10px;
          line-height: 1.5;
        }

        .preview-table th {
          background-color: #f1f5f9;
          font-weight: 800;
        }

        @media (max-width: 1024px) {
          .letter-grid-container {
            grid-template-columns: 1fr;
          }
          .section-editor-panel {
            max-height: none;
          }
          .draft-preview-panel {
            max-height: none !important;
            padding: 0.75rem !important;
          }
          .paper-document {
            padding: 1.5rem 1rem !important;
            font-size: 12px !important;
          }
        }

        @media print {
          body * {
            visibility: hidden;
          }
          .draft-preview-panel,
          .paper-document,
          .paper-document * {
            visibility: visible;
          }
          .draft-preview-panel {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            background: #ffffff !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .paper-document {
            box-shadow: none !important;
            border: none !important;
            padding: 10mm 15mm !important;
            width: 100% !important;
            max-width: 100% !important;
          }
          .no-print,
          .section-editor-panel,
          .action-bar,
          nav,
          header,
          .top-navbar,
          .panchanama-compliance-ribbon {
            display: none !important;
          }
        }
      `}</style>

      {/* ── Top Official Notice Banner ─────────────────────────────────────── */}
      <div
        className="no-print"
        style={{
          background: 'linear-gradient(135deg, #fffdfa 0%, #fffbeb 100%)',
          border: '1px solid #fef3c7',
          borderLeft: '4px solid var(--color-saffron)',
          borderRadius: '10px',
          padding: '12px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: '0 2px 6px rgba(180, 83, 9, 0.05)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Shield size={20} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
              {language === 'kn'
                ? 'ಹಂತ 5: ಶವಪರೀಕ್ಷಾ ಸಾಕ್ಷ್ಯ ನಿರ್ವಹಣೆ ಹಾಗೂ ಲೈವ್ ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿ (ನಮೂನೆ 145) ಮುನ್ನೋಟ'
                : 'Step 5: Scene & Mortuary Evidence Manager and Live Inquest Report (Form 145) Workstation'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
              {language === 'kn'
                ? 'ಎಡಭಾಗದಲ್ಲಿ ಸಾಕ್ಷ್ಯ ಕಡತಗಳನ್ನು ಲಗತ್ತಿಸಿ; ಬಲಭಾಗದಲ್ಲಿ ಅಧಿಕೃತ ನಮೂನೆ 145 ಎ4 ದಸ್ತಾವೇಜನ್ನು ಲೈವ್ ಆಗಿ ಪರಿಶೀಲಿಸಿ.'
                : 'Attach evidence files on the left; review live authentic Form 145 A4 document on the right.'}
            </div>
          </div>
        </div>

      </div>

      {/* ── Main Split Screen Workstation ──────────────────────────────────── */}
      <div className="letter-grid-container">
        {/* ══════════════════════════════════════════════════════════════════════
            LEFT PANEL: 4-CATEGORY FORENSIC EVIDENCE MANAGER (MATCHES PANCHANAMA)
            ══════════════════════════════════════════════════════════════════════ */}
        <div className="section-editor-panel">
          <div
            style={{
              background: '#ffffff',
              border: '1px solid var(--color-border)',
              borderRadius: '12px',
              padding: '1.5rem',
              boxShadow: 'var(--box-shadow-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem'
            }}
          >
            {/* Hidden File Input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAddEvidenceFiles}
              accept={getAcceptTypes()}
              multiple
              style={{ display: 'none' }}
            />

            {/* Category Buttons Header */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.85rem',
                  flexWrap: 'wrap',
                  gap: '0.75rem'
                }}
              >
                <label style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                  {language === 'kn' ? 'ಸಾಕ್ಷ್ಯ ವರ್ಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ:' : 'Select Evidence Category to Upload:'}
                </label>
                <span
                  style={{
                    background: uploadedFiles.length > 0 ? '#dcfce7' : '#f1f5f9',
                    color: uploadedFiles.length > 0 ? '#166534' : '#64748b',
                    border: uploadedFiles.length > 0 ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
                    padding: '0.35rem 0.85rem',
                    borderRadius: '20px',
                    fontSize: '12px',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <FileCheck size={14} />
                  <span>
                    {uploadedFiles.length} {language === 'kn' ? 'ಸಾಕ್ಷ್ಯಗಳು ಲಗತ್ತಿಸಲಾಗಿದೆ' : 'Files Attached'}
                  </span>
                </span>
              </div>

              {/* 4 Category Buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => handleCategoryUploadClick('documents')}
                  disabled={isUploading}
                  className="btn btn-outline"
                  style={{
                    fontSize: '12.5px',
                    padding: '0.65rem 0.85rem',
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
                  <span>{language === 'kn' ? '+ PM ವರದಿ / PDF' : '+ PM Report / PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCategoryUploadClick('images')}
                  disabled={isUploading}
                  className="btn btn-outline"
                  style={{
                    fontSize: '12.5px',
                    padding: '0.65rem 0.85rem',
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
                  <span>{language === 'kn' ? '+ ಶವದ ಫೋಟೋ' : '+ Mortuary Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCategoryUploadClick('videos')}
                  disabled={isUploading}
                  className="btn btn-outline"
                  style={{
                    fontSize: '12.5px',
                    padding: '0.65rem 0.85rem',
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
                  <span>{language === 'kn' ? '+ CCTV ವೀಡಿಯೊ' : '+ CCTV Video'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCategoryUploadClick('audio')}
                  disabled={isUploading}
                  className="btn btn-outline"
                  style={{
                    fontSize: '12.5px',
                    padding: '0.65rem 0.85rem',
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
                  <span>{language === 'kn' ? '+ ಆಡಿಯೋ ಸಾಕ್ಷ್ಯ' : '+ Audio Recording'}</span>
                </button>
              </div>

              {isUploading && (
                <p style={{ fontSize: '12px', color: 'var(--color-navy)', fontWeight: '700', marginTop: '8px' }}>
                  {language === 'kn' ? 'ಫೈಲ್‌ಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Uploading evidence file(s)...'}
                </p>
              )}
            </div>

            {/* Attached Evidence Files List */}
            <div>
              <h4 style={{ fontSize: '13px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '0.75rem' }}>
                {language === 'kn' ? 'ಲಗತ್ತಿಸಲಾದ ಸಾಕ್ಷ್ಯಗಳ ಪಟ್ಟಿ & ಡಿಜಿಟಲ್ ಹ್ಯಾಶ್:' : 'Attached Evidence Files & Digital SHA-256 Hashes:'}
              </h4>

              {uploadedFiles.length === 0 ? (
                <div
                  style={{
                    padding: '1.5rem',
                    background: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px dashed #cbd5e1',
                    textAlign: 'center',
                    color: '#64748b',
                    fontSize: '12.5px'
                  }}
                >
                  {language === 'kn'
                    ? 'ಯಾವುದೇ ಸಾಕ್ಷ್ಯ ಕಡತಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ. ಮೇಲಿನ ಬಟನ್‌ಗಳನ್ನು ಬಳಸಿ ಶವಪರೀಕ್ಷಾ ವರದಿ, ಭಾವಚಿತ್ರ ಅಥವಾ ವೀಡಿಯೊ ಸೇರಿಸಿ.'
                    : 'No evidence files attached. Use the category buttons above to add PM reports, photos, or recordings.'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {uploadedFiles.map((file, idx) => {
                    const cat = file.category || 'documents';
                    let catBadge = { bg: '#e0f2fe', color: '#0369a1', icon: FileText, label: 'DOC/PM' };
                    if (cat === 'images') catBadge = { bg: '#dcfce7', color: '#15803d', icon: Camera, label: 'PHOTO' };
                    if (cat === 'videos') catBadge = { bg: '#fee2e2', color: '#b91c1c', icon: Video, label: 'CCTV' };
                    if (cat === 'audio') catBadge = { bg: '#f3e8ff', color: '#7e22ce', icon: Mic, label: 'AUDIO' };

                    const IconComp = catBadge.icon;
                    const sha = file.sha256_hash || file.sha256 || '';

                    return (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          background: '#f8fafc',
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                          gap: '8px',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              background: catBadge.bg,
                              color: catBadge.color,
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '10px',
                              fontWeight: '800',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              flexShrink: 0
                            }}
                          >
                            <IconComp size={11} />
                            <span>{catBadge.label}</span>
                          </span>

                          <span
                            style={{
                              fontWeight: '700',
                              color: 'var(--color-navy)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                            title={file.name || file.label}
                          >
                            {file.name || file.label || 'Evidence Item'}
                          </span>

                          {file.size && (
                            <span style={{ color: '#64748b', fontSize: '10.5px', flexShrink: 0 }}>
                              ({(file.size / 1024).toFixed(1)} KB)
                            </span>
                          )}

                          {sha && (
                            <span
                              style={{
                                fontSize: '10px',
                                fontFamily: 'monospace',
                                background: '#ffffff',
                                border: '1px solid #cbd5e1',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                color: '#475569',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                flexShrink: 0
                              }}
                              title={`Full SHA-256: ${sha}`}
                            >
                              <ShieldCheck size={10} style={{ color: '#16a34a' }} />
                              <span>{sha.slice(0, 8)}...{sha.slice(-6)}</span>
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          {(file.path || file.file_url) && (
                            <button
                              type="button"
                              onClick={() => openPreview(file)}
                              className="btn btn-outline"
                              style={{
                                padding: '3px 8px',
                                minHeight: '26px',
                                fontSize: '11px',
                                background: '#ffffff',
                                border: '1px solid #cbd5e1',
                                color: 'var(--color-navy)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <Eye size={12} />
                              <span>{language === 'kn' ? 'ನೋಡಿ' : 'View'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeleteModal({ show: true, index: idx, fileName: file.name || file.label || 'File' })}
                            style={{
                              background: '#fee2e2',
                              border: '1px solid #fca5a5',
                              color: '#dc2626',
                              borderRadius: '4px',
                              padding: '4px 6px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            title="Delete evidence"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            RIGHT PANEL: AUTHENTIC LIVE A4 INQUEST REPORT PREVIEW
            ══════════════════════════════════════════════════════════════════════ */}
        <div className="draft-preview-panel">
          <div className="paper-document">
            {/* 1. Official Government Header (Dynamic District Police) */}
            <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '16px', fontWeight: '800', letterSpacing: '0.02em', marginBottom: '3px', color: '#000000' }}>
                {displayTitleKn}
              </div>
              <div style={{ fontSize: '12px', fontWeight: '800', letterSpacing: '0.04em', marginBottom: '4px', color: '#000000' }}>
                {displayTitleEn}
              </div>
              <div style={{ fontSize: '15px', fontWeight: '800', textDecoration: 'underline', marginBottom: '3px', color: '#000000' }}>
                ನಮೂನೆ 145 — ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ
              </div>
              <div style={{ fontSize: '11.5px', fontWeight: '800', letterSpacing: '0.03em', marginBottom: '3px', color: '#000000' }}>
                FORM 145 — DEAD BODY INQUEST REPORT
              </div>
              <div style={{ fontSize: '11px', fontWeight: '600', color: '#334155' }}>
                (ಬಿಎನ್‌ಎಸ್ ಕಲಂ 194 / BNS Section 194)
              </div>
            </div>

            {/* 2. Docket Metadata Table (Exact 2-column grid matching PDF) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px 24px',
                borderTop: '1.2px solid #000000',
                borderBottom: '1.2px solid #000000',
                padding: '10px 0',
                marginBottom: '1rem',
                fontSize: '13px',
                color: '#000000'
              }}
            >
              <div>
                <strong>ಗುನ್ನಾ ನಂ / ವರ್ಷ:</strong> {draftData?.crime_number || inquestRecord?.crime_number || '—'} / {draftData?.crime_year || inquestRecord?.crime_year || new Date().getFullYear()}
              </div>
              <div>
                <strong>ಯು.ಡಿ.ಆರ್ ನಂ:</strong> {draftData?.udr_number || inquestRecord?.udr_number || '—'}
              </div>
              <div>
                <strong>ಪೊಲೀಸ್ ಠಾಣೆ:</strong> {draftData?.police_station_name || inquestRecord?.police_station_name || '—'}
              </div>
              <div>
                <strong>ಉಪವಿಭಾಗ:</strong> {draftData?.sub_division || inquestRecord?.sub_division || '—'}
              </div>
              <div>
                <strong>ಜಿಲ್ಲೆ:</strong> {draftData?.district || inquestRecord?.district || resolveDistrictKn(user?.districtKn || user?.district) || '—'}
              </div>
              <div>
                <strong>ಪರಿಶೀಲನಾ ದಿನಾಂಕ:</strong> {draftData?.inspection_date || inquestRecord?.inspection_date || '—'}
              </div>
              <div>
                <strong>ಪರಿಶೀಲನಾ ಸಮಯ:</strong> {draftData?.start_time && draftData?.end_time ? `${draftData.start_time} - ${draftData.end_time}` : (draftData?.start_time || draftData?.end_time || '—')}
              </div>
              <div>
                <strong>ಕಾನೂನು ಕಲಂ:</strong> {draftData?.sections_of_law || inquestRecord?.sections_of_law || 'Section 194 BNSS'}
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <strong>ತನಿಖಾಧಿಕಾರಿ (I.O.):</strong> {draftData?.io_name || inquestRecord?.io_name || '—'}{draftData?.io_designation || inquestRecord?.io_designation ? `, ${draftData?.io_designation || inquestRecord?.io_designation}` : ''}{draftData?.police_station_name || inquestRecord?.police_station_name ? ` (${draftData?.police_station_name || inquestRecord?.police_station_name})` : ''}
              </div>
            </div>

            {/* Preamble Intimation */}
            <div style={{ marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid #000000', fontSize: '13px', lineHeight: '1.7', color: '#000000' }}>
              ಬಿ ಎನ್ ಎಸ್ ಎಸ್ 194 ನೇಯ ಪ್ರಕರಣದ ಮೇರೆಗೆ ದಿನಾಂಕ: {draftData?.inspection_date || inquestRecord?.inspection_date || '—'} ರಂದು {draftData?.deceased_name ? draftData.deceased_name + ' ರವರ' : 'ಮೃತರ'} ಮೃತ ದೇಹದ ಬಗ್ಗೆ ನಡೆಸಲಾದ ಶವ ಪರಿಶೀಲನಾ ಹಾಗೂ ಇನ್‌ಕ್ವೆಸ್ಟ್ ತನಿಖಾ ವರದಿ.
            </div>

            {/* 3. All 28 Statutory Questions (Consecutive flow matching INQUEST PANCANAMA.docx & PDF) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', color: '#000000' }}>

              {/* Q1 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 1) ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು, ಜಾತಿ, ವೃತ್ತಿ, ಮತ್ತು ವಾಸ ಸ್ಥಳ:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 1) </strong>
                  {fData.q1 ? fData.q1 : (
                    panchas.length > 0 ? (
                      panchas.map((pc, idx) => (
                        <div key={idx} style={{ marginBottom: '2px', display: 'inline' }}>
                          {idx + 1}) {pc.full_name || `ಪಂಚ ${idx + 1}`}
                          {pc.father_name ? ` ತಂದೆ: ${pc.father_name}` : ''}
                          {pc.age ? `, ವಯಸ್ಸು: ${pc.age} ವರ್ಷ` : ''}
                          {pc.caste ? `, ಜಾತಿ: ${pc.caste}` : ''}
                          {pc.occupation ? `, ವೃತ್ತಿ: ${pc.occupation}` : ''}
                          {pc.address ? `, ವಾಸಸ್ಥಳ: ${pc.address}` : ''}
                          {pc.mobile_number ? `, ಮೊಬೈಲ್: ${pc.mobile_number}` : ''}.{' '}
                        </div>
                      ))
                    ) : 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'
                  )}
                </div>
              </div>

              {/* Q2 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 2) ಮೃತನ/ಳ ಹೆಸರು, ಪುರುಷ/ಸ್ತ್ರೀ, ವಯಸ್ಸು, ಜಾತಿ, ವ್ಯಕ್ತಿಯ ತಂದೆಯ/ಗಂಡನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 2) </strong>
                  {fData.q2 || (draftData?.deceased_name ? (
                    `ಹೆಸರು: ${draftData.deceased_name}, ಲಿಂಗ: ${draftData.deceased_gender || '—'}, ವಯಸ್ಸು: ${draftData.deceased_age || '—'} ವರ್ಷ, ಜಾತಿ: ${draftData.deceased_caste || '—'}, ತಂದೆ/ಗಂಡ: ${draftData.deceased_father_husband || '—'}, ಕಸುಬು: ${draftData.deceased_occupation || '—'}, ವಾಸಸ್ಥಳ: ${draftData.deceased_address || '—'}.`
                  ) : 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')}
                </div>
              </div>

              {/* Q3 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 3) ಹೆಣವನ್ನು ಮೊದಲು ಕಂಡವರು ಯಾರು, ಯಾವಾಗ ಮತ್ತು ಎಲ್ಲಿ?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 3) </strong>{fData.q3 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q4 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 4) ಜೀವಂತ ಇದ್ದಾಗ ಅಂತಿಮವಾಗಿ ಕಂಡವರು ಯಾರು, ಎಲ್ಲಿ, ಮತ್ತು ಯಾವಾಗ ಮತ್ತು ಯಾರ ಜೊತೆಯಲ್ಲಿ?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 4) </strong>{fData.q4 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q5 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 5) ಎತ್ತರ, ಬಣ್ಣ, ಮತ್ತು ಚಹರೆ ಗುರುತುಗಳು:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 5) </strong>{fData.q5 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q6 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 6) ವಿವಾಹಿತರೆ ಅಥವಾ ಅವಿವಾಹಿತರೆ? ಹೆಂಗಸಾಗಿದ್ದರೆ ಅವಳೊಬ್ಬಳೆ ಹೆಂಡತಿಯೇ?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 6) </strong>{fData.q6 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q7 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 7) ಶವವು ಯಾವ ಸ್ಥಿತಿಯಲ್ಲಿದೆ? ದೇಹದ ಮೇಲೆ ಗಾಯಗಳೇನಾದರೂ ಇವೆಯೇ? ಅದರ ವಿವರ ಮತ್ತು ಹೆಣದ ಮೈಮೇಲೆ ಸಿಕ್ಕ ವಸ್ತುಗಳ ಪಟ್ಟಿ:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 7) </strong>{fData.q7 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q8 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 8) ಹೆಣ ದೊರೆತ ಖಚಿತ ಸ್ಥಳ, ನೀರಿನಲ್ಲಾಗಿದ್ದರೆ ನೀರಿನ ಆಳ ಎಷ್ಟು? ಬಾವಿಯಾಗಿದ್ದ ಪಕ್ಷದಲ್ಲಿ:
                </div>
                <div style={{ paddingLeft: '16px', fontSize: '12.5px', marginBottom: '4px', color: '#334155' }}>
                  <div>ಅ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ಬಾವಿಯೇ ಅಥವಾ ಖಾಸಗಿ ಸ್ವತ್ತೇ, ಖಾಸಗಿ ಆಗಿದ್ದರೆ ಯಾರಿಗೆ ಸೇರಿದ್ದು?</div>
                  <div>ಬ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ರಸ್ತೆಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ? ಅಥವಾ ಕಾಲುದಾರಿಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ?</div>
                  <div>ಕ) ಬಾವಿಗೆ ಕೈಪಿಡಿ ಗೋಡೆ ಅಥವಾ ಗಾಡಿ ಇದೆಯೇ?</div>
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 8) </strong>
                  {fData.q8 || ((fData.q8a || fData.q8b || fData.q8c) ? [
                    fData.q8a && !fData.q8a.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ') ? `ಅ) ${fData.q8a}` : '',
                    fData.q8b && !fData.q8b.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ') ? `ಬ) ${fData.q8b}` : '',
                    fData.q8c && !fData.q8c.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ') ? `ಕ) ${fData.q8c}` : ''
                  ].filter(Boolean).join('; ') : 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ')}
                </div>
              </div>

              {/* Q9 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 9) ಮೃತ ದೇಹವನ್ನು ಯಾವ ಸಂಬಂಧಿಗಳು ಗುರುತಿಸಿದರು ಮತ್ತು ಅವರ ಹೇಳಿಕೆ, ರಕ್ತ ಸಂಬಂಧಿಗಳು ಯಾರಾದರೂ ಇದ್ದರೆ ಅವರ ವಿಚಾರಣೆಯನ್ನು ಅಗತ್ಯವಾಗಿ ಮಾಡಬೇಕು:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 9) </strong>{fData.q9 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q10 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 10) ಸಾಕ್ಷಿ ನೀಡಬಹುದಾದ ಅಥವಾ ಮಾಹಿತಿ ನೀಡಲು ಅರ್ಹರೆಂದು ಕಂಡುಬರಬಹುದಾದ ಇತರ ಎಲ್ಲ ವ್ಯಕ್ತಿಗಳ ಹೇಳಿಕೆಗಳು:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 10) </strong>{fData.q10 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q11 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 11) ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣಗಳು:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 11) </strong>{fData.q11 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q12 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 12) ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದೆಂದು ಕಂಡು ಬಂದರೆ ಬಳಸಿದ ಆಯುಧ ಯಾವುದು?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 12) </strong>{fData.q12 || 'ಯಾವುದೇ ಆಯುಧ ಬಳಕೆಯಾಗಿಲ್ಲ (Nil)'}
                </div>
              </div>

              {/* Q13 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 13)
                </div>
                <div style={{ paddingLeft: '16px', fontSize: '12.5px', marginBottom: '4px', color: '#334155' }}>
                  <div>ಎ) ಯಾರೇ ವ್ಯಕ್ತಿಗಳ ಮೇಲೆ ಸಂದೇಹವಿದ್ದರೆ, ಆ ವ್ಯಕ್ತಿಗಳು ಯಾರು? ಮತ್ತು ಆ ಬಗೆಯ ಸಂದೇಹಕ್ಕೆ ಕಾರಣವೇನು?</div>
                  <div>ಬಿ) ಮೃತ ವ್ಯಕ್ತಿಯು ಯಾವುದೇ ವಿಮಾ ಕಂಪನಿಯಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ್ದಾರೆಯೇ?</div>
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 13) </strong>
                  {fData.q13 || ((fData.q13a || fData.q13b) ? [
                    fData.q13a ? `ಎ) ${fData.q13a}` : '',
                    fData.q13b ? `ಬಿ) ${fData.q13b}` : ''
                  ].filter(Boolean).join('; ') : 'ಯಾರ ಮೇಲೂ ಸಂದೇಹವಿಲ್ಲ / ಯಾವುದೇ ವಿಮೆ ಮಾಡಿಸಿಲ್ಲ')}
                </div>
              </div>

              {/* Q14 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 14) ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸದೇ ಇದ್ದಲ್ಲಿ, ಅದಕ್ಕೆ ಕಾರಣವೇನು?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 14) </strong>{fData.q14 || 'ಸಾವಿನ ನಿಖರ ಕಾರಣ ತಿಳಿಯಲು ಶವಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ'}
                </div>
              </div>

              {/* Q15 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 15) ಮೃತ ದೇಹವನ್ನು ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲಾಗಿದ್ದರೆ, ಯಾವ ಉದ್ದೇಶಕ್ಕಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ ಮತ್ತು ಯಾರ ಆದೇಶದ ಮೇಲೆ ಕಳಿಸಲಾಗಿದೆ, ಮೃತ ದೇಹದ ಜೊತೆಗೆ ಕಳಿಸಲಾದ ಕಾನ್‌ಸ್ಟೇಬಲ್‌ಗಳ ಸಂಖ್ಯೆ (ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸಿದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಸಹ ಇಲ್ಲಿ ನಮೂದಿಸಬೇಕು):
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 15) </strong>{fData.q15 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q16 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 16) ಯಾರ ಆದೇಶದ ಮೇಲೆ ಮೃತ ದೇಹವನ್ನು ಹೂಳಲಾಯಿತು ಅಥವಾ ದಫನ ಮಾಡಲಾಯಿತು?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 16) </strong>{fData.q16 || 'ಪಿ.ಎಂ. ಪರೀಕ್ಷೆಯ ನಂತರ ತನಿಖಾಧಿಕಾರಿಯ ಅನುಮತಿಯೊಂದಿಗೆ ವಾರಸುದಾರರಿಗೆ ಹಸ್ತಾಂತರಿಸಲಾಯಿತು'}
                </div>
              </div>

              {/* Q17 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 17) ಸಾವಿನ ಕಾರಣ ಮತ್ತು ಸಾವಿನ ರೀತಿಯ ಸಂಬಂಧದಲ್ಲಿ ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 17) </strong>{fData.q17 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q18: In-place Panch Signatures */}
              <div style={{ background: '#fafafa', padding: '12px 14px', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                <div style={{ fontWeight: '800', marginBottom: '14px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 18) ಈ ಮೇಲಿನ ಅಭಿಪ್ರಾಯವನ್ನು ಅನುಮೋದಿಸಿದ ಪಂಚಾಯಿತಿದಾರರ ಸಹಿ:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingLeft: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
                    <span style={{ fontSize: '13.5px', marginBottom: '4px' }}><strong>ಪಂಚ 1:</strong> {p1.full_name || 'ಪಂಚ 1'}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '220px' }}>
                      <div style={{ height: '32px' }}></div>
                      <div style={{ width: '100%', borderBottom: '1.2px solid #000000' }}></div>
                      <div style={{ fontSize: '12px', color: '#000000', marginTop: '4px', textAlign: 'center', fontWeight: '600' }}>
                        ಸಹಿ ({p1.full_name || 'ಪಂಚ 1'})
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
                    <span style={{ fontSize: '13.5px', marginBottom: '4px' }}><strong>ಪಂಚ 2:</strong> {p2.full_name || 'ಪಂಚ 2'}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '220px' }}>
                      <div style={{ height: '32px' }}></div>
                      <div style={{ width: '100%', borderBottom: '1.2px solid #000000' }}></div>
                      <div style={{ fontSize: '12px', color: '#000000', marginTop: '4px', textAlign: 'center', fontWeight: '600' }}>
                        ಸಹಿ ({p2.full_name || 'ಪಂಚ 2'})
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Q19: In-place IO Signature */}
              <div style={{ background: '#fafafa', padding: '12px 14px', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                <div style={{ fontWeight: '800', marginBottom: '14px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 19) ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ:
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', paddingRight: '8px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '220px' }}>
                    <div style={{ height: '32px' }}></div>
                    <div style={{ width: '100%', borderBottom: '1.2px solid #000000' }}></div>
                    <div style={{ fontSize: '12.5px', color: '#000000', marginTop: '4px', textAlign: 'center', fontWeight: '700' }}>
                      ತನಿಖಾಧಿಕಾರಿ
                    </div>
                  </div>
                </div>
              </div>

              {/* Q20 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 20) ಮೃತನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ ಗೊತ್ತಾಗದಿದ್ದಲ್ಲಿ, ಮೃತ ದೇಹವನ್ನು ಇಂಥವನದೇ ಎಂದು ನಿರ್ಧರಿಸಲು ಕೈಗೊಂಡ ಕ್ರಮಗಳೇನು? ಅದಕ್ಕಾಗಿ ಯಾವ ಯಾವ ಠಾಣೆಗಳಿಗೆ ಸಮಾಚಾರ ಕಳಿಸಲಾಯಿತು?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 20) </strong>{fData.q20 || 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'}
                </div>
              </div>

              {/* Q21 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 21) ಮೃತ ದೇಹವನ್ನು ಮೊದಲು ಕಂಡಾಗ ಆ ಮೃತ ದೇಹ ಬಿಸಿಯಿತ್ತೇ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೇ?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 21) </strong>{fData.q21 || 'ತಣ್ಣಗಾಗಿತ್ತು'}
                </div>
              </div>

              {/* Q22 - Q26: Railway Block */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 22 ರಿಂದ 26) ರೈಲ್ವೆ ಪೊಲೀಸರಿಗೆ ಸಂಬಂಧಿಸಿದ ಪ್ರಶ್ನಾವಳಿ:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  {[fData.q22, fData.q23, fData.q24, fData.q25, fData.q26].some(v => v && String(v).trim().length > 0 && !String(v).includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ') && String(v) !== '—') ? (
                    <div>
                      <div>• 22. ರೈಲಿನ ವಿವರ: {fData.q22 || '—'}</div>
                      <div>• 23. ಹೆಣ ದೊರೆತ ಸ್ಥಳ: {fData.q23 || '—'}</div>
                      <div>• 24. ರೈಲು ಸಂಚರಿಸಿದ ದಿಕ್ಕು: {fData.q24 || '—'}</div>
                      <div>• 25. ವ್ಯಕ್ತಿ ಹಳಿಯ ಮೇಲೆ ಇದ್ದ ಬಗ್ಗೆ: {fData.q25 || '—'}</div>
                      <div>• 26. ಸಿಗ್ನಲ್ ಅಥವಾ ಗೇಟ್ ದೋಷ: {fData.q26 || '—'}</div>
                    </div>
                  ) : (
                    <div><strong>ಉತ್ತರ: 22 ರಿಂದ 26) </strong>ರೈಲ್ವೆ ಪೊಲೀಸರಿಗೆ ಸಂಭವಿಸಿದವುಗಳು ಇರುತ್ತವೆ (ಈ ಪ್ರಕರಣದಲ್ಲಿ ಅನ್ವಯಿಸುವುದಿಲ್ಲ).</div>
                  )}
                </div>
              </div>

              {/* Q27 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 27) ದುಷ್ಕೃತ್ಯ ನಡೆಯಿತೆಂದು ಶಂಕಿಸಲು ಇನ್ನೂ ಏನಾದರೂ ಕಾರಣಗಳು ಇವೆಯೇ?
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 27) </strong>{fData.q27 || 'ಯಾವುದೇ ಇತರ ಶಂಕೆಗಳಿಲ್ಲ (Nil)'}
                </div>
              </div>

              {/* Q28 */}
              <div>
                <div style={{ fontWeight: '800', marginBottom: '4px' }}>
                  ಪ್ರಶ್ನೆ ನಂ: 28) ತನಿಖೆ ನಡೆಸಿದ ಕಾಲಾವಧಿ:
                </div>
                <div style={{ paddingLeft: '8px', lineHeight: '1.7', textAlign: 'justify' }}>
                  <strong>ಉತ್ತರ: 28) </strong>
                  <div>ತನಿಖೆ ಆರಂಭಿಸಿದ್ದು: ದಿನಾಂಕ: {draftData?.inspection_date || inquestRecord?.inspection_date || '—'} ಸಮಯ: {draftData?.start_time || fData.q28_start || '10:00 AM'}</div>
                  <div>ತನಿಖೆ ಪೂರ್ತಿಗೊಳಿಸಿದ್ದು: ದಿನಾಂಕ: {draftData?.inspection_date || inquestRecord?.inspection_date || '—'} ಸಮಯ: {draftData?.end_time || fData.q28_end || '01:30 PM'}</div>
                </div>
              </div>

              {/* Concluding Seal */}
              <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #000000', display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{ fontWeight: '800', fontSize: '13.5px', color: '#000000' }}>
                  ತನಿಖಾಧಿಕಾರಿ ರುಜು
                </div>
              </div>

            </div>

          </div>
        </div>
      </div>

      {/* ── Bottom Action Navigation Bar ───────────────────────────────────── */}
      <div className="action-bar" style={{ marginTop: '0.5rem' }}>
        <button
          type="button"
          className="btn btn-outline"
          onClick={onBack}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ನಮೂನೆ ಸಂಪಾದಕಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Form Editor'}</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleManualSave}
            disabled={isSavingDraft}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Save size={16} />
            <span>{isSavingDraft ? (language === 'kn' ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Saving...') : (language === 'kn' ? 'ಕರಡು ಉಳಿಸಿ' : 'Save Draft')}</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleProceedToFinalize}
            disabled={isFinalizing}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0.65rem 1.8rem' }}
          >
            <span>{isFinalizing ? (language === 'kn' ? 'ಅಂತಿಮಗೊಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Finalizing...') : (language === 'kn' ? 'ಮುಂದಕ್ಕೆ: ಅಂತಿಮ ನೋಂದಣಿ & ಮುದ್ರಣ' : 'Proceed to Finalize & Print')}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* ── File Validation Error Modal ────────────────────────────────────── */}
      {fileErrorModal.show && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              padding: '1.5rem',
              maxWidth: '460px',
              width: '90%',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#dc2626', marginBottom: '12px' }}>
              <AlertTriangle size={24} />
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                {language === 'kn' ? 'ತಪ್ಪಾದ ಫೈಲ್ ಮಾದರಿ' : 'Invalid File Format'}
              </h3>
            </div>
            <p style={{ fontSize: '13px', color: '#334155', lineHeight: '1.5', margin: '0 0 1rem 0' }}>
              {language === 'kn' ? fileErrorModal.messageKn : fileErrorModal.messageEn}
            </p>
            <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '1.25rem' }}>
              <div><strong>ಫೈಲ್ ಹೆಸರು:</strong> {fileErrorModal.fileName}</div>
              <div><strong>ಅನುಮತಿಸಲಾದ ಮಾದರಿ:</strong> {fileErrorModal.allowedTypes}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setFileErrorModal(prev => ({ ...prev, show: false }))}
                style={{ padding: '6px 18px', fontSize: '13px' }}
              >
                {language === 'kn' ? 'ಸರಿ' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── File Preview Modal ─────────────────────────────────────────────── */}
      {previewModal.show && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '1.5rem'
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '800px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.3)'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 18px',
                borderBottom: '1px solid #e2e8f0',
                background: '#f8fafc'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Eye size={16} style={{ color: 'var(--color-navy)' }} />
                <span style={{ fontWeight: '700', fontSize: '14px', color: 'var(--color-navy)' }}>
                  {previewModal.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal({ show: false, url: '', name: '', category: '', sha256: '' })}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '1.5rem', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              {previewModal.category === 'images' && (
                <img
                  src={previewModal.url}
                  alt={previewModal.name}
                  style={{ maxWidth: '100%', maxHeight: '60vh', objectFit: 'contain', borderRadius: '6px' }}
                />
              )}

              {previewModal.category === 'videos' && (
                <video
                  controls
                  src={previewModal.url}
                  style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: '6px' }}
                />
              )}

              {previewModal.category === 'audio' && (
                <audio
                  controls
                  src={previewModal.url}
                  style={{ width: '100%', maxWidth: '500px' }}
                />
              )}

              {previewModal.category === 'documents' && (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <FileText size={48} style={{ color: '#0284c7', marginBottom: '12px' }} />
                  <p style={{ fontSize: '14px', fontWeight: '600', color: 'var(--color-navy)', marginBottom: '16px' }}>
                    {previewModal.name}
                  </p>
                  <a
                    href={previewModal.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <ExternalLink size={16} />
                    <span>{language === 'kn' ? 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : 'Open Document in New Tab'}</span>
                  </a>
                </div>
              )}

              {previewModal.sha256 && (
                <div style={{ marginTop: '1rem', fontSize: '11px', color: '#64748b', background: '#f1f5f9', padding: '6px 12px', borderRadius: '6px', width: '100%', textAlign: 'center' }}>
                  <ShieldCheck size={12} style={{ color: '#16a34a', display: 'inline', marginRight: '4px' }} />
                  <strong>SHA-256 Hash:</strong> {previewModal.sha256}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ──────────────────────────────────────── */}
      {deleteModal.show && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              padding: '1.5rem',
              maxWidth: '420px',
              width: '90%',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#dc2626', marginBottom: '12px' }}>
              <Trash2 size={22} />
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                {language === 'kn' ? 'ಸಾಕ್ಷ್ಯ ಫೈಲ್ ಅಳಿಸಬೇಕೇ?' : 'Delete Evidence File?'}
              </h3>
            </div>
            <p style={{ fontSize: '13px', color: '#334155', lineHeight: '1.5', margin: '0 0 1.25rem 0' }}>
              {language === 'kn'
                ? `"${deleteModal.fileName}" ಸಾಕ್ಷ್ಯ ಕಡತವನ್ನು ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿದ್ದೀರಾ?`
                : `Are you sure you want to remove "${deleteModal.fileName}" from this Inquest record?`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeleteModal({ show: false, index: null, fileName: '' })}
                style={{ padding: '6px 14px', fontSize: '13px' }}
              >
                {language === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleConfirmDelete}
                style={{ padding: '6px 14px', fontSize: '13px', background: '#dc2626', borderColor: '#dc2626', color: '#fff' }}
              >
                {language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Step5_InquestEvidencePreview;
