import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Shield, Lock, FileText, ArrowLeft, Phone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const PrivacyPolicyPage = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '2rem 1rem', boxSizing: 'border-box' }}>
      
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--color-navy)',
          fontSize: '14px',
          fontWeight: '700',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          marginBottom: '1.5rem',
          padding: 0
        }}
      >
        <ArrowLeft size={16} />
        <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ ಹೋಗಿ' : 'Back to Portal'}</span>
      </button>

      {/* Header Card */}
      <div style={{
        background: 'var(--color-navy)',
        color: '#ffffff',
        borderRadius: '10px',
        padding: '2rem',
        marginBottom: '2rem',
        boxShadow: '0 4px 12px rgba(13, 33, 55, 0.15)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <Shield size={32} style={{ color: 'var(--color-saffron)' }} />
          <h1 style={{ fontSize: '24px', fontWeight: '800', margin: 0 }}>
            {language === 'kn' ? 'ಗೌಪ್ಯತೆ ನೀತಿ • Privacy Policy' : 'Privacy Policy • ಗೌಪ್ಯತೆ ನೀತಿ'}
          </h1>
        </div>
        <p style={{ margin: 0, fontSize: '14px', color: 'rgba(255, 255, 255, 0.85)' }}>
          {language === 'kn'
            ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • ಕವಚ AI ಪೋರ್ಟಲ್ - ಡಿಜಿಟಲ್ ವೈಯಕ್ತಿಕ ಡೇಟಾ ಸಂರಕ್ಷಣಾ ಕಾಯ್ದೆ 2023 (DPDP Act) ಅನುಸರಣೆ.'
            : 'Karnataka State Police • Kavach AI Portal - Digital Personal Data Protection Act 2023 (DPDP) Compliance.'}
        </p>
        <div style={{ marginTop: '12px', fontSize: '12px', color: 'var(--color-saffron-light)', fontWeight: '700' }}>
          {language === 'kn' ? 'ಕೊನೆಯದಾಗಿ ನವೀಕರಿಸಲಾಗಿದೆ: ಜುಲೈ 2026' : 'Last Updated: July 2026'}
        </div>
      </div>

      {/* Body Content Card */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '10px',
        padding: '2rem',
        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        lineHeight: '1.7',
        color: 'var(--color-text-primary)'
      }}>
        
        {/* Section 1 */}
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={20} style={{ color: 'var(--color-saffron)' }} />
            1. {language === 'kn' ? 'ಮಾಹಿತಿ ಸಂಗ್ರಹಣೆ ಮತ್ತು ಉದ್ದೇಶ (Data Collection & Purpose)' : 'Data Collection & Purpose'}
          </h2>
          <p style={{ fontSize: '14px', marginBottom: '0.75rem' }}>
            {language === 'kn'
              ? 'ಕವಚ AI ಪೋರ್ಟಲ್ ಸಾರ್ವಜನಿಕರ ದೂರುಗಳನ್ನು ಸ್ವೀಕರಿಸಲು, ಧ್ವನಿ ಧ್ವನಿಮುದ್ರಣಗಳನ್ನು (Voice Recordings) ಲಿಪಿಂತರಗೊಳಿಸಲು ಮತ್ತು ಪೊಲೀಸ್ ಪ್ರಕರಣಗಳ ನಿರ್ವಹಣೆಗೆ ಅಗತ್ಯವಾದ ಫಿರ್ಯಾದಿದಾರರ ಹೆಸರು, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ವಿಳಾಸ ಮತ್ತು ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳ KGID ಸಂಖ್ಯೆಯನ್ನು ಸಂಗ್ರಹಿಸುತ್ತದೆ.'
              : 'The Kavach AI portal collects citizen complaint details, audio recordings, complainant contact information (Name, Mobile Number, Location), and police officer KGID credentials strictly for official law enforcement case registration and investigation purposes.'}
          </p>
        </section>

        {/* Section 2 */}
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={20} style={{ color: 'var(--color-saffron)' }} />
            2. {language === 'kn' ? 'ಡೇಟಾ ಸುರಕ್ಷತೆ ಮತ್ತು ಎನ್‌ಕ್ರಿಪ್ಶನ್ (Data Security & Encryption)' : 'Data Security & Encryption'}
          </h2>
          <p style={{ fontSize: '14px', marginBottom: '0.75rem' }}>
            {language === 'kn'
              ? 'ಸಂಗ್ರಹಿಸಲಾದ ಎಲ್ಲಾ ಧ್ವನಿ ಫೈಲ್‌ಗಳು ಮತ್ತು ಪ್ರಕರಣದ ದಾಖಲೆಗಳನ್ನು 256-ಬಿಟ್ AES ಎನ್‌ಕ್ರಿಪ್ಶನ್ ಮೂಲಕ ಸುರಕ್ಷಿತಗೊಳಿಸಲಾಗಿದೆ. ಅಧಿಕೃತ ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳು ಮಾತ್ರ KGID ಮತ್ತು OTP ದೃಢೀಕರಣದೊಂದಿಗೆ ಈ ಡೇಟಾವನ್ನು ವೀಕ್ಷಿಸಬಹುದು.'
              : 'All registered complaint data, voice audio files, and officer logs are encrypted at rest using AES 256-bit standards. Access is strictly restricted to authenticated police personnel via verified KGID credentials and OTP authentication.'}
          </p>
        </section>

        {/* Section 3 */}
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={20} style={{ color: 'var(--color-saffron)' }} />
            3. {language === 'kn' ? 'ತೃತೀಯ ಪಕ್ಷದ ಹಂಚಿಕೆ (Third-Party Data Sharing)' : 'Third-Party Sharing & Compliance'}
          </h2>
          <p style={{ fontSize: '14px', marginBottom: '0.75rem' }}>
            {language === 'kn'
              ? 'ಯಾವುದೇ ನಾಗರಿಕರ ಅಥವಾ ಅಧಿಕಾರಿಯ ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ವಾಣಿಜ್ಯ ಉದ್ದೇಶಗಳಿಗಾಗಿ ಮಾರಾಟ ಮಾಡಲಾಗುವುದಿಲ್ಲ ಅಥವಾ ಹಂಚಿಕೊಳ್ಳಲಾಗುವುದಿಲ್ಲ. ಕೇವಲ ಶಾಸನಬದ್ಧ ನ್ಯಾಯಾಲಯದ ಆದೇಶ ಅಥವಾ ತನಿಖಾ ಪ್ರಕ್ರಿಯೆಯ ಭಾಗವಾಗಿ ಕಾನೂನುಬದ್ಧವಾಗಿ ಬಳಸಲಾಗುತ್ತದೆ.'
              : 'User data is never sold, shared, or processed for commercial purposes. Data is accessed solely for law enforcement proceedings, statutory judicial mandates, and official police record archiving under the Karnataka Police Act.'}
          </p>
        </section>

        {/* Section 4 Support Contact */}
        <section style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
          <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Phone size={18} style={{ color: 'var(--color-saffron)' }} />
            {language === 'kn' ? 'ತಾಂತ್ರಿಕ ಬೆಂಬಲ ಮತ್ತು ದೂರುಗಳು (Developer Support & Grievances)' : 'Developer Support & Technical Grievances'}
          </h3>
          <div style={{ fontSize: '13.5px', color: 'var(--color-text-secondary)' }}>
            <div><strong>{language === 'kn' ? 'ಡೆವಲಪರ್ ಬೆಂಬಲ ಸಂಖ್ಯೆ:' : 'Developer Support Line:'}</strong> +91 7975464020</div>
            <div><strong>{language === 'kn' ? 'ಇಮೇಲ್ ಸಹಾಯವಾಣಿ:' : 'Support Email:'}</strong> kavachai.official.ksp@gmail.com</div>
          </div>
        </section>

      </div>

    </div>
  );
};

export default PrivacyPolicyPage;
