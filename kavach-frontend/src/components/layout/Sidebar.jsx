import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useKannadaInput } from '../../context/KannadaInputContext';
import { KspLogo } from '../common/KspLogo';
import {
  LayoutDashboard,
  FileText,
  MapPin,
  Users,
  Search,
  UserCog,
  ChevronDown,
  ChevronRight,
  Lock,
  LogOut,
  ClipboardList,
  Menu,
  PlusCircle,
  FolderCheck,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Activity,
  Keyboard
} from 'lucide-react';

export const Sidebar = ({ isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen }) => {
  const { user, logout } = useAuth();
  const { language, t } = useLanguage();
  const { isNudiActive, toggleNudi } = useKannadaInput();
  const location = useLocation();
  const navigate = useNavigate();
  const [time, setTime] = useState(new Date());

  // Track accordion expand/collapse state for grouped modules
  const [expandedGroups, setExpandedGroups] = useState({
    complaints: true,
    panchanama: true,
    inquest: true,
    witness: true,
    admin: false
  });

  // Auto-expand the active group when location changes
  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/complaints') || path.startsWith('/cases')) {
      setExpandedGroups(prev => ({ ...prev, complaints: true }));
    }
    if (path.startsWith('/panchanama')) {
      setExpandedGroups(prev => ({ ...prev, panchanama: true }));
    }
    if (path.startsWith('/inquest')) {
      setExpandedGroups(prev => ({ ...prev, inquest: true }));
    }
    if (path.startsWith('/witness')) {
      setExpandedGroups(prev => ({ ...prev, witness: true }));
    }
    if (path.startsWith('/accounts')) {
      setExpandedGroups(prev => ({ ...prev, admin: true }));
    }
  }, [location.pathname]);

  // Live IST Clock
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

  const toggleGroup = (groupId) => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setExpandedGroups(prev => ({ ...prev, [groupId]: true }));
      return;
    }
    setExpandedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Role permissions check for admin items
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

  const isDeveloper = role === 'developer';

  // Navigation schema with grouped modules and sub-modules
  const stationNavStructure = [
    // 1. Dashboard (Single Top Link)
    {
      type: 'single',
      path: '/dashboard',
      label: t('nav.dashboard'),
      icon: <LayoutDashboard size={19} />
    },

    // 2. Complaint Module Group
    {
      type: 'group',
      id: 'complaints',
      label: language === 'kn' ? 'ದೂರು ನಿರ್ವಹಣೆ' : 'Complaints',
      icon: <FileText size={19} />,
      subItems: [
        {
          path: '/complaints',
          label: language === 'kn' ? 'ದೂರು ನೋಂದಣಿ' : 'Complaint Registration',
          icon: <PlusCircle size={15} />
        },
        {
          path: '/cases',
          label: language === 'kn' ? 'ದೂರುಗಳ ರಿಜಿಸ್ಟ್ರಿ' : 'Complaint Registry',
          icon: <ClipboardList size={15} />
        }
      ]
    },

    // 3. Panchanama Module Group
    {
      type: 'group',
      id: 'panchanama',
      label: language === 'kn' ? 'ಪಂಚನಾಮೆ' : 'Panchanama',
      icon: <MapPin size={19} />,
      subItems: [
        {
          path: '/panchanama',
          label: language === 'kn' ? 'ಪಂಚನಾಮೆ ರಚನೆ' : 'Panchanama Workstation',
          icon: <PlusCircle size={15} />
        },
        {
          path: '/panchanama-registry',
          label: language === 'kn' ? 'ಪಂಚನಾಮೆ ರಿಜಿಸ್ಟ್ರಿ' : 'Panchanama Registry',
          icon: <FolderCheck size={15} />
        }
      ]
    },

    // 4. Inquest Module Group
    {
      type: 'group',
      id: 'inquest',
      label: language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್' : 'Inquest',
      icon: <Skull size={19} />,
      subItems: [
        {
          path: '/inquest',
          label: language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ವರದಿ' : 'Inquest Report',
          icon: <PlusCircle size={15} />
        },
        {
          path: '/inquest-registry',
          label: language === 'kn' ? 'ಇನ್‌ಕ್ವೆಸ್ಟ್ ರಿಜಿಸ್ಟ್ರಿ' : 'Inquest Registry',
          icon: <FolderCheck size={15} />
        }
      ]
    },

    // 5. Witness Statement Module Group
    {
      type: 'group',
      id: 'witness',
      label: language === 'kn' ? 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ' : 'Witness Statement',
      icon: <Users size={19} />,
      subItems: [
        {
          path: '/witness',
          label: language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆ ರಚನೆ' : 'Witness Workstation',
          icon: <PlusCircle size={15} />
        },
        {
          path: '/witness-registry',
          label: language === 'kn' ? 'ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳ ನೋಂದಣಿ' : 'Witness Registry',
          icon: <FolderCheck size={15} />
        }
      ]
    },

    // 5. Administration Group (Role Restricted to SI / Senior Officers)
    ...(isSubInspectorOrAdmin ? [{
      type: 'group',
      id: 'admin',
      label: language === 'kn' ? 'ಆಡಳಿತ ನಿರ್ವಹಣೆ' : 'Administration',
      icon: <UserCog size={19} />,
      subItems: [
        {
          path: '/accounts',
          label: language === 'kn' ? 'ಖಾತೆ ನಿರ್ವಹಣೆ' : 'Account Management',
          icon: <UserCog size={15} />
        }
      ]
    }] : [])
  ];

  // Developer navigation items
  const developerNavStructure = [
    {
      type: 'single',
      path: '/developer-panel',
      label: language === 'kn' ? 'ಸಿಸ್ಟಮ್ ಕಂಟ್ರೋಲ್ ಪ್ಯಾನೆಲ್' : 'System Control Panel',
      icon: <LayoutDashboard size={19} />
    },
    {
      type: 'single',
      path: '/developer/monitoring',
      label: language === 'kn' ? 'ಕ್ಲೌಡ್ ಮತ್ತು ಸಿಸ್ಟಮ್ ಮಾನಿಟರಿಂಗ್' : 'Cloud & System Monitoring',
      icon: <Activity size={19} />
    },
    {
      type: 'single',
      path: '/accounts',
      label: language === 'kn' ? 'ಖಾತೆ ನಿರ್ವಹಣೆ' : 'Account Management',
      icon: <UserCog size={19} />
    }
  ];

  const itemsToRender = isDeveloper ? developerNavStructure : stationNavStructure;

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
              color: 'var(--color-saffron, #D4860B)',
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

            <div style={{ color: '#cbd5e1', fontSize: '11.5px', fontWeight: '600' }}>
              ({user?.designation || 'Constable'})
            </div>

            <div style={{ color: '#94a3b8', fontSize: '11.5px', fontWeight: '600' }}>
              • KGID: {user?.kgidNumber || '7975465'}
            </div>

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

        {/* ── Main Navigation: Grouped Modules with Sub-Module Links ──────────── */}
        <div className="sidebar-nav" style={{ flex: 1, padding: '0.4rem 0', overflowY: 'auto' }}>
          {itemsToRender.map((item, index) => {

            // ── Single Standalone Link (e.g. Dashboard) ──
            if (item.type === 'single') {
              return (
                <NavLink
                  key={`single-${index}`}
                  to={item.path}
                  className={({ isActive }) =>
                    `sidebar-nav-item ${isActive ? 'active' : ''}`
                  }
                  onClick={() => {
                    if (setIsMobileOpen) setIsMobileOpen(false);
                  }}
                  title={item.label}
                >
                  <div className="sidebar-nav-item-icon">{item.icon}</div>
                  <span className="sidebar-nav-item-text">{item.label}</span>
                </NavLink>
              );
            }

            // ── Grouped Module (e.g. Complaints, Panchanama, Inquest, Witness Statement) ──
            if (item.type === 'group') {
              const isGroupExpanded = Boolean(expandedGroups[item.id]);
              const isChildActive = item.subItems.some(sub => location.pathname.startsWith(sub.path));

              return (
                <div key={`group-${item.id}`} className="sidebar-group">
                  {/* Group Header Button */}
                  <div
                    className={`sidebar-group-header ${isChildActive ? 'active-group' : ''}`}
                    onClick={() => toggleGroup(item.id)}
                    title={item.label}
                  >
                    <div className="sidebar-group-title">
                      <div className="sidebar-nav-item-icon">{item.icon}</div>
                      <span className="sidebar-nav-item-text" style={{ fontWeight: isChildActive ? '700' : '600' }}>
                        {item.label}
                      </span>
                    </div>

                    {!isCollapsed && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {isGroupExpanded ? (
                          <ChevronDown size={14} className="sidebar-chevron" />
                        ) : (
                          <ChevronRight size={14} className="sidebar-chevron" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sub-Module Navigation Links */}
                  {!isCollapsed && isGroupExpanded && (
                    <div className="sidebar-sub-nav">
                      {item.subItems.map((sub, sIdx) => {
                        if (sub.comingSoon) {
                          return (
                            <div
                              key={`sub-${sIdx}`}
                              className="sidebar-sub-item"
                              style={{ opacity: 0.5, cursor: 'not-allowed' }}
                              title={`${sub.label} (Coming Soon)`}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
                                {sub.icon}
                                <span>{sub.label}</span>
                                <Lock size={11} style={{ marginLeft: 'auto', color: '#94a3b8' }} />
                              </div>
                            </div>
                          );
                        }

                        return (
                          <NavLink
                            key={`sub-${sIdx}`}
                            to={sub.path}
                            end={sub.path === '/witness' || sub.path === '/panchanama' || sub.path === '/inquest' || sub.path === '/complaints'}
                            className={({ isActive }) => {
                              // Ensure /witness never highlights when on /witness/registry or /witness-registry
                              if (sub.path === '/witness' && (location.pathname.startsWith('/witness/registry') || location.pathname.startsWith('/witness-registry'))) {
                                return 'sidebar-sub-item';
                              }
                              if (sub.path === '/witness-registry' && (location.pathname.startsWith('/witness-registry') || location.pathname.startsWith('/witness/registry'))) {
                                return 'sidebar-sub-item active';
                              }
                              return `sidebar-sub-item ${isActive ? 'active' : ''}`;
                            }}
                            onClick={() => {
                              if (setIsMobileOpen) setIsMobileOpen(false);
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', width: '100%' }}>
                              {sub.icon}
                              <span>{sub.label}</span>
                            </div>
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return null;
          })}

          {/* 🌟 Option 1: Pinned Station Kannada Typing Utility Card (Nudi/Baraha/Phonetic) */}
          <div
            onClick={toggleNudi}
            style={{
              background: isNudiActive ? 'linear-gradient(90deg, rgba(212, 134, 11, 0.14) 0%, rgba(212, 134, 11, 0.04) 100%)' : 'rgba(255, 255, 255, 0.03)',
              border: `1px solid ${isNudiActive ? 'rgba(212, 134, 11, 0.35)' : 'rgba(255, 255, 255, 0.08)'}`,
              borderRadius: '8px',
              margin: isCollapsed ? '0.4rem 0.4rem' : '0.4rem 0.8rem',
              padding: isCollapsed ? '0.55rem 0.2rem' : '0.55rem 0.75rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              userSelect: 'none'
            }}
            title={
              language === 'kn'
                ? `ಕನ್ನಡ ಕೀಲಿಮಣೆ (ನುಡಿ / ಬರಹ - F12) [${isNudiActive ? 'ಸಕ್ರಿಯ' : 'ನಿಷ್ಕ್ರಿಯ'}]`
                : `Kannada Typing (Nudi / Baraha - F12) [${isNudiActive ? 'Active' : 'Off'}]`
            }
          >
            {isCollapsed ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                <Keyboard size={18} style={{ color: isNudiActive ? 'var(--color-saffron, #D4860B)' : '#94a3b8' }} />
                <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: isNudiActive ? 'var(--color-saffron, #D4860B)' : '#64748b' }} />
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: isNudiActive ? 'rgba(212, 134, 11, 0.18)' : 'rgba(255, 255, 255, 0.06)',
                      color: isNudiActive ? 'var(--color-saffron, #D4860B)' : '#94a3b8',
                      transition: 'all 0.2s ease'
                    }}>
                      <Keyboard size={15} />
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: '#ffffff', lineHeight: 1.2 }}>
                        {language === 'kn' ? 'ಕನ್ನಡ ಕೀಲಿಮಣೆ' : 'Kannada Typing'}
                      </div>
                      <div style={{ fontSize: '10px', color: isNudiActive ? 'var(--color-saffron, #D4860B)' : '#94a3b8', fontWeight: '500' }}>
                        {isNudiActive ? '● ಸಕ್ರಿಯ (Nudi / F12)' : '○ ನಿಷ್ಕ್ರಿಯ (Off: F12)'}
                      </div>
                    </div>
                  </div>

                  {/* Sleek Toggle Switch matching existing palette */}
                  <div
                    style={{
                      width: '32px',
                      height: '18px',
                      borderRadius: '10px',
                      background: isNudiActive ? 'var(--color-saffron, #D4860B)' : 'rgba(255, 255, 255, 0.2)',
                      position: 'relative',
                      padding: '2px',
                      transition: 'background-color 0.2s ease',
                      flexShrink: 0
                    }}
                  >
                    <div
                      style={{
                        width: '14px',
                        height: '14px',
                        borderRadius: '50%',
                        background: '#ffffff',
                        transform: isNudiActive ? 'translateX(14px)' : 'translateX(0)',
                        transition: 'transform 0.2s ease',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)'
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Thin Divider before Logout Navigation Item */}
          <div className="sidebar-divider" style={{ height: '1px', background: 'rgba(255, 255, 255, 0.08)', margin: '0.6rem 1rem' }} />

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
              <LogOut size={19} style={{ color: '#ef4444' }} />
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
