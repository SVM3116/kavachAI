import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { StateEmblem } from '../components/common/StateEmblem';
import { KspLogo } from '../components/common/KspLogo';
import { LanguageSwitch } from '../components/common/LanguageSwitch';
import { MANUAL_SCREENS } from '../data/userManualData';
import '../styles/userManual.css';
import { 
  BookOpen, Search, ShieldCheck, FileText, MapPin, Users, 
  Maximize2, X, ChevronRight, ArrowLeft, HelpCircle, Phone, 
  Mail, Printer, Menu, AlertCircle, Compass, FileCheck,
  Cpu, CheckCircle2, ChevronUp, Layers
} from 'lucide-react';

export const UserManualPage = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState('perimeter');
  const [zoomImage, setZoomImage] = useState(null);
  const [zoomTitle, setZoomTitle] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const isKn = language === 'kn';

  // Monitor scroll for back to top button
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowBackToTop(true);
      } else {
        setShowBackToTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Keyboard escape for modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && zoomImage) {
        setZoomImage(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoomImage]);

  // Table of Contents definition
  const chapters = useMemo(() => [
    {
      id: 'perimeter',
      num: '01',
      title: isKn ? '1. ಗೇಟ್‌ವೇ ಮತ್ತು ಠಾಣಾ ನಿಯಂತ್ರಣ' : '1. Perimeter, Access & Station Command',
      badge: isKn ? '3 ಸ್ಕ್ರೀನ್‌ಗಳು' : '3 Screens',
      icon: <ShieldCheck size={16} />,
      screensCount: 3
    },
    {
      id: 'complaint',
      num: '02',
      title: isKn ? '2. ಮಾಡ್ಯೂಲ್ 1: ದೂರು ಮತ್ತು ಎಫ್‌ಐಆರ್ (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 173)' : '2. Module 1: Complaint & FIR (BNSS Sec 173)',
      badge: isKn ? '6 ಸ್ಕ್ರೀನ್‌ಗಳು' : '6 Screens',
      icon: <FileText size={16} />,
      screensCount: 6
    },
    {
      id: 'panchanama',
      num: '03',
      title: isKn ? '3. ಮಾಡ್ಯೂಲ್ 2: ಸ್ಥಳ ಪಂಚನಾಮೆ (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 105, 176)' : '3. Module 2: Spot Panchanama (BNSS Sec 105, 176)',
      badge: isKn ? '8 ಸ್ಕ್ರೀನ್‌ಗಳು' : '8 Screens',
      icon: <MapPin size={16} />,
      screensCount: 8
    },
    {
      id: 'inquest',
      num: '04',
      title: isKn ? '4. ಮಾಡ್ಯೂಲ್ 3: ಇನ್ಕ್ವೆಸ್ಟ್ ಫಾರ್ಮ್ 145 (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 194)' : '4. Module 3: Inquest Form 145 (BNSS Sec 194)',
      badge: isKn ? '7 ಸ್ಕ್ರೀನ್‌ಗಳು' : '7 Screens',
      icon: <FileCheck size={16} />,
      screensCount: 7
    },
    {
      id: 'witness',
      num: '05',
      title: isKn ? '5. ಮಾಡ್ಯೂಲ್ 4: ಸಾಕ್ಷಿ ಹೇಳಿಕೆ (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 180)' : '5. Module 4: Witness Statements (BNSS Sec 180)',
      badge: isKn ? '7 ಸ್ಕ್ರೀನ್‌ಗಳು' : '7 Screens',
      icon: <Users size={16} />,
      screensCount: 7
    },
    {
      id: 'developer',
      num: '06',
      title: isKn ? '6. ಸಿಸ್ಟಮ್ ಎಂಜಿನಿಯರಿಂಗ್ & ಕ್ಲೌಡ್ ಮಾನಿಟರಿಂಗ್' : '6. System Telemetry & Cloud Diagnostics',
      badge: isKn ? '2 ಸ್ಕ್ರೀನ್‌ಗಳು' : '2 Screens',
      icon: <Cpu size={16} />,
      screensCount: 2
    },
    {
      id: 'field-tips',
      num: '07',
      title: isKn ? '7. ಆಡಿಯೋ ಮಾರ್ಗಸೂಚಿ & ಕ್ಷೇತ್ರ ಸಲಹೆಗಳು' : '7. Audio Guidelines & Field Best Practices',
      badge: isKn ? 'ಮಾರ್ಗಸೂಚಿ' : 'Protocols',
      icon: <HelpCircle size={16} />,
      screensCount: null
    },
    {
      id: 'governance',
      num: '08',
      title: isKn ? '8. ಮಾರ್ಗದರ್ಶನ, ಆಡಳಿತ & 24/7 ಸಹಾಯವಾಣಿ' : '8. Guidance, Governance & Station Helpdesk',
      badge: isKn ? 'ಸಹಾಯ' : 'Support Desk',
      icon: <Phone size={16} />,
      screensCount: null
    }
  ], [isKn]);

  // Filtered screens based on search
  const filteredScreens = useMemo(() => {
    if (!searchQuery.trim()) return MANUAL_SCREENS;
    const q = searchQuery.toLowerCase().trim();
    return MANUAL_SCREENS.filter(s => {
      const matchTitle = (s.titleEn && s.titleEn.toLowerCase().includes(q)) || 
                         (s.titleKn && s.titleKn.includes(q));
      const matchSub = (s.subtitleEn && s.subtitleEn.toLowerCase().includes(q)) || 
                       (s.subtitleKn && s.subtitleKn.includes(q));
      const matchNum = `screen ${s.screenNum}`.includes(q) || `ಸ್ಕ್ರೀನ್ ${s.screenNum}`.includes(q) || `figure ${s.figNum}`.includes(q) || `${s.screenNum}` === q;
      const matchSteps = s.stepsEn.some(step => step.toLowerCase().includes(q)) ||
                         s.stepsKn.some(step => step.includes(q));
      return matchTitle || matchSub || matchNum || matchSteps;
    });
  }, [searchQuery]);

  const scrollToSection = (id) => {
    setActiveSection(id);
    setIsMobileSidebarOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenZoom = (imageSrc, title) => {
    setZoomImage(imageSrc);
    setZoomTitle(title);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={`gov-manual-shell ${isKn ? 'lang-kn' : 'lang-en'}`}>
      {/* ── Top Fixed Navigation Bar ────────────────────────────────────────── */}
      <header className="manual-top-header">
        <div className="manual-header-inner">
          <div className="manual-brand-left" onClick={() => navigate('/')}>
            <div className="manual-emblems">
              <StateEmblem size={26} />
              <KspLogo size={32} />
            </div>
            <div className="manual-brand-titles">
              <div className="manual-main-title">
                <span>{isKn ? 'ಕವಚ AI' : 'KAVACH AI'}</span>
                <span className="manual-title-badge">{isKn ? 'ಅಧಿಕೃತ ಕೈಪಿಡಿ' : 'Official Manual'}</span>
              </div>
              <span className="manual-subtitle">
                {isKn 
                  ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • ತನಿಖಾಧಿಕಾರಿಗಳ ವೆಬ್ ಕಾರ್ಯವಿಧಾನ ಕೈಪಿಡಿ' 
                  : 'Karnataka State Police • Station Officers Interactive Web Manual'}
              </span>
            </div>
          </div>

          <div className="manual-header-actions">
            <LanguageSwitch />

            <button 
              type="button" 
              onClick={() => window.print()} 
              className="manual-btn-home manual-btn-print no-print"
              title={isKn ? 'ಮುದ್ರಿಸಿ / ಪಿಡಿಎಫ್ ಉಳಿಸಿ' : 'Print / Save PDF'}
            >
              <Printer size={14} />
              <span className="gov-btn-text-full">{isKn ? 'ಮುದ್ರಿಸಿ' : 'Print'}</span>
            </button>

            <button 
              type="button" 
              onClick={() => navigate('/')} 
              className="manual-btn-home manual-btn-nav-home"
              title={isKn ? 'ಮುಖಪುಟಕ್ಕೆ ಹೋಗಿ' : 'Go to Home'}
            >
              <ArrowLeft size={14} />
              <span className="gov-btn-text-full">{isKn ? 'ಮುಖಪುಟ' : 'Home'}</span>
            </button>

            <button 
              type="button" 
              onClick={() => navigate('/login')} 
              className="manual-btn-login"
              title={isKn ? 'ಅಧಿಕಾರಿ ಲಾಗಿನ್' : 'Officer Login'}
            >
              <ShieldCheck size={14} />
              <span className="manual-btn-login-text">{isKn ? 'ಅಧಿಕಾರಿ ಲಾಗಿನ್' : 'Officer Login'}</span>
            </button>

            <button 
              type="button" 
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)} 
              className="manual-mobile-menu-btn"
              aria-label="Toggle navigation"
            >
              {isMobileSidebarOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Layout: Sidebar Navigation + Main Content ───────────────────────── */}
      <div className="manual-layout">
        {/* Backdrop for mobile sidebar */}
        {isMobileSidebarOpen && (
          <div className="manual-sidebar-backdrop" onClick={() => setIsMobileSidebarOpen(false)} />
        )}

        {/* ── Sticky Sidebar (Table of Contents) ────────────────────────────── */}
        <aside className={`manual-sidebar ${isMobileSidebarOpen ? 'mobile-open' : ''}`}>
          {/* Mobile Quick Action Strip */}
        <div className="manual-sidebar-mobile-actions">
          <button 
            type="button" 
            onClick={() => { setIsMobileSidebarOpen(false); navigate('/'); }} 
            className="manual-sidebar-action-btn"
            title={isKn ? 'ಮುಖಪುಟ' : 'Home'}
          >
            <ArrowLeft size={13} />
            <span>{isKn ? 'ಮುಖಪುಟ' : 'Home'}</span>
          </button>
          <button 
            type="button" 
            onClick={() => { setIsMobileSidebarOpen(false); navigate('/login'); }} 
            className="manual-sidebar-action-btn manual-sidebar-action-login"
            title={isKn ? 'ಅಧಿಕಾರಿ ಲಾಗಿನ್' : 'Officer Login'}
          >
            <ShieldCheck size={13} />
            <span>{isKn ? 'ಲಾಗಿನ್' : 'Login'}</span>
          </button>
          <button 
            type="button" 
            onClick={() => { setIsMobileSidebarOpen(false); window.print(); }} 
            className="manual-sidebar-action-btn"
            title={isKn ? 'ಮುದ್ರಿಸಿ' : 'Print PDF'}
          >
            <Printer size={13} />
            <span>{isKn ? 'ಮುದ್ರಿಸಿ' : 'Print'}</span>
          </button>
        </div>

        <div className="manual-search-wrapper">
            <Search size={15} className="manual-search-icon" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isKn ? 'ಸ್ಕ್ರೀನ್, ಕಲಂ, ಹೆಜ್ಜೆಗಳನ್ನು ಹುಡುಕಿ...' : 'Search screens, steps, BNSS sections...'}
              className="manual-search-input"
            />
            {searchQuery && (
              <button 
                type="button" 
                onClick={() => setSearchQuery('')}
                className="manual-search-clear"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="manual-toc-title">
            <BookOpen size={14} />
            <span>{isKn ? 'ವಿಷಯ ಸೂಚಿ (33 ಸ್ಕ್ರೀನ್‌ಗಳು)' : 'Table of Contents (33 Screens)'}</span>
          </div>

          <nav className="manual-toc-nav" aria-label="Manual Table of Contents">
            {chapters.map((chap) => (
              <button
                key={chap.id}
                type="button"
                onClick={() => scrollToSection(chap.id)}
                className={`manual-toc-item ${activeSection === chap.id ? 'active' : ''}`}
              >
                <div className="manual-toc-item-icon">{chap.icon}</div>
                <div className="manual-toc-item-text">
                  <div className="manual-toc-item-title">{chap.title}</div>
                  <div className="manual-toc-item-badge">{chap.badge}</div>
                </div>
                <ChevronRight size={14} className="manual-toc-chevron" />
              </button>
            ))}
          </nav>

          <div className="manual-sidebar-support-card">
            <div className="manual-sidebar-support-head">
              <Phone size={14} color="#D4860B" />
              <span>{isKn ? '24/7 ಠಾಣಾ ಸಹಾಯವಾಣಿ' : '24/7 Station Helpdesk'}</span>
            </div>
            <p className="manual-sidebar-support-desc">
              {isKn ? 'ಪ್ರಾಯೋಗಿಕ ಠಾಣಾ ಸಿಬ್ಬಂದಿಗೆ ತಾಂತ್ರಿಕ ಬೆಂಬಲ:' : 'Priority Pilot Station Operational Support:'}
            </p>
            <div className="manual-sidebar-support-phone">+91 79754 64020</div>
            <div className="manual-sidebar-support-email">kavachai.ksp.official@gmail.com</div>
          </div>
        </aside>

        {/* ── Main Content Area ──────────────────────────────────────────────── */}
        <main className="manual-main-content">
          {/* Official Document Header Banner */}
          <section className="manual-doc-banner">
            <div className="manual-doc-banner-top">
              <div className="manual-doc-badge-pill">
                <CheckCircle2 size={13} />
                <span>{isKn ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ & ವಿಟಿಯು ಅಧಿಕೃತ ಕೈಪಿಡಿ' : 'Official KSP & VTU Operational Handbook'}</span>
              </div>
              <div className="manual-version-badge">Version 2.2.0 • BNSS 2023</div>
            </div>

            <h1 className="manual-doc-title">
              {isKn 
                ? 'ಕವಚ AI: ಹಂತ-ಹಂತದ ಪೊಲೀಸ್ ಠಾಣಾ ಬಳಕೆದಾರ ಕೈಪಿಡಿ' 
                : 'KAVACH AI: Step-by-Step Police Station User Manual Guide'}
            </h1>
            <p className="manual-doc-subtitle">
              {isKn 
                ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಠಾಣಾ ಕರ್ತವ್ಯ ಅಧಿಕಾರಿಗಳು ಮತ್ತು ತನಿಖಾ ಸಿಬ್ಬಂದಿಗಾಗಿ ಸಂಪೂರ್ಣ ಪುಟ-ಪುಟದ ಕಾರ್ಯಾಚರಣಾ ಕೈಪಿಡಿ (33 ಸ್ಕ್ರೀನ್‌ಗಳ ಸಮಗ್ರ ವಿವರಣೆ).' 
                : 'Complete page-by-page operational handbook and operator guide for Police Station Duty Officers, Investigating Officers, and Readers.'}
            </p>

            {/* Quick Metrics Bar */}
            <div className="manual-quick-metrics">
              <div className="manual-metric-box">
                <span className="manual-metric-num">33</span>
                <span className="manual-metric-lbl">{isKn ? 'ಪೂರ್ಣ ಸ್ಕ್ರೀನ್‌ಗಳು' : 'Full Screens'}</span>
              </div>
              <div className="manual-metric-box">
                <span className="manual-metric-num">4</span>
                <span className="manual-metric-lbl">{isKn ? 'ಮುಖ್ಯ ಕಾರ್ಯಸ್ಥಳಗಳು' : 'Core Workstations'}</span>
              </div>
              <div className="manual-metric-box">
                <span className="manual-metric-num">100%</span>
                <span className="manual-metric-lbl">{isKn ? 'ಬಿಎನ್‌ಎಸ್‌ಎಸ್ / ಬಿಎಸ್‌ಎ' : 'BNSS / BSA Compliant'}</span>
              </div>
              <div className="manual-metric-box">
                <span className="manual-metric-num">2</span>
                <span className="manual-metric-lbl">{isKn ? 'ದ್ವಿಭಾಷಾ ಬೆಂಬಲ' : 'Bilingual EN / KN'}</span>
              </div>
            </div>
          </section>

          {/* Active Search Result Banner */}
          {searchQuery && (
            <div className="manual-search-results-banner">
              <span>{isKn ? 'ಹುಡುಕಾಟ ಫಲಿತಾಂಶಗಳು:' : 'Search Results for:'} <strong>"{searchQuery}"</strong> ({filteredScreens.length} {isKn ? 'ಸ್ಕ್ರೀನ್‌ಗಳು ಪತ್ತೆಯಾಗಿವೆ' : 'screens found'})</span>
              <button type="button" onClick={() => setSearchQuery('')} className="manual-search-reset-btn">
                {isKn ? 'ಎಲ್ಲಾ ಸ್ಕ್ರೀನ್‌ಗಳನ್ನು ತೋರಿಸಿ' : 'Show All Screens'}
              </button>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 1: PERIMETER, ACCESS & STATION COMMAND (Screens 1, 2, 3)
             ══════════════════════════════════════════════════════════════════ */}
          <section id="perimeter" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">01</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '1. ಗೇಟ್‌ವೇ, ದೃಢೀಕರಣ ಮತ್ತು ಠಾಣಾ ಕಮಾಂಡರ್ ನಿಯಂತ್ರಣ' : '1. Perimeter, Access & Station Command'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಸಾರ್ವಜನಿಕ ಪ್ರವೇಶ ದ್ವಾರ, ಕೆಜಿಐಡಿ ಸುರಕ್ಷಿತ ಲಾಗಿನ್ ಮತ್ತು ಠಾಣಾ ಕಮಾಂಡರ್ ಲೈವ್ ಕಂಟ್ರೋಲ್ ಕಾಕ್‌ಪಿಟ್ (ಸ್ಕ್ರೀನ್ 1 ರಿಂದ 3)'
                    : 'Public landing gateway, KGID secure authentication, and Station House Commander live cockpit (Screens 1–3)'}
                </div>
              </div>
            </div>

            <div className="manual-screens-container">
              {filteredScreens.filter(s => s.moduleId === 'perimeter').map(screen => (
                <ScreenCard key={screen.id} screen={screen} isKn={isKn} onOpenZoom={handleOpenZoom} />
              ))}
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 2: MODULE 1 — COMPLAINT & FIR (Screens 4, 5, 6, 7, 8, 9)
             ══════════════════════════════════════════════════════════════════ */}
          <section id="complaint" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">02</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '2. ಮಾಡ್ಯೂಲ್ 1: ಸಾರ್ವಜನಿಕರ ದೂರು & ಎಫ್‌ಐಆರ್ ಕಾರ್ಯಸ್ಥಳ (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 173)' : '2. Module 1: Complaint & FIR Workstation (BNSS Section 173)'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಆಡಿಯೋ ಇಂಜೆಷನ್, ಕನ್ನಡ ದೂರು ಪತ್ರ, 6-ವಿಭಾಗಗಳ ಎಫ್‌ಐಆರ್, ಅಂತಿಮ ಸೀಲಿಂಗ್, ರಿಜಿಸ್ಟರ್ & ಕಡತ ವೀಕ್ಷಣೆ (ಸ್ಕ್ರೀನ್ 4 ರಿಂದ 9)'
                    : 'Multimodal audio recording, formal complaint letter drafting, 6-section FIR template, registry audit, and single dossier view (Screens 4–9)'}
                </div>
              </div>
            </div>

            <div className="manual-screens-container">
              {filteredScreens.filter(s => s.moduleId === 'complaint').map(screen => (
                <ScreenCard key={screen.id} screen={screen} isKn={isKn} onOpenZoom={handleOpenZoom} />
              ))}
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 3: MODULE 2 — SPOT PANCHANAMA (Screens 10 to 17)
             ══════════════════════════════════════════════════════════════════ */}
          <section id="panchanama" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">03</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '3. ಮಾಡ್ಯೂಲ್ 2: ಸ್ಥಳ ಪರಿಶೀಲನೆ & ಪಂಚನಾಮೆ ಕಾರ್ಯಸ್ಥಳ (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ 105, 176, 185)' : '3. Module 2: Spot Inspection & Panchanama Workstation (BNSS Sections 105, 176, 185)'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಪ್ರಕರಣ ಲಿಂಕ್, ಸ್ಥಳ ಆಡಿಯೋ, ಕನ್ನಡ ಟ್ರಾನ್ಸ್‌ಕ್ರಿಪ್ಟ್, ವಿಭಜಿತ ಸಂಪಾದಕ, ಕಲಂ 179 ನೋಟಿಸ್‌ಗಳು, ಸಾಕ್ಷ್ಯ ಹ್ಯಾಶಿಂಗ್, ಅಂತಿಮ ಪ್ರಿಂಟ್ & ರಿಜಿಸ್ಟರ್ (ಸ್ಕ್ರೀನ್ 10 ರಿಂದ 17)'
                    : 'Case linking, spot dictation, verbatim Kannada transcript, dual-pane editor, Section 179 summons, SHA-256 evidence, registration & registry audit (Screens 10–17)'}
                </div>
              </div>
            </div>

            <div className="manual-screens-container">
              {filteredScreens.filter(s => s.moduleId === 'panchanama').map(screen => (
                <ScreenCard key={screen.id} screen={screen} isKn={isKn} onOpenZoom={handleOpenZoom} />
              ))}
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 4: MODULE 3 — INQUEST FORM 145 (Screens 18 to 24)
             ══════════════════════════════════════════════════════════════════ */}
          <section id="inquest" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">04</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '4. ಮಾಡ್ಯೂಲ್ 3: ಇನ್ಕ್ವೆಸ್ಟ್ ವರದಿ ನಮೂನೆ 145 (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ ಕಲಂ 194)' : '4. Module 3: Inquest Report Workstation (Form 145 — BNSS Section 194)'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಯುಡಿಆರ್ ಲಿಂಕಿಂಗ್, ಶವಾಗಾರ ಆಡಿಯೋ, ಟ್ರಾನ್ಸ್‌ಕ್ರಿಪ್ಟ್, 28-ಪ್ರಶ್ನೆಗಳ ಶಾಸನಬದ್ಧ ಫಾರ್ಮ್ 145, ವೈದ್ಯರ ಮೆಮೊ, ಅಂತಿಮ ಸೀಲಿಂಗ್ & ರಿಜಿಸ್ಟರ್ (ಸ್ಕ್ರೀನ್ 18 ರಿಂದ 24)'
                    : 'UDR docket linking, mortuary audio ingestion, 28-question statutory Form 145 questionnaire, doctor requisition, registration & registry vault (Screens 18–24)'}
                </div>
              </div>
            </div>

            <div className="manual-screens-container">
              {filteredScreens.filter(s => s.moduleId === 'inquest').map(screen => (
                <ScreenCard key={screen.id} screen={screen} isKn={isKn} onOpenZoom={handleOpenZoom} />
              ))}
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 5: MODULE 4 — WITNESS STATEMENTS (Screens 25 to 31)
             ══════════════════════════════════════════════════════════════════ */}
          <section id="witness" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">05</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '5. ಮಾಡ್ಯೂಲ್ 4: ಸಾಕ್ಷಿ ವಿಚಾರಣೆ & ಹೇಳಿಕೆ ದಾಖಲಾತಿ (ಬಿಎನ್‌ಎಸ್‌ಎಸ್ ಕಲಂ 180)' : '5. Module 4: Witness Deposition Workstation (BNSS Section 180)'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಸಾಕ್ಷಿ ಪ್ರೊಫೈಲಿಂಗ್, ಆಡಿಯೋ ಹೇಳಿಕೆ, ಲಿಪ್ಯಂತರ, ಪ್ರಶ್ನೋತ್ತರ ನಮೂನೆ, ಗುರುತಿನ ಚೀಟಿ ಹ್ಯಾಶಿಂಗ್, ಕಲಂ 63 ಬಿಎಸ್‌ಎ ಪ್ರಮಾಣಪತ್ರ & ರಿಜಿಸ್ಟರ್ (ಸ್ಕ್ರೀನ್ 25 ರಿಂದ 31)'
                    : 'Deponent profiling, audio deposition, transcript review, structured Q&A statement, identity media vault, Section 63 BSA certificate sealing & registry vault (Screens 25–31)'}
                </div>
              </div>
            </div>

            <div className="manual-screens-container">
              {filteredScreens.filter(s => s.moduleId === 'witness').map(screen => (
                <ScreenCard key={screen.id} screen={screen} isKn={isKn} onOpenZoom={handleOpenZoom} />
              ))}
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 6: DEVELOPER & SYSTEM TELEMETRY (Screens 32, 33)
             ══════════════════════════════════════════════════════════════════ */}
          <section id="developer" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">06</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '6. ಸಿಸ್ಟಮ್ ಎಂಜಿನಿಯರಿಂಗ್, ಎಐ ಮಾದರಿಗಳು ಮತ್ತು ಕ್ಲೌಡ್ ಟೆಲಿಮೆಟ್ರಿ' : '6. Developer & System Engineering Diagnostics'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಎಪಿಐ ರೆಸ್ಪಾನ್ಸ್ ವೇಗ, ಎಐ ಮಾದರಿ ಟ್ಯೂನಿಂಗ್, ಸೆಕ್ಯೂರಿಟಿ ಆಡಿಟ್ ಮತ್ತು ಗೂಗಲ್ ಕ್ಲೌಡ್ ರನ್ ಮೂಲಸೌಕರ್ಯ ಮಾನಿಟರಿಂಗ್ (ಸ್ಕ್ರೀನ್ 32 ಮತ್ತು 33)'
                    : 'Internal engineering diagnostic console, model latencies, audit trails, and Google Cloud Run infrastructure monitoring (Screens 32–33)'}
                </div>
              </div>
            </div>

            <div className="manual-screens-container">
              {filteredScreens.filter(s => s.moduleId === 'developer').map(screen => (
                <ScreenCard key={screen.id} screen={screen} isKn={isKn} onOpenZoom={handleOpenZoom} />
              ))}
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 7: AUDIO BEST PRACTICES & FIELD GUIDELINES
             ══════════════════════════════════════════════════════════════════ */}
          <section id="field-tips" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">07</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '7. ಧ್ವನಿಮುದ್ರಣ ಮಾರ್ಗಸೂಚಿ & ತನಿಖಾಧಿಕಾರಿಗಳ ಕ್ಷೇತ್ರ ಸಲಹೆಗಳು' : '7. Audio Guidelines & Field Best Practices'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಸ್ಪಾಟ್ ತಪಾಸಣೆ, ಶವಾಗಾರ ಮತ್ತು ಠಾಣಾ ವಿಚಾರಣೆಯ ವೇಳೆ ಶೇ.99 ನಿಖರತೆಯ ಕನ್ನಡ ಲಿಪ್ಯಂತರ ಪಡೆಯುವ ನಿಯಮಗಳು'
                    : 'Standard operating protocols for achieving maximum speech recognition accuracy during field and station operations'}
                </div>
              </div>
            </div>

            <div className="manual-tips-grid">
              <div className="manual-tip-box">
                <div className="manual-tip-box-num">01</div>
                <h3 className="manual-tip-box-title">
                  {isKn ? 'ಮೈಕ್ರೊಫೋನ್ ಅಂತರ ಮತ್ತು ಸ್ಥಾನ' : 'Microphone Distance & Positioning'}
                </h3>
                <p className="manual-tip-box-desc">
                  {isKn 
                    ? 'ಮೈಕ್ರೊಫೋನ್ ಅನ್ನು ಮಾತನಾಡುವ ವ್ಯಕ್ತಿಯ ಬಾಯಿಯಿಂದ 6 ರಿಂದ 8 ಇಂಚುಗಳ ಅಂತರದಲ್ಲಿ ಇರಿಸಿ. ನೇರವಾಗಿ ತುಟಿಗಳ ಹತ್ತಿರ ಹಿಡಿಯಬೇಡಿ.' 
                    : 'Position the microphone 6 to 8 inches from the speaker\'s mouth. Do not place it directly against the lips to avoid breath popping.'}
                </p>
              </div>

              <div className="manual-tip-box">
                <div className="manual-tip-box-num">02</div>
                <h3 className="manual-tip-box-title">
                  {isKn ? 'ಹಿನ್ನೆಲೆ ಶಬ್ದ ಮತ್ತು ಫ್ಯಾನ್ ನಿಯಂತ್ರಣ' : 'Ambient Noise & Fan Suppression'}
                </h3>
                <p className="manual-tip-box-desc">
                  {isKn 
                    ? 'ಠಾಣೆಯ ಸೀಲಿಂಗ್ ಫ್ಯಾನ್ ಅಥವಾ ರಸ್ತೆ ವಾಹನಗಳ ಶಬ್ದವನ್ನು ಕಡಿಮೆ ಮಾಡಿ. ಕವಚ AI ನಾಯ್ಸ್ ಫಿಲ್ಟರ್ ಆನ್ ಆಗಿರುವುದನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.' 
                    : 'Minimize ceiling fan hum or traffic noise. Ensure the Kavach AI dynamic noise filter toggle is active before recording.'}
                </p>
              </div>

              <div className="manual-tip-box">
                <div className="manual-tip-box-num">03</div>
                <h3 className="manual-tip-box-title">
                  {isKn ? 'ಪ್ರಕರಣ ಸಂಖ್ಯೆ ಮತ್ತು ಅಧಿಕಾರಿಯ ಪರಿಚಯ' : 'Preamble Identification Protocol'}
                </h3>
                <p className="manual-tip-box-desc">
                  {isKn 
                    ? 'ಸ್ಥಳ ರೆಕಾರ್ಡಿಂಗ್ ಪ್ರಾರಂಭಿಸುವಾಗ ಮೊದಲು ಕ್ರೈಮ್ ನಂಬರ್, ದಿನಾಂಕ, ಸಮಯ ಮತ್ತು ತನಿಖಾಧಿಕಾರಿಯ ಹುದ್ದೆಯನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಉಚ್ಚರಿಸಿ.' 
                    : 'Always begin field spot recordings by clearly stating the Crime Number, Date, Time, Police Station, and Officer Rank.'}
                </p>
              </div>

              <div className="manual-tip-box">
                <div className="manual-tip-box-num">04</div>
                <h3 className="manual-tip-box-title">
                  {isKn ? 'ವಾಹನ ಮತ್ತು ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗಳ ಉಚ್ಚಾರಣೆ' : 'Vehicle & Number Clarity'}
                </h3>
                <p className="manual-tip-box-desc">
                  {isKn 
                    ? 'ವಾಹನ ನೋಂದಣಿ ಸಂಖ್ಯೆ (ಉದಾ: KA-22-M-4512), ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಆಧಾರ್ ಸಂಖ್ಯೆಗಳನ್ನು ಪ್ರತಿಯೊಂದು ಅಂಕಿಯನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ.' 
                    : 'Speak vehicle registration numbers (e.g., KA-22-M-4512), mobile numbers, and Aadhaar numbers clearly digit-by-digit.'}
                </p>
              </div>

              <div className="manual-tip-box">
                <div className="manual-tip-box-num">05</div>
                <h3 className="manual-tip-box-title">
                  {isKn ? 'ಚಕ್ಕುಬಂದಿ ದಿಕ್ಕುಗಳ ಕ್ರಮಬದ್ಧತೆ' : 'Cardinal Boundary Sequence'}
                </h3>
                <p className="manual-tip-box-desc">
                  {isKn 
                    ? 'ಸ್ಥಳದ ಗಡಿಗಳನ್ನು ಯಾವಾಗಲೂ ನಿರ್ದಿಷ್ಟ ಕ್ರಮದಲ್ಲೇ ಹೇಳಿ: ಉತ್ತರ (North), ದಕ್ಷಿಣ (South), ಪೂರ್ವ (East), ಮತ್ತು ಪಶ್ಚಿಮ (West).' 
                    : 'Always dictate surrounding boundaries in the standardized cardinal sequence: North (ಉತ್ತರ), South (ದಕ್ಷಿಣ), East (ಪೂರ್ವ), West (ಪಶ್ಚಿಮ).'}
                </p>
              </div>

              <div className="manual-tip-box">
                <div className="manual-tip-box-num">06</div>
                <h3 className="manual-tip-box-title">
                  {isKn ? 'ಶಾಶ್ವತ ಸಂಗ್ರಹ & ಮರುಮುದ್ರಣ' : 'Permanent Archival & Reprints'}
                </h3>
                <p className="manual-tip-box-desc">
                  {isKn 
                    ? 'ಅಂತಿಮಗೊಳಿಸಿದ ಯಾವುದೇ ದಾಖಲೆಯನ್ನು ಭವಿಷ್ಯದಲ್ಲಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಸಂಬಂಧಿತ ರಿಜಿಸ್ಟ್ರಿಗೆ ಹೋಗಿ ಹುಡುಕಿ ಮರುಮುದ್ರಣ ಮಾಡಿಕೊಳ್ಳಬಹುದು.' 
                    : 'To reprint any finalized FIR, Panchanama, Inquest, or Witness Statement, navigate to the respective Master Register, search by Crime Number, and click View.'}
                </p>
              </div>
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              CHAPTER 8: GOVERNANCE, MENTORSHIP & 24/7 SUPPORT
             ══════════════════════════════════════════════════════════════════ */}
          <section id="governance" className="manual-chapter-section">
            <div className="manual-chapter-header">
              <div className="manual-chapter-num-badge">08</div>
              <div className="manual-chapter-title-group">
                <h2 className="manual-chapter-title">
                  {isKn ? '8. ಕಾರ್ಯವಿಧಾನ ಮಾರ್ಗದರ್ಶನ, ಸಾಂಸ್ಥಿಕ ಆಡಳಿತ & 24/7 ಸಹಾಯವಾಣಿ' : '8. Procedural Guidance, Governance & Station Helpdesk'}
                </h2>
                <div className="manual-chapter-subtitle">
                  {isKn 
                    ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಮಾರ್ಗದರ್ಶನ, ವಿಟಿಯು ಶೈಕ್ಷಣಿಕ ಮೇಲ್ವಿಚಾರಣೆ ಮತ್ತು ಪ್ರಾಯೋಗಿಕ ಠಾಣಾ ಬೆಂಬಲ'
                    : 'Karnataka State Police mentorship, VTU academic oversight, and 24/7 dedicated station technical support'}
                </div>
              </div>
            </div>

            <div className="manual-governance-card">
              <div className="manual-param-table-container">
                <table className="manual-param-table">
                  <thead>
                    <tr>
                      <th>{isKn ? 'ಪಾತ್ರ / ಜವಾಬ್ದಾರಿ' : 'Institutional Role'}</th>
                      <th>{isKn ? 'ಹೆಸರು & ಹುದ್ದೆ' : 'Designated Authority'}</th>
                      <th>{isKn ? 'ಸಂಸ್ಥೆ & ಇಲಾಖೆ' : 'Organization & Scope'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>{isKn ? 'ಕಾರ್ಯವಿಧಾನ ಮಾರ್ಗದರ್ಶನ' : 'Procedural Requirements'}</strong></td>
                      <td>Shri Bhushan Gulabrao Borase, IPS</td>
                      <td>DIGP & Commissioner of Police, Hubballi-Dharwad City (Former COP, Belagavi City)</td>
                    </tr>
                    <tr>
                      <td><strong>{isKn ? 'ಶೈಕ್ಷಣಿಕ ಮಾರ್ಗದರ್ಶನ' : 'Academic Mentorship'}</strong></td>
                      <td>Dr. Shanmukhappa Angadi</td>
                      <td>Professor and Chairperson, Department of Computer Science & Engineering, VTU, Belagavi</td>
                    </tr>
                    <tr>
                      <td><strong>{isKn ? 'ಮುಖ್ಯ ತಂತ್ರಾಂಶ ಅಭಿವೃದ್ಧಿಕಾರರು' : 'Lead Software Engineer'}</strong></td>
                      <td>Manoj Kumar V</td>
                      <td>Department of Computer Science and Business Systems (CSBS), VTU, Belagavi</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 24/7 Helpline Banner */}
              <div className="manual-tip-card manual-tip-priority">
                <span className="manual-tip-icon">📞</span>
                <div className="manual-tip-content">
                  <div className="manual-tip-title">{isKn ? 'ಪ್ರಾಯೋಗಿಕ ಠಾಣಾ 24/7 ತಾಂತ್ರಿಕ ಸಹಾಯವಾಣಿ:' : '24/7 PILOT STATION HELPDESK & TECHNICAL HOTLINE:'}</div>
                  <div style={{ marginTop: '4px', fontSize: '13.5px' }}>
                    <strong>Phone / WhatsApp:</strong> +91 79754 64020 &nbsp;|&nbsp; 
                    <strong>Email:</strong> kavachai.ksp.official@gmail.com &nbsp;|&nbsp;
                    <strong>VTU CSE:</strong> saangadi@vtu.ac.in
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* ── Zoom Lightbox Modal ──────────────────────────────────────────────── */}
      {zoomImage && (
        <div className="manual-lightbox-backdrop" onClick={() => setZoomImage(null)}>
          <div className="manual-lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="manual-lightbox-header">
              <div className="manual-lightbox-header-left">
                <span className="manual-lightbox-badge">{isKn ? 'ಪೂರ್ಣ ವೀಕ್ಷಣೆ' : 'HD Screen Inspection'}</span>
                <span className="manual-lightbox-caption">{zoomTitle}</span>
              </div>
              <button 
                type="button" 
                onClick={() => setZoomImage(null)} 
                className="manual-lightbox-close"
                title="Close (Esc)"
              >
                <X size={18} />
              </button>
            </div>
            <div className="manual-lightbox-body">
              <img src={zoomImage} alt={zoomTitle || "Workstation Full View"} className="manual-lightbox-img" />
            </div>
          </div>
        </div>
      )}

      {/* ── Floating Back to Top Button ─────────────────────────────────────── */}
      {showBackToTop && (
        <button 
          type="button" 
          onClick={scrollToTop} 
          className="manual-back-to-top"
          title={isKn ? 'ಮೇಲಕ್ಕೆ ಹೋಗಿ' : 'Back to top'}
          aria-label="Back to top"
        >
          <ChevronUp size={20} />
        </button>
      )}
    </div>
  );
};

