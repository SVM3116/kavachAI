import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import '../../styles/footer.css';

export const Footer = () => {
  const { language } = useLanguage();

  return (
    <footer className="ksp-micro-footer no-print">
      <div className="ksp-micro-footer-container">
        
        {/* Left: Copyright & Branding */}
        <div className="ksp-micro-left">
          © 2026 {language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KSP)' : 'Karnataka State Police (KSP)'}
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
  );
};

export default Footer;
