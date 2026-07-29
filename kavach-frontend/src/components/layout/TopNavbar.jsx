import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Menu, MapPin } from 'lucide-react';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { KspLogo } from '../common/KspLogo';
import { useLocation } from 'react-router-dom';

export const TopNavbar = ({ onToggleMobileSidebar, isSidebarCollapsed, setIsSidebarCollapsed }) => {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const location = useLocation();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (date) => {
    const options = {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    };
    return date.toLocaleTimeString(language === 'kn' ? 'kn-IN' : 'en-US', options);
  };

  const formatDate = (date) => {
    const options = {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      weekday: 'short'
    };
    return date.toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-GB', options);
  };

  // Resolve dynamic title based on location
  const getPageTitle = () => {
    const path = location.pathname;
    if (path.startsWith('/dashboard')) return t('nav.dashboard');
    if (path.startsWith('/complaints')) return t('nav.complaints');
    if (path.startsWith('/cases')) return t('nav.cases');
    if (path.startsWith('/panchanama')) return t('nav.panchanama');
    if (path.startsWith('/witness')) return t('nav.witness');
    if (path.startsWith('/inquest')) return t('nav.inquest');
    if (path.startsWith('/accounts')) return t('nav.accounts');
    if (path.startsWith('/privacy-policy')) return language === 'kn' ? 'ಗೌಪ್ಯತೆ ನೀತಿ' : 'Privacy Policy';
    if (path.startsWith('/terms-and-conditions')) return language === 'kn' ? 'ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು' : 'Terms & Conditions';
    if (path.startsWith('/disclaimer')) return language === 'kn' ? 'ಹಕ್ಕುತ್ಯಾಗ' : 'Disclaimer';
    return t('appName');
  };

  return (
    <div className="topnav no-print" style={{
      borderTop: '3px solid var(--color-navy, #0D2137)',
      background: '#ffffff',
      boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
      height: 'var(--topnav-height, 64px)',
      padding: '0 1.25rem',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }}>
      {/* Left: Mobile Toggle, Title, Breadcrumbs & Station Badge */}
      <div className="topnav-left" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
        <button
          type="button"
          className="mobile-sidebar-toggle-btn"
          onClick={onToggleMobileSidebar}
          aria-label="Toggle Menu"
          title="Toggle Navigation"
        >
          <Menu size={20} />
        </button>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
          <h2 className="topnav-title" style={{ margin: 0, padding: 0 }}>
            {getPageTitle()}
          </h2>
          <div className="topnav-breadcrumbs desktop-only">
            <span>{language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್' : 'Karnataka State Police'}</span> &gt; <span>{getPageTitle()}</span>
          </div>
        </div>

        {/* Station Badge Shifted Right */}
        <div className="topnav-station-badge desktop-only" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          background: '#f8fafc',
          border: '1px solid #cbd5e1',
          borderRadius: '6px',
          padding: '5px 12px',
          fontSize: '13px',
          fontWeight: '700',
          color: 'var(--color-navy, #0D2137)',
          whiteSpace: 'nowrap',
          marginLeft: '4rem'
        }}>
          <MapPin size={15} style={{ color: 'var(--color-saffron, #D4860B)', flexShrink: 0 }} />
          <span>{user?.stationKn || user?.station || 'Udyambag Police Station'}</span>
        </div>
      </div>

      {/* Center: Centered KSP Logo & Title (Desktop Only >= 1280px) */}
      <div className="topnav-center desktop-only">
        <KspLogo size={24} />
        <span style={{
          fontSize: '13px',
          fontWeight: '800',
          color: 'var(--color-navy, #0D2137)',
          letterSpacing: '0.01em',
          whiteSpace: 'nowrap'
        }}>
          {language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • ಕವಚ AI' : 'KARNATAKA STATE POLICE • KAVACH AI'}
        </span>
      </div>

      {/* Right: Officer Badge, Clock & Language Switch */}
      <div className="topnav-right" style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
        
        {/* OFFICER BADGE (Idea 1: Stacked 2-Row Layout for Long Names) */}
        <div className="topnav-officer-badge desktop-only" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '6px',
          padding: '4px 10px'
        }}>
          <div style={{
            width: '26px',
            height: '26px',
            borderRadius: '4px',
            background: 'var(--color-saffron, #D4860B)',
            color: '#0D2137',
            fontSize: '12px',
            fontWeight: '800',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
            <span style={{
              fontSize: '12.5px',
              fontWeight: '700',
              color: 'var(--color-navy, #0D2137)',
              whiteSpace: 'nowrap',
              maxWidth: '180px',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }} title={language === 'kn' ? (user?.nameKn || user?.name) : user?.name}>
              {language === 'kn' ? (user?.nameKn || user?.name || 'ಅರುಣ್') : (user?.name || 'ARUN')}
            </span>
            <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: '600', whiteSpace: 'nowrap' }}>
              {user?.designation || 'Constable'} • KGID: {user?.kgidNumber || '7975465'}
            </span>
          </div>
        </div>

        {/* COMPACT MOBILE OFFICER PILL BADGE (Mobile Only < 768px) */}
        <div className="mobile-officer-badge mobile-only" style={{
          alignItems: 'center',
          gap: '5px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '6px',
          padding: '4px 8px'
        }} title={`${user?.name || 'ARUN'} (${user?.designation || 'Constable'}) • ${user?.station || 'Udyambag PS'}`}>
          <div style={{
            width: '22px',
            height: '22px',
            borderRadius: '4px',
            background: 'var(--color-saffron, #D4860B)',
            color: '#0D2137',
            fontSize: '11px',
            fontWeight: '800',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
          </div>
          <span style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--color-navy, #0D2137)', whiteSpace: 'nowrap' }}>
            {user?.name ? user.name.split(' ')[0] : 'ARUN'}
          </span>
        </div>

        {/* Live IST Clock */}
        <div className="live-clock desktop-only" style={{ fontSize: '11px', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}>
          {formatDate(time)} | {formatTime(time)}
        </div>
        
        <div className="topnav-divider desktop-only" style={{ width: '1px', height: '16px', background: '#cbd5e1' }}></div>
        
        {/* Language Switcher */}
        <div className="topnav-language-switch">
          <LanguageSwitch />
        </div>
      </div>
    </div>
  );
};

export default TopNavbar;
