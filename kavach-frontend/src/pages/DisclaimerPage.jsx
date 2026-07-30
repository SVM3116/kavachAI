import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { HelpCircle, ArrowLeft, Info, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const DisclaimerPage = () => {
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
          <HelpCircle size={32} style={{ color: 'var(--color-saffron)' }} />
          <h1 style={{ fontSize: '24px', fontWeight: '800', margin: 0 }}>
            {language === 'kn' ? 'ಹಕ್ಕುತ್ಯಾಗ • Disclaimer' : 'Disclaimer • ಹಕ್ಕುತ್ಯಾಗ'}
          </h1>
        </div>
        <p style={{ margin: 0, fontSize: '14px', color: 'rgba(255, 255, 255, 0.85)' }}>
          {language === 'kn'
            ? 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ ಪೋರ್ಟಲ್‌ನ ಅಧಿಕೃತ ಹಕ್ಕುತ್ಯಾಗ ಮತ್ತು ಲಿಂಕಿಂಗ್ ನೀತಿ.'
            : 'Official Legal Disclaimer & Portal Linking Policy of Karnataka State Police.'}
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
            <Info size={20} style={{ color: 'var(--color-saffron)' }} />
            1. {language === 'kn' ? 'ಎಐ ಧ್ವನಿ ಲಿಪಿಂತರ ಹಕ್ಕುತ್ಯಾಗ (AI Voice Transcription Disclaimer)' : 'AI Voice Transcription Disclaimer'}
          </h2>
          <p style={{ fontSize: '14px' }}>
            {language === 'kn'
              ? 'ಕವಚ AI ಸಿಸ್ಟಮ್ ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್ ಧ್ವನಿ ದೂರುಗಳನ್ನು ನಮೂದಿಸಲು ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ (AI) ಮಾದರಿಯನ್ನು ಬಳಸುತ್ತದೆ. ಅಂತಿಮ ಪ್ರಕರಣ ದಾಖಲೆಯನ್ನು ಸ್ವೀಕರಿಸುವ ಪೊಲೀಸ್ ಅಧಿಕಾರಿಯು ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಬೇಕು.'
              : 'The Kavach AI portal utilizes deep learning speech-to-text models for Kannada and English voice transcription. Transcripts generated automatically serve as drafts and must be reviewed and verified by the receiving station officer prior to official complaint registration.'}
          </p>
        </section>

        {/* Section 2 */}
        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ExternalLink size={20} style={{ color: 'var(--color-saffron)' }} />
            2. {language === 'kn' ? 'ಬಾಹ್ಯ ಲಿಂಕ್‌ಗಳ ನೀತಿ (Hyperlinking Policy)' : 'Hyperlinking Policy'}
          </h2>
          <p style={{ fontSize: '14px' }}>
            {language === 'kn'
              ? 'ಈ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ನೀಡಲಾದ ಬಾಹ್ಯ ಸರ್ಕಾರಿ ವೆಬ್‌ಸೈಟ್‌ಗಳ (ಉದಾ: ksp.karnataka.gov.in) ಲಿಂಕ್‌ಗಳು ಸಾರ್ವಜನಿಕರ ಅನುಕೂಲಕ್ಕಾಗಿ ನೀಡಲಾಗಿದೆ. ಅವುಗಳ ವಿಷಯಗಳ ಜವಾಬ್ದಾರಿ ಆಯಾ ಇಲಾಖೆಗೆ ಸೇರಿದೆ.'
              : 'Links to external official government portals (e.g. ksp.karnataka.gov.in) are provided solely for operational officer convenience. Karnataka State Police is not responsible for external sites privacy or content policies.'}
          </p>
        </section>

      </div>

    </div>
  );
};

export default DisclaimerPage;
