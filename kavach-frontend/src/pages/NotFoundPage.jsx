import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { StateEmblem } from '../components/common/StateEmblem';
import { KspLogo } from '../components/common/KspLogo';
import { LanguageSwitch } from '../components/common/LanguageSwitch';
import { ShieldAlert, Home } from 'lucide-react';
import '../styles/variables.css';
import '../styles/global.css';

export const NotFoundPage = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="landing-shell" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header className="landing-header">
        <div className="landing-header-logo">
          <StateEmblem size={44} />
          <div className="landing-header-title-container">
            <span className="landing-header-title">{t('govName')}</span>
            <span className="landing-header-subtitle">{t('appName')}</span>
          </div>
        </div>
        <div className="landing-header-right">
          <LanguageSwitch />
        </div>
      </header>

      {/* Main 404 Card Container */}
      <div 
        style={{
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '2rem',
          background: 'linear-gradient(135deg, var(--color-navy) 0%, var(--color-navy-dark) 100%)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Slanted gold background stripe similar to login page */}
        <div 
          style={{
            position: 'absolute',
            top: 0,
            left: '-10%',
            width: '45%',
            height: '100%',
            background: 'var(--color-saffron)',
            clipPath: 'polygon(0 0, 100% 0, 70% 100%, 0 100%)',
            opacity: 0.1,
            zIndex: 1,
            pointerEvents: 'none'
          }}
        />

        <div 
          className="auth-card" 
          style={{ 
            maxWidth: '560px', 
            zIndex: 2, 
            textAlign: 'center', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center',
            gap: '1.5rem',
            padding: '3rem 2.5rem'
          }}
        >
          <div 
            style={{ 
              display: 'flex', 
              gap: '1rem', 
              alignItems: 'center', 
              justifyContent: 'center',
              backgroundColor: 'rgba(13, 33, 55, 0.05)',
              padding: '1rem 2rem',
              borderRadius: '50px',
              border: '1px solid rgba(212, 134, 11, 0.2)'
            }}
          >
            <KspLogo size={48} />
            <ShieldAlert size={48} style={{ color: 'var(--color-saffron)' }} />
          </div>

          <div>
            <h1 
              style={{ 
                fontSize: '2.2rem', 
                color: 'var(--color-navy)', 
                marginBottom: '0.5rem',
                fontWeight: '800'
              }}
            >
              {t('notFound.title')}
            </h1>
            <h3 
              style={{ 
                color: 'var(--color-text-secondary)', 
                fontSize: '1.1rem',
                fontWeight: '600',
                lineHeight: '1.4'
              }}
            >
              {t('notFound.subtitle')}
            </h3>
            <p 
              style={{ 
                color: 'var(--color-text-light)', 
                fontSize: '13px', 
                marginTop: '0.75rem',
                maxWidth: '400px'
              }}
            >
              {t('notFound.description')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="btn btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              padding: '0.8rem 2rem',
              fontSize: '15px',
              fontWeight: '700',
              marginTop: '0.5rem',
              width: '100%',
              backgroundColor: 'var(--color-navy)',
              color: 'var(--color-white)'
            }}
          >
            <Home size={18} />
            {t('notFound.backToHome')}
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer
        style={{
          backgroundColor: 'var(--color-navy-dark)',
          color: 'rgba(255, 255, 255, 0.6)',
          padding: '1.5rem 2rem',
          fontSize: '12px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          textAlign: 'center',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <span>
          {language === 'kn' ? '© ೨೦೨೬ ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಇಲಾಖೆ.' : '© 2026 Karnataka State Police Department.'}
        </span>
        <span style={{ color: 'var(--color-error)', fontWeight: '500' }}>
          {language === 'kn' ? 'ಭದ್ರತೆ ನೋಂದಣಿ ನಿಯಂತ್ರಣದಲ್ಲಿದೆ' : 'AUTHORIZED ACCESS ONLY — AUDIT TRAILS ACTIVE'}
        </span>
        <span>
          {language === 'kn' ? 'ಆವೃತ್ತಿ ೧.೨.೦' : 'Version 1.2.0'}
        </span>
      </footer>
    </div>
  );
};

export default NotFoundPage;
