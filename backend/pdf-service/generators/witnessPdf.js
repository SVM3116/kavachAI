/**
 * witnessPdf.js — Official Karnataka Police Witness Statement (ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ) PDF Generator
 * 
 * Generates the official Karnataka State Police Witness Statement Record under
 * Section 180 of the Bharatiya Nagarik Suraksha Sanhita, 2023 (former Section 161 CrPC).
 * 
 * Statutory Compliance:
 *  - Section 180(2) BNSS: No signature of the witness shall be obtained.
 *  - Closing Formula: "ಓ.ಹೇ.ಕೇ.ಸ.ಇ." (Odi Heliddu Keli Sari Ide) on bottom right.
 *  - Investigating Officer (IO) attestation: "ನನ್ನ ಮುಂದೆ:" on bottom left.
 *  - Cryptographic SHA-256 digests for attached evidence documents.
 *  - Pure vector typography with Nudi Unicode Kannada shaping engine.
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

// ─── Helper for Safe Value Extraction ──────────────────────────────────────────
function val(v, fallback = '—') {
  if (v === null || v === undefined) return fallback;
  const s = String(v).trim();
  return s.length > 0 ? s : fallback;
}

const CATEGORY_NAMES_KN = {
  general_witness: 'ಸಾಮಾನ್ಯ ಸಾಕ್ಷಿ (General Witness)',
  eye_witness: 'ಪ್ರತ್ಯಕ್ಷದರ್ಶಿ ಸಾಕ್ಷಿ (Eye Witness)',
  injured_witness: 'ಗಾಯಾಳು ಸಾಕ್ಷಿ (Injured Witness)',
  panchanama_witness: 'ಮಹಜರ್ / ಪಂಚ ಸಾಕ್ಷಿ (Panchanama Witness)',
  official_witness: 'ಅಧಿಕೃತ / ಪೊಲೀಸ್ ಸಾಕ್ಷಿ (Official Witness)',
  expert_witness: 'ತಜ್ಞ ಸಾಕ್ಷಿ (Expert Witness)'
};

// ─── CleanWitnessPdfBuilder Engine ─────────────────────────────────────────────
class CleanWitnessPdfBuilder {
  constructor(pdfDoc, kannadaFont, englishFont, englishBoldFont) {
    this.pdfDoc = pdfDoc;
    this.kannadaFont = kannadaFont;
    this.englishFont = englishFont;
    this.englishBoldFont = englishBoldFont;

    this.PW = 595;
    this.PH = 842; // A4 Standard
    this.ML = 45;
    this.MR = 45;
    this.CW = this.PW - this.ML - this.MR; // 505 pt content width
    this.CX = this.PW / 2;

    this.black = rgb(0, 0, 0);
    this.darkGray = rgb(0.2, 0.2, 0.2);
    this.subtleGray = rgb(0.4, 0.4, 0.4);

    this.FONT_SIZE = 13;
    this.LINE_H = 19;
    this.HEADING_SIZE = 14;
    this.MAIN_TITLE_SIZE = 15.5;

    this.pages = [];
    this.currentPage = null;
    this.y = 0;
  }

  addNewPage() {
    this.currentPage = this.pdfDoc.addPage([this.PW, this.PH]);
    this.pages.push(this.currentPage);
    this.y = this.PH - 48;
    return this.currentPage;
  }

  drawBold(text, x, yPos, size, color) {
    if (!text) return;
    const runs = splitTextIntoRuns(String(text));
    let cx = x;
    const c = color || this.black;
    const s = size || this.FONT_SIZE;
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

  drawJustified(lineText, isLast, x, yPos, maxWidth, size, color) {
    const s = size || this.FONT_SIZE;
    drawJustifiedMixedText(this.currentPage, lineText, isLast, x, yPos, maxWidth, s, this.kannadaFont, this.englishFont, color || this.black);
  }

  drawCenteredBold(text, centerX, yPos, size, color) {
    const s = size || this.HEADING_SIZE;
    const w = getTextWidth(String(text), s, this.kannadaFont, this.englishBoldFont);
    this.drawBold(text, centerX - w / 2, yPos, s, color);
  }

  drawSectionLine() {
    this.y -= 6;
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 0.75,
      color: this.black
    });
    this.y -= 12;
  }

  drawDocketRow2Col(label1, val1, label2, val2) {
    const colGap = 16;
    const colW = (this.CW - colGap) / 2;
    const c1x = this.ML;
    const c2x = this.ML + colW + colGap;

    const l1w = getTextWidth(label1, this.FONT_SIZE, this.kannadaFont, this.englishBoldFont);
    const avail1 = Math.max(colW - l1w - 4, 40);
    const lines1 = wrapTextByWidth(val(val1), avail1, this.FONT_SIZE, this.kannadaFont, this.englishFont);

    let lines2 = [];
    let l2w = 0;
    if (label2) {
      l2w = getTextWidth(label2, this.FONT_SIZE, this.kannadaFont, this.englishBoldFont);
      const avail2 = Math.max(colW - l2w - 4, 40);
      lines2 = wrapTextByWidth(val(val2), avail2, this.FONT_SIZE, this.kannadaFont, this.englishFont);
    }

    const maxLines = Math.max(lines1.length, lines2.length, 1);
    const neededH = maxLines * this.LINE_H;
    if (this.y - neededH < 50) this.addNewPage();

    // Draw Column 1
    this.drawBold(label1, c1x, this.y);
    if (lines1.length > 0) {
      this.drawText(lines1[0], c1x + l1w + 2, this.y);
      for (let i = 1; i < lines1.length; i++) {
        this.drawText(lines1[i], c1x + l1w + 2, this.y - i * this.LINE_H);
      }
    }

    // Draw Column 2
    if (label2) {
      this.drawBold(label2, c2x, this.y);
      if (lines2.length > 0) {
        this.drawText(lines2[0], c2x + l2w + 2, this.y);
        for (let i = 1; i < lines2.length; i++) {
          this.drawText(lines2[i], c2x + l2w + 2, this.y - i * this.LINE_H);
        }
      }
    }

    this.y -= (maxLines * this.LINE_H + 2);
  }

  drawDocketRowFull(label, value) {
    const lw = getTextWidth(label, this.FONT_SIZE, this.kannadaFont, this.englishBoldFont);
    const avail = Math.max(this.CW - lw - 6, 100);
    const valStr = val(value);
    const lines = wrapTextByWidth(valStr, avail, this.FONT_SIZE, this.kannadaFont, this.englishFont);
    const totalLines = Math.max(lines.length, 1);
    const neededH = totalLines * this.LINE_H;
    if (this.y - neededH < 50) this.addNewPage();

    this.drawBold(label, this.ML, this.y);
    if (lines.length > 0) {
      this.drawText(lines[0], this.ML + lw + 4, this.y);
      for (let i = 1; i < lines.length; i++) {
        this.y -= this.LINE_H;
        if (this.y < 50) this.addNewPage();
        this.drawText(lines[i], this.ML + lw + 4, this.y);
      }
    }
    this.y -= this.LINE_H;
  }

  drawWrappedParagraph(text, indent = 0) {
    if (!text) return;
    const rawParagraphs = String(text).replace(/\r\n/g, '\n').split('\n');

    for (const rawLine of rawParagraphs) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        this.y -= 5;
        continue;
      }

      // Check if line is a bullet point
      const isBullet = trimmed.startsWith('•') || trimmed.startsWith('*') || (trimmed.startsWith('-') && !trimmed.startsWith('---'));
      if (isBullet) {
        const content = trimmed.replace(/^[•\*\-]\s*/, '').trim();
        if (this.y < 55) this.addNewPage();

        this.currentPage.drawCircle({
          x: this.ML + indent + 8,
          y: this.y + 4,
          size: 2.2,
          color: this.black
        });
        const textX = this.ML + indent + 18;
        const bulletAvail = this.CW - indent - 18;
        const lines = wrapTextByWidth(content, bulletAvail, this.FONT_SIZE, this.kannadaFont, this.englishFont);
        for (let i = 0; i < lines.length; i++) {
          if (i > 0) {
            this.y -= this.LINE_H;
            if (this.y < 55) this.addNewPage();
          }
          const isLast = (i === lines.length - 1);
          this.drawJustified(lines[i], isLast, textX, this.y, bulletAvail, this.FONT_SIZE);
        }
        this.y -= this.LINE_H + 2;
        continue;
      }

      // Regular prose line with full justification
      const avail = this.CW - indent;
      const lines = wrapTextByWidth(trimmed, avail, this.FONT_SIZE, this.kannadaFont, this.englishFont);
      for (let i = 0; i < lines.length; i++) {
        if (this.y < 55) {
          this.addNewPage();
        }
        const isLast = (i === lines.length - 1);
        this.drawJustified(lines[i], isLast, this.ML + indent, this.y, avail, this.FONT_SIZE);
        this.y -= this.LINE_H;
      }
      this.y -= 4;
    }
    this.y -= 3;
  }

  drawWitnessDemographics(w) {
    if (this.y < 140) this.addNewPage();

    this.drawBold('ಸಾಕ್ಷಿದಾರರ ವಿವರಗಳು (WITNESS DEMOGRAPHICS):', this.ML, this.y);
    this.y -= this.LINE_H;

    const wName = val(w.witness_name);
    const relType = val(w.witness_relation_type, 'ತಂದೆ');
    const relName = val(w.witness_relative_name);
    const relCombined = relName !== '—' ? `${relType}: ${relName}` : '—';
    this.drawDocketRow2Col('ಹೆಸರು: ', wName, 'ಸಂಬಂಧ: ', relCombined);

    const age = w.witness_age ? `${w.witness_age} ವರ್ಷ` : '—';
    const mob = val(w.witness_mobile);
    this.drawDocketRow2Col('ವಯಸ್ಸು: ', age, 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: ', mob);

    const caste = val(w.witness_caste);
    const occ = val(w.witness_occupation);
    this.drawDocketRow2Col('ಜಾತಿ: ', caste, 'ವೃತ್ತಿ: ', occ);

    const addr = val(w.witness_address);
    this.drawDocketRowFull('ವಿಳಾಸ: ', addr);
  }

  drawEvidenceTable(docs) {
    if (!docs || docs.length === 0) return;

    if (this.y < 120) this.addNewPage();

    this.drawBold('ಲಗತ್ತಿಸಲಾದ ದಾಖಲೆಗಳು & ಸಾಕ್ಷ್ಯಾಧಾರಗಳು (ATTACHED DOCUMENTS & SHA-256):', this.ML, this.y, 11.5);
    this.y -= (this.LINE_H + 2);

    const headers = ['ಕ್ರ.ಸಂ.', 'ದಾಖಲೆಯ ಹೆಸರು / ವರ್ಗ', 'ಗಾತ್ರ', 'SHA-256 ಹ್ಯಾಶ್ (ಫೋರೆನ್ಸಿಕ್ ಚೆಕ್‌ಸಮ್)'];
    const colWidths = [45, 175, 65, 220];
    const rows = [];

    docs.forEach((doc, idx) => {
      const name = doc.label || doc.name || `ದಾಖಲೆ ${idx + 1}`;
      const cat = doc.category || 'identity_proof';
      const nameCat = `${name}\n(${cat})`;
      const sizeStr = doc.size_bytes ? `${Math.round(doc.size_bytes / 1024)} KB` : (doc.size || '—');
      const hash = doc.hash_sha256 || doc.sha256_hash || doc.sha256 || '—';
      rows.push([String(idx + 1), nameCat, sizeStr, hash]);
    });

    const totalW = colWidths.reduce((a, b) => a + b, 0);
    const headerH = 22;

    this.currentPage.drawRectangle({
      x: this.ML,
      y: this.y - headerH,
      width: totalW,
      height: headerH,
      borderWidth: 0.75,
      borderColor: this.black,
      color: rgb(0.95, 0.95, 0.95)
    });

    let hx = this.ML;
    for (let c = 0; c < headers.length; c++) {
      this.drawBold(headers[c], hx + 4, this.y - 15, 10.5, this.black);
      hx += colWidths[c];
      if (c < headers.length - 1) {
        this.currentPage.drawLine({
          start: { x: hx, y: this.y },
          end: { x: hx, y: this.y - headerH },
          thickness: 0.75,
          color: this.black
        });
      }
    }
    this.y -= headerH;

    for (const row of rows) {
      let maxLines = 1;
      const cellLines = [];
      for (let c = 0; c < row.length; c++) {
        const lines = wrapTextByWidth(String(row[c] || '—'), colWidths[c] - 8, 10, this.kannadaFont, this.englishFont);
        cellLines.push(lines);
        if (lines.length > maxLines) maxLines = lines.length;
      }

      const rowH = Math.max(20, maxLines * 14 + 6);
      if (this.y - rowH < 65) {
        this.addNewPage();
      }

      this.currentPage.drawRectangle({
        x: this.ML,
        y: this.y - rowH,
        width: totalW,
        height: rowH,
        borderWidth: 0.75,
        borderColor: this.black
      });

      let rx = this.ML;
      for (let c = 0; c < row.length; c++) {
        let ty = this.y - 13;
        for (const line of cellLines[c]) {
          this.drawText(line, rx + 4, ty, 9.5);
          ty -= 13;
        }
        rx += colWidths[c];
        if (c < row.length - 1) {
          this.currentPage.drawLine({
            start: { x: rx, y: this.y },
            end: { x: rx, y: this.y - rowH },
            thickness: 0.75,
            color: this.black
          });
        }
      }
      this.y -= rowH;
    }
    this.y -= 12;
  }

  drawAttestationAndClosing(ioName, ioDesignation, ioStation) {
    // If remaining vertical space is less than 150pt, advance to clean new page
    if (this.y < 150) {
      this.addNewPage();
    }

    this.y -= 12;

    // 1. Bottom Right: "ಓ.ಹೇ.ಕೇ.ಸ.ಇ."
    const formulaText = 'ಓ.ಹೇ.ಕೇ.ಸ.ಇ.';
    const formulaSub = '(ಓದಿ ಹೇಳಿದ್ದನ್ನು ಕೇಳಿ ಸರಿಯಾಗಿದೆ ಎಂದು ಒಪ್ಪಿರುತ್ತೇನೆ)';
    const fw = getTextWidth(formulaText, 13.5, this.kannadaFont, this.englishBoldFont);
    const fx = this.PW - this.MR - fw;
    this.drawBold(formulaText, fx, this.y, 13.5);

    const fsubW = getTextWidth(formulaSub, 9.5, this.kannadaFont, this.englishFont);
    const fsubX = this.PW - this.MR - fsubW;
    this.drawText(formulaSub, fsubX, this.y - 14, 9.5, this.subtleGray);

    // 2. Bottom Left: "ನನ್ನ ಮುಂದೆ:" with IO details
    this.drawBold('ನನ್ನ ಮುಂದೆ:', this.ML, this.y, 13.5);
    this.y -= 28;

    // IO Signature placeholder line
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y + 12 },
      end: { x: this.ML + 180, y: this.y + 12 },
      thickness: 0.75,
      color: this.black
    });

    const ioCombined = `${val(ioName, 'ತನಿಖಾಧಿಕಾರಿ')}`;
    const desigCombined = `${val(ioDesignation, 'ತನಿಖಾಧಿಕಾರಿಗಳು')}, ${val(ioStation, 'ಪೊಲೀಸ್ ಠಾಣೆ')}`;

    this.drawBold(ioCombined, this.ML, this.y, 12);
    this.y -= 15;
    this.drawText(desigCombined, this.ML, this.y, 10.5, this.darkGray);
    this.y -= 25;

    // 3. Statutory Banner Across Bottom: Section 180(2) BNSS No Signature Law
    const bannerH = 26;
    this.currentPage.drawRectangle({
      x: this.ML,
      y: this.y - bannerH,
      width: this.CW,
      height: bannerH,
      borderWidth: 0.75,
      borderColor: rgb(0.6, 0.6, 0.6),
      color: rgb(0.97, 0.97, 0.97)
    });

    const statutoryKn = '* ಕಲಂ 180(2) ಬಿ.ಎನ್.ಎಸ್.ಎಸ್. ಪ್ರಕಾರ ಸಾಕ್ಷಿದಾರರ ಸಹಿಯನ್ನು ಪಡೆಯಲಾಗುವುದಿಲ್ಲ.';
    const statutoryEn = '(As per Sec 180(2) BNSS / Sec 161(2) CrPC, no signature of the witness is obtained)';
    this.drawCenteredBold(statutoryKn, this.CX, this.y - 11, 10.5, this.black);
    this.drawCenteredBold(statutoryEn, this.CX, this.y - 21, 8.5, this.subtleGray);

    this.y -= (bannerH + 10);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN WITNESS STATEMENT GENERATOR
