import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';

// KSP Firebase Configuration with Environment Overrides
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBakqFbTVFnsSwFudSZ56W7ZInA-OURz-w",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "project-53514c28-0ee9-4581-a4a.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "project-53514c28-0ee9-4581-a4a",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "project-53514c28-0ee9-4581-a4a.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "909207859646",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:909207859646:web:2d868fb1586baa35edc9ef"
};

// Safe Lazy Firebase Initializer
let app = null;
let auth = null;

try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  auth = getAuth(app);
} catch (e) {
  console.warn("⚠️ Firebase Initialization Notice:", e);
}

export { auth };

/**
 * Initializes invisible reCAPTCHA verifier for Phone Auth
 * @param {string} elementId - ID of DOM element (e.g. 'recaptcha-container')
 * @returns {RecaptchaVerifier|null}
 */
export const initRecaptcha = (elementId = 'recaptcha-container') => {
  try {
    if (window.recaptchaVerifier) {
      try { window.recaptchaVerifier.clear(); } catch(e) {}
    }
    window.recaptchaVerifier = new RecaptchaVerifier(auth, elementId, {
      size: 'invisible',
      callback: () => {
        console.log('🛡️ [KSP FIREBASE] Invisible reCAPTCHA solved.');
      },
      'expired-callback': () => {
        console.warn('⚠️ [KSP FIREBASE] reCAPTCHA expired, resetting...');
      }
    });
    return window.recaptchaVerifier;
  } catch (err) {
    console.error("RecaptchaVerifier init error:", err);
    return null;
  }
};

/**
 * Transmits SMS OTP to target mobile number via Firebase Phone Authentication
 * @param {string} phoneNumber - Full E.164 formatted phone number (e.g. '+919876543210')
 * @param {RecaptchaVerifier} appVerifier - Active RecaptchaVerifier instance
 */
export const sendFirebasePhoneOtp = async (phoneNumber, appVerifier) => {
  const formattedNumber = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;
  console.log(`📱 [KSP FIREBASE] Sending SMS OTP to ${formattedNumber}...`);
  const confirmationResult = await signInWithPhoneNumber(auth, formattedNumber, appVerifier);
  window.confirmationResult = confirmationResult;
  return confirmationResult;
};
