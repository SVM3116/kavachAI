import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { INCIDENT_NATURES } from '../../data/hardcoded';
import { Printer, ArrowLeft, ArrowRight, AlertCircle, Save, FileText, CheckCircle2, UserCheck, Building, MapPin, Tag } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { fmtISTDate } from '../../utils/istTime';

export const ComplaintLetterDraft = ({ onBack, onComplete, initialData, setExtractedData, onSaveDraft }) => {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  
  const [printTriggered, setPrintTriggered] = useState(false);
  const [activeSection, setActiveSection] = useState(null);

  // Helper to parse AI generated raw complaint letter into exact clean section fields
  const parseLetterSections = () => {
    let rawText = initialData?.complaintLetter || '';
    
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
    let recipientInfo = `ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿಗಳು / ಪೊಲೀಸ್ ಇನ್‌ಸ್ಪೆಕ್ಟರ್,\n${station || (language === 'kn' ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police Station')},\n${district ? `${district} ರವರಿಗೆ.` : 'ರವರಗೆ.'}`;
    let complainantLine = `${name}, ವಯಸ್ಸು: ${age}, (ವಾಸಸ್ಥಳ / ವಿಳಾಸ): ${address}`;
    let subjectText = `ನನ್ನ ಮನೆಯಲ್ಲಿ ${nature}ವಾಗಿರುವ ಬಗ್ಗೆ ದೂರು.`;
    let narrativeBody = desc;
    let signatoryName = name;

    if (rawText && rawText.trim().length > 0) {
      // 1. Meta (Place & Date)
      const placeMatch = rawText.match(/(?:ಸ್ಥಳ|Place)\s*:\s*([^\n]+)/i);
      if (placeMatch) place = placeMatch[1].trim();

      const dateMatch = rawText.match(/(?:ದಿನಾಂಕ|Date)\s*:\s*([^\n]+)/i);
      if (dateMatch) date = dateMatch[1].trim();

      // 2. Recipient Info (Between 'ಗೆ,' and 'ಫಿರ್ಯಾದಿದಾರರು:' or 'ಮಾನ್ಯರೇ,')
      const recipientMatch = rawText.match(/ಗೆ,?\s*\n([\s\S]*?)(?=\nಫಿರ್ಯಾದಿದಾರರು:|\nಮಾನ್ಯರೇ|\nವಿಷಯ\s*:)/i);
      if (recipientMatch) {
        recipientInfo = recipientMatch[1].trim();
      }

      // 3. Complainant Line (After 'ಫಿರ್ಯಾದಿದಾರರು:')
      const complainantMatch = rawText.match(/ಫಿರ್ಯಾದಿದಾರರು\s*:\s*([^\n]+)/i);
      if (complainantMatch) {
        complainantLine = complainantMatch[1].trim();
      }

      // 4. Subject Line (After 'ವಿಷಯ:')
      const subjectMatch = rawText.match(/ವಿಷಯ\s*:\s*([^\n]+)/i);
      if (subjectMatch) {
        subjectText = subjectMatch[1].trim();
      }

      // 5. Narrative Body (STRICTLY after 'ವಿಷಯ:' / 'ಮಾನ್ಯರೇ,' and BEFORE 'ತಮ್ಮ ವಿಶ್ವಾಸಿ')
      let bodyText = rawText;
      
      // Cut off header sections up to subject line or salutation
      if (bodyText.includes('ವಿಷಯ:')) {
        const subIndex = bodyText.indexOf('ವಿಷಯ:');
        const endOfSubLine = bodyText.indexOf('\n', subIndex);
        if (endOfSubLine !== -1) {
          bodyText = bodyText.substring(endOfSubLine + 1);
        }
      } else if (bodyText.includes('ಮಾನ್ಯರೇ,')) {
        const salIndex = bodyText.indexOf('ಮಾನ್ಯರೇ,');
        bodyText = bodyText.substring(salIndex + 8);
      }

      // Strip leading 'ಮಾನ್ಯರೇ,' if it exists at start of bodyText
      bodyText = bodyText.replace(/^\s*ಮಾನ್ಯರೇ,?\s*\n*/i, '');

      // Cut off closing section ('ತಮ್ಮ ವಿಶ್ವಾಸಿ' or 'ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ')
      const closingIndex = bodyText.search(/(?:ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ|ತಮ್ಮ ವಿಶ್ವಾಸಿ)/i);
      if (closingIndex !== -1) {
        bodyText = bodyText.substring(0, closingIndex);
      }

      if (bodyText.trim().length > 0) {
        narrativeBody = bodyText.trim();
      }

      // 6. Signatory Name (After 'ತಮ್ಮ ವಿಶ್ವಾಸಿ,')
      const signatoryMatch = rawText.match(/(?:ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ|ತಮ್ಮ ವಿಶ್ವಾಸಿ),?\s*\n(?:\((.*?)\)|([^\n]+))/i);
      if (signatoryMatch) {
        signatoryName = (signatoryMatch[1] || signatoryMatch[2] || name).replace(/[()]/g, '').trim();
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

  // Compile full official Karnataka Police complaint letter text dynamically
  const compileFullLetter = () => {
    return `ಸ್ಥಳ: ${metaPlace}
ದಿನಾಂಕ: ${metaDate}

ಗೆ,
${recipientText}

ಫಿರ್ಯಾದಿದಾರರು: ${complainantLine}

ಮಾನ್ಯರೇ,

ವಿಷಯ: ${subjectText}

${narrativeBody}

ಧನ್ಯವಾದಗಳೊಂದಿಗೆ,

ತಮ್ಮ ವಿಶ್ವಾಸಿ,

(${signatoryName})`;
  };

  const handlePrint = async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/v1/complaint/pdf/letter`, {
        place: metaPlace,
        date: metaDate,
        bodyText: `ಗೆ,\n${recipientText}\n\nಫಿರ್ಯಾದಿದಾರರು: ${complainantLine}\n\nಮಾನ್ಯರೇ,\n\nವಿಷಯ: ${subjectText}\n\n${narrativeBody}\n\nಧನ್ಯವಾದಗಳೊಂದಿಗೆ,\n\nತಮ್ಮ ವಿಶ್ವಾಸಿ,\n\n(${signatoryName})`
      }, {
        responseType: 'blob'
      });

      const file = new Blob([response.data], { type: 'application/pdf' });
      const fileURL = URL.createObjectURL(file);
      
      const pdfWindow = window.open();
      if (pdfWindow) {
        pdfWindow.location.href = fileURL;
      } else {
        const link = document.createElement('a');
        link.href = fileURL;
        link.download = `complaint_letter_${metaPlace.replace(/\s+/g, '_')}.pdf`;
        link.click();
      }
      
      setPrintTriggered(true);
    } catch (err) {
      console.error("Failed to generate PDF letter:", err);
      alert(language === 'kn' ? "ದೂರು ಪತ್ರ ಪಿಡಿಎಫ್ ರಚಿಸಲು ವಿಫಲವಾಗಿದೆ." : "Failed to generate PDF complaint letter.");
    }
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
        backgroundColor: 'var(--color-saffron-pale)', 
        border: '1px solid rgba(212, 134, 11, 0.2)', 
        padding: '0.85rem 1.25rem', 
        borderRadius: 'var(--border-radius)',
        marginBottom: '1rem'
      }}>
        <AlertCircle size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
        <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--color-navy)', textAlign: 'left' }}>
          {language === 'kn' 
            ? 'ಅಧಿಕೃತ ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ದೂರು ಅರ್ಜಿ ಮಾದರಿ. ಎಡಭಾಗದಲ್ಲಿ ಅಗತ್ಯ ವಿಭಾಗ ತಿದ್ದುಪಡಿ ಮಾಡಿ; ಬಲಭಾಗದಲ್ಲಿ ಪ್ರತ್ಯಕ್ಷ ಕಾಗದ ಪ್ರವೀಕ್ಷಣೆ ನೋಡಿ.' 
            : 'Official Karnataka Police complaint format. Edit sections on the left; view real-time paper preview on the right.'}
        </span>
      </div>

      {/* Main 2-Column Grid View */}
      <div className="letter-grid-container">
        
        {/* LEFT COLUMN: Section Editor Cards */}
        <div className="section-editor-panel">
          
          {/* Section 1: Meta (Place & Date) */}
          <div 
            className={`section-card ${activeSection === 'meta' ? 'active-section' : ''}`}
            onFocus={() => setActiveSection('meta')}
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
                  value={metaDate} 
                  onChange={(e) => setMetaDate(e.target.value)} 
                  placeholder="DD/MM/YYYY"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Recipient Station (ಗೆ) */}
          <div 
            className={`section-card ${activeSection === 'recipient' ? 'active-section' : ''}`}
            onFocus={() => setActiveSection('recipient')}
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
                value={recipientText} 
                onChange={(e) => setRecipientText(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 3: Complainant Line (ಫಿರ್ಯಾದಿದಾರರು) */}
          <div 
            className={`section-card ${activeSection === 'complainant' ? 'active-section' : ''}`}
            onFocus={() => setActiveSection('complainant')}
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
                value={complainantLine} 
                onChange={(e) => setComplainantLine(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 4: Subject Line (ವಿಷಯ) */}
          <div 
            className={`section-card ${activeSection === 'subject' ? 'active-section' : ''}`}
            onFocus={() => setActiveSection('subject')}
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
                value={subjectText} 
                onChange={(e) => setSubjectText(e.target.value)} 
                placeholder="ಉದಾ: ನನ್ನ ಮನೆಯಲ್ಲಿ ಕಳ್ಳತನವಾಗಿರುವ ಬಗ್ಗೆ ದೂರು."
              />
            </div>
          </div>

          {/* Section 5: Narrative Body & List (ಮಾನ್ಯರೇ & ದೂರಿನ ವಿಷಯ) */}
          <div 
            className={`section-card ${activeSection === 'narrative' ? 'active-section' : ''}`}
            onFocus={() => setActiveSection('narrative')}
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
                value={narrativeBody} 
                onChange={(e) => setNarrativeBody(e.target.value)} 
              />
            </div>
          </div>

          {/* Section 6: Signatory (ತಮ್ಮ ವಿಶ್ವಾಸಿ) */}
          <div 
            className={`section-card ${activeSection === 'signatory' ? 'active-section' : ''}`}
            onFocus={() => setActiveSection('signatory')}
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
              <div><strong>ಸ್ಥಳ:</strong> {metaPlace}</div>
              <div style={{ marginTop: '0.25rem' }}><strong>ದಿನಾಂಕ:</strong> {metaDate}</div>
            </div>

            {/* Recipient To Block */}
            <div style={{ marginBottom: '1.75rem', fontSize: '14px' }}>
              <div style={{ fontWeight: '700' }}>ಗೆ,</div>
              <div style={{ whiteSpace: 'pre-wrap', marginTop: '0.25rem' }}>
                {recipientText}
              </div>
            </div>

            {/* Complainant Line */}
            <div style={{ marginBottom: '1.75rem', fontSize: '14px', lineHeight: '1.8' }}>
              <strong>ಫಿರ್ಯಾದಿದಾರರು:</strong> {complainantLine}
            </div>

            {/* Salutation */}
            <div style={{ fontWeight: '700', marginBottom: '1.25rem', fontSize: '14px' }}>
              ಮಾನ್ಯರೇ,
            </div>

            {/* Subject Line */}
            <div style={{ fontWeight: '700', marginBottom: '1.75rem', fontSize: '14px' }}>
              ವಿಷಯ: {subjectText}
            </div>

            {/* Narrative Body & Itemized List */}
            <div style={{ whiteSpace: 'pre-wrap', marginBottom: '2.5rem', textAlign: 'justify', lineHeight: '1.9', fontSize: '14px' }}>
              {narrativeBody}
            </div>

            {/* Centered Thanks Line */}
            <div style={{ textAlign: 'center', marginTop: '2rem', marginBottom: '2rem', fontSize: '14px', fontWeight: '700' }}>
              ಧನ್ಯವಾದಗಳೊಂದಿಗೆ,
            </div>

            {/* Right-Aligned Signature */}
            <div style={{ textAlign: 'right', marginTop: '1.5rem', fontSize: '14px' }}>
              <div style={{ fontWeight: '700' }}>ತಮ್ಮ ವಿಶ್ವಾಸಿ,</div>
              <div style={{ height: '2.5rem' }}></div>
              <div style={{ fontWeight: '700' }}>({signatoryName})</div>
            </div>

          </div>
        </div>

      </div>

      {/* Bottom Action Bar */}
      <div className="action-bar no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '1.5rem' }}>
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

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {onSaveDraft && (
            <button
              type="button"
              onClick={() => {
                const fullText = compileFullLetter();
                onSaveDraft({ formalComplaintLetter: fullText, draftStep: 2 });
              }}
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <Save size={16} />
              <span>{language === 'kn' ? 'ಕರಡು ಉಳಿಸಿ' : 'Save Draft'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="btn btn-primary"
            disabled={!isLetterFilled()}
            style={{ backgroundColor: 'var(--color-saffron)', color: 'var(--color-navy)', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Printer size={16} />
            <span>{t('complaint.approveLetter')}</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="btn btn-secondary"
            disabled={!printTriggered}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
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
