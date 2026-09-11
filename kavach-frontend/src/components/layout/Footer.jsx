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
    kn: "ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ — ಕವಚ AI ಆವೃತ್ತಿ 2.2.0 ಅಧಿಕೃತ ಬಿಡುಗಡೆ ವಿವರಣೆ"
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
              <Mic size={16} color="#d4860b" /> Tri-Lingual Audio ASR Engine
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Transcribes oral complaints directly in Kannada, English, or Hindi via Police Station ASR Engine.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={16} color="#d4860b" /> Legal Petition Synthesizer
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Auto-drafts official complaint petitions in Kannada, English, or Hindi with legal headers and facts.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Search size={16} color="#d4860b" /> Mandatory Kannada Indexing
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Extracts complainant name, address, location, and description strictly in Kannada script ONLY.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Shield size={16} color="#d4860b" /> Direct Station Registration
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              Streamlined direct case registration with automatic draft promotion and citizen Mobile OTP gating removed.
            </div>
          </div>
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
              <Mic size={16} color="#d4860b" /> ತ್ರಿಭಾಷಾ ಧ್ವನಿ ಗ್ರಹಣೆ (ASR)
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ಮೌಖಿಕ ದೂರುಗಳನ್ನು ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಹಿಂದಿ ಭಾಷೆಗಳಲ್ಲಿ ಧ್ವನಿಯಿಂದ ನೇರವಾಗಿ ಲಿಪ್ಯಂತರಗೊಳಿಸುತ್ತದೆ.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={16} color="#d4860b" /> ಅಧಿಕೃತ ಕಾನೂನು ದೂರು ಅರ್ಜಿ ರಚನೆ
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಹಿಂದಿ ಭಾಷೆಗಳಲ್ಲಿ ಶೀರ್ಷಿಕೆಯೊಂದಿಗೆ ಕಾನೂನುಬದ್ಧ ದೂರು ಅರ್ಜಿಗಳನ್ನು ಸಿದ್ಧಪಡಿಸುತ್ತದೆ.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Search size={16} color="#d4860b" /> ಕಡ್ಡಾಯ ಕನ್ನಡ ಪ್ರಕರಣ ವಿವರ ಸಂಗ್ರಹಣೆ
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ದೂರುದಾರರ ಹೆಸರು, ವಿಳಾಸ, ಸ್ಥಳ ಮತ್ತು ವಿವರಗಳನ್ನು ಕಡ್ಡಾಯವಾಗಿ ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ ಮಾತ್ರ ಸಂಗ್ರಹಿಸುತ್ತದೆ.
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: '700', color: '#0d2137', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Shield size={16} color="#d4860b" /> ನೇರ ಠಾಣಾ ದೂರು ನೋಂದಣಿ
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
              ಮೊಬೈಲ್ OTP ತಡೆಯನ್ನು ತೆಗೆದುಹಾಕಿ ನೇರ ಪ್ರಕರಣ ನೋಂದಣಿ ಮತ್ತು ಸ್ವಯಂಚಾಲಿತ ಕರಡು ನವೀಕರಣ.
            </div>
          </div>
        </div>
      </div>
    )
  };

  return (
    <>
      <footer className="ksp-micro-footer no-print">
        <div className="ksp-micro-footer-container">
          
          {/* Left: Copyright & Branding & Version */}
          <div className="ksp-micro-left">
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
            <a href="tel:+917975464020" className="ksp-contact-link">
              {language === 'kn' ? 'ಬೆಂಬಲ:' : 'Support:'} +91 7975464020
            </a>
            <span className="ksp-micro-sep">|</span>
            <a href="mailto:kavachai.official.ksp@gmail.com" className="ksp-contact-link ksp-contact-email">
              kavachai.official.ksp@gmail.com
            </a>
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
