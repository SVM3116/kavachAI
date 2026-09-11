import React, { useState, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { KspLogo } from './KspLogo';
import { API_BASE_URL } from '../../config';

const resolveAudioUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('blob:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE_URL}${cleanPath}`;
};

export const PoliceWorkstationLoading = ({ mode = 'audio', message, subMessage, audioUrl, audioFileName }) => {
  const { language } = useLanguage();
  const [progress, setProgress] = useState(15);
  const resolvedSrc = resolveAudioUrl(audioUrl);

  const modeTitles = {
    audio: {
      titleEn: "Enhancing Audio Recording",
      titleKn: "ಧ್ವನಿ ಮುದ್ರಣ ಶುದ್ಧೀಕರಣ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ",
      subEn: "Removing background noise and enhancing audio clarity...",
      subKn: "ಹಿನ್ನೆಲೆ ಶಬ್ದವನ್ನು ತೆಗೆದುಹಾಕಿ ಧ್ವನಿಯನ್ನು ಸ್ಪಷ್ಟಪಡಿಸಲಾಗುತ್ತಿದೆ..."
    },
    transcription: {
      titleEn: "Processing Speech-to-Text",
      titleKn: "ಮೌಖಿಕ ಹೇಳಿಕೆಯ ಲಿಪ್ಯಂತರ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ",
      subEn: "Converting spoken statement into verbatim text...",
      subKn: "ಮಾತನಾಡುವ ಹೇಳಿಕೆಯನ್ನು ಅಧಿಕೃತ ಪಠ್ಯವಾಗಿ ಪರಿವರ್ತಿಸಲಾಗುತ್ತಿದೆ..."
    },
    letter: {
      titleEn: "Generating Complaint Letter",
      titleKn: "ಅಧಿಕೃತ ದೂರು ಪತ್ರ ರಚನೆ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ",
      subEn: "Formatting official Karnataka Police complaint petition...",
      subKn: "ಅಧಿಕೃತ ಪೊಲೀಸ್ ದೂರು ಅರ್ಜಿಯನ್ನು ರಚಿಸಲಾಗುತ್ತಿದೆ..."
    },
    extraction: {
      titleEn: "Extracting Complaint Details",
      titleKn: "ದೂರು ವಿವರಗಳ ವಿಶ್ಲೇಷಣೆ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ",
      subEn: "Extracting incident particulars and factual details...",
      subKn: "ಘಟನೆಯ ವಿವರಗಳು ಮತ್ತು ಮಾಹಿತಿಯನ್ನು ವಿಂಗಡಿಸಲಾಗುತ್ತಿದೆ..."
    },
    register: {
      titleEn: "Registering Official Complaint Record",
      titleKn: "ಅಧಿಕೃತ ದೂರು ದಾಖಲಿಸುವ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ",
      subEn: "Saving complaint details to police database...",
      subKn: "ದೂರಿನ ಮಾಹಿತಿಯನ್ನು ದತ್ತಸಂಚಯಕ್ಕೆ ಅಳವಡಿಸಲಾಗುತ್ತಿದೆ..."
    },
    panchanama: {
      titleEn: "Synthesizing Official Legal Panchanama",
      titleKn: "ಅಧಿಕೃತ ಕಾನೂನುಬದ್ಧ ಪಂಚನಾಮೆ ರಚಿಸಲಾಗುತ್ತಿದೆ",
      subEn: "Structuring case facts, scene observations, and statutory evidence records...",
      subKn: "ಪ್ರಕರಣದ ವಾಸ್ತವಾಂಶಗಳು, ಸ್ಥಳ ಪರಿಶೀಲನೆ ಮತ್ತು ಶಾಸನಬದ್ಧ ಸಾಕ್ಷ್ಯಗಳನ್ನು ಜೋಡಿಸಲಾಗುತ್ತಿದೆ..."
    }
  };

  const currentConfig = modeTitles[mode] || modeTitles.audio;

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) return 95;
        const next = prev + Math.floor(Math.random() * 5) + 3;
        return next > 95 ? 95 : next;
      });
    }, 350);

    return () => clearInterval(timer);
  }, [mode]);

  return (
    <div className="processing-overlay" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 9999,
      backgroundColor: 'rgba(11, 25, 44, 0.82)',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
      boxSizing: 'border-box'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '440px',
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.35)',
        padding: '1.75rem 1.5rem',
        textAlign: 'center',
        boxSizing: 'border-box',
        maxHeight: '90vh',
        overflowY: 'auto'
      }}>
        {/* Integrated Audio Statement Player inside Loading Modal */}
        {audioUrl && (
          <div style={{
            background: '#f8fafc',
            border: '1px solid var(--color-border)',
            borderRadius: '10px',
            padding: '10px 12px',
            marginBottom: '1.25rem',
            textAlign: 'left'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', flexWrap: 'wrap', gap: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '24px', height: '24px', borderRadius: '5px',
                  background: 'rgba(13,33,55,0.06)', color: 'var(--color-navy)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Volume2 size={14} />
                </div>
                <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--color-navy)', letterSpacing: '-0.01em' }}>
                  OFFICIAL AUDIO STATEMENT RECORDING
                </span>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', fontWeight: '600' }}>
                {audioFileName || 'audio statement'}
              </span>
            </div>
            <audio
              controls
              src={resolvedSrc}
              style={{ width: '100%', height: '36px', outline: 'none' }}
            />
          </div>
        )}
        {/* 1. KSP Logo */}
        <div style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'center' }}>
          <KspLogo size={52} style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.15))' }} />
        </div>

        {/* 2. Project Title */}
        <div style={{ fontSize: '18px', fontWeight: '800', color: 'var(--color-navy)', letterSpacing: '-0.02em', marginBottom: '2px' }}>
          KavachAI <span style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-saffron)' }}>(ಕವಚ AI)</span>
        </div>
        <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-secondary)', marginBottom: '1.75rem' }}>
          AI-Based Police Documentation System
        </div>

        {/* 3. Current Processing Title */}
        <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-navy)', marginBottom: '1.25rem' }}>
          {message || (language === 'kn' ? currentConfig.titleKn : currentConfig.titleEn)}
        </div>

        {/* 4 & 5. Progress Bar & Percentage */}
        <div style={{ marginBottom: '1rem', width: '100%' }}>
          <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden', marginBottom: '8px' }}>
            <div style={{
              height: '100%',
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #d4860b 0%, #0b192c 100%)',
              borderRadius: '4px',
              transition: 'width 0.3s ease-out'
            }} />
          </div>
          <div style={{ fontSize: '13px', fontWeight: '800', color: 'var(--color-saffron)', fontFamily: 'monospace' }}>
            {progress}%
          </div>
        </div>

        {/* 6. Short One-Line Status Message */}
        {subMessage ? (
          <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', fontWeight: '500' }}>
            {subMessage}
          </div>
        ) : (!message && (language === 'kn' ? currentConfig.subKn : currentConfig.subEn)) ? (
          <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', fontWeight: '500' }}>
            {language === 'kn' ? currentConfig.subKn : currentConfig.subEn}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default PoliceWorkstationLoading;
