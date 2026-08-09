import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { INCIDENT_NATURES } from '../../data/hardcoded';
import { Printer, ArrowLeft, ArrowRight, AlertCircle, Save, FileText, CheckCircle, CheckCircle2, UserCheck, Building, MapPin, Tag, Edit3 } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { fmtISTDate } from '../../utils/istTime';

export const ComplaintLetterDraft = ({ onBack, onComplete, initialData, setExtractedData, onSaveDraft, letterText, setLetterText, transcriptText, letterLanguage = 'kn' }) => {
  const { language, t } = useLanguage();
  const { user } = useAuth();

  // Language-aware section labels for the letter structure
  const LABELS = {
    kn: {
      place: 'ಸ್ಥಳ',
      date: 'ದಿನಾಂಕ',
      to: 'ಗೆ,',
      complainant: 'ಫಿರ್ಯಾದಿದಾರರು:',
      salutation: 'ಮಾನ್ಯರೇ,',
      subject: 'ವಿಷಯ:',
      thanking: 'ಧನ್ಯವಾದಗಳೊಂದಿಗೆ,',
      closing: 'ತಮ್ಮ ವಿಶ್ವಾಸಿ,',
    },
    en: {
      place: 'Place',
      date: 'Date',
      to: 'To,',
      complainant: 'Complainant:',
      salutation: 'Sir/Madam,',
      subject: 'Subject:',
      thanking: 'Thanking you,',
      closing: 'Yours faithfully,',
    },
    hi: {
      place: 'स्थान',
      date: 'दिनांक',
      to: 'सेवा में,',
      complainant: 'फरियादी:',
      salutation: 'मान्यवर,',
      subject: 'विषय:',
      thanking: 'धन्यवाद सहित,',
      closing: 'आपका विश्वासी,',
    },
  const rawTextForLang = initialData?.complaintLetter || initialData?.formalComplaintLetter || letterText || '';
  let effectiveLang = initialData?.letterLanguage || initialData?.letter_language || letterLanguage || 'kn';
  if (effectiveLang === 'kn' && rawTextForLang && /[\u0900-\u097F]/.test(rawTextForLang)) {
    effectiveLang = 'hi';
  } else if (effectiveLang === 'kn' && rawTextForLang && /^Place\s*:/i.test(rawTextForLang)) {
    effectiveLang = 'en';
  }
  const L = LABELS[effectiveLang] || LABELS.kn;
  
  const [printTriggered, setPrintTriggered] = useState(false);
  const [activeSection, setActiveSection] = useState(null);

  // Helper to parse AI generated raw complaint letter into exact clean section fields
  const parseLetterSections = () => {
    let rawText = initialData?.complaintLetter || initialData?.formalComplaintLetter || letterText || '';
    
    // Default fallback values if complaintLetter is absent
    const name = initialData?.complainantName || '__________________';
    const age = initialData?.age || '___';
    const address = initialData?.address || '____________________________________';
    const desc = initialData?.incidentDescription || '__________________________________________________________________';
    
    const natureObj = INCIDENT_NATURES.find(n => n.value === initialData?.incidentNature);
    const nature = natureObj ? (language === 'kn' ? natureObj.labelKn : natureObj.label) : 'ಕಳ್ಳತನ';

    const station = language === 'kn' ? user?.stationKn : user?.station;
    const district = language === 'kn' ? user?.districtKn : user?.district;
    const defaultPlace = language === 'kn' ? 'ಉದ್ಯಮಬಾಗ' : 'Station Area';
    const placeClean = station ? station.replace("ಪೊಲೀಸ್ ಠಾಣೆ", "").replace("Police Station", "").replace("ಠಾಣೆ", "").trim() : defaultPlace;
    const currentDate = fmtISTDate(new Date());

    let place = placeClean;
    let date = currentDate;
    // Language-aware default fallback values (used only when rawText is absent)
    let recipientInfo;
    let complainantLine;
    let subjectText;
    if (effectiveLang === 'en') {
      recipientInfo = `The Police Inspector / Sub-Inspector,\n${station || 'Police Station'},\n${district || ''}.`;
      complainantLine = `${name}, Age: ${age}, (Residence / Address): ${address}`;
      subjectText = `Complaint regarding ${nature} at my residence.`;
    } else if (effectiveLang === 'hi') {
      recipientInfo = `मान्य थानाधिकारी / पुलिस इंस्पेक्टर,\n${station || 'पुलिस थाना'},\n${district || ''}।`;
      complainantLine = `${name}, आयु: ${age}, (निवास / पता): ${address}`;
      subjectText = `मेरे घर में ${nature} की शिकायत।`;
    } else {
      recipientInfo = `ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿಗಳು / ಪೊಲೀಸ್ ಇನ್‌ಸ್ಪೆಕ್ಟರ್,\n${station || 'ಪೊಲೀಸ್ ಠಾಣೆ'},\n${district ? `${district} ರವರಿಗೆ.` : 'ರವರಗೆ.'}`;
      complainantLine = `${name}, ವಯಸ್ಸು: ${age}, (ವಾಸಸ್ಥಳ / ವಿಳಾಸ): ${address}`;
      subjectText = `ನನ್ನ ಮನೆಯಲ್ಲಿ ${nature}ವಾಗಿರುವ ಬಗ್ಗೆ ದೂರು.`;
    }
    let narrativeBody = desc;
    let signatoryName = name;

    if (rawText && rawText.trim().length > 0) {
      // 1. Meta (Place & Date) — Kannada | English | Hindi
      const placeMatch = rawText.match(/(?:ಸ್ಥಳ|Place|\u0938्थान)\s*:\s*([^\n]+)/i);
      if (placeMatch) place = placeMatch[1].trim();

      const dateMatch = rawText.match(/(?:ದಿನಾಂಕ|Date|\u0926िनांक)\s*:\s*([^\n]+)/i);
      if (dateMatch) date = dateMatch[1].trim();

      // 2. Recipient Info — Kannada: 'ಗೆ,' | English: 'To,' | Hindi: 'सेवा में,'
      const recipientMatchKn = rawText.match(/ಗೆ,?\s*\n([\s\S]*?)(?=\nಫಿರ್ಯಾದಿದಾರರು:|\nಮಾನ್ಯರೇ|\nವಿಷಯ\s*:)/i);
      const recipientMatchEn = rawText.match(/^To,?\s*\n([\s\S]*?)(?=\nComplainant:|\nSir\/Madam|\nSubject\s*:)/im);
      const recipientMatchHi = rawText.match(/\u0938ेवा में,?\s*\n([\s\S]*?)(?=\n\u092bरियादी:|\n\u092eान्यवर|\n\u0935िषय\s*:)/i);
      if (recipientMatchKn) recipientInfo = recipientMatchKn[1].trim();
      else if (recipientMatchEn) recipientInfo = recipientMatchEn[1].trim();
      else if (recipientMatchHi) recipientInfo = recipientMatchHi[1].trim();

      // 3. Complainant Line — Kannada | English | Hindi
      const complainantMatchKn = rawText.match(/ಫಿರ್ಯಾದಿದಾರರು\s*:\s*([^\n]+)/i);
      const complainantMatchEn = rawText.match(/Complainant\s*:\s*([^\n]+)/i);
      const complainantMatchHi = rawText.match(/\u092bरियादी\s*:\s*([^\n]+)/i);
      if (complainantMatchKn) complainantLine = complainantMatchKn[1].trim();
      else if (complainantMatchEn) complainantLine = complainantMatchEn[1].trim();
      else if (complainantMatchHi) complainantLine = complainantMatchHi[1].trim();

      // 4. Subject Line — Kannada: 'ವಿಷಯ:' | English: 'Subject:' | Hindi: 'विषय:'
      const subjectMatchKn = rawText.match(/ವಿಷಯ\s*:\s*([^\n]+)/i);
      const subjectMatchEn = rawText.match(/Subject\s*:\s*([^\n]+)/i);
      const subjectMatchHi = rawText.match(/\u0935िषय\s*:\s*([^\n]+)/i);
      if (subjectMatchKn) subjectText = subjectMatchKn[1].trim();
      else if (subjectMatchEn) subjectText = subjectMatchEn[1].trim();
      else if (subjectMatchHi) subjectText = subjectMatchHi[1].trim();

      // 5. Narrative Body — cut after Subject/Salutation, cut before Closing
      let bodyText = rawText;

      // Determine subject/salutation cut-in
      const subjectKeyword = rawText.includes('ವಿಷಯ:') ? 'ವಿಷಯ:'
        : rawText.includes('Subject:') ? 'Subject:'
        : rawText.includes('विषय:') ? 'विषय:'
        : null;
      const salutKeyword = rawText.includes('ಮಾನ್ಯರೇ,') ? 'ಮಾನ್ಯರೇ,'
        : rawText.includes('Sir/Madam') ? 'Sir/Madam'
        : rawText.includes('मान्यवर') ? 'मान्यवर'
        : null;

      if (subjectKeyword && bodyText.includes(subjectKeyword)) {
        const subIdx = bodyText.indexOf(subjectKeyword);
        const endOfLine = bodyText.indexOf('\n', subIdx);
        if (endOfLine !== -1) bodyText = bodyText.substring(endOfLine + 1);
      } else if (salutKeyword && bodyText.includes(salutKeyword)) {
        const salIdx = bodyText.indexOf(salutKeyword);
        bodyText = bodyText.substring(salIdx + salutKeyword.length);
      }

      // Strip leading salutation if present
      bodyText = bodyText
        .replace(/^\s*ಮಾನ್ಯರೇ,?\s*\n*/i, '')
        .replace(/^\s*Sir\/Madam,?\s*\n*/i, '')
        .replace(/^\s*मान्यवर,?\s*\n*/i, '');

      // Determine closing cut-off — ALL languages, ALL variants
      const closingIndex = bodyText.search(
        /(?:ಧನ್ಯವಾದಗಳೊಂದಿಗೆ|ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ|ತಮ್ಮ ವಿಶ್ವಾಸಿ|Yours faithfully|Yours sincerely|Thanking [Yy]ou|Thanks|धन्यवाद सहित|धन्यवाद|आपका विश्वासी)/i
      );
      if (closingIndex !== -1) bodyText = bodyText.substring(0, closingIndex);


      bodyText = bodyText.trim();
      narrativeBody = bodyText.length > 0 ? bodyText : rawText;

      // 6. Signatory Name — Kannada | English | Hindi
      const signatoryMatchKn = rawText.match(/(?:ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ|ತಮ್ಮ ವಿಶ್ವಾಸಿ),?\s*\n(?:\((.*?)\)|([^\n]+))/i);
      const signatoryMatchEn = rawText.match(/Yours faithfully,?\s*\n[\s\S]*?\n(?:\((.*?)\)|([^\n(]+))/i);
      const signatoryMatchHi = rawText.match(/आपका विश्वासी,?\s*\n[\s\S]*?\n(?:\((.*?)\)|([^\n(]+))/i);
      if (signatoryMatchKn) {
        signatoryName = (signatoryMatchKn[1] || signatoryMatchKn[2] || name).replace(/[()]/g, '').trim();
      } else if (signatoryMatchEn) {
        signatoryName = (signatoryMatchEn[1] || signatoryMatchEn[2] || name).replace(/[()]/g, '').trim();
      } else if (signatoryMatchHi) {
        signatoryName = (signatoryMatchHi[1] || signatoryMatchHi[2] || name).replace(/[()]/g, '').trim();
      }
    }

    return {
      place,
      date,
      recipientInfo,
      complainantLine,
      subjectText,
      narrativeBody,
      signatoryName
    };
  };

  const parsed = parseLetterSections();
  const [metaPlace, setMetaPlace] = useState(parsed.place);
  const [metaDate, setMetaDate] = useState(parsed.date);
  const [recipientText, setRecipientText] = useState(parsed.recipientInfo);
  const [complainantLine, setComplainantLine] = useState(parsed.complainantLine);
  const [subjectText, setSubjectText] = useState(parsed.subjectText);
  const [narrativeBody, setNarrativeBody] = useState(parsed.narrativeBody);
  const [signatoryName, setSignatoryName] = useState(parsed.signatoryName);

  const prevRawTextRef = useRef('');

  // Synchronize state ONCE when a new raw letter text arrives (e.g. from Gemini API)
  useEffect(() => {
    const rawText = initialData?.complaintLetter || initialData?.formalComplaintLetter || letterText || '';
    if (!rawText || rawText.trim() === '' || rawText === prevRawTextRef.current) return;
    
    prevRawTextRef.current = rawText;

    const fresh = parseLetterSections();
    if (fresh.narrativeBody) setNarrativeBody(fresh.narrativeBody);
    if (fresh.complainantLine) setComplainantLine(fresh.complainantLine);
    if (fresh.subjectText) setSubjectText(fresh.subjectText);
    if (fresh.recipientInfo) setRecipientText(fresh.recipientInfo);
    if (fresh.place) setMetaPlace(fresh.place);
    if (fresh.date) setMetaDate(fresh.date);
    if (fresh.signatoryName) setSignatoryName(fresh.signatoryName);
  }, [letterText, initialData?.formalComplaintLetter, initialData?.complaintLetter]);

  // Compile full official complaint letter text dynamically — language-aware
  const compileFullLetter = () => {
    return `${L.place}: ${metaPlace}\n${L.date}: ${metaDate}\n\n${L.to}\n${recipientText}\n\n${L.complainant} ${complainantLine}\n\n${L.salutation}\n\n${L.subject} ${subjectText}\n\n${narrativeBody}\n\n${L.thanking}\n\n${L.closing}\n\n(${signatoryName})`;
  };

  // Debounced auto-save to PostgreSQL DB whenever officer edits letter text
  useEffect(() => {
    if (!onSaveDraft) return;
    const fullText = compileFullLetter();
    if (!fullText || fullText.trim() === '') return;
    const saveTimer = setTimeout(() => {
      onSaveDraft({ formalComplaintLetter: fullText, letterLanguage: effectiveLang, draftStep: 2 }, true);
    }, 1000);
    return () => clearTimeout(saveTimer);
  }, [metaPlace, metaDate, recipientText, complainantLine, subjectText, narrativeBody, signatoryName]);

  const [isApproved, setIsApproved] = useState(false);

  const handleApprove = () => {
    setIsApproved(true);
  };

  const handleEditLetter = () => {
    setIsApproved(false);
  };

  const handleNext = () => {
    const fullText = compileFullLetter();
    if (setExtractedData) {
      setExtractedData({
        ...initialData,
        complaintLetter: fullText,
        complainantName: signatoryName || initialData?.complainantName
      });
    }
    onComplete(fullText);
  };

  const isLetterFilled = () => {
    return metaPlace && metaDate && recipientText && complainantLine && subjectText && narrativeBody;
  };

  return (
    <div className="step-container" style={{ width: '100%' }}>
      <style>{`
        .letter-grid-container {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
          width: 100%;
          align-items: start;
        }

        .section-editor-panel {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          max-height: 78vh;
          overflow-y: auto;
          padding-right: 0.5rem;
        }

        .section-card {
          background-color: var(--color-white);
          border: 1.5px solid #e2e8f0;
          border-radius: 10px;
          padding: 1.25rem;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
          transition: all 0.2s ease;
          text-align: left;
        }

        .section-card:hover, .section-card.active-section {
          border-color: var(--color-saffron);
          box-shadow: 0 4px 12px rgba(212, 134, 11, 0.12);
        }

        .section-card.disabled-section {
          background-color: #f8fafc;
          border-color: #cbd5e1;
          opacity: 0.85;
        }

        .section-header {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-weight: 700;
          font-size: 14px;
          color: var(--color-navy);
          margin-bottom: 0.75rem;
          border-bottom: 1px solid #f1f5f9;
          padding-bottom: 0.5rem;
        }

        .section-input-group {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .section-label {
          font-size: 12px;
          font-weight: 600;
          color: var(--color-text-secondary);
        }

        .section-field-input, .section-field-textarea {
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 0.55rem 0.75rem;
          font-size: 13px;
          font-family: 'Noto Sans Kannada', sans-serif;
          color: var(--color-text-primary);
          background-color: #f8fafc;
          transition: border-color 0.2s;
        }

        .section-field-input:disabled, .section-field-textarea:disabled, .section-field-textarea-large:disabled {
          background-color: #f1f5f9 !important;
          color: #475569 !important;
          cursor: not-allowed !important;
          border-color: #cbd5e1 !important;
          opacity: 0.85;
        }

        .section-field-input:focus, .section-field-textarea:focus {
          outline: none;
          border-color: var(--color-saffron);
          background-color: #ffffff;
        }

        .section-field-textarea {
          resize: vertical;
          min-height: 95px;
          height: 100px;
          font-size: 13.5px;
          line-height: 1.6;
          padding: 8px 12px;
        }

        .section-field-textarea-large {
          resize: vertical;
          min-height: 220px;
          font-size: 14px;
          line-height: 1.8;
          padding: 10px 12px;
        }

        .draft-preview-panel {
          background-color: #1e293b !important;
          border: 1px solid #334155 !important;
          border-radius: 12px !important;
          padding: 1.5rem !important;
          box-shadow: var(--box-shadow-subtle) !important;
          display: flex !important;
          justify-content: center !important;
          align-items: flex-start !important;
          max-height: 78vh !important;
          overflow-y: auto !important;
          width: 100% !important;
        }

        .paper-document {
          background-color: #ffffff !important;
          color: #0f172a !important;
          padding: 3.5rem 2.75rem !important;
          width: 100% !important;
          max-width: 210mm !important;
          min-height: 297mm !important;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35) !important;
          font-family: 'Noto Sans Kannada', sans-serif !important;
          font-size: 14px !important;
          line-height: 1.8 !important;
          text-align: left !important;
          box-sizing: border-box !important;
          border-radius: 4px;
        }

        @media (max-width: 1024px) {
          .letter-grid-container {
            grid-template-columns: 1fr;
          }
          .section-editor-panel {
            max-height: none;
          }
        }

        @media (max-width: 768px) {
          .draft-preview-panel {
            padding: 0.5rem 0.25rem !important;
            border-radius: 8px !important;
            max-height: none !important;
          }
          .paper-document {
            padding: 1.5rem 1rem !important;
            min-height: auto !important;
            font-size: 12.5px !important;
            line-height: 1.7 !important;
            box-shadow: none !important;
            border-radius: 6px !important;
          }
          .a4-paper-sheet {
            padding: 16px 12px !important;
            font-size: 12px !important;
            border-radius: 6px !important;
          }
          .action-bar {
            flex-direction: column-reverse !important;
            align-items: stretch !important;
            gap: 1rem !important;
          }
          .action-bar > div {
            width: 100% !important;
            flex-direction: column !important;
            align-items: stretch !important;
          }
          .action-bar button {
            width: 100% !important;
            justify-content: center !important;
          }
        }
      `}</style>

      {/* Top Guidance Alert Banner */}
      <div className="no-print" style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '0.75rem',
        backgroundColor: isApproved ? '#f0fdf4' : 'var(--color-saffron-pale)', 
        border: `1px solid ${isApproved ? '#bbf7d0' : 'rgba(212, 134, 11, 0.2)'}`, 
        padding: '0.85rem 1.25rem', 
        borderRadius: 'var(--border-radius)',
        marginBottom: '1rem'
      }}>
        {isApproved ? (
          <CheckCircle size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
        ) : (
          <AlertCircle size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
        )}
        <span style={{ fontSize: '13px', fontWeight: '600', color: isApproved ? '#15803d' : 'var(--color-navy)', textAlign: 'left' }}>
          {isApproved ? (
            language === 'kn' 
              ? '✓ ದೂರು ಪತ್ರವನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ. ಎಡಭಾಗದ ವಿವರಗಳನ್ನು ಮುಚ್ಚಲಾಗಿದೆ. ಮುಂದುವರಿಯಲು "ಮುಂದೆ" ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ಮಾರ್ಪಡಿಸಲು "ತಿದ್ದುಪಡಿ ಮಾಡಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.'
              : '✓ Complaint letter has been approved. Input fields are locked. Click "Next" to proceed, or click "Edit Letter" to modify fields.'
          ) : (
            language === 'kn' 
              ? 'ಅಧಿಕೃತ ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ದೂರು ಅರ್ಜಿ ಮಾದರಿ. ಎಡಭಾಗದಲ್ಲಿ ಅಗತ್ಯ ವಿಭಾಗ ತಿದ್ದುಪಡಿ ಮಾಡಿ, ನಂತರ "ಪತ್ರ ಅನುಮೋದಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.' 
              : 'Official Karnataka Police complaint format. Edit sections on the left, then click "Approve Letter" to lock & enable Next.'
          )}
        </span>
      </div>

      {/* Main 2-Column Grid View */}
      <div className="letter-grid-container">
        
        {/* LEFT COLUMN: Section Editor Cards */}
        <div className="section-editor-panel">
          
          {/* Section 1: Meta (Place & Date) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'meta' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('meta')}
          >
            <div className="section-header">
              <MapPin size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>1. {language === 'kn' ? 'ಸ್ಥಳ ಮತ್ತು ದಿನಾಂಕ' : 'Place & Date'}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div className="section-input-group">
                <label className="section-label">{language === 'kn' ? 'ಸ್ಥಳ (Place)' : 'Place'}</label>
                <input 
                  type="text" 
                  className="section-field-input" 
                  disabled={isApproved}
                  value={metaPlace} 
                  onChange={(e) => setMetaPlace(e.target.value)} 
                  placeholder="ಉದಾ: ಉದ್ಯಮಬಾಗ"
                />
              </div>
              <div className="section-input-group">
                <label className="section-label">{language === 'kn' ? 'ದಿನಾಂಕ (Date)' : 'Date'}</label>
                <input 
                  type="text" 
                  className="section-field-input" 
                  disabled={isApproved}
                  value={metaDate} 
                  onChange={(e) => setMetaDate(e.target.value)} 
                  placeholder="DD/MM/YYYY"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Recipient Station (ಗೆ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'recipient' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('recipient')}
          >
            <div className="section-header">
              <Building size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>2. {language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣಾ ವಿವರ (ಗೆ)' : 'Recipient Police Station (To)'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಗೆ ವಿವರಣೆ (ಅಧಿಕಾರಿ ಹುದ್ದೆ, ಠಾಣೆ, ಜಿಲ್ಲೆ)' : 'Recipient Address'}</label>
              <textarea 
                className="section-field-textarea" 
                rows={3} 
                disabled={isApproved}
                value={recipientText} 
                onChange={(e) => setRecipientText(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 3: Complainant Line (ಫಿರ್ಯಾದಿದಾರರು) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'complainant' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('complainant')}
          >
            <div className="section-header">
              <UserCheck size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>3. {language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ವಿವರಣೆ ಸಾಲು' : 'Complainant Details Line'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರು: ನಂತರ ಬರುವ ವಿವರಗಳು' : 'Complainant Line Content'}</label>
              <textarea 
                className="section-field-textarea" 
                rows={3} 
                disabled={isApproved}
                value={complainantLine} 
                onChange={(e) => setComplainantLine(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 4: Subject Line (ವಿಷಯ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'subject' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('subject')}
          >
            <div className="section-header">
              <Tag size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>4. {language === 'kn' ? 'ವಿಷಯ ಸಾಲು' : 'Subject Line'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ವಿಷಯ: ನಂತರ ಬರುವ ಸಾಲು' : 'Subject Line Text'}</label>
              <input 
                type="text" 
                className="section-field-input" 
                disabled={isApproved}
                value={subjectText} 
                onChange={(e) => setSubjectText(e.target.value)} 
                placeholder="ಉದಾ: ನನ್ನ ಮನೆಯಲ್ಲಿ ಕಳ್ಳತನವಾಗಿರುವ ಬಗ್ಗೆ ದೂರು."
              />
            </div>
          </div>

          {/* Section 5: Narrative Body & List (ಮಾನ್ಯರೇ & ದೂರಿನ ವಿಷಯ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'narrative' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('narrative')}
          >
            <div className="section-header">
              <FileText size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>5. {language === 'kn' ? 'ದೂರಿನ ಮುಖ್ಯ ವಿಷಯ & ವಿವರಣೆ' : 'Narrative Body & Itemized List'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಘಟನೆ ವಿವರಣೆ, ಕಳ್ಳತನವಾದ ವಸ್ತುಗಳ ಪಟ್ಟಿ ಮತ್ತು ವಿನಂತಿ ಮಾತ್ರ' : 'Only Main Story, Stolen Items & Request Body'}</label>
              <textarea 
                className="section-field-textarea-large" 
                rows={10} 
                disabled={isApproved}
                value={narrativeBody} 
                onChange={(e) => setNarrativeBody(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 6: Signatory (ತಮ್ಮ ವಿಶ್ವಾಸಿ) */}
          <div 
            className={`section-card ${isApproved ? 'disabled-section' : ''} ${activeSection === 'signatory' ? 'active-section' : ''}`}
            onFocus={() => !isApproved && setActiveSection('signatory')}
          >
            <div className="section-header">
              <CheckCircle2 size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
              <span>6. {language === 'kn' ? 'ಸಹಿ ಹೆಸರು' : 'Signatory Complainant Name'}</span>
            </div>
            <div className="section-input-group">
              <label className="section-label">{language === 'kn' ? 'ಫಿರ್ಯಾದಿದಾರರ ಸಹಿ ಹೆಸರು' : 'Signatory Name'}</label>
              <input 
                type="text" 
                className="section-field-input" 
                disabled={isApproved}
                value={signatoryName} 
                onChange={(e) => setSignatoryName(e.target.value)} 
              />
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Real-Time Live Official A4 Paper Preview */}
        <div className="draft-preview-panel">
          <div className="paper-document print-container">
            
            {/* Meta Header (Right Aligned) */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginBottom: '2rem', fontSize: '14px' }}>
              <div><strong>{L.place}:</strong> {metaPlace}</div>
              <div style={{ marginTop: '0.25rem' }}><strong>{L.date}:</strong> {metaDate}</div>
            </div>

            {/* Recipient To Block */}
            <div style={{ marginBottom: '1.75rem', fontSize: '14px' }}>
              <div style={{ fontWeight: '700' }}>{L.to}</div>
              <div style={{ whiteSpace: 'pre-wrap', marginTop: '0.25rem' }}>
                {recipientText}
              </div>
            </div>

            {/* Complainant Line */}
            <div style={{ marginBottom: '1.75rem', fontSize: '14px', lineHeight: '1.8' }}>
              <strong>{L.complainant}</strong> {complainantLine}
            </div>

            {/* Salutation */}
            <div style={{ fontWeight: '700', marginBottom: '1.25rem', fontSize: '14px' }}>
              {L.salutation}
            </div>

            {/* Subject Line */}
            <div style={{ fontWeight: '700', marginBottom: '1.75rem', fontSize: '14px' }}>
              {L.subject} {subjectText}
            </div>

            {/* Narrative Body & Itemized List */}
            <div style={{ whiteSpace: 'pre-wrap', marginBottom: '2.5rem', textAlign: 'justify', lineHeight: '1.9', fontSize: '14px' }}>
              {narrativeBody}
            </div>

            {/* Centered Thanks Line */}
            <div style={{ textAlign: 'center', marginTop: '2rem', marginBottom: '2rem', fontSize: '14px', fontWeight: '700' }}>
              {L.thanking}
            </div>

            {/* Right-Aligned Signature */}
            <div style={{ textAlign: 'right', marginTop: '1.5rem', fontSize: '14px' }}>
              <div style={{ fontWeight: '700' }}>{L.closing}</div>
              <div style={{ height: '2.5rem' }}></div>
              <div style={{ fontWeight: '700' }}>({signatoryName})</div>
            </div>

          </div>
        </div>

      </div>

      {/* Bottom Action Bar */}
      <div className="action-bar no-print mobile-action-dock" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '1.5rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
          <button type="button" onClick={onBack} className="btn btn-outline">
            <ArrowLeft size={16} />
            <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
          </button>
          {printTriggered && (
            <span className="print-success-message" style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '0.5rem', fontWeight: '500' }}>
              {language === 'kn' 
                ? 'ದೂರು ಪತ್ರ ಮುದ್ರಣಗೊಂಡಿದೆ. ದೂರು ನೋಂದಣಿಗೆ ಮುಂದುವರಿಯಿರಿ.' 
                : 'Letter printed. Proceed to register complaint?'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {isApproved ? (
            <>
              {/* Approved Badge */}
              <div
                className="btn"
                style={{ 
                  backgroundColor: '#16a34a', 
                  color: '#ffffff', 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: '0.5rem',
                  fontWeight: '700',
                  cursor: 'default'
                }}
              >
                <CheckCircle size={16} />
                <span>{language === 'kn' ? '✓ ಪತ್ರ ಅನುಮೋದಿಸಲಾಗಿದೆ' : '✓ Letter Approved'}</span>
              </div>

              {/* Re-edit Letter Button (Unlocks fields & locks Next button again) */}
              <button
                type="button"
                onClick={handleEditLetter}
                className="btn btn-outline"
                style={{ 
                  borderColor: 'var(--color-saffron)', 
                  color: 'var(--color-navy)', 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: '0.5rem',
                  fontWeight: '600'
                }}
              >
                <Edit3 size={15} style={{ color: 'var(--color-saffron)' }} />
                <span>{language === 'kn' ? 'ತಿದ್ದುಪಡಿ ಮಾಡಿ' : 'Edit Letter'}</span>
              </button>
            </>
          ) : (
            /* Approve Letter Button */
            <button
              type="button"
              onClick={handleApprove}
              className="btn btn-primary"
              disabled={!isLetterFilled()}
              style={{ 
                backgroundColor: 'var(--color-saffron)', 
                color: 'var(--color-navy)', 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '0.5rem',
                fontWeight: '700'
              }}
            >
              <CheckCircle size={16} />
              <span>{language === 'kn' ? 'ಪತ್ರ ಅನುಮೋದಿಸಿ' : 'Approve Letter'}</span>
            </button>
          )}

          {/* Next Button (Locked when isApproved is false, Unlocked when isApproved is true) */}
          <button
            type="button"
            onClick={handleNext}
            className="btn btn-secondary"
            disabled={!isApproved}
            style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.5rem',
              backgroundColor: isApproved ? 'var(--color-navy)' : '#94a3b8',
              cursor: isApproved ? 'pointer' : 'not-allowed',
              opacity: isApproved ? 1 : 0.6
            }}
          >
            <span>{language === 'kn' ? 'ಮುಂದೆ' : 'Next'}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ComplaintLetterDraft;
