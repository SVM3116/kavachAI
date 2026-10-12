const { rgb, degrees, StandardFonts } = require('pdf-lib');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const {
  drawMixedText,
  drawShapedText,
  getTextWidth,
  wrapTextByWidth,
  drawCenteredMixedText,
  splitTextIntoRuns,
  getShapedKannadaWidth,
  drawJustifiedMixedText
} = require('../../pdf/kannadaPdfEngine');

// ─── String Safety ───────────────────────────────────────────────────────────
function cleanVal(val, fallback) {
  const fb = (fallback !== undefined && fallback !== null) ? String(fallback) : '';
  if (val === null || val === undefined) return fb;
  let s = String(val).trim();
  if (s === 'Not Available') return fb;
  // Strip em-dash, en-dash, and corrupted UTF-8 sequences that render as garbled text in PDF
  s = s.replace(/[\u2014\u2013\u2018\u2019\u201C\u201D]/g, '').replace(/\u00e2\u20ac./g, '').trim();
  return s.length > 0 ? s : fb;
}

// ─── Text Helpers ────────────────────────────────────────────────────────────
function drawBoldMixedText(page, text, x, y, kannadaFont, englishBoldFont, size, color) {
  if (!text) return;
  text = String(text);
  const runs = splitTextIntoRuns(text);
  let cx = x;
  const c = color || rgb(20/255, 20/255, 20/255);
  for (const run of runs) {
    if (run.isKannada) {
      drawShapedText(page, run.text, { x: cx, y, size, font: kannadaFont, color: c, isBold: true });
      cx += getShapedKannadaWidth(run.text, kannadaFont, size);
    } else {
      page.drawText(run.text, { x: cx, y, size, font: englishBoldFont, color: c });
      cx += englishBoldFont.widthOfTextAtSize(run.text, size);
    }
  }
}