// ═══════════════════════════════════════════════════════════════════════════════
async function generateWitnessPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const builder = new CleanWitnessPdfBuilder(pdfDoc, kannadaFont, englishFont, englishBoldFont);
  builder.addNewPage();

  const ioName = data.io_name || data.ioName || '';
  const ioDesignation = data.io_designation || data.ioDesignation || '';
  const ioStation = data.io_station || data.police_station_name || data.police_station || '';

  // 1. Double Border Header Box
  const boxH = 44;
  builder.currentPage.drawRectangle({
    x: builder.ML,
    y: builder.y - boxH,
    width: builder.CW,
    height: boxH,
    borderWidth: 1.5,
    borderColor: builder.black
  });
  builder.drawCenteredBold('ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KARNATAKA STATE POLICE)', builder.CX, builder.y - 17, 13);
  builder.drawCenteredBold('ಸಾಕ್ಷಿದಾರರ ಅಧಿಕೃತ ಹೇಳಿಕೆ ದಾಖಲೆ (OFFICIAL WITNESS STATEMENT RECORD)', builder.CX, builder.y - 33, 10.5);
  builder.y -= (boxH + 20);

  // 2. Main Title and Category Subtitle
  const categoryKey = data.statement_category || 'general_witness';
  const categoryLabel = CATEGORY_NAMES_KN[categoryKey] || 'ಸಾಮಾನ್ಯ ಸಾಕ್ಷಿ (General Witness)';

  builder.drawCenteredBold('ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ - ಕಲಂ 180 ಬಿ.ಎನ್.ಎಸ್.ಎಸ್.', builder.CX, builder.y, builder.MAIN_TITLE_SIZE);
  builder.y -= 17;
  builder.drawCenteredBold('(Under Section 180 Bharatiya Nagarik Suraksha Sanhita, 2023 / former Sec 161 CrPC)', builder.CX, builder.y, 10, builder.darkGray);
  builder.y -= 14;
  builder.drawCenteredBold(`ವರ್ಗ / ವರ್ಗೀಕರಣ: ${categoryLabel}`, builder.CX, builder.y, 11, builder.black);
  builder.y -= 10;
  builder.drawSectionLine();

  // 3. Case Docket Information
  const station = val(data.police_station_name || data.police_station);
  const district = val(data.district);
  builder.drawDocketRow2Col('ಪೊಲೀಸ್ ಠಾಣೆ: ', station, 'ಜಿಲ್ಲೆ / ಘಟಕ: ', district);

  const crNo = data.crime_number ? `${data.crime_number} / ${data.crime_year || new Date().getFullYear()}` : '—';
  const stDate = val(data.statement_date || data.inspection_date);
  builder.drawDocketRow2Col('ಅಪರಾಧ ಸಂಖ್ಯೆ: ', crNo, 'ದಾಖಲಿಸಿದ ದಿನಾಂಕ: ', stDate);

  const secs = val(data.sections_of_law);
  builder.drawDocketRowFull('ಕಲಂಗಳು: ', secs);

  const refNo = val(data.witness_ref_no || data.case_ref_no);
  builder.drawDocketRowFull('ಹೇಳಿಕೆ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ: ', refNo);

  if (ioName || ioDesignation) {
    builder.drawDocketRowFull('ತನಿಖಾಧಿಕಾರಿಗಳು: ', `${ioName || '—'}, ${ioDesignation || '—'} (${ioStation || station})`);
  }
  builder.drawSectionLine();

  // 4. Witness Demographics Block
  builder.drawWitnessDemographics(data);
  builder.drawSectionLine();

  // 5. Statement Body / Narrative
  builder.drawBold('ಸಾಕ್ಷಿದಾರರ ನಿವೇದನೆ / ಹೇಳಿಕೆಯ ಸಾರಾಂಶ (STATEMENT NARRATIVE):', builder.ML, builder.y);
  builder.y -= (builder.LINE_H + 2);

  // Strip markdown formatting if present
  const cleanMd = (txt) => String(txt || '').replace(/\*\*/g, '').replace(/\*/g, '').trim();

  const p1 = cleanMd(data.statement_body_1 || data.preamble_text);
  const p2 = cleanMd(data.statement_body_2);
  const p3 = cleanMd(data.statement_body_3);

  if (p1) {
    builder.drawWrappedParagraph(p1);
    builder.y -= 8;
  }

  if (p2) {
    builder.drawWrappedParagraph(p2);
    builder.y -= 8;
  }

  if (p3) {
    builder.drawWrappedParagraph(p3);
    builder.y -= 8;
  }

  // Fallback if structured bodies are empty but full_statement_text or transcript is present
  if (!p1 && !p2 && !p3) {
    const full = cleanMd(data.full_statement_text || data.raw_transcript_text);
    if (full) {
      builder.drawWrappedParagraph(full);
      builder.y -= 8;
    }
  }

  // 6. Supporting Evidences & SHA-256 Hashes
  const docs = Array.isArray(data.supporting_documents) ? data.supporting_documents : (Array.isArray(data.files) ? data.files : []);
  if (docs.length > 0) {
    builder.drawSectionLine();
    builder.drawEvidenceTable(docs);
  }

  // 7. Statutory Closing Attestation Block
  builder.drawSectionLine();
  builder.drawAttestationAndClosing(ioName, ioDesignation, ioStation);
}

module.exports = {
  generateWitnessPdf,
  CleanWitnessPdfBuilder
};
