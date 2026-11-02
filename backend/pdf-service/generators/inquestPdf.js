/**
 * inquestPdf.js — Form 145 Inquest Report (ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ) PDF Generator
 * 
 * Generates the official Karnataka Police Form 145 (Dead Body Inquest Report)
 * strictly aligned with statutory standard INQUEST PANCANAMA.docx
 * Governing: BNSS Section 194 / Karnataka Police Manual Orders 1379(1) & 1396.
 * 
 * Key Features:
 *  - Official statutory format with modern executive government aesthetics
 *  - Content-driven dynamic rendering: fluid line-by-line wrapping (zero text clipping)
 *  - No artificial section banners (questions 1 to 28 flow consecutively as per docx)
 *  - Official statutory labeling: "ಪ್ರಶ್ನೆ ನಂ: X)" and "ಉತ್ತರ: X)"
 *  - Dynamic compound question handling (Q8 well details, Q13 suspicion/insurance, Q22-26 railway block)
 *  - Side-by-side Panch witness attestation block under Q18 with orphan protection
 *  - In-place IO confirmation statement & signature line under Q19
 *  - Official Scribe (ಬರೆದವರು) & IO Seal (ತನಿಖಾಧಿಕಾರಿ ರುಜು) closing block under Q28
 *  - Dynamic page numbering ("ಪುಟ X / Y") and official disclaimer on all pages
 *  - Running continuation header on pages 2+
 */

const { rgb } = require('pdf-lib');
const {
  drawMixedText,
  drawShapedText,
  getTextWidth,
  wrapTextByWidth,
  splitTextIntoRuns,
  getShapedKannadaWidth,
  drawJustifiedMixedText
} = require('../../pdf/kannadaPdfEngine');

const DISTRICT_KN_MAP = {
  "Bagalkote": "ಬಾಗಲಕೋಟೆ",
  "Ballari": "ಬಳ್ಳಾರಿ",
  "Belagavi": "ಬೆಳಗಾವಿ",
  "Belagavi City": "ಬೆಳಗಾವಿ ನಗರ",
  "Bengaluru Urban": "ಬೆಂಗಳೂರು ನಗರ",
  "Bengaluru Rural": "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ",
  "Bengaluru City": "ಬೆಂಗಳೂರು ನಗರ",
  "Bidar": "ಬೀದರ್",
  "Chamarajanagara": "ಚಾಮರಾಜನಗರ",
  "Chikkamagaluru": "ಚಿಕ್ಕಮಗಳೂರು",
  "Chitradurga": "ಚಿತ್ರದುರ್ಗ",
  "Dakshina Kannada": "ದಕ್ಷಿಣ ಕನ್ನಡ",
  "Davanagere": "ದಾವಣಗೆರೆ",
  "Hubballi-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
  "Hubbali-Dharwad": "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ",
  "Dharwad": "ಧಾರವಾಡ",
  "Gadag": "ಗದಗ",
  "Hassan": "ಹಾಸನ",
  "Haveri": "ಹಾವೇರಿ",
  "Kalaburagi": "ಕಲಬುರಗಿ",
  "Kodagu": "ಕೊಡಗು",
  "Kolar": "ಕೋಲಾರ",
  "Koppal": "ಕೊಪ್ಪಳ",
  "Mandya": "ಮಂಡ್ಯ",
  "Mysuru": "ಮೈಸೂರು",
  "Mysuru City": "ಮೈಸೂರು ನಗರ",
  "Raichur": "ರಾಯಚೂರು",
  "Ramanagara": "ರಾಮನಗರ",
  "Shivamogga": "ಶಿವಮೊಗ್ಗ",
  "Tumakuru": "ತುಮಕೂರು",
  "Udupi": "ಉಡುಪಿ",
  "Uttara Kannada": "ಉತ್ತರ ಕನ್ನಡ",
  "Vijayanagara": "ವಿಜಯನಗರ",
  "Vijayapura": "ವಿಜಯಪುರ",
  "Yadgir": "ಯಾದಗಿರಿ"
};

function resolveDistrictKn(dist) {
  if (!dist) return '';
  const trimmed = String(dist).trim();
  return DISTRICT_KN_MAP[trimmed] || trimmed;
}

function cleanAnswerText(text, qNumStr) {
  if (!text) return '';
  let s = String(text).trim();
  if (qNumStr) {
    const escaped = String(qNumStr).replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const prefixPattern = new RegExp(`^(?:ಉತ್ತರ\\s*:\\s*(?:${escaped}\\s*[\\)\\.-])?\\s*|${escaped}\\s*[\\)\\.-]\\s*)`, 'i');
    s = s.replace(prefixPattern, '').trim();
  }
  return s;
}

