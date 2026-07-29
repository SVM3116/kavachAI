import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { ShieldAlert } from 'lucide-react';

export const ComingSoon = ({ moduleName }) => {
  const { t, language } = useLanguage();

  const moduleTitles = {
    panchanama: { en: "Panchanama Generation System", kn: "ಪಂಚನಾಮ ರಚನಾ ವ್ಯವಸ್ಥೆ" },
    witness: { en: "Witness Statement System", kn: "ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ವ್ಯವಸ್ಥೆ" },
    inquest: { en: "Inquest Report System", kn: "ತನಿಖಾ ವರದಿ ವ್ಯವಸ್ಥೆ" }
  };

  const currentTitle = moduleTitles[moduleName] || { en: moduleName, kn: moduleName };
  const title = language === 'kn' ? currentTitle.kn : currentTitle.en;

  const descEn = "This module is under development and will be available in the next release.";
  const descKn = "ಈ ಮಾಡ್ಯೂಲ್ ಅಭಿವೃದ್ಧಿ ಹಂತದಲ್ಲಿದೆ ಮತ್ತು ಮುಂದಿನ ಆವೃತ್ತಿಯಲ್ಲಿ ಲಭ್ಯವಿರುತ್ತದೆ.";

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '60vh',
        textAlign: 'center',
        padding: '2rem',
        backgroundColor: 'var(--color-white)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--border-radius)',
        boxShadow: 'var(--box-shadow-subtle)',
      }}
    >
      <ShieldAlert size={64} color="var(--color-navy)" style={{ marginBottom: '1.5rem' }} />
      <h2 style={{ color: 'var(--color-navy)', fontSize: '24px', fontWeight: '700', marginBottom: '0.5rem' }}>
        {title}
      </h2>
      <h3 style={{ color: 'var(--color-saffron)', fontSize: '18px', fontWeight: '600', marginBottom: '1rem' }}>
        {t('comingSoon')}
      </h3>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', maxWidth: '400px', marginBottom: '2rem', lineHeight: '1.6' }}>
        {language === 'kn' ? descKn : descEn}
      </p>
      <Link to="/dashboard" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
        {t('backToDashboard')}
      </Link>
    </div>
  );
};
export default ComingSoon;
