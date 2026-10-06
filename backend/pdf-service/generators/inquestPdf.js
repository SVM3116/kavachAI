/**
 * inquestPdf.js — Form 145 Inquest Report (ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ) PDF Generator
 * 
 * Generates the official Karnataka Police Form 145 (Dead Body Inquest Report)
 * with all 28 questions rendered in Kannada with proper legal formatting.
 * 
 * Governing: BNS Section 194, KPM Orders 1379(1) & 1396
 * 
 * Features:
 *  - Dynamic line-by-line page-break alignment (no text overflows or collisions)
 *  - Pure black typography (rgb(0,0,0)) and 14pt standard text hierarchy
 *  - Section header orphan protection (lookahead check ensures questions follow headers)
 *  - Statutory in-place signatures under Q18 (Panch Witnesses) and Q19 (IO Signature)
 *  - Clean single-occurrence output (zero duplication)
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

// ── Form 145 Question Labels (Kannada with English numerals) ──────────────────
const FORM_145_QUESTIONS_KN = {
  q1: "1. ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು, ಜಾತಿ, ವೃತ್ತಿ, ಮತ್ತು ವಾಸ ಸ್ಥಳ",
  q2: "2. ಮೃತನ/ಳ ಹೆಸರು, ಪುರುಷ/ಸ್ತ್ರೀ, ವಯಸ್ಸು, ಜಾತಿ, ವ್ಯಕ್ತಿಯ ತಂದೆಯ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ",
  q3: "3. ಹೆಣವನ್ನು ಮೊದಲು ಕಂಡವರು ಯಾರು, ಯಾವಾಗ ಮತ್ತು ಎಲ್ಲಿ?",
  q4: "4. ಜೀವಂತ ಇದ್ದಾಗ ಅಂತಿಮವಾಗಿ ಕಂಡವರು ಯಾರು, ಎಲ್ಲಿ, ಮತ್ತು ಯಾವಾಗ ಮತ್ತು ಯಾರ ಜೊತೆಯಲ್ಲಿ?",
  q5: "5. ಎತ್ತರ, ಬಣ್ಣ, ಮತ್ತು ಚಹರೆ ಗುರ್ತುಗಳು",
  q6: "6. ವಿವಾಹಿತರೆ ಅಥವಾ ಅವಿವಾಹಿತರೆ? ಹೆಂಗಸಾಗಿದ್ದರೆ ಅವಳೋಟ್ಟಲ ಹೆಂಡತಿಯೇ?",
  q7: "7. ಶವವು ಯಾವ ಸ್ಥಿತಿಯಲ್ಲಿದೆ? ದೇಹದ ಮೇಲೆ ಗಾಯಗಳೇನಾದರೂ ಇವೆಯೇ? ಅದರ ವಿವರ ಮತ್ತು ಹೆಣದ ಮೈಮೇಲೆ ಸಿಕ್ಕ ವಸ್ತುಗಳ ಪಟ್ಟಿ",
  q8: "8. ಹೆಣ ದೊರೆತ ಖಚಿತ ಸ್ಥಳ, ನೀರಿನಲ್ಲಾಗಿದ್ದರೆ ನೀರಿನ ಆಳ ಎಷ್ಟು?",
  q8a: "8(a). ಆ ಭಾವಿಯು ಸಾರ್ವಜನಿಕ ಭಾವಿಯೇ ಅಥವಾ ಖಾನಗಿ?",
  q8b: "8(b). ಆ ಭಾವಿಯು ಸಾರ್ವಜನಿಕ ರಸ್ತೆಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ?",
  q8c: "8(c). ಭಾವಿಗೆ ಕೈಪಿಡಿ ಗೋಡೆ ಅಥವಾ ಗಾಡಿ ಇದೆಯೇ?",
  q9: "9. ಮೃತ ದೇಹವನ್ನು ಯಾವ ಸಂಬಂಧಿಗಳು ಗುರುತಿಸಿದರು",
  q10: "10. ಸಾಕ್ಷಿ ನೀಡಬಹುದಾದ ಅಥವಾ ಮಾಹಿತಿ ನೀಡಲು ಅರ್ಹರೆಂದು ಕಂಡುಬರಬಹುದಾದ ಇತರ ಎಲ್ಲ ವ್ಯಕ್ತಿಗಳ ಹೇಳಿಕೆಗಳು",
  q11: "11. ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ ಕಾರಣಗಳು",
  q12: "12. ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದೆಂದು ಕಂಡು ಬಂದರೆ ಬಳಸಿದ ಆಯುಧ ಯಾವುದು?",
  q13a: "13(a). ಯಾರೇ ವ್ಯಕ್ತಿಗಳ ಮೇಲೆ ಸಂದೇಹವಿದ್ದರೆ, ಆ ವ್ಯಕ್ತಿಗಳು ಯಾರು? ಸಂದೇಹಕ್ಕೆ ಕಾರಣವೇನು?",
  q13b: "13(b). ಮೃತ ವ್ಯಕ್ತಿಯ ಯಾವುದೇ ವಿಮಾ ಕಂಪನಿಯಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ್ದರೆ?",
  q14: "14. ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸಿದರೂ ಇದ್ದಲ್ಲಿ, ಕಾರಣವೇನು?",
  q15: "15. ಮೃತ ದೇಹವನ್ನು ವೈದ್ಯೋಕೀಯ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಲಾಗಿದ್ದರೆ, ಯಾವ ಉದ್ದೇಶಕ್ಕಾಗಿ, ಯಾರ ಆದೇಶದ ಮೇಲೆ",
  q16: "16. ಯಾರ ಆದೇಶದ ಮೇಲೆ ಮೃತ ದೇಹವನ್ನು ಹೂಳಲಾಯಿತು ಅಥವಾ ದಹನ ಮಾಡಲಾಯಿತು?",
  q17: "17. ಸಾವಿನ ಕಾರಣ ಮತ್ತು ಸಾವಿನ ರೀತಿಯ ಸಂಬಂಧದಲ್ಲಿ ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ",
  q18: "18. ಈ ಮೇಲಿನ ಅಭಿಪ್ರಾಯವನ್ನು ಅನುಮೋದಿಸಿದ ಪಂಚಾಯಿತಿದಾರರ ಸಹಿ",
  q19: "19. ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ",
  q20: "20. ಮೃತನ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ ಗೊತ್ತಾಗಿದ್ದಲ್ಲಿ, ಗುರುತಿಸಲು ಕೈಗೊಂಡ ಕ್ರಮಗಳೇನು?",
  q21: "21. ಮೃತ ದೇಹವನ್ನು ಮೊದಲು ಕಂಡಾಗ ಆ ಮೃತ ದೇಹ ಬಿಸಿಯುತ್ತ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೆ?",
  q22: "22. ಸಂಬಂಧಿಸಿದ ರೈಲಿನ ವಿವರ (ರೈಲು ಸಂಖ್ಯೆ, ಹೆಸರು, ಹೊರಟ ಸ್ಥಳ, ತಲುಪುವ ಸ್ಥಳ, ಸಮಯ)",
  q23: "23. ಹೆಣ ದೊರೆತ ನಿಖರ ಸ್ಥಳ (ಹಳಿಯ ಮೇಲೆ / ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ / ಲೆವೆಲ್ ಕ್ರಾಸಿಂಗ್)",
  q24: "24. ರೈಲು ಹೊರಟ ದಿಕ್ಕು ಮತ್ತು ಬಂದ ದಿಕ್ಕು",
  q25: "25. ಮೃತ ವ್ಯಕ್ತಿಯು ಹಳಿಯ ಮೇಲೆ ಇದ್ದನೇ / ಕ್ರಾಸಿಂಗ್ ದಾಟುತ್ತಿದ್ದನೇ / ಪ್ರಯಾಣಿಕನೇ?",
  q26: "26. ಯಾವುದೇ ಸಿಗ್ನಲ್ / ಗೇಟ್ ದೋಷ ವರದಿಯಾಗಿದೆಯೇ?",
  q27: "27. ದುಷ್ಕೃತ್ಯ ನಡೆಯಿತೆಂದು ಶಂಕಿಸಲು ಇನ್ನೂ ಏನಾದರೂ ಕಾರಣಗಳು ಇವೆಯೇ?",
  q28_start: "28(a). ತನಿಖೆ ಆರಂಭಿಸಿದ್ದು",
  q28_end: "28(b). ತನಿಖೆ ಪೂರ್ತಿಗೊಳಿಸಿದ್ದು",
};

// Canonical sequence of all questions
const Q_ORDER = [
  'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8',
  'q8a', 'q8b', 'q8c',
  'q9', 'q10', 'q11', 'q12', 'q13a', 'q13b',
  'q14', 'q15', 'q16', 'q17', 'q18', 'q19',
  'q20', 'q21',
  'q22', 'q23', 'q24', 'q25', 'q26',
  'q27', 'q28_start', 'q28_end'
];

// Section Banner Headers
const SECTION_HEADERS = {
  'q1': 'ವಿಭಾಗ - A :-  ಸಾಮಾನ್ಯ ಮಾಹಿತಿ',
  'q6': 'ವಿಭಾಗ - B :-  ವೈವಾಹಿಕ ಸ್ಥಿತಿ',
  'q7': 'ವಿಭಾಗ - C :-  ಶವ ಮತ್ತು ಸ್ಥಳದ ವಿವರ',
  'q9': 'ವಿಭಾಗ - D :-  ಗುರುತು ಮತ್ತು ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳು',
  'q12': 'ವಿಭಾಗ - E :-  ಹಿಂಸೆ / ಸಂದೇಹ',
  'q14': 'ವಿಭಾಗ - F :-  ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆ ಮತ್ತು ಅಂತ್ಯಕ್ರಿಯೆ',
  'q17': 'ವಿಭಾಗ - G :-  ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ ಮತ್ತು ಸಹಿ',
  'q20': 'ವಿಭಾಗ - H :-  ಗುರುತು ಖಚಿತಪಡಿಸುವಿಕೆ',
  'q22': 'ವಿಭಾಗ - I :-  ರೈಲ್ವೆ / ವಾಹನ ಸಂಬಂಧಿತ ಮಾಹಿತಿ',
  'q27': 'ವಿಭಾಗ - J :-  ಇತರ / ಮುಕ್ತಾಯ',
};


// ═══════════════════════════════════════════════════════════════════════════════
// INQUEST PDF BUILDER ENGINE (14pt Black Typography & Dynamic Flow)
// ═══════════════════════════════════════════════════════════════════════════════
class InquestPdfBuilder {
  constructor(pdfDoc, kannadaFont, englishFont, englishBoldFont) {
    this.pdfDoc = pdfDoc;
    this.kannadaFont = kannadaFont;
    this.englishFont = englishFont;
    this.englishBoldFont = englishBoldFont;

    this.PW = 595;
    this.PH = 842; // Standard A4
    this.ML = 50;
    this.MR = 50;
    this.CW = this.PW - this.ML - this.MR; // 495 pt content width
    this.CX = this.PW / 2;

    // Strict black typography per official requirement
    this.black = rgb(0, 0, 0);
    this.sectionBg = rgb(0.93, 0.94, 0.96);
    this.lineColor = rgb(0, 0, 0);

    // Standard 14pt typography hierarchy
    this.FONT_SIZE = 14;
    this.LINE_H = 21;
    this.HEADING_SIZE = 14;
    this.MAIN_TITLE_SIZE = 16;
    this.SUBTITLE_SIZE = 11;
    this.MARGIN_BOTTOM = 55;

    this.pages = [];
    this.currentPage = null;
    this.y = 0;
  }

  addNewPage() {
    this.currentPage = this.pdfDoc.addPage([this.PW, this.PH]);
    this.pages.push(this.currentPage);
    this.y = this.PH - 50;
    return this.currentPage;
  }

  needSpace(h) {
    if (this.y - h < this.MARGIN_BOTTOM) {
      this.addNewPage();
    }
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

  drawCenteredText(text, centerX, yPos, size, color) {
    const s = size || this.FONT_SIZE;
    const w = getTextWidth(String(text || ''), s, this.kannadaFont, this.englishFont);
    this.drawText(text, centerX - w / 2, yPos, s, color);
  }

  drawJustified(lineText, isLast, x, yPos, maxWidth, size, color) {
    const s = size || this.FONT_SIZE;
    drawJustifiedMixedText(this.currentPage, lineText, isLast, x, yPos, maxWidth, s, this.kannadaFont, this.englishFont, color || this.black);
  }

  drawHeader(d) {
    this.addNewPage();

    // Government Header
    this.drawCenteredBold('ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್', this.CX, this.y, this.MAIN_TITLE_SIZE, this.black);
    this.y -= 22;
    this.drawCenteredBold('KARNATAKA STATE POLICE', this.CX, this.y, 12, this.black);
    this.y -= 20;

    // Form title
    this.drawCenteredBold('ನಮೂನೆ 145 — ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮಾ', this.CX, this.y, this.HEADING_SIZE, this.black);
    this.y -= 19;
    this.drawCenteredBold('FORM 145 — DEAD BODY INQUEST REPORT', this.CX, this.y, 11, this.black);
    this.y -= 17;
    this.drawCenteredBold('(ಬಿಎನ್‌ಎಸ್ ಕಲಂ 194 / BNS Section 194)', this.CX, this.y, 10.5, rgb(0.25, 0.25, 0.25));
    this.y -= 8;

    // Top dividing line
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 1.2,
      color: this.black
    });
    this.y -= 18;

    // Docket metadata table (2-column grid)
    const colW = (this.CW - 20) / 2;
    const c1x = this.ML;
    const c2x = this.ML + colW + 20;

    // Row 1: Crime No & UDR No
    this.drawBold('ಗುನ್ನಾ ನಂ: ', c1x, this.y, 13);
    this.drawText(`${d.crime_number || '—'} / ${d.crime_year || '2026'}`, c1x + 72, this.y, 13);
    this.drawBold('ಯು.ಡಿ.ಆರ್ ನಂ: ', c2x, this.y, 13);
    this.drawText(`${d.udr_number || '—'}`, c2x + 95, this.y, 13);
    this.y -= 20;

    // Row 2: Police Station & District
    this.drawBold('ಪೊಲೀಸ್ ಠಾಣೆ: ', c1x, this.y, 13);
    this.drawText(`${d.police_station_name || '—'}`, c1x + 90, this.y, 13);
    this.drawBold('ಜಿಲ್ಲೆ: ', c2x, this.y, 13);
    const distText = resolveDistrictKn(d.district) || '—';
    this.drawText(distText, c2x + 45, this.y, 13);
    this.y -= 20;

    // Row 3: Sections of Law
    this.drawBold('ಕಲಂ: ', c1x, this.y, 13);
    this.drawText(`${d.sections_of_law || '194 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.'}`, c1x + 45, this.y, 13);
    this.y -= 20;

    // Row 4: Date & Time
    this.drawBold('ದಿನಾಂಕ: ', c1x, this.y, 13);
    this.drawText(`${d.inspection_date || '—'}`, c1x + 60, this.y, 13);
    this.drawBold('ಸಮಯ: ', c2x, this.y, 13);
    const timeStr = (d.start_time && d.end_time) ? `${d.start_time} - ${d.end_time}` : (d.start_time || d.end_time || '—');
    this.drawText(timeStr, c2x + 50, this.y, 13);
    this.y -= 20;

    // Row 5: Investigating Officer (wrapped safely so it never clips)
    this.drawBold('ತನಿಖಾಧಿಕಾರಿ: ', c1x, this.y, 13);
    const ioText = `${d.io_name || '—'}, ${d.io_designation || '—'}`;
    const ioLines = wrapTextByWidth(ioText, this.CW - 92, 13, this.kannadaFont, this.englishFont);
    if (ioLines.length > 0) {
      this.drawText(ioLines[0], c1x + 88, this.y, 13);
      for (let i = 1; i < ioLines.length; i++) {
        this.y -= 19;
        this.drawText(ioLines[i], c1x + 88, this.y, 13);
      }
    }
    this.y -= 12;

    // Dividing line between header docket and questions
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 1,
      color: this.black
    });
    this.y -= 18; // 18pt breathing space so Section A never collides!
  }

  drawSectionBanner(headerText) {
    // Lookahead: Section Banner (24pt) + Question Label (20pt) + at least 2 lines of Answer (42pt) = 86pt
    this.needSpace(86);

    this.y -= 4;
    this.currentPage.drawRectangle({
      x: this.ML - 3,
      y: this.y - 4,
      width: this.CW + 6,
      height: 22,
      color: this.sectionBg
    });
    this.drawBold(headerText, this.ML + 5, this.y, 13.5, this.black);
    this.y -= 26;
  }

  drawQuestionTitle(qLabel) {
    // Lookahead: Question Title (22pt) + at least 1 line of Answer (21pt) = 43pt
    this.needSpace(43);
    this.drawBold(qLabel, this.ML, this.y, this.FONT_SIZE, this.black);
    this.y -= 20;
  }

  drawWrappedAnswer(text, indent = 12) {
    if (!text || !String(text).trim()) {
      this.needSpace(this.LINE_H);
      this.drawText('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ', this.ML + indent, this.y, 13, rgb(0.4, 0.4, 0.4));
      this.y -= this.LINE_H + 4;
      return;
    }

    const avail = this.CW - indent;
    const rawParagraphs = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

    for (const rawLine of rawParagraphs) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        this.y -= this.LINE_H * 0.4;
        continue;
      }

      const lines = wrapTextByWidth(trimmed, avail, this.FONT_SIZE, this.kannadaFont, this.englishFont);
      for (let i = 0; i < lines.length; i++) {
        this.needSpace(this.LINE_H);
        const isLast = (i === lines.length - 1);
        this.drawJustified(lines[i], isLast, this.ML + indent, this.y, avail, this.FONT_SIZE);
        this.y -= this.LINE_H;
      }
      this.y -= 3;
    }
    this.y -= 5;
  }

  // Question 18: In-place Panch Witness Signatures
  drawQuestion18(panchas) {
    this.needSpace(120);

    const qLabel = FORM_145_QUESTIONS_KN['q18'];
    this.drawBold(qLabel, this.ML, this.y, this.FONT_SIZE, this.black);
    this.y -= 26;

    const pList = (panchas && panchas.length > 0) ? panchas : [{}, {}];
    for (let i = 0; i < Math.max(2, pList.length); i++) {
      const pc = pList[i] || {};
      const pName = pc.full_name || `ಪಂಚ ${i + 1}`;
      this.needSpace(38);

      // Left side: Panch order and name
      this.drawBold(`ಪಂಚ ${i + 1}: `, this.ML + 12, this.y - 4, 13);
      this.drawText(pName, this.ML + 65, this.y - 4, 13);

      // Right side: Signature line
      const sigLineStart = this.ML + this.CW - 190;
      const sigLineEnd = this.ML + this.CW;
      const sigLineY = this.y - 4;

      this.currentPage.drawLine({
        start: { x: sigLineStart, y: sigLineY },
        end: { x: sigLineEnd, y: sigLineY },
        thickness: 0.75,
        color: this.black
      });

      // Label strictly BELOW the line: ಸಹಿ (ಪಂಚರ ಹೆಸರು)
      const sigCaption = `ಸಹಿ (${pName})`;
      const centerX = (sigLineStart + sigLineEnd) / 2;
      this.drawCenteredText(sigCaption, centerX, sigLineY - 14, 11, this.black);

      this.y -= 38;
    }
    this.y -= 6;
  }

  // Question 19: In-place Investigating Officer Signature & Details
  drawQuestion19(d) {
    this.needSpace(125);

    const qLabel = FORM_145_QUESTIONS_KN['q19'];
    this.drawBold(qLabel, this.ML, this.y, this.FONT_SIZE, this.black);
    this.y -= 26;

    const ioName = d.io_name || '—';
    const ioDesig = d.io_designation || '—';
    const station = d.police_station_name || '—';

    const textStartY = this.y;
    this.drawText(`ಹೆಸರು: ${ioName}`, this.ML + 12, textStartY, 13);
    this.drawText(`ಹುದ್ದೆ: ${ioDesig}`, this.ML + 12, textStartY - 20, 13);
    this.drawText(`ಠಾಣೆ: ${station}`, this.ML + 12, textStartY - 40, 13);

    // Signature line on right side
    const sigLineStart = this.ML + this.CW - 190;
    const sigLineEnd = this.ML + this.CW;
    const sigLineY = textStartY - 24;

    this.currentPage.drawLine({
      start: { x: sigLineStart, y: sigLineY },
      end: { x: sigLineEnd, y: sigLineY },
      thickness: 0.75,
      color: this.black
    });

    // Label strictly BELOW the line: ಸಹಿ (ತನಿಖಾಧಿಕಾರಿ ಹೆಸರು)
    const sigCaption = `ಸಹಿ (${ioName})`;
    const centerX = (sigLineStart + sigLineEnd) / 2;
    this.drawCenteredText(sigCaption, centerX, sigLineY - 14, 11, this.black);

    this.y = textStartY - 65;
  }

  drawFooter() {
    this.needSpace(35);
    this.y -= 8;
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 0.75,
      color: this.black
    });
    this.y -= 16;
    this.drawCenteredBold('— ಕವಚ AI ಮೂಲಕ ಉತ್ಪಾದಿಸಲಾಗಿದೆ —', this.CX, this.y, 10, rgb(0.35, 0.35, 0.35));
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXPORTED FUNCTION
// ═══════════════════════════════════════════════════════════════════════════════
async function generateInquestPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const d = data || {};
  const form = d.form_145_data || {};
  const panchas = d.panchas || [];

  const builder = new InquestPdfBuilder(pdfDoc, kannadaFont, englishFont, englishBoldFont);

  // 1. Draw Official Header & Case Metadata
  builder.drawHeader(d);

  // 2. Render all 28 Questions with Section Banners
  for (const qKey of Q_ORDER) {
    // Section Header Banner if this question starts a new section
    if (SECTION_HEADERS[qKey]) {
      builder.drawSectionBanner(SECTION_HEADERS[qKey]);
    }

    // Special handling for Question 18 (Panch Signatures)
    if (qKey === 'q18') {
      builder.drawQuestion18(panchas);
      continue;
    }

    // Special handling for Question 19 (IO Signature)
    if (qKey === 'q19') {
      builder.drawQuestion19(d);
      continue;
    }

    // Standard Question Header
    const qLabel = FORM_145_QUESTIONS_KN[qKey] || qKey;
    builder.drawQuestionTitle(qLabel);

    // Resolve Answer Content
    let answer = form[qKey] || d[qKey] || '';

    // Q1 Fallback: Format Panch Witnesses if answer string is empty
    if (qKey === 'q1' && (!answer || !String(answer).trim()) && panchas.length > 0) {
      answer = panchas.map((pc, idx) => 
        `${idx + 1}) ${pc.full_name || ''}${pc.age ? `, ವಯಸ್ಸು: ${pc.age} ವರ್ಷ` : ''}${pc.caste ? `, ಜಾತಿ: ${pc.caste}` : ''}${pc.occupation ? `, ವೃತ್ತಿ: ${pc.occupation}` : ''}${pc.address ? `, ವಾಸಸ್ಥಳ: ${pc.address}` : ''}${pc.mobile_number ? `, ಮೊಬೈಲ್: ${pc.mobile_number}` : ''}.`
      ).join('\n');
    }

    // Q2 Fallback: Format Deceased details if answer string is empty
    if (qKey === 'q2' && (!answer || !String(answer).trim()) && d.deceased_name) {
      answer = `ಹೆಸರು: ${d.deceased_name}, ಲಿಂಗ: ${d.deceased_gender || '—'}, ವಯಸ್ಸು: ${d.deceased_age || '—'} ವರ್ಷ, ಜಾತಿ: ${d.deceased_caste || '—'}, ತಂದೆ/ಗಂಡ: ${d.deceased_father_husband || '—'}, ಕಸುಬು: ${d.deceased_occupation || '—'}, ವಾಸಸ್ಥಳ: ${d.deceased_address || '—'}.`;
    }

    // Draw wrapped body text with per-line page-break safety
    builder.drawWrappedAnswer(answer, 12);
  }

  // 3. Concluding footer stamp (no duplicate signature block!)
  builder.drawFooter();
}


module.exports = { generateInquestPdf };