// ── Canonical 28 Questions Definition (from INQUEST PANCANAMA.docx) ────────────
const FORM_145_QUESTIONS = [
  {
    key: 'q1',
    numStr: '1',
    title: 'ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು, ಜಾತಿ, ವೃತ್ತಿ, ಮತ್ತು ವಾಸ ಸ್ಥಳ:',
    type: 'panchas'
  },
  {
    key: 'q2',
    numStr: '2',
    title: 'ಮೃತನ/ಳ ಹೆಸರು, ಪುರುಷ/ಸ್ತ್ರೀ, ವಯಸ್ಸು, ಜಾತಿ, ವ್ಯಕ್ತಿಯ ತಂದೆಯ/ಗಂಡನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ:',
    type: 'deceased'
  },
  {
    key: 'q3',
    numStr: '3',
    title: 'ಹೆಣವನ್ನು ಮೊದಲು ಕಂಡವರು ಯಾರು, ಯಾವಾಗ ಮತ್ತು ಎಲ್ಲಿ?',
    type: 'standard'
  },
  {
    key: 'q4',
    numStr: '4',
    title: 'ಜೀವಂತ ಇದ್ದಾಗ ಅಂತಿಮವಾಗಿ ಕಂಡವರು ಯಾರು, ಎಲ್ಲಿ, ಮತ್ತು ಯಾವಾಗ ಮತ್ತು ಯಾರ ಜೊತೆಯಲ್ಲಿ?',
    type: 'standard'
  },
  {
    key: 'q5',
    numStr: '5',
    title: 'ಎತ್ತರ, ಬಣ್ಣ, ಮತ್ತು ಚಹರೆ ಗುರುತುಗಳು:',
    type: 'standard'
  },
  {
    key: 'q6',
    numStr: '6',
    title: 'ವಿವಾಹಿತರೆ ಅಥವಾ ಅವಿವಾಹಿತರೆ? ಹೆಂಗಸಾಗಿದ್ದರೆ ಅವಳೊಬ್ಬಳೆ ಹೆಂಡತಿಯೇ?',
    type: 'standard'
  },
  {
    key: 'q7',
    numStr: '7',
    title: 'ಶವವು ಯಾವ ಸ್ಥಿತಿಯಲ್ಲಿದೆ? ದೇಹದ ಮೇಲೆ ಗಾಯಗಳೇನಾದರೂ ಇವೆಯೇ? ಅದರ ವಿವರ ಮತ್ತು ಹೆಣದ ಮೈಮೇಲೆ ಸಿಕ್ಕ ವಸ್ತುಗಳ ಪಟ್ಟಿ:',
    type: 'standard'
  },
  {
    key: 'q8',
    numStr: '8',
    title: 'ಹೆಣ ದೊರೆತ ಖಚಿತ ಸ್ಥಳ, ನೀರಿನಲ್ಲಾಗಿದ್ದರೆ ನೀರಿನ ಆಳ ಎಷ್ಟು? ಬಾವಿಯಾಗಿದ್ದ ಪಕ್ಷದಲ್ಲಿ:\n  ಅ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ಬಾವಿಯೇ ಅಥವಾ ಖಾಸಗಿ ಸ್ವತ್ತೇ, ಖಾಸಗಿ ಆಗಿದ್ದರೆ ಯಾರಿಗೆ ಸೇರಿದ್ದು?\n  ಬ) ಆ ಬಾವಿಯು ಸಾರ್ವಜನಿಕ ರಸ್ತೆಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ? ಅಥವಾ ಕಾಲುದಾರಿಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ?\n  ಕ) ಬಾವಿಗೆ ಕೈಪಿಡಿ ಗೋಡೆ ಅಥವಾ ಗಾಡಿ ಇದೆಯೇ?',
    type: 'compound_q8'
  },
  {
    key: 'q9',
    numStr: '9',
    title: 'ಮೃತ ದೇಹವನ್ನು ಯಾವ ಸಂಬಂಧಿಗಳು ಗುರುತಿಸಿದರು ಮತ್ತು ಅವರ ಹೇಳಿಕೆ, ರಕ್ತ ಸಂಬಂಧಿಗಳು ಯಾರಾದರೂ ಇದ್ದರೆ ಅವರ ವಿಚಾರಣೆಯನ್ನು ಅಗತ್ಯವಾಗಿ ಮಾಡಬೇಕು:',
    type: 'standard'
  },
  {
    key: 'q10',
    numStr: '10',
    title: 'ಸಾಕ್ಷಿ ನೀಡಬಹುದಾದ ಅಥವಾ ಮಾಹಿತಿ ನೀಡಲು ಅರ್ಹರೆಂದು ಕಂಡುಬರಬಹುದಾದ ಇತರ ಎಲ್ಲ ವ್ಯಕ್ತಿಗಳ ಹೇಳಿಕೆಗಳು:',
    type: 'standard'
  },
  {
    key: 'q11',
    numStr: '11',
    title: 'ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣಗಳು:',
    type: 'standard'
  },
  {
    key: 'q12',
    numStr: '12',
    title: 'ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದೆಂದು ಕಂಡು ಬಂದರೆ ಬಳಸಿದ ಆಯುಧ ಯಾವುದು?',
    type: 'standard'
  },
  {
    key: 'q13',
    numStr: '13',
    title: 'ಎ) ಯಾರೇ ವ್ಯಕ್ತಿಗಳ ಮೇಲೆ ಸಂದೇಹವಿದ್ದರೆ, ಆ ವ್ಯಕ್ತಿಗಳು ಯಾರು? ಮತ್ತು ಆ ಬಗೆಯ ಸಂದೇಹಕ್ಕೆ ಕಾರಣವೇನು?\n  ಬಿ) ಮೃತ ವ್ಯಕ್ತಿಯು ಯಾವುದೇ ವಿಮಾ ಕಂಪನಿಯಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ್ದಾರೆಯೇ?',
    type: 'compound_q13'
  },
  {
    key: 'q14',
    numStr: '14',
    title: 'ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸದೇ ಇದ್ದಲ್ಲಿ, ಅದಕ್ಕೆ ಕಾರಣವೇನು?',
    type: 'standard'
  },
  {
    key: 'q15',
    numStr: '15',
    title: 'ಮೃತ ದೇಹವನ್ನು ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲಾಗಿದ್ದರೆ, ಯಾವ ಉದ್ದೇಶಕ್ಕಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ ಮತ್ತು ಯಾರ ಆದೇಶದ ಮೇಲೆ ಕಳಿಸಲಾಗಿದೆ, ಮೃತ ದೇಹದ ಜೊತೆಗೆ ಕಳಿಸಲಾದ ಕಾನ್‌ಸ್ಟೇಬಲ್‌ಗಳ ಸಂಖ್ಯೆ (ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸಿದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಸಹ ಇಲ್ಲಿ ನಮೂದಿಸಬೇಕು):',
    type: 'standard'
  },
  {
    key: 'q16',
    numStr: '16',
    title: 'ಯಾರ ಆದೇಶದ ಮೇಲೆ ಮೃತ ದೇಹವನ್ನು ಹೂಳಲಾಯಿತು ಅಥವಾ ದಫನ ಮಾಡಲಾಯಿತು?',
    type: 'standard'
  },
  {
    key: 'q17',
    numStr: '17',
    title: 'ಸಾವಿನ ಕಾರಣ ಮತ್ತು ಸಾವಿನ ರೀತಿಯ ಸಂಬಂಧದಲ್ಲಿ ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ:',
    type: 'standard'
  },
  {
    key: 'q18',
    numStr: '18',
    title: 'ಈ ಮೇಲಿನ ಅಭಿಪ್ರಾಯವನ್ನು ಅನುಮೋದಿಸಿದ ಪಂಚಾಯಿತಿದಾರರ ಸಹಿ:',
    type: 'panch_signatures'
  },
  {
    key: 'q19',
    numStr: '19',
    title: 'ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ:',
    type: 'io_confirmation'
  },
  {
    key: 'q20',
    numStr: '20',
    title: 'ಮೃತನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ ಗೊತ್ತಾಗದಿದ್ದಲ್ಲಿ, ಮೃತ ದೇಹವನ್ನು ಇಂಥವನದೇ ಎಂದು ನಿರ್ಧರಿಸಲು ಕೈಗೊಂಡ ಕ್ರಮಗಳೇನು? ಅದಕ್ಕಾಗಿ ಯಾವ ಯಾವ ಠಾಣೆಗಳಿಗೆ ಸಮಾಚಾರ ಕಳಿಸಲಾಯಿತು?',
    type: 'standard'
  },
  {
    key: 'q21',
    numStr: '21',
    title: 'ಮೃತ ದೇಹವನ್ನು ಮೊದಲು ಕಂಡಾಗ ಆ ಮೃತ ದೇಹ ಬಿಸಿಯಿತ್ತೇ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೇ?',
    type: 'standard'
  },
  {
    key: 'q22_26',
    numStr: '22 ರಿಂದ 26',
    title: 'ರೈಲ್ವೆ ಪೊಲೀಸರಿಗೆ ಸಂಬಂಧಿಸಿದ ಪ್ರಶ್ನಾವಳಿ:',
    type: 'railway'
  },
  {
    key: 'q27',
    numStr: '27',
    title: 'ದುಷ್ಕೃತ್ಯ ನಡೆಯಿತೆಂದು ಶಂಕಿಸಲು ಇನ್ನೂ ಏನಾದರೂ ಕಾರಣಗಳು ಇವೆಯೇ?',
    type: 'standard'
  },
  {
    key: 'q28',
    numStr: '28',
    title: 'ತನಿಖೆ ನಡೆಸಿದ ಕಾಲಾವಧಿ:',
    type: 'conclusion_q28'
  }
];

