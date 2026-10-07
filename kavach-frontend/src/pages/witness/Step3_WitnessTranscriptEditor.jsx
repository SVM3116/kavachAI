import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  FileText,
  ArrowLeft,
  ArrowRight,
  Copy,
  Trash2,
  Globe,
  Loader2,
  Sparkles
} from 'lucide-react';

export const Step3_WitnessTranscriptEditor = ({
  transcriptText,
  setTranscriptText,
  audioUrl,
  audioFileName,
  onBack,
  onGenerateStatement,
  isGenerating,
  statementLanguage,
  setStatementLanguage,
  isSavingDraft,
  onSaveDraft
}) => {
  const { language } = useLanguage();
  const [copied, setCopied] = useState(false);

  // Guarantee transcriptText is safely treated as a pure string
  const safeTranscriptText =
    typeof transcriptText === 'string'
      ? transcriptText
      : transcriptText && typeof transcriptText === 'object'
      ? transcriptText.transcript ||
        transcriptText.raw_transcript_text ||
        transcriptText.text ||
        ''
      : String(transcriptText || '');

  const isUserEditedRef = useRef(false);
  const lastSavedTextRef = useRef(
    safeTranscriptText.replace(/\*\*/g, '').replace(/\*/g, '')
  );
  const isInitialMountRef = useRef(true);

  // Stable ref for onSaveDraft
  const onSaveDraftRef = useRef(onSaveDraft);
  useEffect(() => {
    onSaveDraftRef.current = onSaveDraft;
  }, [onSaveDraft]);

  // Strip any markdown asterisks automatically or recover if non-string prop was passed
  useEffect(() => {
    if (typeof transcriptText !== 'string') {
      setTranscriptText(safeTranscriptText);
    } else if (
      transcriptText &&
      (transcriptText.includes('**') || transcriptText.includes('*'))
    ) {
      const clean = transcriptText.replace(/\*\*/g, '').replace(/\*/g, '');
      setTranscriptText(clean);
    }
  }, [transcriptText, safeTranscriptText, setTranscriptText]);

  // Debounced background auto-save (1s after officer stops typing) - ONLY when user actually edits
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      lastSavedTextRef.current = safeTranscriptText
        .replace(/\*\*/g, '')
        .replace(/\*/g, '');
      return;
    }
    // Guard: never auto-save if user hasn't made dirty edits
    if (!isUserEditedRef.current) return;
    if (!safeTranscriptText || safeTranscriptText.trim() === '' || !onSaveDraftRef.current)
      return;
    const cleanText = safeTranscriptText
      .replace(/\*\*/g, '')
      .replace(/\*/g, '');
    if (cleanText === lastSavedTextRef.current) return;

    const timer = setTimeout(() => {
      isUserEditedRef.current = false;
      lastSavedTextRef.current = cleanText;
      if (onSaveDraftRef.current) {
        onSaveDraftRef.current({ rawTranscriptText: cleanText, draftStep: 3 }, true);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [safeTranscriptText]);

  const handleCopy = () => {
    const cleanText = safeTranscriptText
      .replace(/\*\*/g, '')
      .replace(/\*/g, '');
    navigator.clipboard.writeText(cleanText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClear = () => {
    if (
      window.confirm(
        language === 'kn'
          ? 'ಲಿಪ್ಯಂತರವನ್ನು ಅಳಿಸಬೇಕೆ?'
          : 'Clear transcript text?'
      )
    ) {
      setTranscriptText('');
      if (onSaveDraft) {
        onSaveDraft({ rawTranscriptText: '', draftStep: 3 }, true);
      }
    }
  };

  const wordCount = safeTranscriptText
    ? safeTranscriptText.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const charCount = safeTranscriptText ? safeTranscriptText.length : 0;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
        width: '100%'
      }}
    >
      {/* ── Transcription Result Card (Strictly NO Sticky Audio Player Above) ── */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1.25rem 1.5rem',
          boxShadow: 'var(--box-shadow-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        {/* Card Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--color-saffron)' }} />
            <h3
              style={{
                fontSize: '14.5px',
                fontWeight: '800',
                color: 'var(--color-navy)',
                margin: 0
              }}
            >
              {language === 'kn' ? 'ಲಿಪ್ಯಂತರ ಫಲಿತಾಂಶ' : 'Transcription Result'}
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isSavingDraft && (
              <span
                style={{
                  fontSize: '11px',
                  color: '#d97706',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontWeight: '600'
                }}
              >
                <Loader2
                  size={11}
                  style={{ animation: 'spin 1s infinite linear' }}
                />
                <span>Auto-saving...</span>
              </span>
            )}
            <span
              style={{
                fontSize: '11.5px',
                background: '#f1f5f9',
                color: '#475569',
                padding: '3px 8px',
                borderRadius: '4px',
                fontWeight: '600'
              }}
            >
              Characters: {charCount}
            </span>
            <span
              style={{
                fontSize: '11.5px',
                background: '#f1f5f9',
                color: '#475569',
                padding: '3px 8px',
                borderRadius: '4px',
                fontWeight: '600'
              }}
            >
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
              style={{
                fontSize: '11.5px',
                padding: '3px 8px',
                borderColor: '#fca5a5',
                color: '#dc2626'
              }}
              title="Clear"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>

        {/* Textarea */}
        <textarea
          value={safeTranscriptText}
          onChange={(e) => {
            isUserEditedRef.current = true;
            setTranscriptText(
              (e.target.value || '').replace(/\*\*/g, '').replace(/\*/g, '')
            );
          }}
          placeholder={
            language === 'kn'
              ? 'ಇಲ್ಲಿ ಲಿಪ್ಯಂತರ ಫಲಿತಾಂಶ ಕಾಣಿಸುತ್ತದೆ...'
              : 'Transcription result will appear here...'
          }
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

        <div
          style={{
            fontSize: '11.5px',
            color: 'var(--color-text-secondary)',
            fontStyle: 'italic'
          }}
        >
          {language === 'kn'
            ? '* ಸಾಕ್ಷಿದಾರರ ಅಧಿಕೃತ ಹೇಳಿಕೆ ರಚಿಸುವ ಮುನ್ನ ಮೇಲ್ಕಂಡ ಲಿಪ್ಯಂತರವನ್ನು ಪರಿಶೀಲಿಸಿ. ಇಲ್ಲಿ ಮಾಡುವ ತಿದ್ದುಪಡಿಗಳು ಹೇಳಿಕೆಯ ನಿಖರತೆಯನ್ನು ಹೆಚ್ಚಿಸುತ್ತವೆ.'
            : '* Please verify the transcript above before generating the Witness Statement. Corrections made here will directly improve statement accuracy.'}
        </div>
      </div>

      {/* ── Bottom Action Dock ──────────────────────────────────────────────── */}
      <div
        className="action-bar mobile-action-dock"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <button type="button" onClick={onBack} className="btn btn-outline">
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          {/* Statement Generation Language Selector */}
          <div className="language-pill-group">
            <div className="language-pill-label">
              <Globe size={13} style={{ color: 'var(--color-saffron)' }} />
              <span>STATEMENT LANGUAGE:</span>
            </div>
            <div className="language-pill-options">
              {[
                { code: 'kn', label: 'ಕನ್ನಡ' },
                { code: 'en', label: 'English' }
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() =>
                    setStatementLanguage && setStatementLanguage(opt.code)
                  }
                  className={statementLanguage === opt.code ? 'active' : ''}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Generate Witness Statement Button */}
          <button
            type="button"
            onClick={() =>
              onGenerateStatement && onGenerateStatement(safeTranscriptText)
            }
            className="btn btn-secondary"
            disabled={
              !safeTranscriptText || !safeTranscriptText.trim() || isGenerating
            }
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
                <Loader2
                  size={16}
                  style={{ animation: 'spin 1s infinite linear' }}
                />
                <span>
                  {language === 'kn' ? 'ರಚಿಸಲಾಗುತ್ತಿದೆ...' : 'Generating...'}
                </span>
              </>
            ) : (
              <>
                <span>
                  {language === 'kn'
                    ? 'ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ ರಚಿಸಿ'
                    : 'Generate Witness Statement'}
                </span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Step3_WitnessTranscriptEditor;
