import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { KspLogo } from '../common/KspLogo';
import {
  LayoutDashboard,
  FileText,
  MapPin,
  Users,
  Search,
  UserCog,
  ChevronLeft,
  ChevronRight,
  Lock,
  FolderLock,
  LogOut,
  ClipboardList,
  Menu
} from 'lucide-react';

export const Sidebar = ({ isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen }) => {
  const { user, logout, hasPermission } = useAuth();
  const { language, t } = useLanguage();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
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

  const menuItems = [
    {
      path: '/dashboard',
      label: t('nav.dashboard'),
      icon: <LayoutDashboard size={20} />,
      permission: null
    },
    {
      path: '/complaints',
      label: t('nav.complaints'),
      icon: <FileText size={20} />,
      permission: null
    },
    {
      path: '/cases',
      label: t('nav.cases'),
      icon: <ClipboardList size={20} />,
      permission: null
    },
    {
      path: '/panchanama',
      label: t('nav.panchanama'),
      icon: <MapPin size={20} />,
      permission: 'panchanama:create',
      comingSoon: true
    },
    {
      path: '/witness',
      label: t('nav.witness'),
      icon: <Users size={20} />,
      permission: 'witness:record',
      comingSoon: true
    },
    {
      path: '/inquest',
      label: t('nav.inquest'),
      icon: <Search size={20} />,
      permission: 'inquest:create',
      comingSoon: true
    },
    {
      path: '/accounts',
      label: t('nav.accounts'),
      icon: <UserCog size={20} />,
      permission: 'user:manage',
      comingSoon: false
    }
  ];

  const isDeveloper = user?.role === 'developer';

  const developerMenuItems = [
    {
      path: '/developer-panel',
      label: language === 'kn' ? 'ಸಿಸ್ಟಮ್ ಕಂಟ್ರೋಲ್ ಪ್ಯಾನೆಲ್' : 'System Control Panel',
      icon: <LayoutDashboard size={20} />,
      permission: null
    },
    {
      path: '/accounts',
      label: language === 'kn' ? 'ಖಾತೆ ನಿರ್ವಹಣೆ' : 'Account Management',
      icon: <UserCog size={20} />,
      permission: null
    }
  ];

  const itemsToRender = isDeveloper ? developerMenuItems : menuItems;

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
      <div className={`sidebar no-print ${isCollapsed ? 'collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''}`}>

      {/* Brand Header with Top Hamburger Menu Toggle */}
      <div className="sidebar-header" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: (isCollapsed && !isMobileOpen) ? 'center' : 'space-between',
        padding: '0.75rem 0.85rem'
      }}>
        {(!isCollapsed || isMobileOpen) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
            <KspLogo 
              size={32} 
              className="sidebar-logo" 
              style={{
                background: '#ffffff',
                padding: '4px',
                borderRadius: '6px',
                border: '1.5px solid var(--color-saffron, #D4860B)',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
                cursor: 'pointer'
              }}
              onClick={() => setIsCollapsed(!isCollapsed)} 
              title={t('appName')}
            />
            <div className="sidebar-title-container">
              <span className="sidebar-title" style={{ fontSize: '13.5px', fontWeight: '700' }}>{t('appName')}</span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (isMobileOpen && setIsMobileOpen) {
              setIsMobileOpen(false);
            } else {
              setIsCollapsed(!isCollapsed);
            }
          }}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--color-saffron)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '4px',
            borderRadius: '4px',
            transition: 'background-color 0.2s ease',
            marginLeft: (isCollapsed && !isMobileOpen) ? '0' : 'auto'
          }}
          title={isCollapsed ? "Expand Menu" : "Collapse Menu"}
        >
          <Menu size={20} />
        </button>
      </div>

      {/* Mobile Duty Card (Visible ONLY on Mobile Drawer < 768px) */}
      {isMobileOpen && (
        <div className="mobile-duty-card mobile-only" style={{
          margin: '0.25rem 0.85rem 0.65rem 0.85rem',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(212, 134, 11, 0.35)',
          borderRadius: '8px',
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '3px',
          fontSize: '12px',
          color: '#ffffff',
          boxSizing: 'border-box'
        }}>
          {/* Line 1: Station Details */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontWeight: '700',
            color: 'var(--color-saffron, #D4860B)',
            fontSize: '12.5px',
            wordBreak: 'break-word',
            overflowWrap: 'anywhere'
          }}>
            <MapPin size={14} style={{ flexShrink: 0 }} />
            <span>{user?.stationKn || user?.station || 'Udyambag Police Station'}</span>
          </div>

          {/* Line 2: Officer Name (ONLY Name, NO 'Officer' prefix) */}
          <div style={{
            fontWeight: '700',
            fontSize: '13px',
            color: '#ffffff',
            wordBreak: 'break-word',
            overflowWrap: 'anywhere',
            marginTop: '2px'
          }}>
            {language === 'kn' ? (user?.nameKn || user?.name || 'ಅರುಣ್') : (user?.name || 'ARUN')}
          </div>

          {/* Line 3: Designation */}
          <div style={{ color: '#cbd5e1', fontSize: '11.5px', fontWeight: '600' }}>
            ({user?.designation || 'Constable'})
          </div>

          {/* Line 4: KGID */}
          <div style={{ color: '#94a3b8', fontSize: '11.5px', fontWeight: '600' }}>
            • KGID: {user?.kgidNumber || '7975465'}
          </div>

          {/* Line 5: Live IST Date & Time */}
          <div style={{
            borderTop: '1px dashed rgba(255, 255, 255, 0.15)',
            paddingTop: '6px',
            marginTop: '4px',
            fontSize: '11px',
            color: '#e2e8f0',
            fontWeight: '500',
            wordBreak: 'break-word'
          }}>
            {formatDate(time)} | {formatTime(time)} IST
          </div>
        </div>
      )}

      {/* Nav Links — Account Management restricted to Sub-Inspector / Senior Officers */}
      <div className="sidebar-nav" style={{ flex: 1, padding: '0.5rem 0' }}>
        {itemsToRender.map((item, index) => {
          // Account Management (/accounts) is ONLY for Sub-Inspector / Station Admin who manages officer credentials
          if (item.path === '/accounts') {
            const role = (user?.role || '').toLowerCase();
            const desig = (user?.designation || '').toLowerCase();
            const isSubInspectorOrAdmin =
              role === 'system_admin' ||
              role === 'developer' ||
              role === 'admin' ||
              desig.includes('inspector') ||
              desig.includes('si') ||
              desig.includes('pi') ||
              desig.includes('admin') ||
              desig.includes('sub-inspector');

            if (!isSubInspectorOrAdmin) {
              return null; // Completely hide for Constables and subordinate staff
            }
          }

          return (
            <NavLink
              key={index}
              to={item.path}
              className={({ isActive }) =>
                `sidebar-nav-item ${isActive ? 'active' : ''} ${item.comingSoon ? 'disabled' : ''}`
              }
              onClick={() => {
                if (setIsMobileOpen) {
                  setIsMobileOpen(false);
                }
              }}
            >
              <div className="sidebar-nav-item-icon">{item.icon}</div>
              <span className="sidebar-nav-item-text">{item.label}</span>
              {item.comingSoon && (
                <Lock size={12} style={{ marginLeft: 'auto', color: '#94a3b8', opacity: 0.6 }} />
              )}
            </NavLink>
          );
        })}

        {/* Thin Divider before Logout Navigation Item */}
        <div className="sidebar-divider" style={{ height: '1px', background: 'rgba(255, 255, 255, 0.08)', margin: '0.5rem 1rem' }} />

        {/* Logout as Final Navigation Item */}
        <div
          className="sidebar-nav-item"
          onClick={() => {
            if (setIsMobileOpen) setIsMobileOpen(false);
            logout();
          }}
          style={{ cursor: 'pointer' }}
          title={t('nav.logout')}
        >
          <div className="sidebar-nav-item-icon">
            <LogOut size={20} style={{ color: '#ef4444' }} />
          </div>
          <span className="sidebar-nav-item-text" style={{ color: '#ef4444', fontWeight: '600' }}>
            {language === 'kn' ? 'ನಿರ್ಗಮಿಸಿ' : 'Logout'}
          </span>
        </div>

      </div>
    </div>
    </>
  );
};
export default Sidebar;