// ═══════════════════════════════════════════════════════════════════════════════
// INQUEST PDF BUILDER CLASS
// ═══════════════════════════════════════════════════════════════════════════════
class InquestPdfBuilder {
  constructor(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
    this.pdfDoc = pdfDoc;
    this.kannadaFont = kannadaFont;
    this.englishFont = englishFont;
    this.englishBoldFont = englishBoldFont;
    this.data = data || {};

    const headerKn = (this.data.header_district_kn || (this.data.district_kn ? `${this.data.district_kn} ಜಿಲ್ಲಾ ಪೊಲೀಸ್` : '')).trim();
    const headerEn = (this.data.header_district_en || (this.data.district_en ? `${String(this.data.district_en).toUpperCase()} DISTRICT POLICE` : (this.data.district && !this.data.district.match(/[\u0C80-\u0CFF]/) ? `${String(this.data.district).toUpperCase()} DISTRICT POLICE` : ''))).trim();

    this.headerDistrictKn = headerKn || 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್';
    this.headerDistrictEn = headerEn || 'KARNATAKA STATE POLICE';

    this.PW = 595;
    this.PH = 842; // Standard A4
    this.ML = 45;
    this.MR = 45;
    this.CW = this.PW - this.ML - this.MR; // 505 pt content width
    this.CX = this.PW / 2;

    this.black = rgb(0, 0, 0);
    this.grayText = rgb(0.35, 0.35, 0.35);
    this.lightBdr = rgb(0.75, 0.75, 0.75);

    // Readable government standard typography
    this.FONT_SIZE = 12;
    this.LINE_H = 17.5;
    this.HEADING_SIZE = 13.5;
    this.MAIN_TITLE_SIZE = 15;
    this.MB = 40; // Bottom margin (safely above footer line at 35)

    this.pages = [];
    this.currentPage = null;
    this.y = 0;
  }

