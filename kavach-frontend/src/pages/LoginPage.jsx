import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { StateEmblem } from '../components/common/StateEmblem';
import { KspLogo } from '../components/common/KspLogo';
import { LanguageSwitch } from '../components/common/LanguageSwitch';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { initRecaptcha, sendFirebasePhoneOtp } from '../config/firebase';
import { Eye, EyeOff, Shield, Home, Mail, Phone, CheckCircle, AlertCircle } from 'lucide-react';
import '../styles/variables.css';
import '../styles/global.css';
import '../styles/auth.css';

const formatOtpError = (err, lang) => {
  const raw = (typeof err === 'string' ? err : err?.message || err?.response?.data?.detail || '').toString();
  if (/invalid-verification-code|invalid_otp|invalid/i.test(raw)) {
    return lang === 'kn'
      ? 'ಅಮಾನ್ಯ OTP ಕೋಡ್. ದಯವಿಟ್ಟು 6-ಅಂಕಿಯ ಪಿನ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
      : 'Invalid OTP code. Please check the 6-digit PIN sent to your phone and try again.';
  }
  if (/code-expired|expired/i.test(raw)) {
    return lang === 'kn'
      ? 'OTP ಕೋಡ್ ಅವಧಿ ಮುಗಿದಿದೆ. ದಯವಿಟ್ಟು ಹೊಸ OTP ಗಾಗಿ ಮರುಕಳುಹಿಸಿ ಕ್ಲಿಕ್ ಮಾಡಿ.'
      : 'Verification PIN has expired. Please click Resend SMS OTP for a new PIN.';
  }
  if (/too-many-requests/i.test(raw)) {
    return lang === 'kn'
      ? 'ಹೆಚ್ಚಿನ ಪ್ರಯತ್ನಗಳು ನಡೆದಿವೆ. ದಯವಿಟ್ಟು ಕೆಲವು ನಿಮಿಷ ಕಾಯಿರಿ.'
      : 'Too many failed attempts. Please wait a few moments before trying again.';
  }
  return raw || (lang === 'kn' ? 'OTP ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'OTP verification failed. Please check the PIN and try again.');
};

export const LoginPage = () => {
  const { login } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [verifStep, setVerifStep] = useState('email'); // 'email' | 'mobile'
  const [unverifiedUser, setUnverifiedUser] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [mobileNum, setMobileNum] = useState('');
  const [otpMsg, setOtpMsg] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  const [resendTimer, setResendTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);

  const [mobileResendTimer, setMobileResendTimer] = useState(30);
  const [canResendMobile, setCanResendMobile] = useState(false);

  React.useEffect(() => {
    let timer;
    if (showOtpModal && resendTimer > 0) {
      timer = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [showOtpModal, resendTimer]);

  React.useEffect(() => {
    let timer;
    if (showOtpModal && verifStep === 'mobile' && mobileResendTimer > 0) {
      timer = setInterval(() => {
        setMobileResendTimer((prev) => {
          if (prev <= 1) {
            setCanResendMobile(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [showOtpModal, verifStep, mobileResendTimer]);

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
    } else if (result.requiresVerification && result.user) {
      setUnverifiedUser(result.user);
      if (!result.user.isEmailVerified) {
        setVerifStep('email');
        setShowOtpModal(true);
        handleSendOtp(result.user.email);
      } else if (!result.user.isMobileVerified) {
        setVerifStep('mobile');
        setMobileNum(result.user.mobileNumber || '');
        setShowOtpModal(true);
      }
    } else {
      setAuthError(result.error || t('login.invalidCredentials'));
    }
  };

  const handleSendOtp = async (email) => {
    try {
      setOtpLoading(true);
      setCanResend(false);
      setResendTimer(30);
      const res = await axios.post(`${API_BASE_URL}/api/v1/otp/send-email-otp`, { email });
      setOtpMsg(res.data.message || (language === 'kn' ? 'OTP ಯಶಸ್ವಿಯಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ.' : 'Verification OTP sent to your email. Valid for 5 minutes.'));
    } catch (err) {
      setOtpMsg(formatOtpError(err, language));
      setCanResend(true);
      setResendTimer(0);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length < 6) return;
    try {
      setOtpLoading(true);
      const res = await axios.post(`${API_BASE_URL}/api/v1/otp/verify-email-otp`, {
        key: unverifiedUser.email,
        otp: otpCode
      });
      if (res.data && res.data.status === 'success') {
        const updated = { ...unverifiedUser, isEmailVerified: true };
        setUnverifiedUser(updated);
        localStorage.setItem('kavach_user', JSON.stringify(updated));
        if (!unverifiedUser.isMobileVerified) {
          setVerifStep('mobile');
          setMobileNum(unverifiedUser.mobileNumber || '');
          setOtpCode('');
          setOtpMsg(language === 'kn' ? 'ಇಮೇಲ್ ಯಶಸ್ವಿಯಾಗಿ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ! ದಯವಿಟ್ಟು ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Email verified successfully! Please verify your mobile number.');
        } else {
          setShowOtpModal(false);
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (err) {
      setOtpMsg(formatOtpError(err, language));
    } finally {
      setOtpLoading(false);
    }
  };

  const [firebaseConfirmation, setFirebaseConfirmation] = useState(null);
  const [smsOtp, setSmsOtp] = useState('');

  const handleSendFirebaseSms = async () => {
    if (!mobileNum || mobileNum.length < 10) return;
    try {
      setOtpLoading(true);
      setCanResendMobile(false);
      setMobileResendTimer(30);
      setOtpMsg(language === 'kn' ? 'SMS OTP ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...' : 'Sending SMS OTP to your mobile handset...');
      const recaptchaVerifier = initRecaptcha('recaptcha-container');
      const confirmationResult = await sendFirebasePhoneOtp(mobileNum, recaptchaVerifier);
      setFirebaseConfirmation(confirmationResult);
      setOtpMsg(language === 'kn' ? 'ನಿಮ್ಮ ಮೊಬೈಲ್‌ಗೆ SMS OTP ಯಶಸ್ವಿಯಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ!' : 'SMS OTP sent successfully to your mobile handset!');
    } catch (err) {
      console.error('Phone Auth error:', err);
      setOtpMsg(formatOtpError(err, language));
      setCanResendMobile(true);
      setMobileResendTimer(0);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendFirebaseSms = async () => {
    setSmsOtp('');
    await handleSendFirebaseSms();
  };

  const handleConfirmFirebaseOtp = async () => {
    try {
      setOtpLoading(true);
      let idToken = null;
      if (firebaseConfirmation && smsOtp && smsOtp.length >= 6) {
        const userCredential = await firebaseConfirmation.confirm(smsOtp);
        idToken = await userCredential.user.getIdToken();
      }
      const res = await axios.post(`${API_BASE_URL}/api/v1/otp/verify-officer-mobile-otp`, {
        kgidNumber: unverifiedUser.kgidNumber,
        mobileNumber: mobileNum || unverifiedUser.mobileNumber || '',
        firebaseIdToken: idToken
      });
      if (res.data && res.data.status === 'success') {
        const updated = { ...unverifiedUser, isMobileVerified: true, status: 'active' };
        localStorage.setItem('kavach_user', JSON.stringify(updated));
        setShowOtpModal(false);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      console.error('Phone Auth confirm error:', err);
      setOtpMsg(formatOtpError(err, language));
    } finally {
      setOtpLoading(false);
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
              {(errors.kgidNumber || errors.kgidNumber) && (
                <span className="error-message">{(errors.kgidNumber || errors.kgidNumber)?.message}</span>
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

      {/* Email OTP Verification Modal Overlay */}
      {showOtpModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(11, 25, 44, 0.85)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000,
          padding: '1.5rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            maxWidth: '420px',
            width: '100%',
            padding: '2rem',
            boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
            textAlign: 'center'
          }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'rgba(11, 25, 44, 0.08)',
              color: 'var(--color-navy)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem auto'
            }}>
              {verifStep === 'email' ? <Mail size={28} /> : <Phone size={28} />}
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-navy)', marginBottom: '6px' }}>
              {verifStep === 'email' ? t('verification.emailTitle') : t('verification.mobileTitle')}
            </h3>
            <p style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              {verifStep === 'email' ? (
                <>{t('verification.emailSubtitle')}<br /><strong style={{ color: 'var(--color-navy)' }}>{unverifiedUser?.email}</strong></>
              ) : (
                <>{t('verification.mobileSubtitle')}<br /><strong style={{ color: 'var(--color-navy)' }}>{unverifiedUser?.kgidNumber}</strong></>
              )}
            </p>

            {otpMsg && (() => {
              const isErr = /invalid|failed|error|expired|wrong|mismatch|code/i.test(otpMsg);
              return (
                <div style={{
                  fontSize: '12.5px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: isErr ? 'rgba(220, 38, 38, 0.08)' : 'rgba(22, 163, 74, 0.08)',
                  border: isErr ? '1px solid rgba(220, 38, 38, 0.25)' : '1px solid rgba(22, 163, 74, 0.25)',
                  color: isErr ? '#dc2626' : '#15803d',
                  marginBottom: '1.25rem',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  textAlign: 'center',
                  lineHeight: '1.4'
                }}>
                  {isErr ? <AlertCircle size={18} style={{ flexShrink: 0, color: '#dc2626' }} /> : <CheckCircle size={18} style={{ flexShrink: 0, color: '#15803d' }} />}
                  <span>{otpMsg}</span>
                </div>
              );
            })()}

            {verifStep === 'email' ? (
              <>
                <div style={{ marginBottom: '1.25rem' }}>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder={t('verification.otpPlaceholder')}
                    style={{
                      width: '100%',
                      textAlign: 'center',
                      fontSize: '22px',
                      fontWeight: '800',
                      letterSpacing: '6px',
                      padding: '12px',
                      borderRadius: '8px',
                      border: '2px solid var(--color-navy)',
                      outline: 'none'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ flex: 1, fontSize: '13px', fontWeight: '600' }}
                    onClick={() => handleSendOtp(unverifiedUser?.email)}
                    disabled={otpLoading || (!canResend && resendTimer > 0)}
                  >
                    {otpLoading
                      ? (language === 'kn' ? 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...' : 'Sending OTP...')
                      : (!canResend && resendTimer > 0)
                        ? (language === 'kn' ? `${resendTimer}s ಗಳಲ್ಲಿ ಮರುಕಳುಹಿಸಿ` : `Resend OTP in ${resendTimer}s`)
                        : (language === 'kn' ? 'OTP ಮರುಕಳುಹಿಸಿ' : 'Resend OTP')
                    }
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={handleVerifyOtp}
                    disabled={otpLoading || otpCode.length < 6}
                  >
                    {t('verification.verifyButton')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div id="recaptcha-container"></div>
                {!firebaseConfirmation ? (
                  <>
                    <div style={{
                      marginBottom: '1.25rem',
                      padding: '12px 16px',
                      borderRadius: '8px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid var(--color-border)',
                      textAlign: 'center'
                    }}>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', fontWeight: '600', marginBottom: '4px' }}>
                        {language === 'kn' ? 'ನೋಂದಾಯಿತ ಅಧಿಕೃತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Registered Official Mobile Number'}
                      </div>
                      <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--color-navy)', letterSpacing: '2px' }}>
                        +91 {unverifiedUser?.mobileNumber || mobileNum || '—'}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ width: '100%', padding: '0.85rem', fontWeight: '700' }}
                      onClick={handleSendFirebaseSms}
                      disabled={otpLoading || mobileNum.length < 10}
                    >
                      {otpLoading ? (language === 'kn' ? 'SMS OTP ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...' : 'Sending SMS OTP...') : (language === 'kn' ? 'SMS OTP ಕಳುಹಿಸಿ' : 'Send SMS OTP')}
                    </button>
                  </>
                ) : (
                  <>
                    <div style={{ marginBottom: '1.25rem' }}>
                      <input
                        type="text"
                        maxLength={6}
                        value={smsOtp}
                        onChange={(e) => setSmsOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 6-digit SMS OTP"
                        style={{
                          width: '100%',
                          textAlign: 'center',
                          fontSize: '22px',
                          fontWeight: '800',
                          letterSpacing: '6px',
                          padding: '12px',
                          borderRadius: '8px',
                          border: '2px solid var(--color-navy)',
                          outline: 'none'
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ flex: 1, fontSize: '13px', fontWeight: '600' }}
                        onClick={handleResendFirebaseSms}
                        disabled={otpLoading || (!canResendMobile && mobileResendTimer > 0)}
                      >
                        {otpLoading
                          ? (language === 'kn' ? 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...' : 'Sending...')
                          : (!canResendMobile && mobileResendTimer > 0)
                            ? (language === 'kn' ? `${mobileResendTimer}s ಗಳಲ್ಲಿ ಮರುಕಳುಹಿಸಿ` : `Resend SMS in ${mobileResendTimer}s`)
                            : (language === 'kn' ? 'SMS ಮರುಕಳುಹಿಸಿ' : 'Resend SMS OTP')
                        }
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ flex: 1, fontWeight: '700' }}
                        onClick={handleConfirmFirebaseOtp}
                        disabled={otpLoading || smsOtp.length < 6}
                      >
                        {otpLoading ? (language === 'kn' ? 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...' : 'Verifying...') : (language === 'kn' ? 'SMS OTP ಪರಿಶೀಲಿಸಿ' : 'Verify Mobile SMS OTP')}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
export default LoginPage;
