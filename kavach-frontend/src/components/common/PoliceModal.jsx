import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, ShieldAlert, CheckCircle2, Info, X, Shield } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const PoliceModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  bannerTitle,
  message,
  confirmText,
  cancelText,
  confirmLabel,
  cancelLabel,
  type,
  variant, // 'danger' | 'warning' | 'info' | 'notice' | 'success'
  isAlert = false,   // if true, shows only OK button without cancel
  loading = false,
  maxWidth = '580px'
}) => {
  const { language } = useLanguage();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  // Determine effective variant
  const effectiveVariant = variant || (type === 'info' || type === 'notice' ? 'info' : type === 'warning' || type === 'confirm' ? 'warning' : type === 'success' || type === 'alert' ? 'success' : 'danger');

  // Icon and Theme Color Mapping (100% Professional Police Styling)
  let headerBg = '#0d2137';
  let badgeBg = 'rgba(13, 33, 55, 0.08)';
  let badgeBorder = 'rgba(13, 33, 55, 0.2)';
  let badgeColor = '#0d2137';
  let confirmBtnBg = '#0d2137';
  let confirmBtnText = '#ffffff';
  let IconComponent = Shield;

  if (effectiveVariant === 'danger') {
    badgeBg = 'rgba(225, 29, 72, 0.08)';
    badgeBorder = 'rgba(225, 29, 72, 0.2)';
    badgeColor = '#dc2626';
    confirmBtnBg = '#dc2626';
    IconComponent = Trash2;
  } else if (effectiveVariant === 'warning') {
    badgeBg = 'rgba(217, 119, 6, 0.08)';
    badgeBorder = 'rgba(217, 119, 6, 0.25)';
    badgeColor = '#d97706';
    confirmBtnBg = '#d97706';
    IconComponent = AlertTriangle;
  } else if (effectiveVariant === 'info') {
    badgeBg = 'rgba(13, 33, 55, 0.08)';
    badgeBorder = 'rgba(13, 33, 55, 0.2)';
    badgeColor = '#0d2137';
    confirmBtnBg = '#0d2137';
    IconComponent = Shield;
  } else if (effectiveVariant === 'success') {
    badgeBg = 'rgba(16, 185, 129, 0.08)';
    badgeBorder = 'rgba(16, 185, 129, 0.25)';
    badgeColor = '#059669';
    confirmBtnBg = '#059669';
    IconComponent = CheckCircle2;
  }

  const resolveBilingual = (value) => {
    if (!value) return '';
    if (React.isValidElement(value)) return value;
    if (typeof value === 'object') {
      const selected = value[language] ?? value.en ?? value.kn;
      return selected !== undefined ? selected : '';
    }
    return value;
  };

  const displayTitle = resolveBilingual(title);
  const displayMessage = resolveBilingual(message);
  const resolvedBanner = resolveBilingual(bannerTitle);
  const displayBannerTitle = resolvedBanner || (language === 'kn' ? 'ಕವಚ AI • ವ್ಯವಸ್ಥೆ ಸೂಚನೆ' : 'KAVACH AI • SYSTEM NOTICE');

  const defaultConfirmText = isAlert
    ? (language === 'kn' ? 'ಸರಿ' : 'OK')
    : variant === 'danger'
    ? (language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete')
    : (language === 'kn' ? 'ಖಚಿತಪಡಿಸಿ' : 'Confirm');

  const defaultCancelText = language === 'kn' ? 'ರದ್ದುಗೊಳಿಸಿ' : 'Cancel';

  const displayConfirmText = resolveBilingual(confirmLabel) || resolveBilingual(confirmText) || defaultConfirmText;
  const displayCancelText = resolveBilingual(cancelLabel) || resolveBilingual(cancelText) || defaultCancelText;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        padding: '1rem',
        boxSizing: 'border-box'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div
        style={{
          width: '92vw',
          maxWidth,
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
          textAlign: 'left'
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            backgroundColor: headerBg,
            padding: '1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '3px solid var(--color-saffron)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Shield size={18} style={{ color: 'var(--color-saffron)' }} />
            <span
              style={{
                color: '#ffffff',
                fontWeight: '700',
                fontSize: '13px',
                letterSpacing: '0.03em',
                textTransform: 'uppercase'
              }}
            >
              {displayBannerTitle}
            </span>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Content Body */}
        <div style={{ padding: '1.25rem 1.5rem', display: 'flex', gap: '1.1rem', alignItems: 'flex-start', overflowY: 'auto', flex: 1 }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              minWidth: '44px',
              borderRadius: '10px',
              backgroundColor: badgeBg,
              border: `1px solid ${badgeBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: badgeColor
            }}
          >
            <IconComponent size={22} />
          </div>

          <div style={{ flex: 1 }}>
            {displayTitle && (
              <h3
                style={{
                  margin: '0 0 0.4rem 0',
                  fontSize: '16px',
                  fontWeight: '700',
                  color: 'var(--color-navy)',
                  lineHeight: '1.3'
                }}
              >
                {displayTitle}
              </h3>
            )}
            <div
              style={{
                margin: 0,
                fontSize: '13.5px',
                color: '#475569',
                lineHeight: '1.5',
                fontWeight: '450',
                wordBreak: 'break-word'
              }}
            >
              {displayMessage}
            </div>
          </div>
        </div>

        {/* Action Buttons Footer */}
        <div
          style={{
            padding: '0.85rem 1.25rem',
            backgroundColor: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            alignItems: 'center'
          }}
        >
          {!isAlert && (
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              style={{
                padding: '0.55rem 1.1rem',
                fontSize: '13px',
                fontWeight: '600',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {displayCancelText}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (onConfirm) onConfirm();
              else onClose();
            }}
            disabled={loading}
            style={{
              padding: '0.55rem 1.25rem',
              fontSize: '13px',
              fontWeight: '700',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: confirmBtnBg,
              color: confirmBtnText,
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}
          >
            {loading ? (
              <span>{language === 'kn' ? 'ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ...' : 'Processing...'}</span>
            ) : (
              <span>{displayConfirmText}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PoliceModal;
