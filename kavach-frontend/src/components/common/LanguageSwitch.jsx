import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

export const LanguageSwitch = () => {
  const { language, switchLanguage } = useLanguage();

  return (
    <div className="language-switch-container">
      <button
        type="button"
        onClick={() => switchLanguage('en')}
        className={`language-switch-btn ${language === 'en' ? 'active' : ''}`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => switchLanguage('kn')}
        className={`language-switch-btn ${language === 'kn' ? 'active' : ''}`}
      >
        ಕನ್ನಡ
      </button>
    </div>
  );
};
export default LanguageSwitch;
