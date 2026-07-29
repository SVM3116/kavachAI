import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { FileCheck, AlertTriangle, ArrowLeft, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const TermsPage = () => {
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
          <FileCheck size={32} style={{ color: 'var(--color-saffron)' }} />
          <h1 style={{ fontSize: '24px', fontWeight: '800', margin: 0 }}>
            {language === 'kn' ? 'ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು • Terms & Conditions' : 'Terms & Conditions • ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು'}
          </h1>
        </div>
        <p style={{ margin: 0, fontSize: '14px', color: 'rgba(255, 255, 255, 0.85)' }}>
          {language === 'kn'
            ? 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಕಾಯ್ದೆ ಮತ್ತು ಅಧಿಕೃತ ಪೋರ್ಟಲ್ ಬಳಕೆ ನಿಯಮಾವಳಿಗಳು.'
            : 'Karnataka State Police Act & Official Workstation Usage Terms.'}
        </p>
      </div>

      {/* Content Card */}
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
            <CheckCircle2 size={20} style={{ color: 'var(--color-saffron)' }} />
            1. {language === 'kn' ? 'ಅಧಿಕೃತ ಬಳಕೆ (Authorized Workstation Usage)' : 'Authorized Workstation Usage'}
          </h2>
          <p style={{ fontSize: '14px' }}>
            {language === 'kn'
              ? 'ಈ ಪೋರ್ಟಲ್ ಅನ್ನು ಕೇವಲ ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಇಲಾಖೆಯ ಸಕ್ರಿಯ ಮತ್ತು ದೃಢೀಕರಿಸಲ್ಪಟ್ಟ ಸಿಬ್ಬಂದಿ (Verified Police Personnel with valid KGID) ಮಾತ್ರ ಬಳಸಲು ಅನುಮತಿಯಿದೆ. ಅನಧಿಕೃತ ಪ್ರವೇಶ ಅಥವಾ ಲಾಗಿನ್ ಪ್ರಯತ್ನಗಳು ಅಪರಾಧವಾಗಿದೆ.'
              : 'Access to the Kavach AI Police Workstation is strictly restricted to verified personnel of the Karnataka State Police. Unauthorized access attempts, credential sharing, or falsification of KGID logins constitute a punishable offense under the Information Technology Act.'}
          </p>
        </section>

        {/* Section 2 */}
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldAlert size={20} style={{ color: 'var(--color-saffron)' }} />
            2. {language === 'kn' ? 'ಪ್ರಕರಣ ದಾಖಲೆಗಳ ಪವಿತ್ರತೆ (Integrity of Case Records)' : 'Integrity of Registered Case Records'}
          </h2>
          <p style={{ fontSize: '14px' }}>
            {language === 'kn'
              ? 'ಧ್ವನಿ ದೂರು ದಾಖಲಿಸುವಾಗ ಮತ್ತು ಫಿರ್ಯಾದಿ ಮಾಹಿತಿಯನ್ನು ನಮೂದಿಸುವಾಗ ಅಧಿಕಾರಿಗಳು ನಿಖರವಾದ ಮತ್ತು ಸತ್ಯಸಂಧವಾದ ಮಾಹಿತಿಯನ್ನು ಮಾತ್ರ ನಮೂದಿಸಬೇಕು. ಪ್ರತಿಯೊಂದು ನಮೂದೂ ಸಿಸ್ಟಮ್ ಆಡಿಟ್ ಲಾಗ್‌ನಲ್ಲಿ ದಾಖಲಾಗುತ್ತದೆ.'
              : 'Officers registering voice complaints must ensure total accuracy of recorded facts. Every complaint registration, voice transcription edit, and audio playback request is logged with timestamp, IP address, and KGID audit trail for judicial transparency.'}
          </p>
        </section>

        {/* Section 3 */}
        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={20} style={{ color: '#b91c1c' }} />
            3. {language === 'kn' ? 'ಕಾನೂನು ಜವಾಬ್ದಾರಿ (Legal Disclaimer & Jurisdiction)' : 'Legal Disclaimer & Jurisdiction'}
          </h2>
          <p style={{ fontSize: '14px' }}>
            {language === 'kn'
              ? 'ಈ ಸಿಸ್ಟಮ್ ಮೂಲಕ ಉತ್ಪಾದಿಸಲಾದ ದಾಖಲೆಗಳು ಕಾನೂನು ತನಿಖೆಗೆ ನೆರವಾಗುವ ಆಂತರಿಕ ದಾಖಲೆಗಳಾಗಿವೆ. ಯಾವುದೇ ರೀತಿಯ ವಿವಾದಗಳು ಬೆಂಗಳೂರು ಹೈಕೋರ್ಟ್ ವ್ಯಾಪ್ತಿಗೆ ಒಳಪಟ್ಟಿರುತ್ತವೆ.'
              : 'Records indexed via Kavach AI serve as administrative digital transcripts assisting police investigations. Any legal disputes arising from workstation usage shall fall under the exclusive jurisdiction of the High Court of Karnataka, Bengaluru.'}
          </p>
        </section>

      </div>

    </div>
  );
};

export default TermsPage;
