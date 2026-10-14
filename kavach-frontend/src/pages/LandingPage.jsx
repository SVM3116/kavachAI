import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { StateEmblem } from '../components/common/StateEmblem';
import { KspLogo } from '../components/common/KspLogo';
import { LanguageSwitch } from '../components/common/LanguageSwitch';
import { Footer } from '../components/layout/Footer';
import { 
  Shield, ShieldCheck, FileText, MapPin, Users, Search, 
  ArrowRight, ChevronDown, Scale, AlertTriangle, BookOpen 
} from 'lucide-react';

export const LandingPage = () => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();

  const officerName = user 
    ? (language === 'kn' ? (user.nameKn || user.name || 'ಅಧಿಕಾರಿ') : (user.name || 'Officer')) 
    : '';

  const handleAuthAction = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/login');
    }
  };

  const handleModuleAction = (path) => {
    if (user) {
      navigate(path);
    } else {
      // Direct navigation to /login without unsupported redirect queries
      navigate('/login');
    }
  };

  const scrollToWorkstations = () => {
    const el = document.getElementById('workstations-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="gov-landing-shell">
      {/* ── Unified Government Portal Header (Fixed) ─────────────────────── */}
      <header className="gov-portal-header">
        <div className="gov-header-container">
          {/* Left: Official Emblem & Branding */}
          <div className="gov-header-brand">
            <div className="gov-header-emblems">
              <StateEmblem size={28} className="gov-state-emblem" />
              <KspLogo size={36} className="gov-header-ksp-logo" />
            </div>
            <div className="gov-header-titles">
              <div className="gov-header-title-row">
                <span className="gov-header-main-title">
                  {language === 'kn' ? 'ಕವಚ AI' : 'KAVACH AI'}
                </span>
                <span className="gov-header-ksp-tag">
                  {language === 'kn' ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್' : 'Karnataka Police'}
                </span>
              </div>
              <span className="gov-header-subtitle">
                <span className="gov-header-subtitle-full">
                  {language === 'kn' 
                    ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಪೊಲೀಸ್ ಠಾಣಾ ದಾಖಲಾತಿ ವ್ಯವಸ್ಥೆ' 
                    : 'Government of Karnataka • Police Station Documentation Platform'}
                </span>
                <span className="gov-header-subtitle-mid">
                  {language === 'kn' 
                    ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಪೊಲೀಸ್ ದಾಖಲಾತಿ' 
                    : 'Govt. of Karnataka • Police Documentation'}
                </span>
                <span className="gov-header-subtitle-short">
                  {language === 'kn' 
                    ? 'ಪೊಲೀಸ್ ದಾಖಲಾತಿ' 
                    : 'Police Platform'}
                </span>
              </span>
            </div>
          </div>

          {/* Right: Language Switch + User Manual + Pilot Pill + Auth Action */}
          <div className="gov-header-actions">
            <div className="gov-header-lang-wrapper">
              <LanguageSwitch />
            </div>

            <button 
              type="button" 
              onClick={() => navigate('/user-manual')} 
              className="gov-header-manual-btn"
              title={language === 'kn' ? 'ಬಳಕೆದಾರ ಕೈಪಿಡಿ ತೆರೆಯಿರಿ' : 'Open User Manual'}
            >
              <BookOpen size={14} />
              <span className="gov-header-manual-text-full">{language === 'kn' ? 'ಬಳಕೆದಾರ ಕೈಪಿಡಿ' : 'User Manual'}</span>
              <span className="gov-header-manual-text-short">{language === 'kn' ? 'ಕೈಪಿಡಿ' : 'Manual'}</span>
            </button>

            <span className="gov-pilot-pill">
              {t('landing.pilotBadge')}
            </span>

            {user ? (
              <button 
                type="button" 
                onClick={handleAuthAction} 
                className="gov-btn-auth"
                title={language === 'kn' ? 'ಠಾಣಾ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ' : 'Open Station Dashboard'}
              >
                <Shield size={16} className="gov-btn-auth-icon" />
                <span className="gov-btn-text-full">{t('landing.stationDashboard')} — {officerName}</span>
                <span className="gov-btn-text-short">{language === 'kn' ? 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Dashboard'}</span>
              </button>
            ) : (
              <button 
                type="button" 
                onClick={handleAuthAction} 
                className="gov-btn-auth"
                title={language === 'kn' ? 'ಅಧಿಕಾರಿ ಲಾಗಿನ್ ಪುಟಕ್ಕೆ ಹೋಗಿ' : 'Officer Login'}
              >
                <ShieldCheck size={16} className="gov-btn-auth-icon" />
                <span className="gov-btn-text-full">{t('landing.officerLogin')}</span>
                <span className="gov-btn-text-short">{language === 'kn' ? 'ಲಾಗಿನ್' : 'Login'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── 3. Cinematic Vidhana Soudha Hero Section ─────────────────────────── */}
      <section className="gov-hero-cinematic">
        <div className="gov-hero-overlay"></div>
        <div className="gov-hero-inner">
          <div className="gov-hero-logo-box">
            <KspLogo size={76} />
          </div>

          <span className="gov-hero-eyebrow">
            {t('landing.heroEyebrow')}
          </span>

          <h1 className="gov-hero-main-title">
            {language === 'kn' ? 'ಕವಚ AI' : 'KAVACH AI'}
          </h1>

          <div className="gov-hero-subhead">
            {t('landing.heroTitle')}
          </div>

          <p className="gov-hero-desc">
            {t('landing.heroDesc')}
          </p>

          <div className="gov-hero-controls">
            <button 
              type="button" 
              onClick={handleAuthAction} 
              className="gov-btn-primary-hero"
            >
              <ShieldCheck size={18} />
              <span>{user ? t('landing.stationDashboard') : t('landing.officerLogin')}</span>
              <ArrowRight size={15} />
            </button>

            <button 
              type="button" 
              onClick={() => navigate('/user-manual')} 
              className="gov-btn-manual-hero"
              title={language === 'kn' ? 'ಸಂಪೂರ್ಣ ಸಂವಾದಾತ್ಮಕ ಬಳಕೆದಾರ ಕೈಪಿಡಿ' : 'Interactive User Manual'}
            >
              <BookOpen size={17} />
              <span>{language === 'kn' ? 'ಬಳಕೆದಾರ ಕೈಪಿಡಿ' : 'User Manual'}</span>
            </button>

            <button 
              type="button" 
              onClick={scrollToWorkstations} 
              className="gov-btn-secondary-hero"
            >
              <span>{t('landing.exploreWorkstations')}</span>
              <ChevronDown size={15} />
            </button>
          </div>

          <div className="gov-hero-statutory-strip">
            <span className="gov-stat-tag">{t('landing.secFir')}</span>
            <span className="gov-stat-tag">{t('landing.secPanchanama')}</span>
            <span className="gov-stat-tag">{t('landing.secInquest')}</span>
            <span className="gov-stat-tag">{t('landing.secWitness')}</span>
          </div>
        </div>
      </section>

      {/* ── 4. Four Core Workstations Section (Primary Focus) ─────────────────── */}
      <section id="workstations-section" className="gov-workstations-section">
        <div className="gov-section-container">
          <div className="gov-section-header">
            <div className="gov-section-eyebrow">
              {language === 'kn' ? 'ತನಿಖಾ ಕಾರ್ಯಸ್ಥಳಗಳು' : 'INVESTIGATIVE WORKSTATIONS'}
            </div>
            <h2 className="gov-section-title">
              {t('landing.workstationsTitle')}
            </h2>
            <p className="gov-section-subtitle">
              {t('landing.workstationsSubtitle')}
            </p>
          </div>

          <div className="gov-workstations-grid">
            {/* Workstation 1: Citizen Complaint & FIR */}
            <div className="gov-workstation-card">
              <div className="gov-card-top">
                <div className="gov-card-badge-row">
                  <div className="gov-card-icon-box">
                    <FileText size={22} />
                  </div>
                  <span className="gov-stat-ref-badge">{t('landing.modules.complaint.ref')}</span>
                </div>
                <h3 className="gov-card-title">{t('landing.modules.complaint.title')}</h3>
                <p className="gov-card-desc">{t('landing.modules.complaint.desc')}</p>
                <div className="gov-card-output-tag">
                  {t('landing.modules.complaint.output')}
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => handleModuleAction('/complaints')} 
                className="gov-card-action-btn"
              >
                <span>{user ? t('landing.launchWorkstation') : t('landing.accessWorkstation')}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Workstation 2: Crime Scene Panchanama */}
            <div className="gov-workstation-card">
              <div className="gov-card-top">
                <div className="gov-card-badge-row">
                  <div className="gov-card-icon-box">
                    <MapPin size={22} />
                  </div>
                  <span className="gov-stat-ref-badge">{t('landing.modules.panchanama.ref')}</span>
                </div>
                <h3 className="gov-card-title">{t('landing.modules.panchanama.title')}</h3>
                <p className="gov-card-desc">{t('landing.modules.panchanama.desc')}</p>
                <div className="gov-card-output-tag">
                  {t('landing.modules.panchanama.output')}
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => handleModuleAction('/panchanama')} 
                className="gov-card-action-btn"
              >
                <span>{user ? t('landing.launchWorkstation') : t('landing.accessWorkstation')}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Workstation 3: Form 145 Inquest Report */}
            <div className="gov-workstation-card">
              <div className="gov-card-top">
                <div className="gov-card-badge-row">
                  <div className="gov-card-icon-box">
                    <Search size={22} />
                  </div>
                  <span className="gov-stat-ref-badge">{t('landing.modules.inquest.ref')}</span>
                </div>
                <h3 className="gov-card-title">{t('landing.modules.inquest.title')}</h3>
                <p className="gov-card-desc">{t('landing.modules.inquest.desc')}</p>
                <div className="gov-card-output-tag">
                  {t('landing.modules.inquest.output')}
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => handleModuleAction('/inquest')} 
                className="gov-card-action-btn"
              >
                <span>{user ? t('landing.launchWorkstation') : t('landing.accessWorkstation')}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Workstation 4: Witness Statement */}
            <div className="gov-workstation-card">
              <div className="gov-card-top">
                <div className="gov-card-badge-row">
                  <div className="gov-card-icon-box">
                    <Users size={22} />
                  </div>
                  <span className="gov-stat-ref-badge">{t('landing.modules.witness.ref')}</span>
                </div>
                <h3 className="gov-card-title">{t('landing.modules.witness.title')}</h3>
                <p className="gov-card-desc">{t('landing.modules.witness.desc')}</p>
                <div className="gov-card-output-tag">
                  {t('landing.modules.witness.output')}
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => handleModuleAction('/witness')} 
                className="gov-card-action-btn"
              >
                <span>{user ? t('landing.launchWorkstation') : t('landing.accessWorkstation')}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. Standardized Documentation Lifecycle Workflow ─────────────────── */}
      <section className="gov-workflow-section">
        <div className="gov-section-container">
          <div className="gov-section-header">
            <div className="gov-section-eyebrow">
              {language === 'kn' ? 'ಪ್ರಕ್ರಿಯಾ ಹಂತಗಳು' : 'STANDARDIZED LIFECYCLE'}
            </div>
            <h2 className="gov-section-title">
              {t('landing.workflow.title')}
            </h2>
            <p className="gov-section-subtitle">
              {t('landing.workflow.subtitle')}
            </p>
          </div>

          <div className="gov-workflow-grid">
            <div className="gov-workflow-step-card">
              <div className="gov-step-number-pill">1</div>
              <h4 className="gov-step-title">{t('landing.workflow.step1Title')}</h4>
              <p className="gov-step-desc">{t('landing.workflow.step1Desc')}</p>
            </div>

            <div className="gov-workflow-step-card">
              <div className="gov-step-number-pill">2</div>
              <h4 className="gov-step-title">{t('landing.workflow.step2Title')}</h4>
              <p className="gov-step-desc">{t('landing.workflow.step2Desc')}</p>
            </div>

            <div className="gov-workflow-step-card">
              <div className="gov-step-number-pill">3</div>
              <h4 className="gov-step-title">{t('landing.workflow.step3Title')}</h4>
              <p className="gov-step-desc">{t('landing.workflow.step3Desc')}</p>
            </div>

            <div className="gov-workflow-step-card">
              <div className="gov-step-number-pill">4</div>
              <h4 className="gov-step-title">{t('landing.workflow.step4Title')}</h4>
              <p className="gov-step-desc">{t('landing.workflow.step4Desc')}</p>
            </div>
          </div>

          {/* Mandatory Single Human Officer Primacy Callout */}
          <div className="gov-human-primacy-banner">
            <Scale size={24} className="gov-primacy-icon" />
            <div className="gov-primacy-content">
              <strong>{language === 'kn' ? 'ಮಾನವ ಅಧಿಕಾರಿಯ ಪ್ರಾಮುಖ್ಯತೆ:' : 'Human Officer Primacy:'}</strong>{' '}
              {t('landing.humanPrimacyNotice')}
            </div>
          </div>
        </div>
      </section>

      {/* ── 6. Statutory IT Act Legal Caution Banner ─────────────────────────── */}
      <div className="gov-caution-strip">
        <div className="gov-caution-container">
          <AlertTriangle size={18} className="gov-caution-icon" />
          <span>{t('landing.statutoryWarningText')}</span>
        </div>
      </div>

      {/* ── 7. Standard Government Footer ────────────────────────────────────── */}
      <Footer />
    </div>
  );
};

export default LandingPage;
