import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { StateEmblem } from '../components/common/StateEmblem';
import { KspLogo } from '../components/common/KspLogo';
import { LanguageSwitch } from '../components/common/LanguageSwitch';
import { Footer } from '../components/layout/Footer';
import { 
  Shield, ShieldCheck, FileText, CheckCircle2, Lock, MapPin, 
  Users, Search, Award, Server, Globe, Building2, Check, LockKeyhole
} from 'lucide-react';
import '../styles/variables.css';
import '../styles/global.css';
import '../styles/auth.css';

export const LandingPage = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="landing-shell">
      {/* ── 1. Slim Professional Header ─────────────────────────────────────────── */}
      <header className="landing-header">
        <div className="landing-header-logo">
          <StateEmblem size={38} />
          <div className="landing-header-title-container">
            <span className="landing-header-title">
              {language === 'kn' ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ' : 'Government of Karnataka'}
            </span>
            <span className="landing-header-subtitle">
              {language === 'kn' ? 'ಪೊಲೀಸ್ ಇಲಾಖೆ' : 'Department of Police'}
            </span>
          </div>
        </div>

        <div className="landing-header-right">
          <LanguageSwitch />
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="btn-header-login"
          >
            <ShieldCheck size={15} />
            <span>{language === 'kn' ? 'ಲಾಗಿನ್' : 'Login'}</span>
          </button>
        </div>
      </header>

      {/* ── 2. Clean Official Hero Section ──────────────────────────────────────── */}
      <div className="landing-hero" style={{ backgroundImage: 'url("/Vidhana_Soudha,_front_(01).jpg")' }}>
        <div className="landing-hero-overlay"></div>
        <div className="landing-hero-content">
          <KspLogo size={96} />
          
          <div className="hero-govt-badge">
            {language === 'kn' ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಪೊಲೀಸ್ ಇಲಾಖೆ' : 'Government of Karnataka • Department of Police'}
          </div>

          <h1 className="landing-hero-title">
            {language === 'kn' ? 'ಕವಚ AI' : 'KAVACH AI'}
          </h1>
          <div className="hero-platform-label">
            {language === 'kn' ? 'ಅಧಿಕೃತ ಪೊಲೀಸ್ ದಾಖಲಾತಿ ವ್ಯವಸ್ಥೆ' : 'Official Police Documentation Platform'}
          </div>

          <p className="landing-hero-tagline">
            {language === 'kn'
              ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಇಲಾಖೆಗಾಗಿ ಎಐ-ಆಧಾರಿತ ದೂರು ದಾಖಲಾತಿ ಮತ್ತು ಪೊಲೀಸ್ ವರದಿ ನಿರ್ವಹಣಾ ವ್ಯವಸ್ಥೆ.'
              : 'AI-enabled complaint documentation and police record management platform for Karnataka State Police.'}
          </p>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="btn-hero-login"
          >
            <ShieldCheck size={20} />
            <span>{language === 'kn' ? 'ಅಧಿಕೃತ ಅಧಿಕಾರಿ ಲಾಗಿನ್' : 'Secure Officer Login'}</span>
          </button>

          <div className="hero-micro-notice">
            <LockKeyhole size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '5px' }} />
            <span>
              {language === 'kn'
                ? 'ಆಂತರಿಕ ಸರ್ಕಾರಿ ನೆಟ್‌ವರ್ಕ್ • ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿಗೆ ಮಾತ್ರ'
                : 'Internal Government Network • Authorized Personnel Only'}
            </span>
          </div>
        </div>
      </div>

      {/* ── 3. Platform Overview Grid ────────────────────────────────────────────── */}
      <div className="landing-section-compact" style={{ backgroundColor: '#ffffff' }}>
        <div className="landing-section-inner">
          <h2 className="landing-section-title-clean">
            {language === 'kn' ? 'ಪೋರ್ಟಲ್ ಅವಲೋಕನ' : 'Platform Overview'}
          </h2>

          <div className="overview-4card-grid">
            <div className="overview-card">
              <div className="overview-icon-wrapper"><Shield size={24} /></div>
              <h3 className="overview-card-title">{language === 'kn' ? 'ಅಧಿಕೃತ ಸರ್ಕಾರಿ ವ್ಯವಸ್ಥೆ' : 'Official Government Platform'}</h3>
              <p className="overview-card-desc">
                {language === 'kn'
                  ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳ ಅಧಿಕೃತ ಬಳಕೆಗೆ ಮಾತ್ರ ರೂಪಿಸಲಾಗಿದೆ.'
                  : 'Developed for official operational use by Karnataka State Police personnel.'}
              </p>
            </div>

            <div className="overview-card">
              <div className="overview-icon-wrapper"><FileText size={24} /></div>
              <h3 className="overview-card-title">{language === 'kn' ? 'ಎಐ ದಾಖಲಾತಿ' : 'AI Documentation'}</h3>
              <p className="overview-card-desc">
                {language === 'kn'
                  ? 'ಧ್ವನಿ ಆಧಾರಿತ ಪಠ್ಯ ಸಂಸ್ಕರಣೆ ಮತ್ತು ಸ್ವಯಂಚಾಲಿತ ಕಾನೂನು ಅರ್ಜಿ ರಚನೆ.'
                  : 'Voice-to-text transcript processing & automated legal petition generation.'}
              </p>
            </div>

            <div className="overview-card">
              <div className="overview-icon-wrapper"><CheckCircle2 size={24} /></div>
              <h3 className="overview-card-title">{language === 'kn' ? 'ಸುರಕ್ಷಿತ ದೂರು ನೋಂದಣಿ' : 'Secure Complaint Registration'}</h3>
              <p className="overview-card-desc">
                {language === 'kn'
                  ? 'ತಕ್ಷಣದ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ನೀಡಿಕೆ ಮತ್ತು ದೂರುಗಳ ಖಾಯಂ ನೋಂದಣಿ.'
                  : 'Instant reference log creation and official complaint indexing.'}
              </p>
            </div>

            <div className="overview-card">
              <div className="overview-icon-wrapper"><Lock size={24} /></div>
              <h3 className="overview-card-title">{language === 'kn' ? 'ಆಡಿಟ್ ದಾಖಲೆ ನಿಯಂತ್ರಣ' : 'Immutable Audit Trail'}</h3>
              <p className="overview-card-desc">
                {language === 'kn'
                  ? 'ಸಂಪೂರ್ಣ ಭದ್ರತಾ ಆಡಿಟ್ ವ್ಯವಸ್ಥೆ ಮತ್ತು ಡಿಪಿಡಿಪಿ ಕಾಯ್ದೆ 2023 ನಿಯಮಾವಳಿಗಳು.'
                  : 'Full security audit logging and DPDP Act 2023 compliance.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── 4. System Modules Section ───────────────────────────────────────────── */}
      <div className="landing-section-compact" style={{ backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0' }}>
        <div className="landing-section-inner">
          <h2 className="landing-section-title-clean">
            {language === 'kn' ? 'ಸಿಸ್ಟಮ್ ಮಾಡ್ಯೂಲ್ಗಳು' : 'System Modules'}
          </h2>

          <div className="modules-4card-grid">
            {/* Module 1: Active */}
            <div className="gov-module-card active">
              <div className="gov-module-header">
                <FileText size={26} className="gov-module-icon active" />
                <span className="gov-status-badge active">
                  {language === 'kn' ? 'ಸಕ್ರಿಯ' : 'Active'}
                </span>
              </div>
              <h3 className="gov-module-title">{t('nav.complaints')}</h3>
              <p className="gov-module-desc">
                {language === 'kn'
                  ? 'ಧ್ವನಿ ಆಧಾರಿತ ದೂರು ಸ್ವೀಕಾರ, ಆಡಿಯೋ ಫಿಲ್ಟರಿಂಗ್, ಸ್ವಯಂಚಾಲಿತ ದೂರು ಪತ್ರ ರಚನೆ ಮತ್ತು ದೂರು ದಾಖಲಾತಿ ವ್ಯವಸ್ಥೆ.'
                  : 'Voice statement capture, audio filtering, auto-draft petition generation & registration.'}
              </p>
            </div>

            {/* Module 2 */}
            <div className="gov-module-card coming-soon">
              <div className="gov-module-header">
                <MapPin size={26} className="gov-module-icon" />
                <span className="gov-status-badge muted">
                  {t('comingSoon')}
                </span>
              </div>
              <h3 className="gov-module-title">{t('nav.panchanama')}</h3>
              <p className="gov-module-desc">
                {language === 'kn'
                  ? 'ಸ್ಥಳ ಮಹಜರು ಮಾಹಿತಿ ಸಂಗ್ರಹಣೆ, ಧ್ವನಿ ವಿವರಣೆಗಳ ಪರಿವರ್ತನೆ ಮತ್ತು ಸಿದ್ಧ ಪಂಚನಾಮ ನಕಲು ತಯಾರಿ.'
                  : 'Spot inspection reports, voice description uploads & draft Panchanama documents.'}
              </p>
            </div>

            {/* Module 3 */}
            <div className="gov-module-card coming-soon">
              <div className="gov-module-header">
                <Users size={26} className="gov-module-icon" />
                <span className="gov-status-badge muted">
                  {t('comingSoon')}
                </span>
              </div>
              <h3 className="gov-module-title">{t('nav.witness')}</h3>
              <p className="gov-module-desc">
                {language === 'kn'
                  ? 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆಗಳ ರೆಕಾರ್ಡಿಂಗ್, ಪಠ್ಯ ಪರಿವರ್ತನೆ ಹಾಗೂ ಭಾಷಾಂತರ ಮತ್ತು ಹೇಳಿಕೆ ದೃಢೀಕರಣ ಪತ್ರಗಳು.'
                  : 'Speech-to-text recording of witness statements and structured review sheets.'}
              </p>
            </div>

            {/* Module 4 */}
            <div className="gov-module-card coming-soon">
              <div className="gov-module-header">
                <Search size={26} className="gov-module-icon" />
                <span className="gov-status-badge muted">
                  {t('comingSoon')}
                </span>
              </div>
              <h3 className="gov-module-title">{t('nav.inquest')}</h3>
              <p className="gov-module-desc">
                {language === 'kn'
                  ? 'ಮರಣೋತ್ತರ ತನಿಖಾ ಸ್ಥಳಾವಲೋಕನ ವರದಿ ಮತ್ತು ಪ್ರಾಥಮಿಕ ವರದಿಗಳ ಸಂಕ್ಷಿಪ್ತ ವಿಶ್ಲೇಷಣೆ.'
                  : 'Post-mortem field observations collection and inquest record drafts.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── 5. Platform Capabilities & Security Grid ──────────────────────────────── */}
      <div className="landing-section-compact" style={{ backgroundColor: '#ffffff' }}>
        <div className="landing-section-inner">
          <div className="capabilities-security-dual-grid">
            
            {/* Left: Platform Capabilities */}
            <div>
              <h2 className="landing-section-title-clean-left">
                {language === 'kn' ? 'ವ್ಯವಸ್ಥೆಯ ಸಾಮರ್ಥ್ಯಗಳು' : 'Platform Capabilities'}
              </h2>
              <div className="capabilities-checklist-grid">
                {[
                  { en: "Kannada & English Support", kn: "ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್ ಬೆಂಬಲ" },
                  { en: "AI Speech Recognition (ASR)", kn: "ಎಐ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ (ASR)" },
                  { en: "DeepFilterNet Noise Cleaning", kn: "ಶಬ್ದ ಶೋಧನೆ ಮತ್ತು ಸ್ಪಷ್ಟೀಕರಣ" },
                  { en: "Automatic Complaint Drafting", kn: "ಸ್ವಯಂಚಾಲಿತ ಅರ್ಜಿ ರಚನೆ" },
                  { en: "Complaint Registration & Index", kn: "ದೂರು ನೋಂದಣಿ ಮತ್ತು ಸೂಚಿ" },
                  { en: "Secure PDF Generation", kn: "ಸುರಕ್ಷಿತ ಪಿಡಿಎಫ್ ಪ್ರತಿ ಸಿದ್ಧತೆ" },
                  { en: "Officer Authentication & Roles", kn: "ಅಧಿಕಾರಿಗಳ ಲಾಗಿನ್ ಮತ್ತು ಭದ್ರತೆ" },
                  { en: "Immutable Audit Logs", kn: "ಆಡಿಟ್ ದಾಖಲೆ ನಿಯಂತ್ರಣ" }
                ].map((item, idx) => (
                  <div key={idx} className="capability-check-item">
                    <CheckCircle2 size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
                    <span>{language === 'kn' ? item.kn : item.en}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Security & Compliance */}
            <div>
              <h2 className="landing-section-title-clean-left">
                {language === 'kn' ? 'ಭದ್ರತೆ ಮತ್ತು ಅನುಸರಣೆ' : 'Security & Compliance'}
              </h2>
              <div className="security-6card-grid">
                {[
                  { titleEn: "BNS Framework", titleKn: "ಬಿಎನ್‌ಎಸ್ ಕಾಯ್ದೆ", descEn: "Aligned with legal procedure standards.", descKn: "ಕಾನೂನು ನಿಯಮಾವಳಿಗಳಿಗೆ ಅನುಗುಣವಾಗಿದೆ." },
                  { titleEn: "DPDP Act Compliance", titleKn: "ಡಿಪಿಡಿಪಿ ಕಾಯ್ದೆ 2023", descEn: "Digital Personal Data Protection compliant.", descKn: "ವೈಯಕ್ತಿಕ ದತ್ತಾಂಶ ರಕ್ಷಣೆ ಕಾಯ್ದೆಗೆ ಒಳಪಟ್ಟಿದೆ." },
                  { titleEn: "Audit Logging Enabled", titleKn: "ಆಡಿಟ್ ಲಾಗ್‌ ಸಕ್ರಿಯ", descEn: "Every action is immutably logged.", descKn: "ಎಲ್ಲಾ ಚಟುವಟಿಕೆಗಳನ್ನು ದಾಖಲಿಸಲಾಗುತ್ತದೆ." },
                  { titleEn: "Official Police Network", titleKn: "ಅಧಿಕೃತ ಪೊಲೀಸ್ ನೆಟ್‌ವರ್ಕ್", descEn: "Restricted to authorized personnel.", descKn: "ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿಗೆ ಮಾತ್ರ ಪ್ರವೇಶ." },
                  { titleEn: "Officer Authentication", titleKn: "ಅಧಿಕಾರಿಗಳ ಲಾಗಿನ್ ಭದ್ರತೆ", descEn: "Multi-factor token security.", descKn: "ಟೋಕನ್ ಆಧಾರಿತ ಭದ್ರತಾ ಲಾಗಿನ್." },
                  { titleEn: "Tamper-Resistant Records", titleKn: "ಸುರಕ್ಷಿತ ದಾಖಲಾತಿ", descEn: "Cryptographic record indexing.", descKn: "ಖಾಯಂ ಡಿಜಿಟಲ್ ಸೂಚಿ ಮತ್ತು ಸಂಗ್ರಹಣೆ." }
                ].map((sc, idx) => (
                  <div key={idx} className="security-compact-card">
                    <h4 className="security-card-title">{language === 'kn' ? sc.titleKn : sc.titleEn}</h4>
                    <p className="security-card-desc">{language === 'kn' ? sc.descKn : sc.descEn}</p>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* ── 6. Deployment Information Panel ──────────────────────────────────────── */}
      <div className="landing-section-compact" style={{ backgroundColor: '#0b192c', color: '#ffffff' }}>
        <div className="landing-section-inner">
          <div className="deployment-panel">
            <div className="deployment-col">
              <span className="deployment-label">{language === 'kn' ? 'ಸಂಸ್ಥೆ' : 'Organization'}</span>
              <span className="deployment-val">{language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್' : 'Karnataka State Police'}</span>
            </div>
            <div className="deployment-col">
              <span className="deployment-label">{language === 'kn' ? 'ವ್ಯಾಪ್ತಿ' : 'Coverage'}</span>
              <span className="deployment-val">{language === 'kn' ? 'ರಾಜ್ಯಾದ್ಯಂತ (ಎಲ್ಲಾ ಠಾಣೆಗಳು)' : 'Statewide (All Stations)'}</span>
            </div>
            <div className="deployment-col">
              <span className="deployment-label">{language === 'kn' ? 'ಬಳಕೆ ಜಾಲ' : 'Usage'}</span>
              <span className="deployment-val">{language === 'kn' ? 'ಆಂತರಿಕ ಸರ್ಕಾರಿ ನೆಟ್‌ವರ್ಕ್' : 'Internal Government Network'}</span>
            </div>
            <div className="deployment-col">
              <span className="deployment-label">{language === 'kn' ? 'ಅಧಿಕೃತ ಬಳಕೆದಾರರು' : 'Authorized Users'}</span>
              <span className="deployment-val">{language === 'kn' ? 'ಪೋಲೀಸ್ ಸಿಬ್ಬಂದಿ ಮಾತ್ರ' : 'Police Personnel Only'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 7. Official Notice Strip & Footer ─────────────────────────────────────── */}
      <div className="landing-notice-strip">
        <span className="landing-notice-warning">
          {language === 'kn'
            ? 'ಎಚ್ಚರಿಕೆ: ಇದು ಅಧಿಕೃತ ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಸಿಬ್ಬಂದಿ ಬಳಕೆಗೆ ಮಾತ್ರ ಮೀಸಲಾಗಿದೆ. ಅನಧಿಕೃತ ಪ್ರವೇಶವನ್ನು ಐಟಿ ಕಾಯ್ದೆ 2000 ಅಡಿಯಲ್ಲಿ ಶಿಕ್ಷಿಸಲಾಗುವುದು.'
            : 'Warning: This portal is for authorized Karnataka Police personnel only. Unauthorized access is punishable under the Information Technology Act, 2000.'}
        </span>
      </div>

      {/* Reusing standard official workstation footer */}
      <Footer />
    </div>
  );
};

export default LandingPage;
