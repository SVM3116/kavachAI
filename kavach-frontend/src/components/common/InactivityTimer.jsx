import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ShieldAlert, Clock, LogOut, RefreshCw } from 'lucide-react';
import '../../styles/variables.css';

// ─── TIMEOUT CONFIGURATION (PRODUCTION 10-MINUTE INACTIVITY ENGINE) ────────
// Idle Threshold: 9.5 minutes (570 seconds) of no interaction
// Warning Window: 30 seconds live countdown modal (570s -> 600s)
// Total Session Timeout: 570s + 30s = 600 seconds (10 minutes)
const IDLE_THRESHOLD_SEC = 570; 
const WARNING_WINDOW_SEC = 30; 
const TOTAL_TIMEOUT_SEC  = IDLE_THRESHOLD_SEC + WARNING_WINDOW_SEC;

export const InactivityTimer = () => {
  const { user, logout } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [showWarningModal, setShowWarningModal] = useState(false);
  const [remainingSec, setRemainingSec] = useState(WARNING_WINDOW_SEC);

  const lastActivityRef = useRef(Date.now());
  const modalActiveRef = useRef(false);

  // Sync ref with state so event handlers always read latest modal visibility
  useEffect(() => {
    modalActiveRef.current = showWarningModal;
  }, [showWarningModal]);

  const handleAutoLogout = useCallback(() => {
    setShowWarningModal(false);
    const msg = language === 'kn'
      ? '10 ನಿಮಿಷಗಳ ಗೈರುಹಾಜರಿಯಿಂದಾಗಿ ಮತ್ತು ಭದ್ರತಾ ಕಾರಣಗಳಿಂದಾಗಿ ನಿಮ್ಮ ಸೆಷನ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ನಿರ್ಗಮಿಸಲಾಗಿದೆ.'
      : 'For security reasons, your station session was automatically logged out due to 10 minutes of inactivity.';
    
    // Store in sessionStorage to guarantee display on LoginPage even if ProtectedRoute redirects
    sessionStorage.setItem('kavach_session_expired_notice', msg);
    
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate, language]);

  // Master 1-Second Heartbeat Engine
  useEffect(() => {
    if (!user) {
      setShowWarningModal(false);
      return;
    }

    // Reset last activity to current time when user is authenticated
    lastActivityRef.current = Date.now();

    const interval = setInterval(() => {
      const elapsedMs = Date.now() - lastActivityRef.current;
      const elapsedSec = Math.floor(elapsedMs / 1000);

      if (elapsedSec >= TOTAL_TIMEOUT_SEC) {
        clearInterval(interval);
        handleAutoLogout();
      } else if (elapsedSec >= IDLE_THRESHOLD_SEC) {
        setShowWarningModal(true);
        const rem = TOTAL_TIMEOUT_SEC - elapsedSec;
        setRemainingSec(rem > 0 ? rem : 0);
      } else {
        setShowWarningModal(false);
      }
    }, 1000);

    // Track user activity across window
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    const handleUserActivity = () => {
      // Do not reset activity timestamp while warning modal is actively displayed
      if (!modalActiveRef.current) {
        lastActivityRef.current = Date.now();
      }
    };

    events.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));

    return () => {
      clearInterval(interval);
      events.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
    };
  }, [user, handleAutoLogout]);

  const handleStayLoggedIn = () => {
    lastActivityRef.current = Date.now();
    setShowWarningModal(false);
    setRemainingSec(WARNING_WINDOW_SEC);
  };

  const handleLogoutNow = () => {
    handleAutoLogout();
  };

  if (!user || !showWarningModal) return null;

  const isKannada = language === 'kn';

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(13, 33, 55, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999999,
        padding: '1.5rem'
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          maxWidth: '460px',
          width: '100%',
          padding: '2rem',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          border: '2.5px solid #D4860B',
          textAlign: 'center',
          animation: 'fadeIn 0.2s ease-out'
        }}
      >
        {/* Header Icon */}
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: 'rgba(212, 134, 11, 0.12)',
            color: '#D4860B',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem auto'
          }}
        >
          <Clock size={32} />
        </div>

        {/* Title */}
        <h3
          style={{
            fontSize: '20px',
            fontWeight: '800',
            color: '#0D2137',
            marginBottom: '8px'
          }}
        >
          {isKannada ? 'ಸೆಷನ್ ಗೈರುಹಾಜರಿ ಎಚ್ಚರಿಕೆ' : 'Session Inactivity Warning'}
        </h3>

        {/* Subtitle */}
        <p
          style={{
            fontSize: '13.5px',
            color: '#475569',
            marginBottom: '1.5rem',
            lineHeight: '1.5'
          }}
        >
          {isKannada
            ? 'ನೀವು ಕಳೆದ 9.5 ನಿಮಿಷಗಳಿಂದ ಯಾವುದೇ ಚಟುವಟಿಕೆ ನಡೆಸಿಲ್ಲ. ಭದ್ರತಾ ಕಾರಣಗಳಿಗಾಗಿ ನಿಮ್ಮ ಸೆಷನ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಮುಕ್ತಾಯಗೊಳ್ಳುತ್ತದೆ.'
            : 'You have been inactive for 9.5 minutes. For security reasons, your station session will automatically expire.'}
        </p>

        {/* Live Countdown Badge (Dynamically Ticking) */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            padding: '12px 28px',
            borderRadius: '30px',
            backgroundColor: remainingSec <= 10 ? 'rgba(220, 38, 38, 0.12)' : 'rgba(212, 134, 11, 0.12)',
            border: `2px solid ${remainingSec <= 10 ? '#dc2626' : '#D4860B'}`,
            marginBottom: '1.75rem',
            transition: 'all 0.3s ease'
          }}
        >
          <ShieldAlert size={22} color={remainingSec <= 10 ? '#dc2626' : '#D4860B'} />
          <span
            style={{
              fontSize: '20px',
              fontWeight: '900',
              color: remainingSec <= 10 ? '#dc2626' : '#D4860B',
              letterSpacing: '1px'
            }}
          >
            {isKannada ? `${remainingSec} ಸೆಕೆಂಡುಗಳು` : `${remainingSec} Seconds Remaining`}
          </span>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{
              flex: 1,
              padding: '0.85rem',
              fontSize: '13px',
              fontWeight: '700',
              borderColor: '#64748b',
              color: '#334155',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer'
            }}
            onClick={handleLogoutNow}
          >
            <LogOut size={16} />
            {isKannada ? 'ಈಗಲೇ ನಿರ್ಗಮಿಸಿ' : 'Logout Now'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{
              flex: 1.2,
              padding: '0.85rem',
              fontSize: '13.5px',
              fontWeight: '800',
              backgroundColor: '#0D2137',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer'
            }}
            onClick={handleStayLoggedIn}
          >
            <RefreshCw size={16} />
            {isKannada ? 'ಲಾಗಿನ್‌ನಲ್ಲೇ ಇರಿ' : 'Stay Logged In'}
          </button>
        </div>
      </div>
    </div>
  );
};