  addNewPage() {
    this.currentPage = this.pdfDoc.addPage([this.PW, this.PH]);
    this.pages.push(this.currentPage);

    if (this.pages.length > 1) {
      // Continuation running header (Dynamic District Police)
      this.drawText(`${this.headerDistrictKn} — ನಮೂನೆ 145 ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ (ಮುಂದುವರಿದಿದೆ)`, this.ML, this.PH - 28, 9, this.grayText);
      this.currentPage.drawLine({
        start: { x: this.ML, y: this.PH - 34 },
        end: { x: this.PW - this.MR, y: this.PH - 34 },
        thickness: 0.5,
        color: this.lightBdr
      });
      this.y = this.PH - 50;
    } else {
      this.y = this.PH - 40;
    }
    return this.currentPage;
  }

  drawBold(text, x, yPos, size, color) {
    if (!text) return;
    const s = size || this.FONT_SIZE;
    const c = color || this.black;
    const runs = splitTextIntoRuns(String(text));
    let cx = x;
    for (const run of runs) {
      if (run.isKannada) {
        drawShapedText(this.currentPage, run.text, { x: cx, y: yPos, size: s, font: this.kannadaFont, color: c, isBold: true });
        cx += getShapedKannadaWidth(run.text, this.kannadaFont, s);
      } else {
        this.currentPage.drawText(run.text, { x: cx, y: yPos, size: s, font: this.englishBoldFont, color: c });
        cx += this.englishBoldFont.widthOfTextAtSize(run.text, s);
      }
    }
  }

  drawText(text, x, yPos, size, color) {
    const s = size || this.FONT_SIZE;
    drawMixedText(this.currentPage, String(text || ''), {
      x, y: yPos, size: s, kannadaFont: this.kannadaFont, latinFont: this.englishFont, color: color || this.black
    });
  }

  drawCenteredBold(text, centerX, yPos, size, color) {
    const s = size || this.HEADING_SIZE;
    const w = getTextWidth(String(text), s, this.kannadaFont, this.englishBoldFont);
    this.drawBold(text, centerX - w / 2, yPos, s, color);
  }

  drawJustifiedWords(words, x, yPos, targetWidth, size, color) {
    if (!words || words.length === 0) return;
    const s = size || this.FONT_SIZE;
    const c = color || this.black;

    if (words.length === 1) {
      this.drawText(words[0], x, yPos, s, c);
      return;
    }

    let totalWordWidth = 0;
    const wordWidths = [];
    for (const w of words) {
      const ww = getTextWidth(w, s, this.kannadaFont, this.englishFont);
      wordWidths.push(ww);
      totalWordWidth += ww;
    }

    const gapCount = words.length - 1;
    const extraSpace = targetWidth - totalWordWidth;
    const wordSpacing = extraSpace / gapCount;

    // Safety fallback: if gap is abnormally large (> 35pt) or negative, fallback to regular spacing
    if (wordSpacing > 35 || wordSpacing < 0) {
      this.drawText(words.join(' '), x, yPos, s, c);
      return;
    }

    let currentX = x;
    for (let i = 0; i < words.length; i++) {
      this.drawText(words[i], currentX, yPos, s, c);
      currentX += wordWidths[i] + wordSpacing;
    }
  }

  drawJustifiedParagraph(text, x, targetWidth, size, color) {
    if (!text) return;
    const s = size || this.FONT_SIZE;
    const c = color || this.black;
    const words = String(text).trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return;

    const lines = [];
    let curLine = [];
    let curW = 0;
    const spaceW = getTextWidth(' ', s, this.kannadaFont, this.englishFont);

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const wW = getTextWidth(w, s, this.kannadaFont, this.englishFont);
      const needed = curLine.length > 0 ? (curW + spaceW + wW) : wW;
      if (needed <= targetWidth || curLine.length === 0) {
        curLine.push(w);
        curW = needed;
      } else {
        lines.push(curLine);
        curLine = [w];
        curW = wW;
      }
    }
    if (curLine.length > 0) {
      lines.push(curLine);
    }

