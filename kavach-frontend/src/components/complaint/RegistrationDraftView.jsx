import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  CheckCircle, Download, PlusCircle, Home, Edit, FileText, Printer,
  ShieldCheck, ArrowLeft, Shield, FileCheck, Smartphone, Lock, Building2, UserCheck, Calendar
} from 'lucide-react';
import { fmtIST } from '../../utils/istTime';
import { API_BASE_URL } from '../../config';
import axios from 'axios';
import { useComplaints } from '../../context/ComplaintContext';
import { PoliceWorkstationLoading } from '../common/PoliceWorkstationLoading';
import { PoliceModal } from '../common/PoliceModal';

export const RegistrationDraftView = ({ onBack, regDetails, onReset, audioFile }) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addCase } = useComplaints();

  const isAlreadyRegistered = Boolean(
    regDetails?.complaint_status === 'Registered' ||
    regDetails?.status === 'Registered' ||
    window.location.pathname.includes('/complaints/success')
  );

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(isAlreadyRegistered);
  const [caseRef, setCaseRef] = useState(regDetails?.caseRefNo || regDetails?.complaintReferenceNumber || '');
  const [registeredCase, setRegisteredCase] = useState(isAlreadyRegistered ? regDetails : null);

  useEffect(() => {
    if (regDetails) {
      const isReg = Boolean(
        regDetails.complaint_status === 'Registered' ||
        regDetails.status === 'Registered' ||
        window.location.pathname.includes('/complaints/success')
      );
      if (isReg) {
        setSuccess(true);
        setRegisteredCase(regDetails);
        setCaseRef(regDetails.caseRefNo || regDetails.complaintReferenceNumber || '');
      }
    }
  }, [regDetails]);

  const [pdfUrl, setPdfUrl] = useState(null);
  const [loadingPdf, setLoadingPdf] = useState(true);

  // Load PDF draft preview on component mount for display
  useEffect(() => {
    let isMounted = true;
    const fetchDraftPdf = async () => {
      setLoadingPdf(true);
      try {
        const token = localStorage.getItem('kavach_token');
        const rawFiles = regDetails?.files || regDetails?.uploadedFiles || [];
        const previewFiles = rawFiles.map(f => ({
          name: f.name || f.filename || 'Attachment',
          category: f.category || 'documents',
          size: f.size || 0
        }));
        const response = await axios.post(
          `${API_BASE_URL}/api/v1/complaint/pdf/registration`,
          {
            ...regDetails,
            files: previewFiles,
            attachedDocuments: previewFiles,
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
        if (isMounted) {
          const blob = new Blob([response.data], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          setPdfUrl(url);
        }
      } catch (err) {
        console.error("PDF draft preview error:", err);
      } finally {
        if (isMounted) setLoadingPdf(false);
      }
    };
    fetchDraftPdf();
    return () => { isMounted = false; };
  }, [regDetails, language]);

  const [alertModalConfig, setAlertModalConfig] = useState({ isOpen: false, title: '', message: '', variant: 'warning' });

  const executeRegistration = async () => {
    setSaving(true);
    try {
      const savedCase = await addCase(regDetails, audioFile);
      if (savedCase) {
        const ref = savedCase.caseRefNo || savedCase.case_reference_number || 'REGISTERED';
        setCaseRef(ref);
        setRegisteredCase(savedCase);
        setSuccess(true);
        navigate(`/complaints/success/${encodeURIComponent(ref)}`, { replace: true });
      } else {
        throw new Error("Failed to save case record.");
      }
    } catch (err) {
      console.error("Error finalizing registration:", err);
      setAlertModalConfig({
        isOpen: true,
        title: language === 'kn' ? 'ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ' : 'Registration Failed',
        message: language === 'kn' ? "ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ: " + err.message : "Registration failed: " + err.message,
        variant: 'danger'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleInitiateRegistration = () => {
    executeRegistration();
  };

  const getOfficialRef = () => {
    const urlRef = window.location.pathname.includes('/complaints/success/') 
      ? decodeURIComponent(window.location.pathname.split('/complaints/success/')[1]) 
      : '';
    if (urlRef && !urlRef.startsWith('DRAFT-')) return urlRef;
    if (registeredCase?.caseRefNo && !registeredCase.caseRefNo.startsWith('DRAFT-')) return registeredCase.caseRefNo;
    if (registeredCase?.complaintReferenceNumber && !registeredCase.complaintReferenceNumber.startsWith('DRAFT-')) return registeredCase.complaintReferenceNumber;
    if (regDetails?.caseRefNo && !regDetails.caseRefNo.startsWith('DRAFT-')) return regDetails.caseRefNo;
    if (regDetails?.complaintReferenceNumber && !regDetails.complaintReferenceNumber.startsWith('DRAFT-')) return regDetails.complaintReferenceNumber;
    return caseRef;
  };

  const handlePrintLetterPdf = () => {
    try {
      const refToUse = getOfficialRef();
      if (!refToUse) {
        setAlertModalConfig({
          isOpen: true,
          title: language === 'kn' ? 'ಸೂಚನೆ' : 'Notice',
          message: language === 'kn' ? "ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ." : "Reference number not available.",
          variant: 'warning'
        });
        return;
      }
      const authToken = localStorage.getItem('kavach_token');
      const pdfUrl = `${API_BASE_URL}/api/cases/${encodeURIComponent(refToUse)}/letter-pdf?token=${encodeURIComponent(authToken)}`;
      window.open(pdfUrl, '_blank');
    } catch (err) {
      console.error("PDF letter failed:", err);
      setAlertModalConfig({
        isOpen: true,
        title: language === 'kn' ? 'ಮುದ್ರಣ ವಿಫಲವಾಗಿದೆ' : 'Print Failed',
        message: language === 'kn' ? "ದೂರು ಪತ್ರ ಮುದ್ರಿಸಲು ವಿಫಲವಾಗಿದೆ." : "Failed to generate complaint letter PDF.",
        variant: 'danger'
      });
    }
  };

  const handlePrintRegistrationPdf = () => {
    try {
      const refToUse = getOfficialRef();
      if (!refToUse) {
        setAlertModalConfig({
          isOpen: true,
          title: language === 'kn' ? 'ಸೂಚನೆ' : 'Notice',
          message: language === 'kn' ? "ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ." : "Reference number not available.",
          variant: 'warning'
        });
        return;
      }
      const authToken = localStorage.getItem('kavach_token');
      const pdfUrl = `${API_BASE_URL}/api/cases/${encodeURIComponent(refToUse)}/registration-pdf?token=${encodeURIComponent(authToken)}`;
      window.open(pdfUrl, '_blank');
    } catch (err) {
      console.error("PDF registration failed:", err);
      setAlertModalConfig({
        isOpen: true,
        title: language === 'kn' ? 'ಮುದ್ರಣ ವಿಫಲವಾಗಿದೆ' : 'Print Failed',
        message: language === 'kn' ? "ಪಿಡಿಎಫ್ ನೋಂದಣಿ ಪ್ರತಿ ರಚಿಸಲು ವಿಫಲವಾಗಿದೆ." : "Failed to generate PDF registration copy.",
        variant: 'danger'
      });
    }
  };

  if (saving) {
    return <PoliceWorkstationLoading mode="register" />;
  }

  if (success) {
    const officerName = language === 'kn'
      ? (user?.nameKn || registeredCase?.receivingOfficerKn || regDetails?.receivingOfficerKn || registeredCase?.receivingOfficer || regDetails?.receivingOfficer || 'ರಮೇಶ್ ಪಾಟೀಲ್')
      : (registeredCase?.receivingOfficer || regDetails?.receivingOfficer || user?.name || 'Ramesh Patil');

    const officerKgid = registeredCase?.receivingOfficerKgid || regDetails?.receivingOfficerKgid || user?.kgidNumber || 'KGID-7975464';

    const stationName = language === 'kn'
      ? (user?.stationKn || registeredCase?.stationKn || regDetails?.stationKn || 'ಉದ್ಯಮಬಾಗ ಪೊಲೀಸ್ ಠಾಣೆ')
      : (registeredCase?.stationName || regDetails?.stationName || user?.station || 'Udyambag Police Station');

    const registeredDate = fmtIST(new Date());

    return (
      <div className="registration-success-card" style={{
        maxWidth: '820px',
        margin: '1rem auto',
        padding: '0',
        background: '#ffffff',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        boxShadow: 'var(--box-shadow-subtle)',
        textAlign: 'left',
        overflow: 'hidden'
      }}>
        {/* Top Accent Bar */}
        <div style={{
          height: '5px',
          background: 'linear-gradient(90deg, #16a34a 0%, var(--color-saffron) 50%, var(--color-navy) 100%)'
        }} />

        <div className="registration-success-body">
          {/* Header Banner */}
          <div className="registration-success-header">
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#16a34a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <CheckCircle size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--color-navy)', margin: '0 0 2px 0' }}>
                {language === 'kn' ? 'ದೂರು ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿದೆ' : 'Complaint Successfully Registered'}
              </h2>
              <span style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                ✓ {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಇ-ಆಡಳಿತ ವ್ಯವಸ್ಥೆ' : 'Karnataka State Police Complaints Registry'}
              </span>
            </div>
          </div>

          <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', lineHeight: '1.6', margin: '0 0 1.5rem 0' }}>
            {language === 'kn'
              ? 'ದೂರನ್ನು ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ದೂರು ನೋಂದಣಿಯಲ್ಲಿ ಯಶಸ್ವಿಯಾಗಿ ನಮೂದಿಸಲಾಗಿದೆ. ಮುಂದಿನ ಎಲ್ಲಾ ಶಾಸನಬದ್ಧ ವ್ಯವಹರಣೆಗಳು, ತನಿಖಾ ದಾಖಲೆಗಳು ಹಾಗೂ ಪ್ರಕರಣದ ಪರಿಶೀಲನೆಗೆ ಈ ಕೆಳಗಿನ ಅಧಿಕೃತ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆಯನ್ನು ಬಳಸಿ.'
              : 'The complaint has been officially logged into the Karnataka Police Complaint Registry. Use the generated Complaint Reference Number below for all future legal correspondence, investigation files, and case tracking.'}
          </p>

          {/* Section 1 — Official Complaint Reference Number Badge */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={15} style={{ color: 'var(--color-saffron)' }} />
              <span>{language === 'kn' ? 'ಅಧಿಕೃತ ದೂರು ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'OFFICIAL COMPLAINT REFERENCE NUMBER'}</span>
            </div>
            <div className="official-ref-box">
              <div className="official-ref-text">
                {getOfficialRef()}
              </div>
              <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                {language === 'kn' ? '* ಭವಿಷ್ಯದ ಪ್ರತಿಯೊಂದು ವಿಚಾರಣೆಗೂ ಈ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯವಾಗಿದೆ' : '* Mandatory reference for all future inquiries and case status tracking'}
              </div>
            </div>
          </div>

          {/* Section 2 — Registration Summary Grid */}
          <div style={{ marginBottom: '1.75rem' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              {language === 'kn' ? 'ನೋಂದಣಿ ಸಾರಾಂಶ ದಾಖಲೆ' : 'REGISTRATION SUMMARY RECORD'}
            </div>
            <div style={{
              background: '#f8fafc',
              border: '1px solid var(--color-border)',
              borderRadius: '10px',
              padding: '1rem 1.25rem'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Building2 size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{stationName}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <UserCheck size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ನೋಂದಾಯಿಸಿದ ಅಧಿಕಾರಿ' : 'Registering Officer'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{officerName}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Shield size={18} style={{ color: 'var(--color-saffron)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ಕೆಜಿಐಡಿ ಸಂಖ್ಯೆ' : 'KGID Number'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{officerKgid}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <Calendar size={18} style={{ color: 'var(--color-navy)', marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>
                      {language === 'kn' ? 'ನೋಂದಾಯಿಸಿದ ಸಮಯ' : 'Registered On'}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-navy)' }}>{registeredDate}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3 — Available Actions Matrix */}
          <div>
            <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px' }}>
              {language === 'kn' ? 'ಲಭ್ಯವಿರುವ ಕ್ರಮಗಳು' : 'AVAILABLE ACTIONS'}
            </div>
            <div className="success-actions-grid">
              <button
                type="button"
                onClick={handlePrintLetterPdf}
                style={{
                  background: 'var(--color-navy)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out',
                  boxShadow: '0 2px 8px rgba(11, 25, 44, 0.2)'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#1e3a5f'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = 'var(--color-navy)'}
              >
                <Printer size={16} />
                <span>{language === 'kn' ? 'ದೂರು ಪತ್ರ ಮುದ್ರಿಸಿ' : 'Print Complaint Letter'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintRegistrationPdf}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <Printer size={16} />
                <span>{language === 'kn' ? 'ನೋಂದಣಿ ಪ್ರತಿ ಮುದ್ರಿಸಿ' : 'Print Registration Copy'}</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-saffron)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = 'var(--color-saffron-pale)'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <PlusCircle size={16} style={{ color: 'var(--color-saffron)' }} />
                <span>{language === 'kn' ? 'ಹೊಸ ದೂರು ನೋಂದಣಿ' : 'Register New Complaint'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                style={{
                  background: '#ffffff',
                  color: 'var(--color-navy)',
                  border: '1.5px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease-in-out'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#ffffff'}
              >
                <Home size={16} />
                <span>{language === 'kn' ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Return to Dashboard'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.25rem 0', textAlign: 'left' }}>



      {/* ── Bottom Action Dock Bar ─────────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '10px',
        padding: '1rem 1.25rem',
        boxShadow: 'var(--box-shadow-subtle)'
      }}>
        <button type="button" onClick={onBack} className="btn btn-outline" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ವಿವರ ತಿದ್ದುಪಡಿ' : 'Edit Details'}</span>
        </button>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={handleInitiateRegistration}
            className="btn btn-secondary"
            style={{
              background: 'var(--color-saffron)',
              color: '#0b192c',
              fontWeight: '800',
              padding: '0.85rem 1.75rem',
              fontSize: '14.5px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              border: 'none',
              borderRadius: '8px',
              boxShadow: '0 4px 14px rgba(240, 140, 50, 0.35)'
            }}
          >
            <ShieldCheck size={18} />
            <span>{language === 'kn' ? 'ಖಚಿತಪಡಿಸಿ ಮತ್ತು ದೂರು ನೋಂದಾಯಿಸಿ' : 'Confirm & Finalize Complaint Registration'}</span>
          </button>
        </div>
      </div>



      {/* Professional Police Alert Modal */}
      <PoliceModal
        isOpen={alertModalConfig.isOpen}
        onClose={() => setAlertModalConfig(prev => ({ ...prev, isOpen: false }))}
        title={alertModalConfig.title}
        message={alertModalConfig.message}
        variant={alertModalConfig.variant || 'warning'}
        isAlert={true}
      />
    </div>
  );
};

export default RegistrationDraftView;
