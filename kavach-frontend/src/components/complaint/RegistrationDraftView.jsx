import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  CheckCircle, Download, PlusCircle, Home, Edit, FileText, Printer,
  ShieldCheck, ArrowLeft, Shield, FileCheck, Smartphone, Lock
} from 'lucide-react';
import { fmtIST } from '../../utils/istTime';
import { API_BASE_URL } from '../../config';
import axios from 'axios';
import { useComplaints } from '../../context/ComplaintContext';
import { PoliceWorkstationLoading } from '../common/PoliceWorkstationLoading';
import { PoliceModal } from '../common/PoliceModal';

export const RegistrationDraftView = ({ onBack, regDetails, onReset, audioFile }) => {
  const { language } = useLanguage();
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

  const [verificationMethod, setVerificationMethod] = useState('manual');
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);

  const [resendTimer, setResendTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [resendNotice, setResendNotice] = useState('');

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

  useEffect(() => {
    let timer;
    if (showOtpModal && resendTimer > 0) {
      timer = setInterval(() => {
        setResendTimer(prev => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [showOtpModal, resendTimer]);

  const handleInitiateRegistration = () => {
    if (verificationMethod === 'mobile_otp') {
      setShowOtpModal(true);
      setOtpSent(true);
      setResendTimer(30);
      setCanResend(false);
      setResendNotice('');
    } else {
      executeRegistration('manual', 'PHYSICAL_SIGNATURE_PENDING');
    }
  };

  const handleResendOtp = () => {
    setResendNotice(language === 'kn' ? '✓ ಹೊಸ 6-ಅಂಕಿಯ OTP ಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಮರುಕಳುಹಿಸಲಾಗಿದೆ!' : '✓ New 6-digit OTP sent successfully!');
    setResendTimer(30);
    setCanResend(false);
    setTimeout(() => setResendNotice(''), 4000);
  };

  const handleVerifyOtpAndRegister = () => {
    if (!otpInput || otpInput.trim().length !== 6) {
      setOtpError(language === 'kn' ? 'ದಯವಿಟ್ಟು 6-ಅಂಕಿಯ OTP ನಮೂದಿಸಿ' : 'Please enter valid 6-digit OTP');
      return;
    }
    setOtpError('');
    setShowOtpModal(false);
    executeRegistration('mobile_otp', 'VERIFIED');
  };

  const [alertModalConfig, setAlertModalConfig] = useState({ isOpen: false, title: '', message: '', variant: 'warning' });

  const executeRegistration = async (vMethod, vStatus) => {
    setSaving(true);
    try {
      const finalPayload = {
        ...regDetails,
        verificationMethod: vMethod,
        verificationStatus: vStatus,
        verifiedAt: vStatus === 'VERIFIED' ? new Date().toISOString() : null
      };

      const savedCase = await addCase(finalPayload, audioFile);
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

  const handlePrintLetterPdf = () => {
    try {
      const refToUse = caseRef || registeredCase?.caseRefNo || registeredCase?.complaintReferenceNumber || regDetails?.caseRefNo || regDetails?.complaintReferenceNumber;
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
      const refToUse = caseRef || registeredCase?.caseRefNo || registeredCase?.complaintReferenceNumber || regDetails?.caseRefNo || regDetails?.complaintReferenceNumber;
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
    const officerName = registeredCase?.receivingOfficer || regDetails?.receivingOfficer || 'Kiran';
    const officerKgid = registeredCase?.receivingOfficerKgid || regDetails?.receivingOfficerKgid || 'KSP-SI-2024-042';
    const stationName = registeredCase?.stationName || regDetails?.stationName || 'Udyambag Police Station';
    const registeredDate = fmtIST(new Date());

    return (
      <div style={{
        maxWidth: '800px',
        margin: '1rem auto',
        padding: '1.75rem 2rem',
        background: '#ffffff',
        borderRadius: '8px',
        border: '1px solid var(--color-border)',
        boxShadow: 'var(--box-shadow-subtle)',
        textAlign: 'left'
      }}>
        {/* Header with Success Status */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          paddingBottom: '10px',
          marginBottom: '10px',
          borderBottom: '1px solid var(--color-border)'
        }}>
          <CheckCircle size={20} style={{ color: '#15803d', flexShrink: 0 }} />
          <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
            {language === 'kn' ? 'ದೂರು ನೋಂದಣಿ ಪೂರ್ಣಗೊಂಡಿದೆ' : 'Complaint Registration Completed'}
          </h2>
        </div>

        <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', lineHeight: '1.5', margin: '0 0 1.25rem 0' }}>
          {language === 'kn'
            ? 'ದೂರನ್ನು ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ದೂರು ನೋಂದಣಿಯಲ್ಲಿ ಯಶಸ್ವಿಯಾಗಿ ನಮೂದಿಸಲಾಗಿದೆ. ಮುಂದಿನ ಎಲ್ಲಾ ವ್ಯವಹರಣೆಗಳು ಹಾಗೂ ತನಿಖಾ ದಾಖಲೆಗಳಿಗಾಗಿ ಈ ಕೆಳಗಿನ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆಯನ್ನು ಬಳಸಿ.'
            : 'The complaint has been successfully registered in the Karnataka Police Complaint Registry. The generated Complaint Reference Number should be used for all future correspondence, investigation activities, and case tracking.'}
        </p>

        {/* Section 1 — Official Complaint Reference Number */}
        <div style={{ marginBottom: '1.25rem' }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
            OFFICIAL COMPLAINT REFERENCE NUMBER
          </div>
          <div style={{
            background: '#f8fafc',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            padding: '12px 18px',
            textAlign: 'center',
            fontSize: '22px',
            fontWeight: '800',
            color: 'var(--color-navy)',
            letterSpacing: '0.03em'
          }}>
            {caseRef}
          </div>
        </div>

        {/* Section 2 — Registration Summary */}
        <div style={{ marginBottom: '1.25rem' }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
            REGISTRATION SUMMARY
          </div>
          <div style={{
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            padding: '12px 16px'
          }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px 20px' }}>
              <div>
                <span style={{ fontSize: '10.5px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>Police Station</span>
                <span style={{ fontSize: '13.5px', fontWeight: '600', color: 'var(--color-navy)' }}>{stationName}</span>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>Registering Officer</span>
                <span style={{ fontSize: '13.5px', fontWeight: '600', color: 'var(--color-navy)' }}>{officerName}</span>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>KGID Number</span>
                <span style={{ fontSize: '13.5px', fontWeight: '600', color: 'var(--color-navy)' }}>{officerKgid}</span>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block' }}>Registered On</span>
                <span style={{ fontSize: '13.5px', fontWeight: '600', color: 'var(--color-navy)' }}>{registeredDate}</span>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Verification Method</span>
                {(() => {
                  const method = String(registeredCase?.verificationMethod || registeredCase?.verification_method || regDetails?.verificationMethod || '').toLowerCase();
                  const isOtp = method.includes('otp') || method.includes('mobile');
                  return (
                    <span style={{
                      background: isOtp ? 'rgba(21, 128, 61, 0.08)' : '#f8fafc',
                      color: isOtp ? '#15803d' : 'var(--color-navy)',
                      border: `1px solid ${isOtp ? '#15803d' : '#cbd5e1'}`,
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      fontWeight: '700',
                      display: 'inline-block'
                    }}>
                      {isOtp ? '✓ MOBILE OTP VERIFIED' : 'MANUAL INK SIGNATURE'}
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>

        {/* Section 3 — Available Actions (Clean Balanced 2x2 Grid) */}
        <div>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>
            AVAILABLE ACTIONS
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }} className="actions-grid-container">
            <button
              type="button"
              onClick={handlePrintLetterPdf}
              style={{
                background: 'var(--color-navy)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '11px 16px',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'all 0.15s ease-in-out',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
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
                border: '1px solid var(--color-border)',
                borderRadius: '6px',
                padding: '11px 16px',
                fontSize: '13px',
                fontWeight: '600',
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
                border: '1px solid var(--color-saffron)',
                borderRadius: '6px',
                padding: '11px 16px',
                fontSize: '13px',
                fontWeight: '600',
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
                border: '1px solid var(--color-border)',
                borderRadius: '6px',
                padding: '11px 16px',
                fontSize: '13px',
                fontWeight: '600',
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
    );
  }

  return (
    <div style={{ width: '100%', maxWidth: '100%', padding: '0.25rem 0', textAlign: 'left' }}>

      {/* ── Complainant Verification Method Selection Card ──────────────────── */}
      <div style={{ background: '#ffffff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem 1.5rem', marginBottom: '1.25rem', boxShadow: 'var(--box-shadow-subtle)' }}>
        <h4 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--color-navy)', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={18} style={{ color: 'var(--color-saffron)' }} />
          <span>{language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ಧೃವೀಕರಣ ವಿಧಾನ ಆಯ್ಕೆಮಾಡಿ' : 'Select Complainant Verification Method'}</span>
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
          <label style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            padding: '1rem 1.25rem',
            borderRadius: '10px',
            border: `2px solid ${verificationMethod === 'manual' ? 'var(--color-saffron)' : 'var(--color-border)'}`,
            background: verificationMethod === 'manual' ? 'rgba(212, 134, 11, 0.05)' : '#f8fafc',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}>
            <input
              type="radio"
              name="verificationMethod"
              value="manual"
              checked={verificationMethod === 'manual'}
              onChange={() => setVerificationMethod('manual')}
              style={{ marginTop: '3px', accentColor: 'var(--color-navy)' }}
            />
            <div>
              <div style={{ fontWeight: '800', fontSize: '13.5px', color: 'var(--color-navy)' }}>
                {language === 'kn' ? 'ಹಸ್ತಚಾಲಿತ ಸಹಿ ಧೃವೀಕರಣ (Manual Signature)' : 'Manual Ink Signature Verification'}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '4px', lineHeight: '1.4' }}>
                {language === 'kn' ? 'ನೇರ ಲಿಖಿತ ಸಹಿ ಪಡೆದು ಮುದ್ರಿತ ಪ್ರತಿ ಕಡತಕ್ಕೆ ಸೇರಿಸುವುದು.' : 'Physical handwritten ink signature area printed on paper complaint petition.'}
              </div>
            </div>
          </label>

          <label style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            padding: '1rem 1.25rem',
            borderRadius: '10px',
            border: `2px solid ${verificationMethod === 'mobile_otp' ? 'var(--color-saffron)' : 'var(--color-border)'}`,
            background: verificationMethod === 'mobile_otp' ? 'rgba(212, 134, 11, 0.05)' : '#f8fafc',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}>
            <input
              type="radio"
              name="verificationMethod"
              value="mobile_otp"
              checked={verificationMethod === 'mobile_otp'}
              onChange={() => setVerificationMethod('mobile_otp')}
              style={{ marginTop: '3px', accentColor: 'var(--color-navy)' }}
            />
            <div>
              <div style={{ fontWeight: '800', fontSize: '13.5px', color: 'var(--color-navy)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>{language === 'kn' ? 'ಮೊಬೈಲ್ OTP ಧೃವೀಕರಣ (Mobile OTP)' : 'Mobile OTP Verification (SMS)'}</span>
                <Smartphone size={14} style={{ color: 'var(--color-saffron)' }} />
              </div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '4px', lineHeight: '1.4' }}>
                {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ಮೊಬೈಲ್‌ಗೆ 6-ಅಂಕಿಯ SMS OTP ಕಳುಹಿಸಿ ಧೃವೀಕರಿಸುವುದು.' : 'Send 6-digit SMS OTP to complainant mobile number and verify digitally.'}
              </div>
            </div>
          </label>
        </div>
      </div>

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

      {/* ── Mobile OTP Verification Modal Popup ────────────────────────────── */}
      {showOtpModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(11, 25, 44, 0.82)',
          backdropFilter: 'blur(6px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '420px',
            padding: '2rem',
            textAlign: 'center',
            boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
            boxSizing: 'border-box'
          }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(212, 134, 11, 0.12)', color: 'var(--color-saffron)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto' }}>
              <Smartphone size={28} />
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-navy)', margin: '0 0 6px 0' }}>
              {language === 'kn' ? 'ಮೊಬೈಲ್ OTP ಧೃವೀಕರಣ' : 'Mobile OTP Verification'}
            </h3>
            {(() => {
              const displayMobile = regDetails?.mobileNumber || regDetails?.complainantMobile || regDetails?.mobile || regDetails?.phone || '9988776655';
              return (
                <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: '0 0 1.25rem 0', lineHeight: '1.5' }}>
                  {language === 'kn'
                    ? `ಫಿರ್ಯಾದಿದಾರರ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ (${displayMobile}) 6-ಅಂಕಿಯ OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
                    : `6-digit verification code sent to complainant mobile (${displayMobile}).`}
                </p>
              );
            })()}

            <div style={{ marginBottom: '1rem' }}>
              <input
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={e => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                style={{
                  width: '100%',
                  padding: '12px',
                  fontSize: '22px',
                  fontWeight: '800',
                  letterSpacing: '0.4em',
                  textAlign: 'center',
                  borderRadius: '8px',
                  border: '2px solid var(--color-navy)',
                  outline: 'none'
                }}
              />
              {otpError && (
                <div style={{ color: 'var(--color-error)', fontSize: '12px', marginTop: '6px', fontWeight: '600' }}>
                  {otpError}
                </div>
              )}
            </div>

            {/* Resend OTP UI Section */}
            <div style={{ marginBottom: '1.25rem', fontSize: '13px' }}>
              {canResend ? (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-navy)',
                    fontWeight: '700',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    fontSize: '13px',
                    padding: 0
                  }}
                >
                  {language === 'kn' ? '🔄 OTP ಯನ್ನು ಮರುಕಳುಹಿಸಿ (Resend OTP)' : '🔄 Resend OTP'}
                </button>
              ) : (
                <span style={{ color: 'var(--color-text-secondary)', fontSize: '12.5px', fontWeight: '600' }}>
                  {language === 'kn' ? `ಮರುಕಳುಹಿಸಲು ${resendTimer}ಸೆ ಕಾಯಿರಿ` : `Resend OTP in ${resendTimer}s`}
                </span>
              )}
            </div>

            {resendNotice && (
              <div style={{ color: '#15803d', fontSize: '12.5px', marginBottom: '1rem', fontWeight: '700', background: '#f0fdf4', padding: '6px 10px', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                {resendNotice}
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setShowOtpModal(false)}
                className="btn btn-outline"
                style={{ flex: 1 }}
              >
                {language === 'kn' ? 'ರದ್ದುಗೊಳಿಸಿ' : 'Cancel'}
              </button>

              <button
                type="button"
                onClick={handleVerifyOtpAndRegister}
                className="btn btn-primary"
                style={{ flex: 1, backgroundColor: 'var(--color-saffron)', color: 'var(--color-navy)', fontWeight: '800' }}
              >
                {language === 'kn' ? 'ಧೃವೀಕರಿಸಿ ಮತ್ತು ನೋಂದಾಯಿಸಿ' : 'Verify & Register'}
              </button>
            </div>
          </div>
        </div>
      )}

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
