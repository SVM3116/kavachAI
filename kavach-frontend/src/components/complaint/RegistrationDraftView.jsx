import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  CheckCircle, Download, PlusCircle, Home, Edit, FileText, Printer,
  ShieldCheck, ArrowLeft, Shield, FileCheck
} from 'lucide-react';
import { fmtIST } from '../../utils/istTime';
import { API_BASE_URL } from '../../config';
import axios from 'axios';
import { useComplaints } from '../../context/ComplaintContext';
import { PoliceWorkstationLoading } from '../common/PoliceWorkstationLoading';

export const RegistrationDraftView = ({ onBack, regDetails, onReset, audioFile }) => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { cases, addCase } = useComplaints();

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [caseRef, setCaseRef] = useState('');
  const [registeredCase, setRegisteredCase] = useState(null);

  const [pdfUrl, setPdfUrl] = useState(null);
  const [loadingPdf, setLoadingPdf] = useState(true);

  const hasRunRef = useRef(false);

  useEffect(() => {
    if (hasRunRef.current) return;
    hasRunRef.current = true;

    const performAutoRegistration = async () => {
      setSaving(true);
      try {
        const savedCase = await addCase(regDetails, audioFile);
        if (savedCase) {
          const ref = savedCase.caseRefNo || savedCase.case_reference_number || 'REGISTERED';
          setCaseRef(ref);
          setRegisteredCase(savedCase);
          setSuccess(true);
          if (window.history && window.history.replaceState) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
      } catch (err) {
        console.error("Error auto-confirming registration:", err);
        alert(language === 'kn' ? "ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ: " + err.message : "Registration failed: " + err.message);
      } finally {
        setSaving(false);
      }
    };
    performAutoRegistration();
  }, []);

  const handleConfirm = async () => {
    setSaving(true);
    try {
      const savedCase = await addCase(regDetails, audioFile);
      if (savedCase && savedCase.caseRefNo) {
        setCaseRef(savedCase.caseRefNo);
        setRegisteredCase(savedCase);
        setSuccess(true);

        if (window.history && window.history.replaceState) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } else {
        throw new Error("Failed to save case record.");
      }
    } catch (err) {
      console.error("Error confirming registration:", err);
      alert(language === 'kn' ? "ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ: " + err.message : "Registration failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePrintLetterPdf = async () => {
    try {
      const payload = {
        ...(registeredCase || regDetails),
        caseRefNo: caseRef || registeredCase?.caseRefNo || regDetails?.caseRefNo || ''
      };
      
      const token = localStorage.getItem('kavach_token');
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/complaint/pdf/letter`,
        payload,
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
        link.download = `complaint_letter_${(caseRef || 'petition').replace(/\//g, '_')}.pdf`;
        link.click();
      }
    } catch (err) {
      console.error("Complaint Letter PDF generation failed:", err);
      alert(language === 'kn' ? "ದೂರು ಪತ್ರ ಪಿಡಿಎಫ್ ರಚಿಸಲು ವಿಫಲವಾಗಿದೆ." : "Failed to generate official Complaint Letter PDF.");
    }
  };

  const handlePrintRegistrationPdf = async () => {
    try {
      const payload = registeredCase || {
        ...regDetails,
        caseRefNo: caseRef
      };
      
      const token = localStorage.getItem('kavach_token');
      const response = await axios.post(
        `${API_BASE_URL}/api/v1/complaint/pdf/registration`,
        payload,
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
        link.download = `complaint_registration_${(caseRef || 'record').replace(/\//g, '_')}.pdf`;
        link.click();
      }
    } catch (err) {
      console.error("PDF registration failed:", err);
      alert(language === 'kn' ? "ಪಿಡಿಎಫ್ ನೋಂದಣಿ ಪ್ರತಿ ರಚಿಸಲು ವಿಫಲವಾಗಿದೆ." : "Failed to generate PDF registration copy.");
    }
  };

  const handlePrintPdf = handlePrintLetterPdf;

  if (saving) {
    return (
      <div className="processing-overlay">
        <div className="loading-spinner"></div>
        <span className="processing-text">
          {language === 'kn' ? 'ದೂರನ್ನು ನೋಂದಾಯಿಸಲಾಗುತ್ತಿದೆ...' : 'Registering Complaint Records...'}
        </span>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px' }}>
          {language === 'kn'
            ? 'ದತ್ತಸಂಚಯಕ್ಕೆ ದೂರಿನ ಮಾಹಿತಿಯನ್ನು ಅಳವಡಿಸಲಾಗುತ್ತಿದೆ. ದಯವಿಟ್ಟು ಕಾಯಿರಿ.'
            : 'Synchronizing record indices and generating official reference logs...'}
        </p>
      </div>
    );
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
        {/* Header with Small Status Indicator */}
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
                <span style={{ fontSize: '10.5px', fontWeight: '600', color: 'var(--color-text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Complaint Status</span>
                <span style={{ background: '#ffffff', color: '#15803d', border: '1px solid #15803d', borderRadius: '4px', padding: '2px 8px', fontSize: '11px', fontWeight: '700', display: 'inline-block' }}>
                  Registered
                </span>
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
      {saving && <PoliceWorkstationLoading mode="register" />}
      
      {/* ── 100% Full-Width PDF Preview Container (Zero Gaps, Zero Redundancy) ───── */}
      {loadingPdf ? (
        <PoliceWorkstationLoading mode="register" />
      ) : pdfUrl ? (
        <div style={{
          width: '100%',
          maxWidth: '100%',
          height: '780px',
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: 'var(--box-shadow-subtle)',
          border: '1px solid var(--color-border)',
          background: '#ffffff',
          marginBottom: '1.5rem'
        }}>
          <iframe
            src={`${pdfUrl}#toolbar=0&navpanes=0`}
            width="100%"
            height="100%"
            style={{ border: 'none', display: 'block' }}
            title="Official Registration PDF Preview"
          />
        </div>
      ) : (
        <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: '#fff', border: '1px solid var(--color-border)', borderRadius: '12px', width: '100%', marginBottom: '1.5rem' }}>
          <span style={{ color: 'var(--color-error)', fontWeight: '600' }}>
            {language === 'kn' ? 'ಕರಡು ಪರಿಶೀಲನೆ ಪ್ರತಿ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ.' : 'Failed to load PDF preview.'}
          </span>
        </div>
      )}

      {/* ── Bottom Action Dock Bar ─────────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        justify: 'space-between',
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
            onClick={handlePrintLetterPdf}
            className="btn btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Printer size={16} />
            <span>{language === 'kn' ? 'ಕರಡು ಪ್ರತಿ ಮುದ್ರಿಸಿ' : 'Print Draft Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="btn btn-secondary"
            style={{
              background: 'var(--color-saffron)',
              color: '#0b192c',
              fontWeight: '800',
              padding: '0.75rem 1.5rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              border: 'none'
            }}
          >
            <ShieldCheck size={18} />
            <span>{language === 'kn' ? 'ಖಚಿತಪಡಿಸಿ ಮತ್ತು ನೋಂದಾಯಿಸಿ' : 'Confirm & Register Complaint'}</span>
          </button>
        </div>
      </div>

    </div>
  );
};

export default RegistrationDraftView;
