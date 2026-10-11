import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitch } from '../components/common/LanguageSwitch';
import { Footer } from '../components/layout/Footer';
import { 
  Shield, ArrowLeft, Lock, FileText, CheckCircle2, 
  Info, Phone, Mail 
} from 'lucide-react';
import '../styles/footer.css';

export const PrivacyPolicyPage = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="ksp-legal-shell">
      {/* ── Top Navigation Bar ────────────────────────────────────────────── */}
      <header className="ksp-legal-top-bar" aria-label="Legal navigation bar">
        <div className="ksp-legal-top-container">
          <button
            type="button"
            onClick={handleBack}
            className="ksp-legal-back-btn"
            aria-label={t('legal.backToPortal')}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{t('legal.backToPortal')}</span>
          </button>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <LanguageSwitch />
          </div>
        </div>
      </header>

      {/* ── Main Legal Document Content ──────────────────────────────────── */}
      <main className="ksp-legal-main">
        {/* Header Hero Card */}
        <div className="ksp-legal-header-card">
          <div className="ksp-legal-header-title-wrap">
            <Shield size={30} style={{ color: 'var(--color-saffron, #d4860b)', flexShrink: 0 }} aria-hidden="true" />
            <h1 className="ksp-legal-header-title">
              {t('legal.privacy.title')}
            </h1>
          </div>
          <p className="ksp-legal-header-subtitle">
            {t('legal.privacy.subtitle')}
          </p>
          <div className="ksp-legal-badge">
            <span className="ksp-version-dot" aria-hidden="true"></span>
            <span>{t('legal.buildBadge')}</span>
          </div>
        </div>

        {/* Document Body Card */}
        <article className="ksp-legal-body-card">
          {/* Formal Review Notice */}
          <div className="ksp-legal-review-banner" role="note">
            <Info size={18} className="ksp-legal-review-icon" aria-hidden="true" />
            <span>{t('legal.reviewNotice')}</span>
          </div>

          {/* Section 1 */}
          <section className="ksp-legal-section">
            <h2 className="ksp-legal-section-title">
              <Lock size={18} style={{ color: 'var(--color-saffron, #d4860b)', flexShrink: 0 }} aria-hidden="true" />
              <span>{t('legal.privacy.sec1Title')}</span>
            </h2>
            <p className="ksp-legal-text">
              {t('legal.privacy.sec1Text')}
            </p>
          </section>

          {/* Section 2 */}
          <section className="ksp-legal-section">
            <h2 className="ksp-legal-section-title">
              <Shield size={18} style={{ color: 'var(--color-saffron, #d4860b)', flexShrink: 0 }} aria-hidden="true" />
              <span>{t('legal.privacy.sec2Title')}</span>
            </h2>
            <p className="ksp-legal-text">
              {t('legal.privacy.sec2Text')}
            </p>
          </section>

          {/* Section 3 */}
          <section className="ksp-legal-section">
            <h2 className="ksp-legal-section-title">
              <FileText size={18} style={{ color: 'var(--color-saffron, #d4860b)', flexShrink: 0 }} aria-hidden="true" />
              <span>{t('legal.privacy.sec3Title')}</span>
            </h2>
            <p className="ksp-legal-text">
              {t('legal.privacy.sec3Text')}
            </p>
          </section>

          {/* Section 4 */}
          <section className="ksp-legal-section">
            <h2 className="ksp-legal-section-title">
              <CheckCircle2 size={18} style={{ color: 'var(--color-saffron, #d4860b)', flexShrink: 0 }} aria-hidden="true" />
              <span>{t('legal.privacy.sec4Title')}</span>
            </h2>
            <p className="ksp-legal-text">
              {t('legal.privacy.sec4Text')}
            </p>
          </section>

          {/* Platform Support Box */}
          <aside className="ksp-legal-support-card" aria-label="Support Information">
            <h3 className="ksp-legal-support-title">
              <Phone size={16} style={{ color: 'var(--color-saffron, #d4860b)' }} aria-hidden="true" />
              <span>{t('legal.supportHeading')}</span>
            </h3>
            <p style={{ margin: '0 0 10px 0', fontSize: '13px', color: '#64748b' }}>
              {t('legal.supportDesc')}
            </p>
            <div className="ksp-legal-support-grid">
              <div className="ksp-legal-support-item">
                <Phone size={14} style={{ color: '#94a3b8' }} aria-hidden="true" />
                <strong>{t('legal.helplineLabel')}</strong>
                <a href="tel:+917975464020" className="ksp-legal-support-link">
                  +91 79754 64020
                </a>
              </div>
              <div className="ksp-legal-support-item">
                <Mail size={14} style={{ color: '#94a3b8' }} aria-hidden="true" />
                <strong>{t('legal.emailLabel')}</strong>
                <a href="mailto:kavachai.ksp.official@gmail.com" className="ksp-legal-support-link">
                  kavachai.ksp.official@gmail.com
                </a>
              </div>
            </div>
          </aside>
        </article>
      </main>

      {/* ── Micro Footer ─────────────────────────────────────────────────── */}
      <Footer />
    </div>
  );
};

export default PrivacyPolicyPage;

