import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { StateEmblem } from '../components/common/StateEmblem';
import { KspLogo } from '../components/common/KspLogo';
import { LanguageSwitch } from '../components/common/LanguageSwitch';
import { Eye, EyeOff, Shield, Home } from 'lucide-react';
import '../styles/variables.css';
import '../styles/global.css';
import '../styles/auth.css';

export const LoginPage = () => {
  const { login } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm();

  const [sessionNotice, setSessionNotice] = useState('');

  React.useEffect(() => {
    const expiredMsg = sessionStorage.getItem('kavach_session_expired_notice');
    if (expiredMsg) {
      setSessionNotice(expiredMsg);
      sessionStorage.removeItem('kavach_session_expired_notice');
    } else if (location.state?.sessionExpired && location.state?.message) {
      setSessionNotice(location.state.message);
    }
  }, [location]);

  const onSubmit = async (data) => {
    setAuthError('');
    setSessionNotice('');
    const inputId = data.kgidNumber;
    const result = await login(inputId, data.password);
    if (result.success) {
      navigate('/dashboard', { replace: true });
    } else {
      setAuthError(result.error || t('login.invalidCredentials'));
    }
  };

  return (
    <div className="auth-split-container">
      {/* Left Panel - 60% Width */}
      <div className="auth-left-panel" style={{ backgroundImage: 'url("/Vidhana_Soudha,_front_(01).jpg")' }}>
        <div className="auth-left-overlay"></div>
        <div className="auth-left-content">
          <StateEmblem size={60} className="auth-left-emblem" />
          <h1 className="auth-left-org">
            {language === 'kn' ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್' : 'KARNATAKA STATE POLICE'}
          </h1>
          <p className="auth-left-tagline">Service | Integrity | Security</p>
          <p className="auth-left-tagline-kn">ಸೇವೆ | ಪ್ರಾಮಾಣಿಕತೆ | ಸುರಕ್ಷತೆ</p>
        </div>
        <div className="auth-left-divider"></div>
      </div>

      {/* Right Panel - 40% Width */}
      <div className="auth-right-panel">
        <div className="auth-card">
          <div className="auth-card-home-container no-print">
            <button
              type="button"
              className="auth-home-btn"
              onClick={() => navigate('/')}
              title={language === 'kn' ? 'ಮುಖಪುಟಕ್ಕೆ ಹೋಗಿ' : 'Back to Home'}
            >
              <Home size={18} />
            </button>
          </div>

          <div className="auth-card-lang-container no-print">
            <LanguageSwitch />
          </div>

          <div className="auth-card-header">
            <KspLogo size={52} style={{ borderRadius: '50%', marginBottom: '0.5rem', border: '1px solid var(--color-border)' }} />
            <h2 className="auth-card-title">{t('login.title')}</h2>
            <p className="auth-card-subtitle">{t('login.subtitle')}</p>
          </div>

          {sessionNotice && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '0.85rem 1rem',
                backgroundColor: 'rgba(212, 134, 11, 0.1)',
                border: '1.5px solid #D4860B',
                borderRadius: '8px',
                marginBottom: '1rem',
                fontSize: '12.5px',
                color: '#78350F',
                lineHeight: '1.45',
                fontWeight: '600'
              }}
            >
              <Shield size={20} color="#D4860B" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>{sessionNotice}</div>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="auth-card-form">
            {/* KGID / Police ID Input */}
            <div className="form-group">
              <label htmlFor="kgidNumber">{t('login.badgeLabel')}</label>
              <input
                type="text"
                id="kgidNumber"
                placeholder={t('login.badgePlaceholder')}
                {...register('kgidNumber', {
                  required: language === 'kn' ? 'ಕೆ.ಜಿ.ಐ.ಡಿ ಸಂಖ್ಯೆ ಅಗತ್ಯವಿದೆ' : 'KGID / Police ID Number is required'
                })}
              />
              <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                {t('login.badgeHint')}
              </span>
              {errors.kgidNumber && (
                <span className="error-message">{errors.kgidNumber?.message}</span>
              )}
            </div>

            {/* Password Input */}
            <div className="form-group" style={{ position: 'relative' }}>
              <label htmlFor="password">{t('login.passwordLabel')}</label>
              <div style={{ position: 'relative', width: '100%' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  placeholder="••••••••"
                  {...register('password', {
                    required: language === 'kn' ? 'ಗುಪ್ತಪದ ಅಗತ್ಯವಿದೆ' : 'Password is required'
                  })}
                  style={{ paddingRight: '2.5rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  tabIndex="-1"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                {t('login.passwordHint')}
              </span>
              {errors.password && (
                <span className="error-message">{errors.password.message}</span>
              )}
            </div>

            {/* Error Message */}
            {authError && (
              <div
                className="error-message"
                style={{
                  padding: '0.5rem 0.75rem',
                  backgroundColor: 'rgba(185, 28, 28, 0.05)',
                  borderLeft: '3px solid var(--color-error)',
                  fontSize: '12px',
                  lineHeight: '1.4',
                }}
              >
                {authError}
              </div>
            )}

            {/* Submit Button */}
            <button type="submit" className="btn btn-secondary" style={{ width: '100%', padding: '0.85rem' }}>
              {t('login.loginButton')}
            </button>
          </form>

          {/* Warning Strip */}
          <div className="auth-warning-strip">
            {t('login.warning')}
          </div>
        </div>
      </div>
    </div>
  );
};
export default LoginPage;
