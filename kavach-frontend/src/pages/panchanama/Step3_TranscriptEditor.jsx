import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { FileText, ArrowLeft, ArrowRight, CheckCircle2, Copy, Trash2, Globe, Save, Loader2, Sparkles } from 'lucide-react';
import { StickyAudioPlayer } from '../../components/complaint/StickyAudioPlayer';

export const Step3_TranscriptEditor = ({
  transcriptText,
  setTranscriptText,
  audioUrl,
  audioFileName,
  onBack,
  onGeneratePanchanama,
  isGenerating,
  panchanamaLanguage,
  setPanchanamaLanguage,
  isSavingDraft,
  onSaveDraft
}) => {
  const { language } = useLanguage();
  const [copied, setCopied] = useState(false);

  const lastSavedTextRef = useRef((transcriptText || '').replace(/\*\*/g, '').replace(/\*/g, ''));
  const isInitialMountRef = useRef(true);

  // Strip any markdown asterisks automatically whenever transcriptText is loaded or contains stars
  useEffect(() => {
    if (transcriptText && (transcriptText.includes('**') || transcriptText.includes('*'))) {
      const clean = transcriptText.replace(/\*\*/g, '').replace(/\*/g, '');
      setTranscriptText(clean);
    }
  }, [transcriptText, setTranscriptText]);

  // Debounced background auto-save strictly when officer actually edits the transcript
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      lastSavedTextRef.current = (transcriptText || '').replace(/\*\*/g, '').replace(/\*/g, '');
      return;
    }
    if (!transcriptText || transcriptText.trim() === '' || !onSaveDraft) return;
    const cleanText = transcriptText.replace(/\*\*/g, '').replace(/\*/g, '');
    if (cleanText === lastSavedTextRef.current) return; // Only save if changes occurred

    const timer = setTimeout(() => {
      lastSavedTextRef.current = cleanText;
      onSaveDraft({ rawTranscriptText: cleanText, draftStep: 3 }, true);
    }, 1000);
    return () => clearTimeout(timer);
  }, [transcriptText, onSaveDraft]);

  const handleCopy = () => {
    const cleanText = (transcriptText || '').replace(/\*\*/g, '').replace(/\*/g, '');
    navigator.clipboard.writeText(cleanText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClear = () => {
    if (window.confirm(language === 'kn' ? 'ಲಿಪ್ಯಂತರವನ್ನು ಅಳಿಸಬೇಕೆ?' : 'Clear transcript text?')) {
      setTranscriptText('');
      if (onSaveDraft) {
        onSaveDraft({ rawTranscriptText: '', draftStep: 3 }, true);
      }
    }
  };

  const wordCount = transcriptText ? transcriptText.trim().split(/\s+/).filter(Boolean).length : 0;
  const charCount = transcriptText ? transcriptText.length : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      
      {/* ── Official StickyAudioPlayer from Existing Complaint Module ────────── */}
      {audioUrl && (
        <StickyAudioPlayer
          audioUrl={audioUrl}
          fileName={audioFileName || 'statement_recording.mp4'}
          visible={true}
        />
      )}


      {/* ── Transcription Result Card (Matches Screenshot 2) ───────────────── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        boxShadow: 'var(--box-shadow-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}>
        {/* Card Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--color-saffron)' }} />
            <h3 style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
              {language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಫಲಿತಾಂಶ' : 'Transcription Result'}
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* 1-Second Auto-Save Status */}
            {isSavingDraft && (
              <span style={{ fontSize: '11px', color: '#d97706', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '600' }}>
                <Loader2 size={11} style={{ animation: 'spin 1s infinite linear' }} />
                <span>Auto-saving...</span>
              </span>
            )}
            <span style={{ fontSize: '11.5px', background: '#f1f5f9', color: '#475569', padding: '3px 8px', borderRadius: '4px', fontWeight: '600' }}>
              Characters: {charCount}
            </span>
            <span style={{ fontSize: '11.5px', background: '#f1f5f9', color: '#475569', padding: '3px 8px', borderRadius: '4px', fontWeight: '600' }}>
              Words: {wordCount}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="btn btn-outline"
              style={{ fontSize: '11.5px', padding: '3px 8px', borderColor: '#cbd5e1' }}
              title="Copy"
            >
              <Copy size={12} />
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="btn btn-outline"
              style={{ fontSize: '11.5px', padding: '3px 8px', borderColor: '#fca5a5', color: '#dc2626' }}
              title="Clear"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>

        {/* Textarea for Transcript with 1s debounced auto-save */}
        <textarea
          value={transcriptText}
          onChange={(e) => setTranscriptText(e.target.value.replace(/\*\*/g, '').replace(/\*/g, ''))}
          placeholder={language === 'kn' ? 'ಇಲ್ಲಿ ಲಿಪ್ಯಂತರ ಫಲಿತಾಂಶ ಕಾಣಿಸುತ್ತದೆ...' : 'Transcription result will appear here...'}
          rows={12}
          style={{
            width: '100%',
            padding: '1rem',
            fontSize: '13.5px',
            lineHeight: '1.8',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            boxSizing: 'border-box',
            fontFamily: 'inherit',
            resize: 'vertical',
            color: 'var(--color-navy)',
            background: '#fafafa'
          }}
        />

        <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
          {language === 'kn'
            ? '* ಪಂಚನಾಮೆ ರಚಿಸುವ ಮುನ್ನ ಮೇಲ್ಕಂಡ ಲಿಪ್ಯಂತರವನ್ನು ಪರಿಶೀಲಿಸಿ. ಇಲ್ಲಿ ಮಾಡುವ ತಿದ್ದುಪಡಿಗಳು ಪಂಚನಾಮೆಯ ನಿಖರತೆಯನ್ನು ಹೆಚ್ಚಿಸುತ್ತವೆ.'
            : '* Please verify the transcript above before generating the panchanama. Corrections made here will improve panchanama quality.'}
        </div>
      </div>

      {/* ── Bottom Action Dock (Matches Screenshot 2) ──────────────────────── */}
      <div className="action-bar mobile-action-dock" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <button type="button" onClick={onBack} className="btn btn-outline">
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {/* Letter/Panchanama Language Selector */}
          <div className="language-pill-group">
            <div className="language-pill-label">
              <Globe size={13} style={{ color: 'var(--color-saffron)' }} />
              <span>PANCHANAMA LANGUAGE:</span>
            </div>
            <div className="language-pill-options">
              {[{ code: 'kn', label: 'ಕನ್ನಡ' }, { code: 'en', label: 'English' }].map(opt => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setPanchanamaLanguage && setPanchanamaLanguage(opt.code)}
                  className={panchanamaLanguage === opt.code ? 'active' : ''}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={onGeneratePanchanama}
            className="btn btn-secondary"
            disabled={!transcriptText || isGenerating}
            style={{
              padding: '0.65rem 1.75rem',
              fontSize: '14px',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            {isGenerating ? (
              <>
                <Loader2 size={16} style={{ animation: 'spin 1s infinite linear' }} />
                <span>{language === 'kn' ? 'ರಚಿಸಲಾಗುತ್ತಿದೆ...' : 'Generating...'}</span>
              </>
            ) : (
              <>
                <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ ರಚಿಸಿ' : 'Generate Panchanama'}</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>

    </div>
  );
};