function drawCenteredBoldMixedText(page, text, centerX, y, kf, ebf, size, color) {
  if (!text) return;
  text = String(text);
  const w = getTextWidth(text, size, kf, ebf);
  drawBoldMixedText(page, text, centerX - w / 2, y, kf, ebf, size, color);
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN GENERATOR
// ═══════════════════════════════════════════════════════════════════════════════
async function generateComplaintRegistrationPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  // Support both 4-argument (legacy) and 5-argument calls
  let payloadData = data;
  let boldFont = englishBoldFont;
  if (!payloadData && englishBoldFont && !englishBoldFont.widthOfTextAtSize) {
    payloadData = englishBoldFont;
    boldFont = null;
  }
  data = payloadData || {};
  const eFont = englishFont || await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const eBold = boldFont || await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  englishFont = eFont;

  const PW = 595, PH = 842, ML = 50, MR = 50, MT = 40;
  const CW = PW - ML - MR;
  const CX = PW / 2;

  // Colors - ALL BLACK per user request
  const black      = rgb(0, 0, 0);
  const navy       = black;
  const txt        = black;
  const lbl        = black;
  const bdr        = rgb(100/255, 100/255, 100/255);
  const white      = rgb(1, 1, 1);
  const greenTxt   = rgb(0/255, 100/255, 0/255);
  const amber      = rgb(140/255, 80/255, 0/255);

  const FS = { t: 14, s: 11.5, l: 10.5, v: 11, sm: 9, xs: 8 }; // font sizes
  const LINE_H = 17; // standard line height - increased for better spacing



  let page = pdfDoc.addPage([PW, PH]);
  let pages = [page];
  let y = PH - MT;

  // ─── Page Management ──────────────────────────────────────────────────
  function newPage() {
    page = pdfDoc.addPage([PW, PH]);
    pages.push(page);
    y = PH - MT;
    drawMixedText(page, 'ಪ್ರಥಮ ಮಾಹಿತಿ ವರದಿ (FIRST INFORMATION REPORT) - Continued', {
      x: ML, y, size: FS.sm, kannadaFont, latinFont: englishFont, color: lbl
    });
    y -= 10;
    page.drawLine({ start: { x: ML, y }, end: { x: PW - MR, y }, thickness: 0.5, color: bdr });
    y -= 14;
  }

  function need(h) { if (y - h < 65) newPage(); }

  // ─── Dynamic Layout Helpers ───────────────────────────────────────────

  /** Measure how many wrapped lines a text takes at given width and font size */
  function measureLines(text, width, size, font) {
    const val = cleanVal(text, '');
    if (!val) return 1;
    return wrapTextByWidth(val, width, size, kannadaFont, font || englishFont).length;
  }

  /** Draw text and return its actual rendered height */
  function dText(x, yPos, text, size, color) {
    drawMixedText(page, text, { x, y: yPos, size: size || FS.v, kannadaFont, latinFont: englishFont, color: color || txt });
  }

  function dBold(x, yPos, text, size, color) {
    drawBoldMixedText(page, text, x, yPos, kannadaFont, eBold, size || FS.s, color || navy);
  }

  function hLine() {
    page.drawLine({ start: { x: ML, y }, end: { x: PW - MR, y }, thickness: 0.5, color: bdr });
  }

  /**
   * Draw a labeled field: "ಕನ್ನಡ (English) : Value"
   * Strictly bounded and dynamically wrapped.
   */
  function drawField(x, yPos, labelKn, labelEn, value, maxW) {
    const label = `${labelKn} (${labelEn}) : `;
    const labelW = getTextWidth(label, FS.l, kannadaFont, englishFont);
    const val = cleanVal(value, '');
    const availW = maxW ? Math.max(maxW - labelW, 40) : Math.max(CW - (x - ML) - labelW, 40);
    const lines = val ? wrapTextByWidth(val, availW, FS.v, kannadaFont, eBold) : [];
    const maxL = Math.max(lines.length, 1);
    need(maxL * LINE_H);

    dText(x, y, label, FS.l, lbl);
    if (lines.length > 0) {
      for (let i = 0; i < lines.length; i++) {
        drawBoldMixedText(page, lines[i], x + labelW, y - (i * LINE_H), kannadaFont, eBold, FS.v, txt);
      }
    }
    y -= (maxL * LINE_H);
    return maxL * LINE_H;
  }

  /**
   * Draw two side-by-side fields strictly bounded within their column boxes.
   * Calculates maximum lines upfront and calls need() once before rendering,
   * guaranteeing zero page-break artifacts and zero horizontal overlap.
   */
  function drawFieldPair(x1, x2, yPos, lk1, le1, v1, w1, lk2, le2, v2, w2) {
    // Column 1 is strictly capped so it can NEVER touch Column 2 (min 10pt safety gutter)
    const col1MaxW = w1 ? Math.min(w1, (x2 - x1 - 10)) : (x2 - x1 - 10);
    const col2MaxW = w2 ? Math.min(w2, (PW - MR - x2)) : (PW - MR - x2);

    const lbl1 = `${lk1} (${le1}) : `;
    const lbl2 = `${lk2} (${le2}) : `;
    const lbl1W = getTextWidth(lbl1, FS.l, kannadaFont, englishFont);
    const lbl2W = getTextWidth(lbl2, FS.l, kannadaFont, englishFont);

    const val1Clean = cleanVal(v1, '');
    const val2Clean = cleanVal(v2, '');

    const avail1 = Math.max(col1MaxW - lbl1W, 30);
    const avail2 = Math.max(col2MaxW - lbl2W, 30);

    const lines1 = val1Clean ? wrapTextByWidth(val1Clean, avail1, FS.v, kannadaFont, eBold) : [];
    const lines2 = val2Clean ? wrapTextByWidth(val2Clean, avail2, FS.v, kannadaFont, eBold) : [];

    const maxLines = Math.max(lines1.length, lines2.length, 1);
    const neededH = maxLines * LINE_H;

    need(neededH);

    // Draw Column 1
    dText(x1, y, lbl1, FS.l, lbl);
    if (lines1.length > 0) {
      for (let i = 0; i < lines1.length; i++) {
        drawBoldMixedText(page, lines1[i], x1 + lbl1W, y - (i * LINE_H), kannadaFont, eBold, FS.v, txt);
      }
    }

    // Draw Column 2
    dText(x2, y, lbl2, FS.l, lbl);
    if (lines2.length > 0) {
      for (let j = 0; j < lines2.length; j++) {
        drawBoldMixedText(page, lines2[j], x2 + lbl2W, y - (j * LINE_H), kannadaFont, eBold, FS.v, txt);
      }
    }

    y -= neededH;
    return neededH;
  }

  /** Draw a paragraph of text, wrapping as needed, returns height consumed */
  function drawParagraph(x, yPos, text, width, size) {
    const val = cleanVal(text, '');
    if (!val) return 0;
    const sz = size || FS.v;
    const availW = width || (CW - (x - ML));
    const rawText = String(val).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = rawText.split('\n');
    let totalH = 0;
    for (const para of paragraphs) {
      if (!para.trim()) continue;
      const lines = wrapTextByWidth(para.trim(), availW, sz, kannadaFont, englishFont);
      for (let i = 0; i < lines.length; i++) {
        need(LINE_H);
        const isLast = (i === lines.length - 1);
        drawJustifiedMixedText(page, lines[i], isLast, x, y, availW, sz, kannadaFont, englishFont, txt);
        y -= LINE_H;
        totalH += LINE_H;
      }
      y -= 4;
      totalH += 4;
    }
    return totalH;
  }

  // Indentation constants
  const I1 = ML + 24;   // after section number (e.g., "1.")
  const I2 = I1 + 22;   // after sub-item letter (e.g., "(a)")

  // ═══════════════════════════════════════════════════════════════════════
  // PAGE 1: HEADER
  // ═══════════════════════════════════════════════════════════════════════

  let govtLogo = null;
  try {
    const p = path.join(__dirname, '..', 'assets', 'karnataka_govt_logo.png');
    if (fs.existsSync(p)) govtLogo = await pdfDoc.embedPng(fs.readFileSync(p));
  } catch (e) { console.error('Logo embed failed:', e); }

  if (govtLogo) {
    const sz = 50;
    page.drawImage(govtLogo, { x: CX - sz/2, y: y - sz, width: sz, height: sz });
    y -= (sz + 10);
  }

  drawCenteredBoldMixedText(page, 'Karnataka State Police', CX, y, kannadaFont, eBold, 11, txt);
  y -= 16;
  drawCenteredBoldMixedText(page, 'FIRST INFORMATION REPORT', CX, y, kannadaFont, eBold, FS.t, navy);
  y -= 14;
  drawCenteredBoldMixedText(page, '(Under Section 173 BNSS)', CX, y, kannadaFont, eBold, FS.sm, lbl);
  y -= 14;

  const courtName = cleanVal(data.courtName, 'J M F C Court');
  const distName = cleanVal(data.districtKn || data.district, '');
  const courtLine = `Before the Honourable Court of ${courtName}, ${distName}`;
  const clW = getTextWidth(courtLine, FS.l, kannadaFont, englishFont);
  dText(CX - clW/2, y, courtLine, FS.l, txt);
  y -= 10;
  hLine();
  y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 1: District / PS / FIR Details
  // ═══════════════════════════════════════════════════════════════════════
  dBold(ML, y, '1.'); dText(I1, y, 'ಜಿಲ್ಲೆ / ಠಾಣೆ / ಎಫ್.ಐ.ಆರ್ (District / PS / FIR Details)', FS.l, navy);
  y -= 16;

  const midCol = ML + CW * 0.5;
  let h = drawFieldPair(I1, midCol, y,
    'ಜಿಲ್ಲೆ', 'District', data.districtKn || data.district, CW * 0.46,
    'ಠಾಣೆ', 'PS', data.stationNameKn || data.stationName, CW * 0.48);
  y -= 2;

  h = drawField(I1, y, 'ವೃತ್ತ/ಉಪ-ವಿಭಾಗ', 'Circle/Sub Division', data.circleSubDivision, CW - 30);
  y -= 2;

  const fullRef = cleanVal(data.complaintReferenceNumber || data.caseRefNo, '');
  let crimeNo = fullRef;
  const rp = fullRef.split('/');
  if (rp.length === 3) crimeNo = `${rp[1]}/${rp[2]}`;

  h = drawFieldPair(I1, midCol, y,
    'ಅಪರಾಧ ಸಂಖ್ಯೆ', 'Crime No', crimeNo, CW * 0.46,
    'ಎಫ್.ಐ.ಆರ್ ದಿನಾಂಕ', 'FIR Date', data.firDate, CW * 0.48);
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 2: Act & Section
  // ═══════════════════════════════════════════════════════════════════════
  need(30);
  dBold(ML, y, '2.'); dText(I1, y, 'ಕಾಯ್ದೆ ಮತ್ತು ಸೆಕ್ಷನ್ (Act & Section)', FS.l, navy);
  y -= 16;

  h = drawParagraph(I1, y, data.actAndSection, CW - 30, FS.v);
  if (h === 0) y -= LINE_H;
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 3: Occurrence of Offence
  // ═══════════════════════════════════════════════════════════════════════
  need(30);
  dBold(ML, y, '3.'); dText(I1, y, 'ಅಪರಾಧದ ಸಂಭವ (Occurrence of Offence)', FS.l, navy);
  y -= 16;

  // (a) Day
  dText(I1, y, '(a)', FS.l, lbl);
  h = drawField(I2, y, 'ಅಪರಾಧ ನಡೆದ ದಿನ', 'Occurrence Day', data.occurrenceDay, CW - (I2 - ML));
  y -= 2;

  // From Date / To Date
  h = drawFieldPair(I2, midCol, y,
    'ಆರಂಭ ದಿನಾಂಕ', 'From Date', data.occurrenceFromDate, CW * 0.42,
    'ಕೊನೆ ದಿನಾಂಕ', 'To Date', data.occurrenceToDate, CW * 0.42);
  y -= 2;

  // From Time / To Time
  h = drawFieldPair(I2, midCol, y,
    'ಆರಂಭ ಸಮಯ', 'From Time', data.occurrenceFromTime, CW * 0.42,
    'ಕೊನೆ ಸಮಯ', 'To Time', data.occurrenceToTime, CW * 0.42);
  y -= 4;

  // (b) Info received - stacked to avoid overlap
  need(20);
  dText(I1, y, '(b)', FS.l, lbl);
  h = drawField(I2, y, 'ಠಾಣೆಯಲ್ಲಿ ಮಾಹಿತಿ ಸ್ವೀಕರಿಸಿದ', 'Info received at PS', data.infoReceivedDatetime || data.receivedOn || data.dateOfComplaint || data.registeredOn, CW - (I2 - ML));
  y -= 2;
  h = drawField(I2, y, 'ಬರಹ/ಮೌಖಿಕ', 'Written/Oral', data.infoType || 'Written', CW * 0.40);
  y -= 4;

  // (c) Delay reason
  need(20);
  dText(I1, y, '(c)', FS.l, lbl);
  dText(I2, y, 'ವಿಳಂಬ ಕಾರಣ (Reasons for Delay in reporting) :', FS.l, lbl);
  y -= LINE_H;
  h = drawParagraph(I2, y, data.delayReason, CW - (I2 - ML), FS.v);
  y -= 4;

  // (d) GD Entry
  need(20);
  dText(I1, y, '(d)', FS.l, lbl);
  h = drawField(I2, y, 'ಜಿ.ಡಿ ಸಂಖ್ಯೆ ಮತ್ತು ಸಮಯ', 'GD Entry No. & Time', data.gdEntryNoTime, CW - (I2 - ML));
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 4: Place of Occurrence
  // ═══════════════════════════════════════════════════════════════════════
  need(30);
  dBold(ML, y, '4.'); dText(I1, y, 'ಘಟನೆ ನಡೆದ ಸ್ಥಳ (Place of Occurrence)', FS.l, navy);
  y -= 16;

  // (a)
  dText(I1, y, '(a)', FS.l, lbl);
  dText(I2, y, 'ಪೂರ್ಣ ವಿಳಾಸ (Place of occurrence with full address) :', FS.l, lbl);
  y -= LINE_H;
  h = drawParagraph(I2, y, data.placeOfOccurrence, CW - (I2 - ML), FS.v);
  y -= 4;

  // (b)
  need(20);
  dText(I1, y, '(b)', FS.l, lbl);
  h = drawField(I2, y, 'ಠಾಣೆಯಿಂದ ದೂರ', 'Distance from PS', data.distanceFromPs, CW - (I2 - ML));
  y -= 2;

  // (c)
  need(20);
  dText(I1, y, '(c)', FS.l, lbl);
  h = drawFieldPair(I2, midCol, y,
    'ಗ್ರಾಮ', 'Village', data.villageArea, CW * 0.40,
    'ಬೀಟ್ ಹೆಸರು', 'Beat Name', data.beatName, CW * 0.40);
  y -= 2;

  // (d)
  need(20);
  dText(I1, y, '(d)', FS.l, lbl);
  dText(I2, y, 'ಬೇರೆ ಠಾಣೆ ವ್ಯಾಪ್ತಿ (Other PS Jurisdiction) :', FS.l, lbl);
  y -= LINE_H;
  h = drawFieldPair(I2 + 10, midCol, y,
    'ಠಾಣೆ', 'PS Name', data.otherPsJurisdiction, CW * 0.40,
    'ಜಿಲ್ಲೆ', 'District', data.otherDistrict, CW * 0.40);
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 5: Complainant / Informant
  // ═══════════════════════════════════════════════════════════════════════
  need(30);
  dBold(ML, y, '5.'); dText(I1, y, 'ದೂರುದಾರ / ಮಾಹಿತಿದಾರ (Complainant / Informant)', FS.l, navy);
  y -= 18;

  // (a) Name + Father
  dText(I1, y, '(a)', FS.l, lbl);
  h = drawFieldPair(I2, midCol, y,
    'ಹೆಸರು', 'Name', data.complainantName, CW * 0.40,
    'ತಂದೆ/ಪತಿ ಹೆಸರು', "Father's/Husband's Name", data.fatherHusbandName, CW * 0.44);
  y -= 2;

  // (b) Age + (c) Occupation
  need(20);
  dText(I1, y, '(b)', FS.l, lbl);
  h = drawFieldPair(I2, midCol, y,
    'ವಯಸ್ಸು', 'Age', data.complainantAge, CW * 0.40,
    'ವೃತ್ತಿ', 'Occupation', data.complainantOccupation, CW * 0.40);
  y -= 4;

  // (d) Religion + (e) Caste
  need(20);
  dText(I1, y, '(d)', FS.l, lbl);
  h = drawFieldPair(I2, midCol, y,
    'ಧರ್ಮ', 'Religion', data.complainantReligion, CW * 0.40,
    'ಜಾತಿ', 'Caste', data.complainantCaste, CW * 0.40);
  y -= 4;

  // (f) Email + (g) Phone
  need(20);
  dText(I1, y, '(f)', FS.l, lbl);
  h = drawFieldPair(I2, midCol, y,
    'ಇಮೇಲ್', 'Email', data.complainantEmail, CW * 0.40,
    'ದೂರವಾಣಿ', 'Phone', data.complainantPhone, CW * 0.40);
  y -= 4;

  // (h) Sex + (i) Nationality
  need(20);
  dText(I1, y, '(h)', FS.l, lbl);
  h = drawFieldPair(I2, midCol, y,
    '\u0CB2\u0CBF\u0C82\u0C97', 'Sex', data.complainantSex, CW * 0.40,
    '\u0CB0\u0CBE\u0CB7\u0CCD\u0C9F\u0CCD\u0CB0\u0CC0\u0CAF\u0CA4\u0CC6', 'Nationality', data.complainantNationality || 'India', CW * 0.40);
  y -= 2;

  // (j) Passport + Date
  need(20);
  dText(I1, y, '(j)', FS.l, lbl);
  h = drawFieldPair(I2, midCol, y,
    'ಪಾಸ್‌ಪೋರ್ಟ್ ಸಂಖ್ಯೆ', 'Passport No.', data.complainantPassportNo, CW * 0.42,
    'ವಿತರಣೆ ದಿನಾಂಕ', 'Date of Issue', data.complainantPassportDoi, CW * 0.40);
  y -= 2;

  // (k) Address - full width
  need(20);
  dText(I1, y, '(k)', FS.l, lbl);
  h = drawField(I2, y, 'ವಿಳಾಸ', 'Address', data.complainantAddress, CW - (I2 - ML));
  y -= 4;

  // (l) Seen/Heard
  need(20);
  dText(I1, y, '(l)', FS.l, lbl);
  dText(I2, y, 'ದೂರುದಾರರು ಘಟನೆ ಕಂಡಿದ್ದಾರೋ ಅಥವಾ ಕೇಳಿದ್ದಾರೋ', FS.l, lbl);
  y -= 12;
  dText(I2, y, '(Whether complainant has seen the occurrence or merely heard of it) :', FS.sm, lbl);
  y -= LINE_H;
  h = drawParagraph(I2, y, data.complainantSeenHeard, CW - (I2 - ML), FS.v);
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 6: Accused Details (proper table)
  // ═══════════════════════════════════════════════════════════════════════

  /** Professional bordered table with all grid lines visible and bold headers */
  function drawDataTable(headers, rows, colWidths) {
    const pad = 6;
    const bClr = rgb(0, 0, 0);         // black border
    const bw = 0.5;                     // border width
    const hdrBg = rgb(240/255, 240/255, 240/255); // very light gray header

    // ── Measure header height ──
    let maxHdrLines = 1;
    const hdrCellWrapped = [];
    for (let c = 0; c < headers.length; c++) {
      const lines = wrapTextByWidth(headers[c], colWidths[c] - pad * 2, 10, kannadaFont, eBold);
      hdrCellWrapped.push(lines);
      maxHdrLines = Math.max(maxHdrLines, lines.length);
    }
    const hdrH = maxHdrLines * 14 + 8;
    need(hdrH + 30);

    // ── Header background ──
    page.drawRectangle({ x: ML, y: y - hdrH, width: CW, height: hdrH, color: hdrBg, borderColor: bClr, borderWidth: bw });

    // ── Header vertical lines + text ──
    let hx = ML;
    for (let c = 0; c < headers.length; c++) {
      // Vertical line (left edge of each column)
      if (c > 0) page.drawLine({ start: { x: hx, y }, end: { x: hx, y: y - hdrH }, thickness: bw, color: bClr });
      // Bold header text
      let ty = y - 5 - 10;
      for (const hl of hdrCellWrapped[c]) {
        drawBoldMixedText(page, hl, hx + pad, ty, kannadaFont, eBold, 10, black);
        ty -= 14;
      }
      hx += colWidths[c];
    }
    y -= hdrH;

    // ── Data rows ──
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const cellLines = [];
      let maxRowLines = 1;
      for (let c = 0; c < row.length; c++) {
        const val = cleanVal(row[c], '');
        const lines = wrapTextByWidth(val, colWidths[c] - pad * 2, 10, kannadaFont, englishFont);
        cellLines.push(lines);
        maxRowLines = Math.max(maxRowLines, lines.length);
      }
      const rowH = Math.max(maxRowLines * 15 + 8, 24);
      need(rowH);

      // Row horizontal top line
      page.drawLine({ start: { x: ML, y }, end: { x: ML + CW, y }, thickness: bw, color: bClr });

      // Cell text + vertical lines
      let cx = ML;
      for (let c = 0; c < row.length; c++) {
        if (c > 0) page.drawLine({ start: { x: cx, y }, end: { x: cx, y: y - rowH }, thickness: bw, color: bClr });
        let cy = y - 5 - 10;
        for (const ln of cellLines[c]) {
          drawMixedText(page, ln, { x: cx + pad, y: cy, size: 10, kannadaFont, latinFont: englishFont, color: black });
          cy -= 15;
        }
        cx += colWidths[c];
      }

      // Left and right outer borders for this row
      page.drawLine({ start: { x: ML, y }, end: { x: ML, y: y - rowH }, thickness: bw, color: bClr });
      page.drawLine({ start: { x: ML + CW, y }, end: { x: ML + CW, y: y - rowH }, thickness: bw, color: bClr });

      y -= rowH;
    }

    // ── Bottom border ──
    page.drawLine({ start: { x: ML, y }, end: { x: ML + CW, y }, thickness: bw, color: bClr });
    y -= 10;
  }

  need(60);
  dBold(ML, y, '6.'); dText(I1, y, 'ಆರೋಪಿಗಳ ವಿವರ (Details of known/suspected/unknown accused) :', FS.l, navy);
  y -= 14;
  dText(I1 + 10, y, '(Attach separate sheet if necessary)', FS.sm, lbl);
  y -= 12;

  const accused = Array.isArray(data.accusedDetails) ? data.accusedDetails : [];
  if (accused.length > 0) {
    const accColW = [CW*0.08, CW*0.42, CW*0.16, CW*0.10, CW*0.10, CW*0.14];
    const accRows = accused.map((a, i) => {
      const details = [cleanVal(a.name, '')]; 
      if (cleanVal(a.fatherName, '')) details.push('F: ' + a.fatherName);
      if (cleanVal(a.address, '')) details.push(cleanVal(a.address, ''));
      return [String(i+1), details.join('\n'), cleanVal(a.type, 'Accused'), cleanVal(a.sex, ''), cleanVal(a.age, ''), cleanVal(a.occupation, '')];
    });
    drawDataTable(['No.', 'Name / Father / Address', 'Type', 'Sex', 'Age', 'Occupation'], accRows, accColW);
  } else {
    dText(I1, y, 'ಆರೋಪಿ ವಿವರ ಲಭ್ಯವಿಲ್ಲ (No accused details available)', FS.v, lbl);
    y -= LINE_H;
  }
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 7: Victim Details (proper table)
  // ═══════════════════════════════════════════════════════════════════════
  need(60);
  dBold(ML, y, '7.'); dText(I1, y, 'ಸಂತ್ರಸ್ತರ ವಿವರ (Details of Victims with full particulars) :', FS.l, navy);
  y -= 14;

  const victims = Array.isArray(data.victimDetails) ? data.victimDetails : [];
  if (victims.length > 0) {
    const vicColW = [CW*0.08, CW*0.22, CW*0.30, CW*0.10, CW*0.10, CW*0.20];
    const vicRows = victims.map((v, i) => [
      String(i+1), cleanVal(v.name, ''), cleanVal(v.address, ''),
      cleanVal(v.sex, ''), cleanVal(v.age, ''), cleanVal(v.occupation, '')
    ]);
    drawDataTable(['No.', 'Name', 'Address', 'Sex', 'Age', 'Occupation'], vicRows, vicColW);
  } else {
    dText(I1, y, 'ಸಂತ್ರಸ್ತ ವಿವರ ಲಭ್ಯವಿಲ್ಲ (No victim details available)', FS.v, lbl);
    y -= LINE_H;
  }
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 8: Property Stolen
  // ═══════════════════════════════════════════════════════════════════════
  need(40);
  dBold(ML, y, '8.'); dText(I1, y, 'ಕಳ್ಳತನಗೊಂಡ/ಒಳಗೊಂಡ ಆಸ್ತಿ (Property stolen/involved with value) :', FS.l, navy);
  y -= 14;
  dText(I1 + 10, y, '(Attach separate sheet if necessary)', FS.sm, lbl);
  y -= 14;

  h = drawParagraph(I1, y, data.propertyStolenDetails, CW - (I1 - ML), FS.v);
  y -= 2;
  h = drawField(I1, y, 'ಒಟ್ಟು ಮೌಲ್ಯ', 'Total Value', data.propertyTotalValue, CW - (I1 - ML));
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 9: Inquest Report
  // ═══════════════════════════════════════════════════════════════════════
  need(30);
  dBold(ML, y, '9.'); h = drawField(I1, y, 'ಸಾವಿನ ವಿಚಾರಣೆ / U.D. ಪ್ರಕರಣ ಸಂಖ್ಯೆ', 'Inquest Report/U.D. Case No. if any', data.inquestUdCaseNo, CW - (I1 - ML));
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 10: FIR Contents
  // ═══════════════════════════════════════════════════════════════════════
  need(30);
  dBold(ML, y, '10.'); dText(I1 + 4, y, 'ಎಫ್.ಐ.ಆರ್ ವಿಷಯ (FIR Contents) :', FS.l, navy);
  y -= 16;

  h = drawParagraph(I1, y, data.firContents, CW - (I1 - ML), FS.v);
  // drawParagraph already moved y; just add gap if content was empty
  if (h === 0) y -= LINE_H;
  y -= 4;
  hLine(); y -= 16;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 11: Action Taken
  // ═══════════════════════════════════════════════════════════════════════
  need(30);
  dBold(ML, y, '11.'); dText(I1, y, 'ಕೈಗೊಂಡ ಕ್ರಮ (Action Taken)', FS.l, black);
  y -= LINE_H;

  // (a) Action Taken - dynamically measured
  const lTextA = '(a)  ಕ್ರಮ (Action Taken) : ';
  const lWA = getTextWidth(lTextA, FS.l, kannadaFont, englishFont);
  dText(I1, y, lTextA, FS.l, black);
  dBold(I1 + lWA + 4, y, cleanVal(data.actionTaken, 'Investigation'), FS.v, black);
  y -= LINE_H;

  // (b) FIR read - dynamically measured
  const lTextB = '(b)  ಎಫ್.ಐ.ಆರ್ ಓದಿ ಹೇಳಲಾಯಿತೇ? (FIR read & copy given free?) : ';
  const lWB = getTextWidth(lTextB, FS.l, kannadaFont, englishFont);
  dText(I1, y, lTextB, FS.l, black);
  dBold(I1 + lWB + 4, y, cleanVal(data.firReadToComplainant, 'Yes'), FS.v, black);
  y -= LINE_H;

  // (c) Decline reason - single line if empty, paragraph if has value
  dText(I1, y, '(c)  ತನಿಖೆ ನಿರಾಕರಣೆ ಕಾರಣ (Decline to investigate - reasons) :', FS.l, black);
  y -= LINE_H;
  const declineVal = cleanVal(data.declineReason, '');
  if (declineVal) {
    h = drawParagraph(I2, y, declineVal, CW - (I2 - ML), FS.v);
    y -= 4;
  }
  hLine(); y -= 12;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 12: Signature
  // ═══════════════════════════════════════════════════════════════════════
  need(40);
  dBold(ML, y, '12.');
  dText(I1, y, 'ದೂರುದಾರರ ಸಹಿ / ಹೆಬ್ಬೆರಳಿನ ಗುರುತು (Signature/Thumb impression of the complainant) :', FS.l, black);
  y -= 30;
  dText(I2, y, '______________________________', FS.v, black);
  y -= LINE_H;
  hLine(); y -= 12;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 13: Court Dispatch
  // ═══════════════════════════════════════════════════════════════════════
  need(25);
  dBold(ML, y, '13.');
  h = drawField(I1, y, 'ನ್ಯಾಯಾಲಯಕ್ಕೆ ರವಾನೆ ದಿನಾಂಕ/ಸಮಯ', 'Date and time of dispatch to the Court', data.courtDispatchDatetime, CW - (I1 - ML));
  y -= 4;

  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 14: FIR Carrier
  // ═══════════════════════════════════════════════════════════════════════
  need(25);
  dBold(ML, y, '14.');
  h = drawField(I1, y, 'ಎಫ್.ಐ.ಆರ್ ಕೊಂಡೊಯ್ದವರ ಹೆಸರು', 'Name of PC/HC who carried the FIR', data.firCarrierName, CW - (I1 - ML));
  y -= 4;
  hLine(); y -= 12;

  // ═══════════════════════════════════════════════════════════════════════
  // "Read Over" + SHO Signature + QR Code
  // ═══════════════════════════════════════════════════════════════════════
  need(80);
  y -= 8;
  dBold(ML + 10, y, 'Read Over and Found to be correct', FS.v, black);
  y -= LINE_H;
  const registeredDateTime = cleanVal(
    data.registeredOn ||
    data.registeredAt ||
    data.dateOfComplaint ||
    data.receivedOn ||
    data.createdAt ||
    data.created_at ||
    data.infoReceivedDatetime,
    ''
  ) || new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
  dText(ML + 10, y, 'ದಿನಾಂಕ ಮತ್ತು ಸಮಯ (Date and Time) : ' + registeredDateTime, FS.l, black);
  y -= LINE_H + 20;

  // SHO Signature - right aligned
  const sigX = ML + CW * 0.55;
  const sigName = cleanVal(data.shoName, '') || cleanVal(data.receivingOfficerKn || data.receivingOfficer, '');
  const sigDesig = cleanVal(data.shoDesignation, '') || cleanVal(data.receivingOfficerDesignationKn || data.receivingOfficerDesignation, '');
  if (sigName) { dBold(sigX, y, sigName, FS.v, black); y -= LINE_H; }
  if (sigDesig) { dText(sigX, y, sigDesig, FS.v, black); y -= LINE_H; }
  dText(sigX, y, 'ಠಾಣಾಧಿಕಾರಿಯ ಸಹಿ (Signature of the SHO)', FS.sm, black);
  y -= LINE_H + 10;

  // QR Code
  need(90);
  try {
    const qrContent = cleanVal(data.complaintReferenceNumber || data.caseRefNo, 'DRAFT');
    const qrUrl = await QRCode.toDataURL(qrContent, { width: 120, margin: 1, color: { dark: '#000000', light: '#ffffff' } });
    const qrBytes = Buffer.from(qrUrl.split(',')[1], 'base64');
    const qrImg = await pdfDoc.embedPng(qrBytes);
    page.drawImage(qrImg, { x: ML + 10, y: y - 75, width: 75, height: 75 });
    y -= 85;
  } catch (e) {
    console.error('QR generation failed:', e);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SYSTEM ADDITIONS PAGE
  // ═══════════════════════════════════════════════════════════════════════
  newPage();

  const sysH = 28;
  page.drawRectangle({ x: ML, y: y - sysH, width: CW, height: sysH, color: navy });
  drawCenteredBoldMixedText(page, 'KAVACH AI \u2014 SYSTEM RECORD', CX, y - 18, kannadaFont, eBold, 12, white);
  y -= (sysH + 12);

  dText(ML + 8, y, 'ಈ ವಿಭಾಗವು ಅಧಿಕೃತ FIR ಯ ಭಾಗವಲ್ಲ. ಇದು ಕವಚ AI ವ್ಯವಸ್ಥೆಯ ಆಂತರಿಕ ದಾಖಲೆ.', FS.sm, lbl);
  y -= 11;
  dText(ML + 8, y, '(This section is NOT part of the official FIR. It is an internal KAVACH AI system record.)', FS.sm, lbl);
  y -= 16;
  hLine(); y -= 16;

  // ─── Receiving Officer ─────────────────────────────────────────────────
  dBold(ML, y, 'ಸ್ವೀಕರಿಸಿದ ಅಧಿಕಾರಿ ವಿವರ (Receiving Officer Details)', FS.s, navy);
  y -= 16;
  h = drawField(ML + 10, y, 'ಅಧಿಕಾರಿ ಹೆಸರು', 'Officer Name', data.receivingOfficerKn || data.receivingOfficer, CW - 20);
  y -= 2;
  h = drawFieldPair(ML + 10, midCol, y,
    'ಹುದ್ದೆ', 'Designation', data.receivingOfficerDesignationKn || data.receivingOfficerDesignation, CW * 0.46,
    'ಕೆ.ಜಿ.ಐ.ಡಿ', 'KGID / Police ID', data.receivingOfficerKgid, CW * 0.46);
  y -= 4;
  hLine(); y -= 16;

  // ─── Supporting Documents ──────────────────────────────────────────────
  dBold(ML, y, 'ಪೂರಕ ದಾಖಲೆಗಳು (Supporting Documents)', FS.s, navy);
  y -= 16;

  const files = data.files || data.attachedDocuments || [];
  if (files.length > 0) {
    for (let i = 0; i < files.length; i++) {
      need(LINE_H);
      const fn = typeof files[i] === 'string' ? path.basename(files[i]) : (files[i].name || `Document ${i+1}`);
      dText(ML + 10, y, `${i+1}. ${fn}`, FS.v, txt);
      y -= LINE_H;
    }
  } else {
    dText(ML + 10, y, 'ಯಾವುದೇ ದಾಖಲೆಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ (No supporting documents attached)', FS.v, lbl);
    y -= LINE_H;
  }
  y -= 4;
  hLine(); y -= 16;

  // ─── Status ────────────────────────────────────────────────────────────
  dBold(ML, y, 'ದೂರು ಸ್ಥಿತಿ (Complaint Status)', FS.s, navy);
  y -= 16;

  const isDraft = data.isPreview || data.status === 'draft' || data.status === 'pending' ||
    !data.caseRefNo || String(data.caseRefNo).includes('Will be generated');

  let statusStr, statusCol;
  if (isDraft) { statusStr = 'ನೋಂದಣಿಗಾಗಿ ಬಾಕಿ (Pending Registration)'; statusCol = amber; }
  else { statusStr = '\u2705 ನೋಂದಾಯಿಸಲಾಗಿದೆ (Registered)'; statusCol = greenTxt; }
  dBold(ML + 10, y, statusStr, FS.v, statusCol);
  y -= 18;
  if (!isDraft && registeredDateTime) {
    dText(ML + 10, y, 'ನೋಂದಾಯಿಸಿದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ (Registered Date & Time) : ' + registeredDateTime, FS.v, black);
    y -= 18;
  }
  hLine(); y -= 16;



  // ═══════════════════════════════════════════════════════════════════════
  // FOOTER ON ALL PAGES
  // ═══════════════════════════════════════════════════════════════════════
  const totalPages = pages.length;
  const ts = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).replace(',', '');

  for (let i = 0; i < totalPages; i++) {
    const pg = pages[i];

    if (data.isPreview || data.draft) {
      pg.drawText('DRAFT COPY', { x: 100, y: 280, size: 60, font: eBold, color: rgb(0.85, 0.85, 0.85), rotate: degrees(45), opacity: 0.15 });
    }


    pg.drawLine({ start: { x: ML, y: 35 }, end: { x: PW - MR, y: 35 }, thickness: 0.5, color: bdr });
    const fY = 22;
    drawMixedText(pg, 'ಅಧಿಕೃತ ಎಫ್.ಐ.ಆರ್ ದಾಖಲೆ (FIR - OFFICIAL RECORD)', { x: ML, y: fY, size: FS.xs, kannadaFont, latinFont: englishFont, color: lbl });
    const cTxt = 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್';
    const cW2 = getTextWidth(cTxt, FS.xs, kannadaFont, englishFont);
    drawMixedText(pg, cTxt, { x: CX - cW2/2, y: fY, size: FS.xs, kannadaFont, latinFont: englishFont, color: lbl });
    const rTxt2 = `Page ${i+1}/${totalPages} | ${ts}`;
    const rW2 = getTextWidth(rTxt2, FS.xs, kannadaFont, englishFont);
    drawMixedText(pg, rTxt2, { x: PW - MR - rW2, y: fY, size: FS.xs, kannadaFont, latinFont: englishFont, color: lbl });
  }
}

module.exports = { generateComplaintRegistrationPdf };