    for (let j = 0; j < lines.length; j++) {
      this.ensureSpace(this.LINE_H);
      const isLast = (j === lines.length - 1);
      if (!isLast) {
        this.drawJustifiedWords(lines[j], x, this.y, targetWidth, s, c);
      } else {
        this.drawText(lines[j].join(' '), x, this.y, s, c);
      }
      this.y -= this.LINE_H;
    }
  }

  ensureSpace(needed) {
    if (this.y - needed < this.MB) {
      this.addNewPage();
    }
  }

  drawDocketGridRow(col1Label, col1Val, col2Label, col2Val) {
    const colW = (this.CW - 16) / 2;
    const c1x = this.ML;
    const c2x = this.ML + colW + 16;
    const fs = 10.5;
    const lineH = 15;
    const l1W = getTextWidth(String(col1Label || ''), fs, this.kannadaFont, this.englishBoldFont) + 4;
    const l2W = col2Label ? (getTextWidth(String(col2Label || ''), fs, this.kannadaFont, this.englishBoldFont) + 4) : 0;
    const val1W = Math.max(colW - l1W, 40);
    const val2W = col2Label ? Math.max(colW - l2W, 40) : 0;

    const v1Text = (col1Val !== undefined && col1Val !== null && String(col1Val).trim()) ? String(col1Val).trim() : '—';
    const v2Text = (col2Val !== undefined && col2Val !== null && String(col2Val).trim()) ? String(col2Val).trim() : '—';

    const v1Lines = wrapTextByWidth(v1Text, val1W, fs, this.kannadaFont, this.englishFont);
    const v2Lines = col2Label ? wrapTextByWidth(v2Text, val2W, fs, this.kannadaFont, this.englishFont) : [];

    const maxLines = Math.max(v1Lines.length, v2Lines.length, 1);
    const rowHeight = maxLines * lineH;

    this.ensureSpace(rowHeight + 4);

    // Draw Column 1: Label and all wrapped value lines starting at exact c1x + l1W
    this.drawBold(col1Label, c1x, this.y, fs, this.black);
    for (let i = 0; i < v1Lines.length; i++) {
      this.drawText(v1Lines[i], c1x + l1W, this.y - (i * lineH), fs, this.black);
    }

    // Draw Column 2: Label and all wrapped value lines starting at exact c2x + l2W
    if (col2Label) {
      this.drawBold(col2Label, c2x, this.y, fs, this.black);
      for (let j = 0; j < v2Lines.length; j++) {
        this.drawText(v2Lines[j], c2x + l2W, this.y - (j * lineH), fs, this.black);
      }
    }

    this.y -= (rowHeight + 3);
  }

  drawDocketFullRow(label, val) {
    const fs = 10.5;
    const lineH = 15;
    const lW = getTextWidth(String(label || ''), fs, this.kannadaFont, this.englishBoldFont) + 4;
    const valW = Math.max(this.CW - lW, 50);
    const vText = (val !== undefined && val !== null && String(val).trim()) ? String(val).trim() : '—';
    const vLines = wrapTextByWidth(vText, valW, fs, this.kannadaFont, this.englishFont);
    const rowHeight = Math.max(vLines.length, 1) * lineH;

    this.ensureSpace(rowHeight + 4);

    this.drawBold(label, this.ML, this.y, fs, this.black);
    for (let i = 0; i < vLines.length; i++) {
      this.drawText(vLines[i], this.ML + lW, this.y - (i * lineH), fs, this.black);
    }

    this.y -= (rowHeight + 3);
  }

  drawHeader(d) {
    this.addNewPage();

    // 1. Official Government Header (Dynamic District Police)
    this.drawCenteredBold(this.headerDistrictKn, this.CX, this.y, this.MAIN_TITLE_SIZE, this.black);
    this.y -= 19;
    this.drawCenteredBold(this.headerDistrictEn, this.CX, this.y, 11, this.black);
    this.y -= 17;
    this.drawCenteredBold('ನಮೂನೆ 145 — ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ', this.CX, this.y, this.HEADING_SIZE, this.black);
    this.y -= 16;
    this.drawCenteredBold('FORM 145 — DEAD BODY INQUEST REPORT', this.CX, this.y, 10, this.black);
    this.y -= 15;
    this.drawCenteredBold('(ಬಿ.ಎನ್.ಎಸ್.ಎಸ್. 2023 ಕಲಂ 194 / ಕೆ.ಪಿ.ಎಂ. ಆದೇಶ ಸಂಖ್ಯೆ - 1379(1) & 1396)', this.CX, this.y, 9.5, this.grayText);
    this.y -= 10;

    // Dividing rule
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 1,
      color: this.black
    });
    this.y -= 12;

    // 2. Structured Mathematical Docket Grid (Strict Alignment, Zero Inquest Ref, Zero Text Overflows)
    const timeStr = (d.start_time && d.end_time) ? `${d.start_time} - ${d.end_time}` : (d.start_time || d.end_time || '—');
    const ioText = `${d.io_name || '—'}${d.io_designation ? `, ${d.io_designation}` : ''}${d.police_station_name ? ` (${d.police_station_name})` : ''}`;

    // Row 1: Crime No & UDR No
    this.drawDocketGridRow(
      'ಗುನ್ನಾ ನಂ / ವರ್ಷ: ', `${d.crime_number || '—'} / ${d.crime_year || '2026'}`,
      'ಯು.ಡಿ.ಆರ್ ನಂ: ', d.udr_number
    );

    // Row 2: Police Station & Circle / Sub-division
    this.drawDocketGridRow(
      'ಪೊಲೀಸ್ ಠಾಣೆ: ', d.police_station_name,
      'ಉಪವಿಭಾಗ: ', d.sub_division
    );

    // Row 3: District & Inspection Date
    this.drawDocketGridRow(
      'ಜಿಲ್ಲೆ: ', resolveDistrictKn(d.district),
      'ಪರಿಶೀಲನಾ ದಿನಾಂಕ: ', d.inspection_date
    );

    // Row 4: Inspection Time & Sections of Law (Dynamically wrapped, never clips)
    this.drawDocketGridRow(
      'ಪರಿಶೀಲನಾ ಸಮಯ: ', timeStr,
      'ಕಾನೂನು ಕಲಂ: ', d.sections_of_law || 'Section 194 BNSS'
    );

    // Row 5: Investigating Officer Full Row
    this.drawDocketFullRow('ತನಿಖಾಧಿಕಾರಿ (I.O.): ', ioText);

    this.y -= 2;

    // Horizontal line
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 0.75,
      color: this.black
    });
    this.y -= 14;

    // 3. Preamble Case Intimation Sentence (as in docx)
    const preambleText = `ಬಿ ಎನ್ ಎಸ್ ಎಸ್ 194 ನೇಯ ಪ್ರಕರಣದ ಮೇರೆಗೆ ದಿನಾಂಕ: ${d.inspection_date || '—'} ರಂದು ${d.deceased_name ? d.deceased_name + ' ರವರ' : 'ಮೃತರ'} ಮೃತ ದೇಹದ ಬಗ್ಗೆ ನಡೆಸಲಾದ ಶವ ಪರಿಶೀಲನಾ ಹಾಗೂ ಇನ್‌ಕ್ವೆಸ್ಟ್ ತನಿಖಾ ವರದಿ.`;
    this.drawJustifiedParagraph(preambleText, this.ML, this.CW, 11.5, this.black);
    this.y -= 2;

    // Border line before continuous questions
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 1,
      color: this.black
    });
    this.y -= 14;
  }

  drawQuestionTitle(qNumStr, titleText) {
    const rawParagraphs = titleText.split('\n');
    const firstPara = rawParagraphs[0];
    const fullFirstLine = `ಪ್ರಶ್ನೆ ನಂ: ${qNumStr}) ${firstPara}`;

    // Wrap entire title dynamically
    const titleLines = wrapTextByWidth(fullFirstLine, this.CW, this.FONT_SIZE, this.kannadaFont, this.englishBoldFont);

    // Dynamic check: start title as long as there is room for line 1
    this.ensureSpace(this.LINE_H);

    for (const line of titleLines) {
      this.ensureSpace(this.LINE_H);
      this.drawBold(line, this.ML, this.y, this.FONT_SIZE, this.black);
      this.y -= this.LINE_H;
    }

    // If title has sub-lines (e.g. Q8 subclauses, Q13 subclauses)
    for (let pIdx = 1; pIdx < rawParagraphs.length; pIdx++) {
      const subPara = rawParagraphs[pIdx];
      const subLines = wrapTextByWidth(subPara, this.CW - 14, this.FONT_SIZE - 0.5, this.kannadaFont, this.englishBoldFont);
      for (const sLine of subLines) {
        this.ensureSpace(this.LINE_H);
        this.drawBold(sLine, this.ML + 14, this.y, this.FONT_SIZE - 0.5, rgb(0.15, 0.15, 0.15));
        this.y -= this.LINE_H;
      }
    }

    this.y -= 2;
  }

  drawAnswerText(qNumStr, answerContent) {
    const clean = cleanAnswerText(answerContent, qNumStr);
    const prefix = `ಉತ್ತರ: ${qNumStr}) `;
    const prefixWidth = getTextWidth(prefix, this.FONT_SIZE, this.kannadaFont, this.englishBoldFont);
    const prefixGap = 4;
    const spaceW = getTextWidth(' ', this.FONT_SIZE, this.kannadaFont, this.englishFont);

    if (!clean) {
      this.ensureSpace(this.LINE_H);
      this.drawBold(prefix, this.ML, this.y, this.FONT_SIZE, this.black);
      this.drawText('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ', this.ML + prefixWidth + prefixGap, this.y, this.FONT_SIZE, this.grayText);
      this.y -= this.LINE_H + 8;
      return;
    }

    const rawParagraphs = clean.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    let isFirstPara = true;

    for (const rawLine of rawParagraphs) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        this.y -= this.LINE_H * 0.3;
        continue;
      }

      if (isFirstPara) {
        // Line 1: Bold prefix 'ಉತ್ತರ: X) ' followed by first wrapped chunk
        const availFirstLine = this.CW - prefixWidth - prefixGap;
        const words = trimmed.split(/\s+/).filter(Boolean);
        let line1Words = [];
        let restWords = [];
        let curLine1W = 0;

        for (let i = 0; i < words.length; i++) {
          const w = words[i];
          const wW = getTextWidth(w, this.FONT_SIZE, this.kannadaFont, this.englishFont);
          const needed = line1Words.length > 0 ? (curLine1W + spaceW + wW) : wW;
          if (needed <= availFirstLine || line1Words.length === 0) {
            line1Words.push(w);
            curLine1W = needed;
          } else {
            restWords = words.slice(i);
            break;
          }
        }

        this.ensureSpace(this.LINE_H);
        this.drawBold(prefix, this.ML, this.y, this.FONT_SIZE, this.black);

        const line1StartX = this.ML + prefixWidth + prefixGap;
        if (restWords.length > 0) {
          // Line 1 is not the last line: justify across availFirstLine so right edge touches the right margin
          this.drawJustifiedWords(line1Words, line1StartX, this.y, availFirstLine, this.FONT_SIZE, this.black);
        } else {
          // Single line answer: natural left-aligned
          this.drawText(line1Words.join(' '), line1StartX, this.y, this.FONT_SIZE, this.black);
        }
        this.y -= this.LINE_H;

        if (restWords.length > 0) {
          // Remaining words wrapped and justified across full content width (this.CW) starting at this.ML
          this.drawJustifiedParagraph(restWords.join(' '), this.ML, this.CW, this.FONT_SIZE, this.black);
        }
        isFirstPara = false;
      } else {
        // Subsequent paragraphs wrap and justify across this.CW starting at this.ML
        this.drawJustifiedParagraph(trimmed, this.ML, this.CW, this.FONT_SIZE, this.black);
      }
    }

    this.y -= 7; // Clean breathing space between questions
  }

  // Question 18: In-place Panch Witness Signatures (Strictly matches Preview)
  drawQuestion18(panchas) {
    const pList = (panchas && panchas.length > 0) ? panchas : [{}, {}];
    const totalPanchas = Math.max(2, pList.length);

    this.drawQuestionTitle('18', 'ಈ ಮೇಲಿನ ಅಭಿಪ್ರಾಯವನ್ನು ಅನುಮೋದಿಸಿದ ಪಂಚಾಯಿತಿದಾರರ ಸಹಿ:');
    this.y -= 4;

    const sigLineWidth = 200;
    const sigX = this.PW - this.MR - sigLineWidth;

    for (let i = 0; i < totalPanchas; i++) {
      this.ensureSpace(38);
      const p = pList[i] || {};
      const name = p.full_name || `ಪಂಚ ${i + 1}`;
      const rowY = this.y;

      // Left: "ಪಂಚ 1: ಹೆಸರು"
      const pLabel = `ಪಂಚ ${i + 1}: `;
      this.drawBold(pLabel, this.ML + 8, rowY, 11.5, this.black);
      const pLabelW = getTextWidth(pLabel, 11.5, this.kannadaFont, this.englishBoldFont);
      this.drawText(name, this.ML + 8 + pLabelW, rowY, 11.5, this.black);

      // Right: Signature line with "ಸಹಿ (ಹೆಸರು)" centered beneath it
      const sigLineY = rowY - 14;
      this.currentPage.drawLine({
        start: { x: sigX, y: sigLineY },
        end: { x: this.PW - this.MR, y: sigLineY },
        thickness: 0.75,
        color: this.black
      });

      const sigLabel = `ಸಹಿ (${name})`;
      const sigLabelW = getTextWidth(sigLabel, 10, this.kannadaFont, this.englishFont);
      const sigLabelX = sigX + (sigLineWidth - sigLabelW) / 2;
      this.drawText(sigLabel, Math.max(sigX, sigLabelX), sigLineY - 14, 10, this.black);

      this.y = rowY - 40;
    }

    this.y -= 4;
  }

  // Question 19: In-place Investigating Officer Signature (Strictly matches format)
  drawQuestion19(d) {
    this.ensureSpace(52); // Keep Q19 title and signature line together
    this.drawQuestionTitle('19', 'ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ:');
    this.y -= 4;

    const sigLineWidth = 200;
    const sigX = this.PW - this.MR - sigLineWidth;
    const rowY = this.y;

    // Right: Signature line with "ತನಿಖಾಧಿಕಾರಿ" centered beneath it
    const sigLineY = rowY - 14;
    this.currentPage.drawLine({
      start: { x: sigX, y: sigLineY },
      end: { x: this.PW - this.MR, y: sigLineY },
      thickness: 0.75,
      color: this.black
    });

    const sigLabel = 'ತನಿಖಾಧಿಕಾರಿ';
    const sigLabelW = getTextWidth(sigLabel, 11, this.kannadaFont, this.englishBoldFont);
    const sigLabelX = sigX + (sigLineWidth - sigLabelW) / 2;
    this.drawBold(sigLabel, Math.max(sigX, sigLabelX), sigLineY - 14, 11, this.black);

    this.y = rowY - 40;
  }

  // Question 28 & Concluding Seal (Strictly matches format)
  drawQuestion28(d) {
    this.drawQuestionTitle('28', 'ತನಿಖೆ ನಡೆಸಿದ ಕಾಲಾವಧಿ:');

    const form = d.form_145_data || {};
    const startTime = d.start_time || form.q28_start || '10:00 AM';
    const endTime = d.end_time || form.q28_end || '01:30 PM';
    const inspDate = d.inspection_date || '—';

    const ansText = `ತನಿಖೆ ಆರಂಭಿಸಿದ್ದು: ದಿನಾಂಕ: ${inspDate} ಸಮಯ: ${startTime}\nತನಿಖೆ ಪೂರ್ತಿಗೊಳಿಸಿದ್ದು: ದಿನಾಂಕ: ${inspDate} ಸಮಯ: ${endTime}`;
    this.drawAnswerText('28', ansText);

    // Official statutory panchanama conclusion seal as in format (Zero extra signature line)
    this.ensureSpace(32);

    this.y -= 8;
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 0.5,
      color: this.black
    });
    this.y -= 18;

    const sealText = 'ತನಿಖಾಧಿಕಾರಿ ರುಜು';
    const sealW = getTextWidth(sealText, 12, this.kannadaFont, this.englishBoldFont);
    const sealX = this.PW - this.MR - sealW;

    this.drawBold(sealText, sealX, this.y, 12, this.black);
    this.y -= 25;
  }

  drawAllFooters() {
    const totalPages = this.pages.length;
    for (let i = 0; i < totalPages; i++) {
      const p = this.pages[i];

      // Divider line
      p.drawLine({
        start: { x: this.ML, y: 35 },
        end: { x: this.PW - this.MR, y: 35 },
        thickness: 0.5,
        color: this.lightBdr
      });

      // Left label (Dynamic District Police)
      drawMixedText(p, `${this.headerDistrictKn} ಅಧಿಕೃತ ಶಾಸನಬದ್ಧ ದಾಖಲೆ (Form 145 - BNSS §194)`, {
        x: this.ML, y: 22, size: 8.5, kannadaFont: this.kannadaFont, latinFont: this.englishFont, color: this.grayText
      });

      // Right: Page number
      const pageStr = `ಪುಟ ${i + 1} / ${totalPages}`;
      const pWidth = getTextWidth(pageStr, 8.5, this.kannadaFont, this.englishFont);
      drawMixedText(p, pageStr, {
        x: this.PW - this.MR - pWidth, y: 22, size: 8.5, kannadaFont: this.kannadaFont, latinFont: this.englishFont, color: this.grayText
      });
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXPORTED FUNCTION
// ═══════════════════════════════════════════════════════════════════════════════
async function generateInquestPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const d = data || {};
  const form = d.form_145_data || {};
  const panchas = d.panchas || [];

  const builder = new InquestPdfBuilder(pdfDoc, kannadaFont, englishFont, englishBoldFont, d);

  // 1. Draw Official Header & Case Metadata
  builder.drawHeader(d);

  // 2. Render all 28 statutory questions consecutively
  for (const q of FORM_145_QUESTIONS) {
    if (q.type === 'panchas') {
      builder.drawQuestionTitle(q.numStr, q.title);
      let aText = form.q1 || '';
      if (!aText && panchas.length > 0) {
        aText = panchas.map((pc, idx) =>
          `${idx + 1}) ${pc.full_name || ''}${pc.father_name ? ` ತಂದೆ: ${pc.father_name}` : ''}${pc.age ? `, ವಯಸ್ಸು: ${pc.age} ವರ್ಷ` : ''}${pc.caste ? `, ಜಾತಿ: ${pc.caste}` : ''}${pc.occupation ? `, ವೃತ್ತಿ: ${pc.occupation}` : ''}${pc.address ? `, ವಾಸಸ್ಥಳ: ${pc.address}` : ''}${pc.mobile_number ? `, ಮೊಬೈಲ್: ${pc.mobile_number}` : ''}.`
        ).join('\n');
      }
      builder.drawAnswerText(q.numStr, aText);
    } else if (q.type === 'deceased') {
      builder.drawQuestionTitle(q.numStr, q.title);
      let aText = form.q2 || '';
      if (!aText && d.deceased_name) {
        aText = `ಹೆಸರು: ${d.deceased_name}, ಲಿಂಗ: ${d.deceased_gender || '—'}, ವಯಸ್ಸು: ${d.deceased_age || '—'} ವರ್ಷ, ಜಾತಿ: ${d.deceased_caste || '—'}, ತಂದೆ/ಗಂಡ: ${d.deceased_father_husband || '—'}, ಕಸುಬು: ${d.deceased_occupation || '—'}, ವಾಸಸ್ಥಳ: ${d.deceased_address || '—'}.`;
      }
      builder.drawAnswerText(q.numStr, aText);
    } else if (q.type === 'compound_q8') {
      builder.drawQuestionTitle(q.numStr, q.title);
      let aText = form.q8 || '';
      if (!aText) {
        const parts = [];
        if (form.q8a && !form.q8a.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಅ) ${form.q8a}`);
        if (form.q8b && !form.q8b.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಬ) ${form.q8b}`);
        if (form.q8c && !form.q8c.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ')) parts.push(`ಕ) ${form.q8c}`);
        if (parts.length > 0) aText = parts.join('\n');
      }
      builder.drawAnswerText(q.numStr, aText);
    } else if (q.type === 'compound_q13') {
      builder.drawQuestionTitle(q.numStr, q.title);
      let aText = form.q13 || '';
      if (!aText) {
        const parts = [];
        if (form.q13a) parts.push(`ಎ) ${form.q13a}`);
        if (form.q13b) parts.push(`ಬಿ) ${form.q13b}`);
        if (parts.length > 0) aText = parts.join('\n');
      }
      builder.drawAnswerText(q.numStr, aText);
    } else if (q.type === 'panch_signatures') {
      builder.drawQuestion18(panchas);
    } else if (q.type === 'io_confirmation') {
      builder.drawQuestion19(d);
    } else if (q.type === 'railway') {
      const hasRailwayData = [form.q22, form.q23, form.q24, form.q25, form.q26].some(val => {
        if (!val) return false;
        const s = String(val).trim().toLowerCase();
        return s.length > 0 && !s.includes('ಅನ್ವಯಿಸುವುದಿಲ್ಲ') && s !== '—' && s !== 'nil';
      });

      if (!hasRailwayData) {
        builder.drawQuestionTitle('22 ರಿಂದ 26', 'ರೈಲ್ವೆ ಪೊಲೀಸರಿಗೆ ಸಂಭವಿಸಿದವುಗಳು ಇರುತ್ತವೆ.');
        builder.drawAnswerText('22 ರಿಂದ 26', 'ರೈಲ್ವೆ ಪೊಲೀಸರಿಗೆ ಸಂಭವಿಸಿದವುಗಳು ಇರುತ್ತವೆ (ಈ ಪ್ರಕರಣದಲ್ಲಿ ಅನ್ವಯಿಸುವುದಿಲ್ಲ).');
      } else {
        const rLines = [
          `22. ರೈಲಿನ ವಿವರ: ${form.q22 || '—'}`,
          `23. ಹೆಣ ದೊರೆತ ಸ್ಥಳ: ${form.q23 || '—'}`,
          `24. ರೈಲು ಸಂಚರಿಸಿದ ದಿಕ್ಕು: ${form.q24 || '—'}`,
          `25. ಮೃತ ವ್ಯಕ್ತಿಯ ಸ್ಥಿತಿ: ${form.q25 || '—'}`,
          `26. ಸಿಗ್ನಲ್/ಗೇಟ್ ದೋಷ: ${form.q26 || '—'}`
        ].join('\n');
        builder.drawQuestionTitle('22 ರಿಂದ 26', 'ರೈಲ್ವೆ ಪೊಲೀಸರಿಗೆ ಸಂಬಂಧಿಸಿದ ಪ್ರಶ್ನಾವಳಿ:');
        builder.drawAnswerText('22 ರಿಂದ 26', rLines);
      }
    } else if (q.type === 'conclusion_q28') {
      builder.drawQuestion28(d);
    } else {
      builder.drawQuestionTitle(q.numStr, q.title);
      builder.drawAnswerText(q.numStr, form[q.key] || '');
    }
  }

  // 3. Draw All Dynamic Page Footers
  builder.drawAllFooters();
}

module.exports = { generateInquestPdf };
