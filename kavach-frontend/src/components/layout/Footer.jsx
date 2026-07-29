import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Shield } from 'lucide-react';

export const Footer = () => {
  const { language } = useLanguage();

  const text = {
    copyright: {
      en: "© 2026 Karnataka State Police. All Rights Reserved.",
      kn: "© 2026 ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್. ಸರ್ವಾಧಿಕಾರಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ."
    },
    warning: {
      en: "AUTHORIZED PERSONNEL ONLY — ALL ACTIVITIES ARE AUDIT LOGGED",
      kn: "ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿಗೆ ಮಾತ್ರ ಪ್ರವೇಶ — ಎಲ್ಲಾ ಚಟುವಟಿಕೆಗಳನ್ನು ಆಡಿಟ್ ಮಾಡಲಾಗುತ್ತದೆ"
    },
    version: {
      en: "Version 1.8.0 • Support: kavachai.official.ksp@gmail.com",
      kn: "ಆವೃತ್ತಿ 1.8.0 • ಸಹಾಯವಾಣಿ: kavachai.official.ksp@gmail.com"
    }
  };

  return (
    <footer className="footer no-print">
      <div className="footer-left">
        {language === 'kn' ? text.copyright.kn : text.copyright.en}
      </div>
      <div className="footer-center">
        <Shield size={13} className="footer-security-icon" />
        <span>{language === 'kn' ? text.warning.kn : text.warning.en}</span>
      </div>
      <div className="footer-right">
        {language === 'kn' ? text.version.kn : text.version.en}
      </div>
    </footer>
  );
};
export default Footer;
