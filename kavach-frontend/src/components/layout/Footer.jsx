import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Mic, FileText, Search, Lock, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import PoliceModal from '../common/PoliceModal';
import '../../styles/footer.css';

export const Footer = () => {
  const { language } = useLanguage();
  const [showVersionModal, setShowVersionModal] = useState(false);

  const versionTitle = {
    en: "KARNATAKA STATE POLICE — KAVACH AI v2.2.0 RELEASE SPECIFICATION",
    kn: "ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ — ಕವಚ್ AI ಆವೃತ್ತಿ 2.2.0 ಅಧಿಕೃತ ಬಿಡುಗಡೆ ವಿವರಣೆ"
  };

  const versionDetails = {
    en: (
      <div style={{ textAlign: 'left', fontSize: '13px', lineHeight: '1.6', color: '#334155', width: '100%' }}>
        <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '12px' }}>
          <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13.5px' }}>
            Production Build: <strong>v2.2.0</strong> | GCP Region: <strong>asia-south1 (Mumbai)</strong>
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
            Engineered for Karnataka State Police Station Workstations
          </div>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '8px' }}>
          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Mic size={16} color="#d4860b" /> Direct Verbatim Kannada ASR
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Transcribes oral complaints directly into Kannada script via Vertex AI (Mumbai).
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={16} color="#d4860b" /> Legal Petition Synthesizer
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Auto-drafts official complaint petitions with legal headers and verbatim facts.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Search size={16} color="#d4860b" /> Case Metadata Indexing
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Extracts complainant details, incident date, time, location, and stolen property.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Lock size={16} color="#d4860b" /> Dual OTP Governance
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Mandatory Email & Mobile OTP activation for personnel; Hybrid Mobile OTP / Ink Signature for citizens.
            </div>
          </div>
        </div>

        <div style={{ marginTop: '10px', background: '#f8fafc', padding: '8px 12px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px', color: '#0d2137', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CheckCircle2 size={15} color="#16a34a" /> <strong>Active:</strong> Draft Auto-Save & Resuming | Real-time Multilingual Switcher
        </div>
      </div>
    ),
    kn: (
      <div style={{ textAlign: 'left', fontSize: '13px', lineHeight: '1.6', color: '#334155', width: '100%' }}>
        <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '12px' }}>
          <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13.5px' }}>
            ಉತ್ಪಾದನಾ ಆವೃತ್ತಿ: <strong>v2.2.0</strong> | ಜಿಸಿಪಿ ಪ್ರಾಂತ್ಯ: <strong>asia-south1 (ಮುಂಬೈ)</strong>
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
            ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಠಾಣೆಗಳ ಕೆಲಸದ ಕೇಂದ್ರಗಳಿಗಾಗಿ ಸಿದ್ಧಪಡಿಸಲಾಗಿದೆ
          </div>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '8px' }}>
          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Mic size={16} color="#d4860b" /> ನೇರ ಕನ್ನಡ ಧ್ವನಿ-ಲಿಪಿ (ASR)
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ಮೌಖಿಕ ದೂರುಗಳನ್ನು ಗೂಗಲ್ ಕ್ಲೌಡ್ ಮುಂಬೈ ಮೂಲಕ ನೇರವಾಗಿ ಕನ್ನಡ ಲಿಪಿಗೆ ಪರಿವರ್ತಿಸುತ್ತದೆ.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={16} color="#d4860b" /> ಅಧಿಕೃತ ಕಾನೂನು ದೂರು ಅರ್ಜಿ ರಚನೆ
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ಅಧಿಕೃತ ಶೀರ್ಷಿಕೆಯೊಂದಿಗೆ ಕಾನೂನುಬದ್ಧ ದೂರು ಅರ್ಜಿಗಳನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸಿದ್ಧಪಡಿಸುತ್ತದೆ.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Search size={16} color="#d4860b" /> ಸ್ವಯಂಚಾಲಿತ ಪ್ರಕರಣ ವಿವರ ಸಂಗ್ರಹಣೆ
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ದೂರುದಾರರ ವಿವರ, ಘಟನೆ ದಿನಾಂಕ, ಸಮಯ ಮತ್ತು ಕಳುವಾದ ವಸ್ತುಗಳನ್ನು ದಾಖಲೆಗಳಾಗಿ ವಿಂಗಡಿಸುತ್ತದೆ.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Lock size={16} color="#d4860b" /> ದ್ವಂದ್ವ OTP ಆಡಳಿತ ಮತ್ತು ಸತ್ಯಾಪನೆ
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ಅಧಿಕಾರಿಗಳ ಖಾತೆಗಳಿಗೆ ಇಮೇಲ್ ಮತ್ತು ಮೊಬೈಲ್ OTP ಕಡ್ಡಾಯ ಹಾಗೂ ಸಾರ್ವಜನಿಕರಿಗೆ OTP ಅಥವಾ ಸಹಿ ಆಯ್ಕೆ ಒದಗಿಸುತ್ತದೆ.
            </div>
          </div>
        </div>

        <div style={{ marginTop: '10px', background: '#f8fafc', padding: '8px 12px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px', color: '#0d2137', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CheckCircle2 size={15} color="#16a34a" /> <strong>ಸಕ್ರಿಯ:</strong> ಹಂತಗಳ ಸ್ವಯಂ-ಉಳಿಕೆ ಮತ್ತು ಮುಂದುವರಿಕೆ | ನೈಜ-ಸಮಯದ ದ್ವಿಭಾಷಾ ಬದಲಾವಣೆ
        </div>
      </div>
    )
  };

  return (
    <>
      <footer className="ksp-micro-footer no-print">
        <div className="ksp-micro-footer-container">
          
          {/* Left: Copyright & Branding & Version */}
          <div className="ksp-micro-left" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
            <span>© 2026 {language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KSP)' : 'Karnataka State Police (KSP)'}</span>
            <button 
              className="ksp-version-pill"
              onClick={() => setShowVersionModal(true)}
              title="Click to view v2.2.0 Release Specifications"
            >
              <span className="ksp-version-dot"></span>
              <span>v2.2.0</span>
            </button>
          </div>

          {/* Center: Legal Policy Links */}
          <div className="ksp-micro-center">
            <Link to="/privacy-policy" className="ksp-micro-link">
              {language === 'kn' ? 'ಗೌಪ್ಯತೆ ನೀತಿ' : 'Privacy Policy'}
            </Link>
            <span className="ksp-micro-dot">•</span>
            <Link to="/terms-and-conditions" className="ksp-micro-link">
              {language === 'kn' ? 'ನಿಯಮಗಳು & ಷರತ್ತುಗಳು' : 'Terms & Conditions'}
            </Link>
            <span className="ksp-micro-dot">•</span>
            <Link to="/disclaimer" className="ksp-micro-link">
              {language === 'kn' ? 'ಹಕ್ಕುತ್ಯಾಗ' : 'Disclaimer'}
            </Link>
          </div>

          {/* Right: Technical Support */}
          <div className="ksp-micro-right">
            <span>{language === 'kn' ? 'ಬೆಂಬಲ:' : 'Support:'} +91 7975464020</span>
            <span className="ksp-micro-sep">|</span>
            <span>kavachai.official.ksp@gmail.com</span>
          </div>

        </div>
      </footer>

      {showVersionModal && (
        <PoliceModal
          isOpen={showVersionModal}
          onClose={() => setShowVersionModal(false)}
          variant="info"
          isAlert={true}
          title={versionTitle}
          message={versionDetails}
          confirmLabel={{ en: "Close Specifications", kn: "ವಿವರಣೆ ಮುಚ್ಚಿ" }}
          onConfirm={() => setShowVersionModal(false)}
        />
      )}
    </>
  );
};

export default Footer;
