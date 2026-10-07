import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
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
  Shield,
  ShieldCheck,
  Eye,
  CheckCircle,
  ExternalLink,
  Copy,
  Check,
  UploadCloud,
  FileBadge
} from 'lucide-react';

export const Step5_WitnessEvidenceUpload = ({
  witnessId,
  witnessRecord,
  draftData,
  setDraftData,
  onBack,
  onNext,
  onSaveDraft,
  isSavingDraft,
  statementLanguage = 'kn'
}) => {
  const { language } = useLanguage();
  const { user } = useAuth();

  const initialFiles =
    draftData?.supporting_documents ||
    draftData?.files ||
    witnessRecord?.supporting_documents ||
    [];

  const [uploadedFiles, setUploadedFiles] = useState(initialFiles);
  const [activeCategory, setActiveCategory] = useState('identity_proof');
  const [isUploading, setIsUploading] = useState(false);
  const [copiedHashIndex, setCopiedHashIndex] = useState(null);
  const [copiedModalHash, setCopiedModalHash] = useState(false);

  const fileInputRef = useRef(null);

  // Sync uploadedFiles if parent draftData changes externally
  useEffect(() => {
    const parentDocs = draftData?.supporting_documents || draftData?.files;
    if (parentDocs && Array.isArray(parentDocs) && parentDocs.length !== uploadedFiles.length) {
      setUploadedFiles(parentDocs);
    }
  }, [draftData?.supporting_documents, draftData?.files]);

  // Error Modal State
  const [fileErrorModal, setFileErrorModal] = useState({
    show: false,
    fileName: '',
    categoryName: '',
    allowedTypes: '',
    messageEn: '',
    messageKn: ''
  });

  // Preview Modal State
  const [previewModal, setPreviewModal] = useState({
    show: false,
    url: '',
    name: '',
    category: '',
    sha256: '',
    size: 0
  });

  // Delete Modal State
  const [deleteModal, setDeleteModal] = useState({
    show: false,
    index: null,
    fileName: ''
  });

  // Category Configuration (Clean 4 Categories Matching Inquest)
  const categories = [
    {
      id: 'identity_proof',
      labelKn: '+ ಸಾಕ್ಷಿದಾರರ ಐಡಿ / ಆಧಾರ್',
      labelEn: '+ Witness ID / Aadhaar',
      icon: ShieldCheck,
      color: '#0284c7',
      bg: '#e0f2fe',
      badgeLabel: 'ID/PROOF',
      accept: 'application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp'
    },
    {
      id: 'medical_certificate',
      labelKn: '+ ವೈದ್ಯಕೀಯ / ಗಾಯದ ಪತ್ರ',
      labelEn: '+ Medical / Wound Cert',
      icon: FileBadge,
      color: '#16a34a',
      bg: '#dcfce7',
      badgeLabel: 'MEDICAL',
      accept: 'application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp'
    },
    {
      id: 'images',
      labelKn: '+ ಘಟನಾ ಸ್ಥಳದ ಫೋಟೋ',
      labelEn: '+ Incident / Scene Photo',
      icon: Camera,
      color: '#dc2626',
      bg: '#fee2e2',
      badgeLabel: 'PHOTO',
      accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'
    },
    {
      id: 'media',
      labelKn: '+ ಧ್ವನಿ / ಸಿಸಿಟಿವಿ ರೆಕಾರ್ಡಿಂಗ್',
      labelEn: '+ Audio / CCTV Recording',
      icon: Mic,
      color: '#9333ea',
      bg: '#f3e8ff',
      badgeLabel: 'AUDIO/CCTV',
      accept: 'audio/mp3,audio/wav,audio/m4a,video/mp4,.mp3,.wav,.m4a,.mp4'
    }
  ];

  const getAcceptTypes = () => {
    const current = categories.find(c => c.id === activeCategory);
    return current ? current.accept : 'application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png';
  };

  const handleCategoryUploadClick = (catId) => {
    setActiveCategory(catId);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  // Add Files Handler (Exact Inquest & Panchanama Pattern)
  const handleAddEvidenceFiles = async (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const newRawFiles = Array.from(e.target.files);
      const validRawFiles = [];

      const docExts = ['pdf'];
      const imgExts = ['jpg', 'jpeg', 'png', 'webp'];
      const vidExts = ['mp4', 'webm', 'mkv', 'avi', 'mov'];
      const audExts = ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac'];

      for (const f of newRawFiles) {
        const ext = f.name.split('.').pop().toLowerCase();

        if (activeCategory === 'identity_proof' || activeCategory === 'medical_certificate') {
          if (![...docExts, ...imgExts].includes(ext)) {
            setFileErrorModal({
              show: true,
              fileName: f.name,
              categoryName: activeCategory === 'identity_proof' ? 'Identity Proof' : 'Medical Certificate',
              allowedTypes: 'PDF, JPG, PNG, WEBP',
              messageEn: 'Only PDF documents (.pdf) or image files (.jpg, .png, .webp) are accepted.',
              messageKn: 'ಪಿಡಿಎಫ್ (.pdf) ಅಥವಾ ಚಿತ್ರ ಫೈಲ್‌ಗಳನ್ನು (.jpg, .png, .webp) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
            });
            continue;
          }
        } else if (activeCategory === 'images') {
          if (!imgExts.includes(ext)) {
            setFileErrorModal({
              show: true,
              fileName: f.name,
              categoryName: 'Photos / Images',
              allowedTypes: 'JPG, PNG, WEBP',
              messageEn: 'Only image files (.jpg, .jpeg, .png, .webp) can be uploaded under Photos.',
              messageKn: 'ಫೋಟೋಗಳ ವಿಭಾಗದಲ್ಲಿ ಚಿತ್ರ ಫೈಲ್‌ಗಳನ್ನು (.jpg, .png, .webp) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
            });
            continue;
          }
        } else if (activeCategory === 'documents') {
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
        } else if (activeCategory === 'media') {
          if (![...vidExts, ...audExts].includes(ext)) {
            setFileErrorModal({
              show: true,
              fileName: f.name,
              categoryName: 'CCTV Video / Audio Clip',
              allowedTypes: 'MP4, WEBM, MP3, WAV, M4A',
              messageEn: 'Only video (.mp4, .webm) or audio files (.mp3, .wav) can be uploaded under Media.',
              messageKn: 'ಮಾಧ್ಯಮ ವಿಭಾಗದಲ್ಲಿ ವೀಡಿಯೊ (.mp4, .webm) ಅಥವಾ ಧ್ವನಿ ಫೈಲ್‌ಗಳನ್ನು (.mp3, .wav) ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.'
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
            formData.append('label', item.file.name);

            const res = await axios.post(`${API_BASE_URL}/api/v1/witness/upload-evidence`, formData, {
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
                size: fileObj.size_bytes || fileObj.size || item.file.size,
                category: fileObj.category || item.category,
                label: fileObj.label || item.file.name,
                sha256_hash: fileObj.hash_sha256 || fileObj.sha256_hash || fileObj.sha256 || '',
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
            console.error('Witness evidence upload error:', err);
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

        if (setDraftData) {
          setDraftData(prev => ({
            ...prev,
            supporting_documents: updatedList,
            files: updatedList
          }));
        }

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

  // Confirm Delete Handler (Exact Pattern)
  const handleConfirmDelete = () => {
    if (deleteModal.index === null) return;
    const updatedList = uploadedFiles.filter((_, idx) => idx !== deleteModal.index);
    setUploadedFiles(updatedList);

    if (setDraftData) {
      setDraftData(prev => ({
        ...prev,
        supporting_documents: updatedList,
        files: updatedList
      }));
    }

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

  // Manual Save Handler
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

  // Open Preview Modal (Exact Pattern)
  const openPreview = (file) => {
    const rawPath = file.path || file.file_url || file.url || file.uri || '';
    const resolvedUrl = resolveAuthenticatedMediaUrl(rawPath);

    setPreviewModal({
      show: true,
      url: resolvedUrl,
      name: file.name || file.label || 'Evidence Document',
      category: file.category || 'documents',
      sha256: file.sha256_hash || file.sha256 || file.hash_sha256 || '',
      size: file.size || file.size_bytes || 0
    });
  };

  const copyHash = (hash, index = null) => {
    if (!hash) return;
    navigator.clipboard.writeText(hash);
    if (index !== null) {
      setCopiedHashIndex(index);
      setTimeout(() => setCopiedHashIndex(null), 2000);
    } else {
      setCopiedModalHash(true);
      setTimeout(() => setCopiedModalHash(false), 2000);
    }
  };

  // Formatted file size
  const formatFileSize = (bytes) => {
    if (!bytes || isNaN(bytes)) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // Helper for Category Metadata
  const getCategoryMeta = (catId) => {
    const found = categories.find(c => c.id === catId);
    return (
      found || {
        id: catId,
        labelKn: 'ದಾಖಲೆ',
        labelEn: 'Document',
        icon: FileText,
        color: '#64748b',
        bg: '#f1f5f9'
      }
    );
  };

  return (
    <div style={{ width: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* ── Top Header Toolbar ──────────────────────────────────────────────── */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: 'var(--box-shadow-subtle)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              backgroundColor: '#eff6ff',
              color: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <ShieldCheck size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', color: 'var(--color-navy)' }}>
                {language === 'kn'
                  ? '5. ಸಾಕ್ಷ್ಯಾಧಾರಗಳ ಲಗತ್ತಿಸುವಿಕೆ (Evidence Document Upload)'
                  : '5. Evidence Document Upload & SHA-256 Hashing'}
              </h2>
              <span
                style={{
                  backgroundColor: '#f1f5f9',
                  color: '#475569',
                  border: '1px solid #cbd5e1',
                  borderRadius: '20px',
                  padding: '2px 8px',
                  fontSize: '11px',
                  fontWeight: '700'
                }}
              >
                Sec 180 BNSS
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
              {language === 'kn'
                ? 'ಸಾಕ್ಷಿದಾರರ ಗುರುತಿನ ಚೀಟಿ, ಗಾಯದ ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಛಾಯಾಚಿತ್ರಗಳನ್ನು SHA-256 ಹ್ಯಾಶಿಂಗ್ ಮೂಲಕ ಲಗತ್ತಿಸಿ.'
                : 'Attach witness ID proofs, medical certificates, and crime scene media with cryptographic SHA-256 verification.'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Main Full-Width Evidence Workstation Card ─────────────────────── */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1.75rem',
          boxShadow: 'var(--box-shadow-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.5rem',
          boxSizing: 'border-box',
          width: '100%'
        }}
      >
        {/* Hidden native input */}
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

          {/* 4 Category Buttons (1x4 Grid) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '0.75rem'
            }}
          >
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryUploadClick(cat.id)}
                  disabled={isUploading}
                  className="btn btn-outline"
                  style={{
                    fontSize: '12px',
                    padding: '0.65rem 0.6rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    background: '#ffffff',
                    fontWeight: '700',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <Icon size={16} style={{ color: cat.color, flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{language === 'kn' ? cat.labelKn : cat.labelEn}</span>
                </button>
              );
            })}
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
                ? 'ಯಾವುದೇ ಸಾಕ್ಷ್ಯ ಕಡತಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ. ಮೇಲಿನ ಬಟನ್‌ಗಳನ್ನು ಬಳಸಿ ಸಾಕ್ಷಿದಾರರ ಐಡಿ, ವೈದ್ಯಕೀಯ ಪತ್ರ, ಭಾವಚಿತ್ರ ಅಥವಾ ಧ್ವನಿ ರೆಕಾರ್ಡಿಂಗ್ ಸೇರಿಸಿ.'
                : 'No evidence files attached. Use the category buttons above to add PM reports, photos, or recordings.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {uploadedFiles.map((file, idx) => {
                const cat = file.category || 'identity_proof';
                let catBadge = { bg: '#e0f2fe', color: '#0369a1', icon: ShieldCheck, label: 'ID/PROOF' };
                if (cat === 'medical_certificate') catBadge = { bg: '#dcfce7', color: '#15803d', icon: FileBadge, label: 'MEDICAL' };
                if (cat === 'images') catBadge = { bg: '#fee2e2', color: '#b91c1c', icon: Camera, label: 'PHOTO' };
                if (cat === 'media') catBadge = { bg: '#f3e8ff', color: '#7e22ce', icon: Mic, label: 'AUDIO/CCTV' };
                if (cat === 'documents') catBadge = { bg: '#fef3c7', color: '#b45309', icon: FileText, label: 'DOC' };

                const IconComp = catBadge.icon;
                const sha = file.sha256_hash || file.sha256 || file.hash_sha256 || '';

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

                      {(file.size || file.size_bytes) && (
                        <span style={{ color: '#64748b', fontSize: '10.5px', flexShrink: 0 }}>
                          ({formatFileSize(file.size || file.size_bytes)})
                        </span>
                      )}

                      {sha && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span
                            style={{
                              fontSize: '10px',
                              fontFamily: 'monospace',
                              background: '#ffffff',
                              border: '1px solid #cbd5e1',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              color: '#334155'
                            }}
                            title={sha}
                          >
                            <Shield size={10} style={{ color: '#16a34a', display: 'inline', marginRight: '3px' }} />
                            {sha.slice(0, 10)}...{sha.slice(-6)}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyHash(sha, idx)}
                            title="Copy Hash"
                            style={{
                              background: 'none',
                              border: '1px solid #cbd5e1',
                              borderRadius: '3px',
                              padding: '2px 5px',
                              cursor: 'pointer',
                              color: copiedHashIndex === idx ? '#16a34a' : '#64748b'
                            }}
                          >
                            {copiedHashIndex === idx ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => openPreview(file)}
                        className="btn btn-outline btn-sm"
                        style={{
                          padding: '4px 8px',
                          fontSize: '11px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          background: '#ffffff'
                        }}
                      >
                        <Eye size={12} style={{ color: '#0284c7' }} />
                        <span>{language === 'kn' ? 'ನೋಡಿ' : 'View'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteModal({ show: true, index: idx, fileName: file.name || 'this file' })}
                        className="btn btn-outline btn-sm"
                        style={{
                          padding: '4px 8px',
                          fontSize: '11px',
                          borderColor: '#fee2e2',
                          backgroundColor: '#fff5f5',
                          color: '#dc2626'
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom Navigation Action Bar (Exact Step 4 & Universal Module Match) ── */}
      <div
        className="action-bar mobile-action-dock"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginTop: '1.5rem',
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1rem 1.5rem',
          boxShadow: 'var(--box-shadow-subtle)'
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="btn btn-outline"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ (ಹೇಳಿಕೆ)' : 'Back to Statement'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onNext) onNext();
          }}
          className="btn btn-secondary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0.75rem 2rem',
            fontSize: '14px',
            fontWeight: '800'
          }}
        >
          <span>{language === 'kn' ? 'ಅಂತಿಮಗೊಳಿಸಿ & ವರದಿ ಮುದ್ರಿಸಿ' : 'Proceed to Finalize'}</span>
          <ArrowRight size={16} />
        </button>
      </div>

      {/* ── PREVIEW MODAL (Exact Inquest Pattern) ──────────────────────────── */}
      {previewModal.show && (
        <div
          style={{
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
            padding: '1.5rem',
            backdropFilter: 'blur(4px)'
          }}
          onClick={() => setPreviewModal({ show: false, url: '', name: '', category: '', sha256: '', size: 0 })}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              maxWidth: '850px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              overflow: 'hidden'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '1rem 1.5rem',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#0f172a',
                color: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Eye size={18} style={{ color: '#38bdf8' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>
                    {previewModal.name}
                  </h3>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    {language === 'kn' ? 'ಸಾಕ್ಷ್ಯ ದಾಖಲೆ ಪರಿಶೀಲನೆ' : 'Evidence Proof Preview'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal({ show: false, url: '', name: '', category: '', sha256: '', size: 0 })}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* SHA-256 Checksum Strip */}
            {previewModal.sha256 && (
              <div
                style={{
                  padding: '0.65rem 1.5rem',
                  backgroundColor: '#f8fafc',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  fontSize: '11px',
                  fontFamily: 'monospace'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#334155', minWidth: 0, overflow: 'hidden' }}>
                  <ShieldCheck size={14} style={{ color: '#16a34a', flexShrink: 0 }} />
                  <span style={{ fontWeight: '700', flexShrink: 0 }}>SHA-256:</span>
                  <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    {previewModal.sha256}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyHash(previewModal.sha256)}
                  className="btn btn-outline btn-sm"
                  style={{
                    padding: '2px 8px',
                    fontSize: '11px',
                    fontWeight: '700',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0
                  }}
                >
                  {copiedModalHash ? <Check size={12} style={{ color: '#16a34a' }} /> : <Copy size={12} />}
                  <span>{copiedModalHash ? (language === 'kn' ? 'ನಕಲಿಸಲಾಗಿದೆ' : 'Copied') : (language === 'kn' ? 'ಹ್ಯಾಶ್ ನಕಲಿಸಿ' : 'Copy')}</span>
                </button>
              </div>
            )}

            {/* Modal Body: File View */}
            <div style={{ padding: '1rem', flex: 1, overflowY: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '380px', backgroundColor: '#f1f5f9' }}>
              {previewModal.url.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={previewModal.url}
                  title="Evidence PDF Preview"
                  style={{ width: '100%', height: '550px', border: 'none', borderRadius: '8px' }}
                />
              ) : previewModal.url.match(/\.(mp4|webm|mkv|avi|mov)$/i) ? (
                <video
                  src={previewModal.url}
                  controls
                  style={{ maxWidth: '100%', maxHeight: '500px', borderRadius: '8px' }}
                />
              ) : previewModal.url.match(/\.(mp3|wav|m4a|ogg)$/i) ? (
                <audio
                  src={previewModal.url}
                  controls
                  style={{ width: '80%' }}
                />
              ) : (
                <img
                  src={previewModal.url}
                  alt={previewModal.name}
                  style={{ maxWidth: '100%', maxHeight: '520px', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = '';
                    e.target.parentElement.innerHTML = `<div style="text-align: center; color: #64748b; padding: 2rem;">
                      <p>⚠️ ${language === 'kn' ? 'ಚಿತ್ರವನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ' : 'Unable to preview this file in-browser.'}</p>
                      <a href="${previewModal.url}" target="_blank" rel="noreferrer" class="btn btn-primary btn-sm" style="margin-top: 8px; display: inline-flex; align-items: center; gap: 6px;">
                        <span>${language === 'kn' ? 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : 'Open in New Tab'}</span>
                      </a>
                    </div>`;
                  }}
                />
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '0.75rem 1.5rem',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#ffffff'
              }}
            >
              <a
                href={previewModal.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700' }}
              >
                <ExternalLink size={13} />
                <span>{language === 'kn' ? 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : 'Open in New Tab'}</span>
              </a>

              <button
                type="button"
                onClick={() => setPreviewModal({ show: false, url: '', name: '', category: '', sha256: '', size: 0 })}
                className="btn btn-secondary btn-sm"
                style={{ padding: '6px 16px', fontWeight: '700' }}
              >
                {language === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE CONFIRMATION MODAL ───────────────────────────────────────── */}
      {deleteModal.show && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1.5rem',
            backdropFilter: 'blur(3px)'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              maxWidth: '420px',
              width: '100%',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              textAlign: 'center'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                backgroundColor: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1rem'
              }}
            >
              <Trash2 size={24} />
            </div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '16px', fontWeight: '800', color: 'var(--color-navy)' }}>
              {language === 'kn' ? 'ದಾಖಲೆಯನ್ನು ತೆಗೆದುಹಾಕಬೇಕೆ?' : 'Remove Evidence Document?'}
            </h3>
            <p style={{ margin: '0 0 1.25rem', fontSize: '12.5px', color: '#64748b', lineHeight: '1.5' }}>
              {language === 'kn'
                ? `"${deleteModal.fileName}" ಸಾಕ್ಷ್ಯವನ್ನು ಈ ಹೇಳಿಕೆಯಿಂದ ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ.`
                : `Are you sure you want to remove "${deleteModal.fileName}" from this witness statement?`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setDeleteModal({ show: false, index: null, fileName: '' })}
                className="btn btn-outline btn-sm"
                style={{ padding: '7px 18px', fontWeight: '700' }}
              >
                {language === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="btn btn-sm"
                style={{
                  padding: '7px 18px',
                  fontWeight: '700',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px'
                }}
              >
                {language === 'kn' ? 'ತೆಗೆದುಹಾಕಿ' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── FILE VALIDATION ERROR MODAL ────────────────────────────────────── */}
      {fileErrorModal.show && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1.5rem',
            backdropFilter: 'blur(3px)'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              maxWidth: '440px',
              width: '100%',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              textAlign: 'center'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                backgroundColor: '#fef3c7',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1rem'
              }}
            >
              <AlertTriangle size={24} />
            </div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '16px', fontWeight: '800', color: 'var(--color-navy)' }}>
              {language === 'kn' ? 'ಅಮಾನ್ಯ ಫೈಲ್ ಪ್ರಕಾರ' : 'Unsupported File Format'}
            </h3>
            <p style={{ margin: '0 0 0.5rem', fontSize: '13px', color: '#0f172a', fontWeight: '700' }}>
              {fileErrorModal.fileName}
            </p>
            <p style={{ margin: '0 0 1.25rem', fontSize: '12px', color: '#64748b', lineHeight: '1.5' }}>
              {language === 'kn' ? fileErrorModal.messageKn : fileErrorModal.messageEn}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setFileErrorModal({ show: false, fileName: '', categoryName: '', allowedTypes: '', messageEn: '', messageKn: '' })}
                className="btn btn-secondary btn-sm"
                style={{ padding: '7px 20px', fontWeight: '700' }}
              >
                {language === 'kn' ? 'ಸರಿ' : 'OK, Understood'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Step5_WitnessEvidenceUpload;
