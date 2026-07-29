import React from 'react';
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

  if (!user) return null;

  // Menu items list mapping
  const menuItems = [
    {
      path: "/dashboard",
      label: t('nav.dashboard'),
      icon: <LayoutDashboard size={20} />,
      permission: "canAccessDashboard",
      comingSoon: false
    },
    {
      path: "/complaints",
      label: t('nav.complaints'),
      icon: <FileText size={20} />,
      permission: "canAccessComplaints",
      comingSoon: false
    },
    {
      path: "/cases",
      label: t('nav.cases'),
      icon: <FolderLock size={20} />,
      permission: "canAccessCases",
      comingSoon: false
    },
    {
      path: "/panchanama",
      label: t('nav.panchanama'),
      icon: <MapPin size={20} />,
      permission: "canAccessPanchanama",
      comingSoon: true
    },
    {
      path: "/witness",
      label: t('nav.witness'),
      icon: <Users size={20} />,
      permission: "canAccessWitness",
      comingSoon: true
    },
    {
      path: "/inquest",
      label: t('nav.inquest'),
      icon: <Search size={20} />,
      permission: "canAccessInquest",
      comingSoon: true
    },
    {
      path: "/developer-panel",
      label: language === 'kn' ? 'ಡೆವಲಪರ್ ಪ್ಯಾನಲ್' : 'Developer Panel',
      icon: <UserCog size={20} />,
      permission: "canAccessDeveloperPanel",
      comingSoon: false
    },
    {
      path: "/accounts",
      label: t('nav.accounts'),
      icon: <Users size={20} />,
      permission: "canManageAccounts",
      comingSoon: false
    },
  ];

  return (
    <>
      {isMobileOpen && (
        <div 
          className="sidebar-backdrop"
          onClick={() => setIsMobileOpen && setIsMobileOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            zIndex: 99,
            backdropFilter: 'blur(2px)'
          }}
        />
      )}
      <div className={`sidebar no-print ${isCollapsed ? 'collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''}`}>

      {/* Brand Header with Top Hamburger Menu Toggle */}
      <div className="sidebar-header" style={{
        display: 'flex',
        alignItems: 'center',
        justify: (isCollapsed && !isMobileOpen) ? 'center' : 'space-between',
        padding: '0.75rem 0.85rem'
      }}>
        {(!isCollapsed || isMobileOpen) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
            <KspLogo 
              size={28} 
              className="sidebar-logo" 
              style={{ border: '1px solid var(--color-saffron)', borderRadius: '4px', cursor: 'pointer' }}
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
            justify: 'center',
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

      {/* User Profile Card */}
      <div className="sidebar-profile-card" style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.75rem',
        padding: '0.85rem 1rem',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        backgroundColor: 'var(--color-navy-dark)'
      }}>
        <div className="sidebar-profile-avatar" style={{
          width: '36px', height: '36px', fontSize: '15px', borderRadius: '6px',
          background: 'var(--color-saffron)', color: '#0b192c',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: '800', flexShrink: 0, marginTop: '2px'
        }}>
          {user.name ? user.name.charAt(0).toUpperCase() : 'O'}
        </div>
        
        {(!isCollapsed || isMobileOpen) && (
          <div className="sidebar-profile-details" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div className="sidebar-profile-name" style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--color-white)', lineHeight: '1.2', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {language === 'kn' ? (user.nameKn || user.name) : user.name}
            </div>
            <div className="sidebar-profile-role" style={{ fontSize: '11px', color: 'var(--color-saffron-light)', fontWeight: '600', lineHeight: '1.2', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {language === 'kn' ? (user.designationKn || user.designation) : user.designation}
            </div>
            {(user.kgidNumber || user.kgidNumber) && (
              <div className="sidebar-profile-badge-id" style={{ fontSize: '10px', color: 'var(--color-text-muted)', lineHeight: '1.2', display: 'block' }}>
                {user.kgidNumber || user.kgidNumber}
              </div>
            )}
            {(user.station || user.stationKn) && (
              <div className="sidebar-profile-station" style={{ fontSize: '10.5px', color: 'var(--color-saffron)', fontWeight: '600', lineHeight: '1.2', marginTop: '1px', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={language === 'kn' ? (user.stationKn || user.station) : user.station}>
                {language === 'kn' ? (user.stationKn || user.station) : user.station}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Nav Links — Integrated Logout as Final Navigation Item */}
      <div className="sidebar-nav" style={{ flex: 1, padding: '0.5rem 0' }}>
        {menuItems.map((item, index) => {
          // Check permissions
          if (!hasPermission(item.permission)) return null;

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
              {item.comingSoon && !isCollapsed && (
                <Lock size={12} style={{ marginLeft: 'auto', color: '#94a3b8', opacity: 0.5 }} />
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