// ── Screen Card Sub-Component (renders Figure, Image, Steps, and Table) ─────────
const ScreenCard = ({ screen, isKn, onOpenZoom }) => {
  const title = isKn ? screen.titleKn : screen.titleEn;
  const subtitle = isKn ? screen.subtitleKn : screen.subtitleEn;
  const badge = isKn ? screen.badgeKn : screen.badgeEn;
  const steps = isKn ? screen.stepsKn : screen.stepsEn;
  const tip = isKn ? screen.tipKn : screen.tipEn;

  return (
    <div id={`screen-${screen.screenNum}`} className="manual-screen-card">
      {/* Screen Header Bar */}
      <div className="manual-screen-header">
        <div className="manual-screen-header-left">
          <div className="manual-screen-fig-badge">{isKn ? `ಸ್ಕ್ರೀನ್ ${screen.screenNum}` : `Screen ${screen.screenNum}`}</div>
          <span className="manual-screen-module-badge">{badge}</span>
        </div>
        <div className="manual-screen-header-right">
          <span className="manual-screen-ksp-tag">KSP Pilot Station</span>
        </div>
      </div>

      <div className="manual-screen-title-box">
        <h3 className="manual-screen-title">{title}</h3>
        <p className="manual-screen-desc">{subtitle}</p>
      </div>

      {/* Screenshot Showcase Container with Zoom Button */}
      <div className="manual-screen-image-wrapper">
        <div 
          className="manual-screen-image-box" 
          onClick={() => onOpenZoom(screen.image, isKn ? `ಸ್ಕ್ರೀನ್ ${screen.screenNum}: ${title}` : `Screen ${screen.screenNum}: ${title}`)}
          title={isKn ? 'ಚಿತ್ರವನ್ನು ದೊಡ್ಡದಾಗಿ ನೋಡಲು ಕ್ಲಿಕ್ ಮಾಡಿ' : 'Click to inspect full resolution image'}
        >
          <img 
            src={screen.image} 
            alt={isKn ? `ಸ್ಕ್ರೀನ್ ${screen.screenNum}: ${title}` : `Screen ${screen.screenNum}: ${title}`} 
            className="manual-screen-img"
            loading="lazy" 
          />
          <div className="manual-image-zoom-overlay">
            <Maximize2 size={20} />
            <span>{isKn ? 'ಪೂರ್ಣ ವೀಕ್ಷಣೆಗಾಗಿ ಕ್ಲಿಕ್ ಮಾಡಿ' : 'Click to Zoom Inspection'}</span>
          </div>
        </div>
        <div className="manual-image-caption">{isKn ? `ಸ್ಕ್ರೀನ್ ${screen.screenNum}: ${title}` : `Screen ${screen.screenNum}: ${title}`}</div>
      </div>

      {/* Operator Steps Container */}
      <div className="manual-screen-steps-section">
        <div className="manual-steps-title">
          <Layers size={15} color="#D4860B" />
          <span>{isKn ? 'ಕಾರ್ಯವಿಧಾನದ ಹಂತಗಳು (Operator Steps):' : 'Operator Steps & Instructions:'}</span>
        </div>

        <div className="manual-steps-list">
          {steps.map((stepText, sIdx) => {
            // Split by dash or colon for clean title highlighting
            const match = stepText.match(/^(Step\s+\d+|ಹಂತ\s+\d+):\s*(.*?)\s*[—–-]\s*(.*)$/);
            if (match) {
              const [, stepNum, stepTitle, stepBody] = match;
              return (
                <div key={sIdx} className="manual-step-item">
                  <div className="manual-step-badge">{sIdx + 1}</div>
                  <div className="manual-step-text">
                    <strong className="manual-step-action">{stepTitle}:</strong> {stepBody}
                  </div>
                </div>
              );
            }
            return (
              <div key={sIdx} className="manual-step-item">
                <div className="manual-step-badge">{sIdx + 1}</div>
                <div className="manual-step-text">{stepText}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Parameter & Specification Table */}
      {screen.table && screen.table.length > 0 && (
        <div className="manual-screen-table-section">
          <div className="manual-table-header-title">
            {isKn ? 'ಫೀಲ್ಡ್ ವಿವರಣೆ ಮತ್ತು ನಿಯಮಗಳು (Specifications):' : 'Parameter Specifications & Validation Rules:'}
          </div>
          <div className="manual-param-table-container">
            <table className="manual-param-table">
              <thead>
                <tr>
                  <th>{isKn ? 'ಫೀಲ್ಡ್ ಹೆಸರು' : 'Field Name'}</th>
                  <th>{isKn ? 'ಇನ್‌ಪುಟ್ ಪ್ರಕಾರ' : 'Input Type'}</th>
                  <th>{isKn ? 'ಅಗತ್ಯತೆ' : 'Requirement'}</th>
                  <th>{isKn ? 'ವಿವರಣೆ ಮತ್ತು ನಿಯಮಗಳು' : 'Description & Validation Rules'}</th>
                </tr>
              </thead>
              <tbody>
                {screen.table.map((row, rIdx) => (
                  <tr key={rIdx}>
                    <td><strong>{row.field}</strong></td>
                    <td><code>{row.type}</code></td>
                    <td>
                      <span className={`manual-req-tag ${row.req === 'Mandatory' ? 'req-mand' : 'req-opt'}`}>
                        {row.req}
                      </span>
                    </td>
                    <td>{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Officer Field Tip / Statutory Note */}
      {tip && (
        <div className="manual-tip-card">
          <span className="manual-tip-icon">🛡️</span>
          <div className="manual-tip-content">
            <div className="manual-tip-title">
              {isKn ? 'ತನಿಖಾಧಿಕಾರಿಗಳಿಗೆ ಶಾಸನಬದ್ಧ ಸೂಚನೆ:' : 'OFFICER STATUTORY NOTICE & GUIDANCE:'}
            </div>
            <div>{tip}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManualPage;
