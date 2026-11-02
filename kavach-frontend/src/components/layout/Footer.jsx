import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, MapPin, Users, Scale, AlertCircle, BookOpen } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import PoliceModal from '../common/PoliceModal';
import '../../styles/footer.css';

export const Footer = () => {
  const { t, language } = useLanguage();
  const [showVersionModal, setShowVersionModal] = useState(false);
  const currentYear = new Date().getFullYear();

  const versionDetails = (
    <div className="ksp-spec-modal-wrap">
      {/* Build Info Header */}
      <div className="ksp-spec-env-banner">
        <div className="ksp-spec-env-title">
          {t('legal.modal.buildInfo')}
        </div>
        <div className="ksp-spec-env-sub">
          {t('legal.modal.buildSub')}
        </div>
      </div>
      
      {/* 4 Verified Workstations Grid */}
      <div className="ksp-spec-grid">
        <div className="ksp-spec-card">
          <div className="ksp-spec-card-head">
            <FileText size={16} color="var(--color-saffron, #d4860b)" />
            {t('legal.modal.ws1Title')}
          </div>
          <div className="ksp-spec-card-body">
            {t('legal.modal.ws1Desc')}
          </div>
        </div>

        <div className="ksp-spec-card">
          <div className="ksp-spec-card-head">
            <MapPin size={16} color="var(--color-saffron, #d4860b)" />
            {t('legal.modal.ws2Title')}
          </div>
          <div className="ksp-spec-card-body">
            {t('legal.modal.ws2Desc')}
          </div>
        </div>

        <div className="ksp-spec-card">
          <div className="ksp-spec-card-head">
            <Scale size={16} color="var(--color-saffron, #d4860b)" />
            {t('legal.modal.ws3Title')}
          </div>
          <div className="ksp-spec-card-body">
            {t('legal.modal.ws3Desc')}
          </div>
        </div>

        <div className="ksp-spec-card">
          <div className="ksp-spec-card-head">
            <Users size={16} color="var(--color-saffron, #d4860b)" />
            {t('legal.modal.ws4Title')}
          </div>
          <div className="ksp-spec-card-body">
            {t('legal.modal.ws4Desc')}
          </div>
        </div>
      </div>

      {/* Pilot Status & Human Verification Notice */}
      <div className="ksp-spec-status-note">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
          <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{t('legal.modal.statusNote')}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <footer className="ksp-micro-footer no-print">
        <div className="ksp-micro-footer-container">
          
          {/* Left: Neutral Platform Attribution & Version */}
          <div className="ksp-micro-left">
            <span>© {currentYear} {t('legal.platformAttribution')}</span>
            <button 
              type="button"
              className="ksp-version-pill"
              onClick={() => setShowVersionModal(true)}
              title="Click to view v2.2.0 Release Specifications"
              aria-label="View Release Specifications v2.2.0"
            >
              <span className="ksp-version-dot" aria-hidden="true"></span>
              <span>v2.2.0</span>
            </button>
          </div>

          {/* Center: Legal Policy Links & User Manual */}
          <nav className="ksp-micro-center" aria-label="Legal and policy links">
            <Link to="/user-manual" className="ksp-micro-link" style={{ color: 'var(--color-saffron, #d4860b)', fontWeight: 650, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <BookOpen size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{language === 'kn' ? 'ಬಳಕೆದಾರ ಕೈಪಿಡಿ' : 'User Manual'}</span>
            </Link>
            <span className="ksp-micro-dot" aria-hidden="true">•</span>
            <Link to="/privacy-policy" className="ksp-micro-link">
              {language === 'kn' ? 'ಗೌಪ್ಯತೆ ನೀತಿ' : 'Privacy Policy'}
            </Link>
            <span className="ksp-micro-dot" aria-hidden="true">•</span>
            <Link to="/terms-and-conditions" className="ksp-micro-link">
              {language === 'kn' ? 'ನಿಯಮಗಳು & ಷರತ್ತುಗಳು' : 'Terms & Conditions'}
            </Link>
            <span className="ksp-micro-dot" aria-hidden="true">•</span>
            <Link to="/disclaimer" className="ksp-micro-link">
              {language === 'kn' ? 'ಹಕ್ಕುತ್ಯಾಗ' : 'Disclaimer'}
            </Link>
          </nav>

          {/* Right: Technical Support Contacts */}
          <div className="ksp-micro-right">
            <a href="tel:+917975464020" className="ksp-contact-link" title="Call technical helpline">
              {language === 'kn' ? 'ಸಹಾಯವಾಣಿ:' : 'Helpline:'} +91 79754 64020
            </a>
            <span className="ksp-micro-sep" aria-hidden="true">|</span>
            <a href="mailto:kavachai.ksp.official@gmail.com" className="ksp-contact-link ksp-contact-email" title="Email technical support">
              kavachai.ksp.official@gmail.com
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
          maxWidth="660px"
          bannerTitle={{ en: t('legal.modal.bannerTitle'), kn: t('legal.modal.bannerTitle') }}
          title={{ en: t('legal.modal.title'), kn: t('legal.modal.title') }}
          message={versionDetails}
          confirmLabel={{ en: t('legal.modal.closeBtn'), kn: t('legal.modal.closeBtn') }}
          onConfirm={() => setShowVersionModal(false)}
        />
      )}
    </>
  );
};

export default Footer;

