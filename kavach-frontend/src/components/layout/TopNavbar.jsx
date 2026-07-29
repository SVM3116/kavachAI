import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { LogOut, Menu } from 'lucide-react';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { RoleBadge } from '../common/RoleBadge';
import { useLocation } from 'react-router-dom';

export const TopNavbar = ({ onToggleMobileSidebar, isSidebarCollapsed, setIsSidebarCollapsed }) => {
  const { user, logout } = useAuth();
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
      timeZone: 'Asia/Kolkata',  // IST — explicit for safety
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false              // 24-hour — no AM/PM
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
    return t('appName');
  };

  return (
    <div className="topnav no-print">
      <div className="topnav-left">
        <button
          type="button"
          className="mobile-sidebar-toggle-btn"
          onClick={onToggleMobileSidebar}
          aria-label="Toggle Menu"
        >
          <Menu size={18} />
        </button>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h2 className="topnav-title" style={{ margin: 0, padding: 0 }}>{getPageTitle()}</h2>
          <div className="topnav-breadcrumbs">
            <span>{t('appName')}</span> &gt; <span>{getPageTitle()}</span>
          </div>
        </div>
      </div>

      <div className="topnav-right">
        <div className="live-clock">
          {formatDate(time)} | {formatTime(time)}
        </div>
        <div className="topnav-divider"></div>
        <LanguageSwitch />
      </div>
    </div>
  );
};
export default TopNavbar;
