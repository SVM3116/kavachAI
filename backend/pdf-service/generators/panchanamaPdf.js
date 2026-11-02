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

// ─── Helper for Safe Value Extraction (NO HARDCODED FALLBACKS) ─────────────────
function val(v, fallback = '—') {
  if (v === null || v === undefined) return fallback;
  const s = String(v).trim();
  return s.length > 0 ? s : fallback;
}

// ─── CleanPanchanamaBuilder Engine (Font 14 Vector Layout) ───────────────────
class CleanPanchanamaBuilder {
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

    this.FONT_SIZE = 13.5;
    this.LINE_H = 19.5;
    this.HEADING_SIZE = 14;
    this.MAIN_TITLE_SIZE = 16;
    this.MB = 45; // Bottom margin safe limit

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

  ensureSpace(needed) {
    if (this.y - needed < this.MB) {
      this.addNewPage();
    }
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
    this.y -= 7;
    this.currentPage.drawLine({
      start: { x: this.ML, y: this.y },
      end: { x: this.PW - this.MR, y: this.y },
      thickness: 0.75,
      color: this.black
    });
    this.y -= 13;
  }

  drawDocketGridRow(col1Label, col1Val, col2Label, col2Val) {
    const colGap = 16;
    const colW = (this.CW - colGap) / 2;
    const c1x = this.ML;
    const c2x = this.ML + colW + colGap;

    const fs = 11;
    const lineH = 16;

    // Dynamically measure labels with safety padding
    const l1W = getTextWidth(String(col1Label || ''), fs, this.kannadaFont, this.englishBoldFont) + 4;
    const l2W = col2Label ? (getTextWidth(String(col2Label || ''), fs, this.kannadaFont, this.englishBoldFont) + 4) : 0;

    const val1W = Math.max(colW - l1W, 50);
    const val2W = col2Label ? Math.max(colW - l2W, 50) : 0;

    const v1Text = (col1Val !== undefined && col1Val !== null && String(col1Val).trim()) ? String(col1Val).trim() : '—';
    const v2Text = (col2Val !== undefined && col2Val !== null && String(col2Val).trim()) ? String(col2Val).trim() : '—';

    // Wrap both values strictly within their respective column bounding boxes
    const v1Lines = wrapTextByWidth(v1Text, val1W, fs, this.kannadaFont, this.englishFont);
    const v2Lines = col2Label ? wrapTextByWidth(v2Text, val2W, fs, this.kannadaFont, this.englishFont) : [];

    const maxLines = Math.max(v1Lines.length, v2Lines.length, 1);
    const rowHeight = maxLines * lineH;

    this.ensureSpace(rowHeight + 4);

    // Draw Column 1: Label and all wrapped lines starting at c1x + l1W
    this.drawBold(col1Label, c1x, this.y, fs, this.black);
    for (let i = 0; i < v1Lines.length; i++) {
      this.drawText(v1Lines[i], c1x + l1W, this.y - (i * lineH), fs, this.black);
    }

    // Draw Column 2: Label and all wrapped lines starting at c2x + l2W
    if (col2Label) {
      this.drawBold(col2Label, c2x, this.y, fs, this.black);
      for (let j = 0; j < v2Lines.length; j++) {
        this.drawText(v2Lines[j], c2x + l2W, this.y - (j * lineH), fs, this.black);
      }
    }

    this.y -= (rowHeight + 4);
  }

  drawDocketRow2Col(label1, val1, label2, val2) {
    return this.drawDocketGridRow(label1, val1, label2, val2);
  }

  drawDocketRowFull(label, value) {
    const fs = 11;
    const lineH = 16;
    const lW = getTextWidth(String(label || ''), fs, this.kannadaFont, this.englishBoldFont) + 4;
    const valW = Math.max(this.CW - lW, 60);
    const vText = (value !== undefined && value !== null && String(value).trim()) ? String(value).trim() : '—';
    const vLines = wrapTextByWidth(vText, valW, fs, this.kannadaFont, this.englishFont);
    const rowHeight = Math.max(vLines.length, 1) * lineH;

    this.ensureSpace(rowHeight + 4);

    this.drawBold(label, this.ML, this.y, fs, this.black);
    for (let i = 0; i < vLines.length; i++) {
      this.drawText(vLines[i], this.ML + lW, this.y - (i * lineH), fs, this.black);
    }

    this.y -= (rowHeight + 4);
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

      // Check if line is a bullet point (starts with '•', '*', or '-')
      const isBullet = trimmed.startsWith('•') || trimmed.startsWith('*') || (trimmed.startsWith('-') && !trimmed.startsWith('---'));
      if (isBullet) {
        let content = trimmed.replace(/^[•\*\-]\s*/, '').trim();
        const colonIdx = content.indexOf(':');
        if (colonIdx !== -1 && colonIdx < 50) {
          const boldLabel = content.substring(0, colonIdx + 1);
          const restText = content.substring(colonIdx + 1).trim();

          if (this.y < 55) this.addNewPage();

          // Draw vector filled circle bullet for crisp rendering
          this.currentPage.drawCircle({
            x: this.ML + indent + 8,
            y: this.y + 4,
            size: 2.2,
            color: this.black
          });

          // Draw bold label next to bullet
          const labelX = this.ML + indent + 18;
          this.drawBold(boldLabel, labelX, this.y);
          const lw = getTextWidth(boldLabel, this.FONT_SIZE, this.kannadaFont, this.englishBoldFont);
          const avail = this.CW - indent - 18 - lw - 4;
          const restLines = wrapTextByWidth(restText, avail, this.FONT_SIZE, this.kannadaFont, this.englishFont);
          if (restLines.length > 0) {
            this.drawText(restLines[0], labelX + lw + 4, this.y);
            for (let i = 1; i < restLines.length; i++) {
              this.y -= this.LINE_H;
              if (this.y < 55) this.addNewPage();
              this.drawText(restLines[i], labelX + lw + 4, this.y);
            }
          }
          this.y -= this.LINE_H + 2;
          continue;
        } else {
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
      }

      // Regular prose line (Justified: evenly distributed between margins)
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

  drawPanchBlock(p1, p2) {
    this.ensureSpace(this.LINE_H * 3);
    this.drawBold('ಪಂಚಾಯತಿದಾರರು (INDEPENDENT PANCH WITNESSES):', this.ML, this.y);
    this.y -= this.LINE_H;

    const formatPanch = (p, num) => {
      const pName = val(p.name || p.full_name, '____________________');
      const pFather = val(p.father_name || p.fatherName, '—');
      const pAge = p.age ? `${p.age} ವರ್ಷ` : '—';
      const pCaste = val(p.caste, '—');
      const pOcc = val(p.occupation, '—');
      const pAddr = val(p.address, '—');
      const pMob = val(p.mobile || p.mobile_number, '—');
      return `${num}) ${pName}, ತಂದೆ: ${pFather}, ವಯಸ್ಸು: ${pAge}, ಜಾತಿ: ${pCaste}, ಉದ್ಯೋಗ: ${pOcc}, ಸಾ॥ ${pAddr}. (ಮೊ: ${pMob})`;
    };

    const p1Desc = formatPanch(p1 || {}, '೧');
    const p1Lines = wrapTextByWidth(p1Desc, this.CW, this.FONT_SIZE, this.kannadaFont, this.englishFont);
    for (let i = 0; i < p1Lines.length; i++) {
      this.ensureSpace(this.LINE_H);
      const isLast = (i === p1Lines.length - 1);
      this.drawJustified(p1Lines[i], isLast, this.ML, this.y, this.CW, this.FONT_SIZE);
      this.y -= this.LINE_H;
    }

    const p2Desc = formatPanch(p2 || {}, '೨');
    const p2Lines = wrapTextByWidth(p2Desc, this.CW, this.FONT_SIZE, this.kannadaFont, this.englishFont);
    for (let i = 0; i < p2Lines.length; i++) {
      this.ensureSpace(this.LINE_H);
      const isLast = (i === p2Lines.length - 1);
      this.drawJustified(p2Lines[i], isLast, this.ML, this.y, this.CW, this.FONT_SIZE);
      this.y -= this.LINE_H;
    }
    this.y -= 2;
  }

  drawTable(headers, colWidths, rows) {
    const tableLeft = this.ML;
    const totalW = colWidths.reduce((a, b) => a + b, 0);
    const headerH = 24;

    // Draw header row
    this.currentPage.drawRectangle({
      x: tableLeft,
      y: this.y - headerH,
      width: totalW,
      height: headerH,
      borderWidth: 0.75,
      borderColor: this.black,
      color: rgb(0.95, 0.95, 0.95)
    });

    let hx = tableLeft;
    for (let c = 0; c < headers.length; c++) {
      this.drawBold(headers[c], hx + 5, this.y - 17, 12, this.black);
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

    if (!rows || rows.length === 0) {
      // Empty row placeholder
      const rowH = 24;
      this.currentPage.drawRectangle({
        x: tableLeft,
        y: this.y - rowH,
        width: totalW,
        height: rowH,
        borderWidth: 0.75,
        borderColor: this.black
      });
      this.drawText('ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ (No Records)', tableLeft + 15, this.y - 16, this.FONT_SIZE - 1);
      this.y -= rowH + 10;
      return;
    }

    // Draw data rows with auto-wrapping
    for (const row of rows) {
      let maxLines = 1;
      const cellLines = [];
      for (let c = 0; c < row.length; c++) {
        const lines = wrapTextByWidth(String(row[c] || '—'), colWidths[c] - 10, this.FONT_SIZE - 0.5, this.kannadaFont, this.englishFont);
        cellLines.push(lines);
        if (lines.length > maxLines) maxLines = lines.length;
      }

      const rowH = Math.max(22, maxLines * 17 + 8);
      if (this.y - rowH < 60) {
        this.addNewPage();
      }

      this.currentPage.drawRectangle({
        x: tableLeft,
        y: this.y - rowH,
        width: totalW,
        height: rowH,
        borderWidth: 0.75,
        borderColor: this.black
      });

      let rx = tableLeft;
      for (let c = 0; c < row.length; c++) {
        let ty = this.y - 16;
        for (const line of cellLines[c]) {
          this.drawText(line, rx + 5, ty, this.FONT_SIZE - 0.5);
          ty -= 17;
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
    this.y -= 10;
  }

  drawSignatures(p1Name, p2Name, ioName, ioDesignation) {
    const col1X = this.ML;
    const col2X = this.ML + 310;
    const col2W = this.PW - this.MR - col2X; // Bounded width: 195 pt
    const col1W = col2X - col1X - 15;        // Bounded width: 295 pt

    const fsPanch = 12;
    const lineHPanch = 17;

    const fsIoName = 12;
    const lineHIo = 17;

    const fsDesig = 11;
    const lineHDesig = 16;

    // 1. Prepare Panch lines (left column)
    const p1Text = `೧) _______________________ (${val(p1Name, 'ಪಂಚ ೧')})`;
    const p2Text = `೨) _______________________ (${val(p2Name, 'ಪಂಚ ೨')})`;
    const p1Lines = wrapTextByWidth(p1Text, col1W, fsPanch, this.kannadaFont, this.englishFont);
    const p2Lines = wrapTextByWidth(p2Text, col1W, fsPanch, this.kannadaFont, this.englishFont);

    // 2. Prepare Station Officer details (right column)
    // First line: IO Name (strictly 12 pt)
    const cleanIoName = ioName ? `(${ioName.trim()})` : '';
    const ioNameLines = cleanIoName
      ? wrapTextByWidth(cleanIoName, col2W, fsIoName, this.kannadaFont, this.englishBoldFont)
      : [];

    // Next line: Designation (strictly 11 pt)
    const rawDesig = ioDesignation ? ioDesignation.trim() : (cleanIoName ? '' : 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು');
    const cleanDesig = rawDesig
      ? (rawDesig.startsWith('(') ? rawDesig : `(${rawDesig})`)
      : '';
    const desigLines = cleanDesig
      ? wrapTextByWidth(cleanDesig, col2W, fsDesig, this.kannadaFont, this.englishFont)
      : [];

    // Calculate total required vertical space upfront to prevent awkward page splits
    const leftContentH = (p1Lines.length * lineHPanch + 6) + (p2Lines.length * lineHPanch);
    const rightContentH = 16 + 5 + (ioNameLines.length * lineHIo) + (desigLines.length * lineHDesig);
    const totalBlockH = 10 + 28 + 22 + Math.max(leftContentH, rightContentH) + 20;

    if (this.y - totalBlockH < this.MB) {
      this.addNewPage();
    }

    this.y -= 10;
    this.drawCenteredBold('ಓದಿ ಹೇಳಿ ಒಪ್ಪಿಕೊಂಡಿರುತ್ತೇವೆ', this.CX, this.y);
    this.y -= 26;

    const startY = this.y;

    // ── Column Headers ──
    this.drawBold('ಪಂಚಾಯತಿದಾರರ ಸಹಿಗಳು:', col1X, startY, 12, this.black);
    this.drawBold('ನನ್ನ ಸಮಕ್ಷಮ:', col2X, startY, 12, this.black);

    // ── Left Column: Panch Witnesses ──
    let curY1 = startY - 22;
    for (let i = 0; i < p1Lines.length; i++) {
      this.drawText(p1Lines[i], col1X, curY1, fsPanch, this.black);
      curY1 -= lineHPanch;
    }
    curY1 -= 6; // clean separation between Panch 1 and Panch 2

    for (let j = 0; j < p2Lines.length; j++) {
      this.drawText(p2Lines[j], col1X, curY1, fsPanch, this.black);
      curY1 -= lineHPanch;
    }

    // ── Right Column: Station Officer Details ──
    let curY2 = startY - 22;
    this.drawBold('ತನಿಖಾಧಿಕಾರಿಗಳ ಸಹಿ', col2X, curY2, 11, this.black);
    curY2 -= (16 + 5);

    // FIRST LINE: IO NAME (size 12 pt)
    for (let k = 0; k < ioNameLines.length; k++) {
      this.drawBold(ioNameLines[k], col2X, curY2, fsIoName, this.black);
      curY2 -= lineHIo;
    }

    // NEXT LINE: DESIGNATION (size 11 pt)
    for (let m = 0; m < desigLines.length; m++) {
      this.drawText(desigLines[m], col2X, curY2, fsDesig, this.black);
      curY2 -= lineHDesig;
    }

    this.y = Math.min(curY1, curY2) - 15;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN GENERATOR DISPATCHER FOR ALL AUTHENTIC PANCHANAMA TYPES (100% DYNAMIC)
// ═══════════════════════════════════════════════════════════════════════════════
async function generatePanchanamaPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const rawType = String(data.panchanama_type || data.panchanamaType || 'spot').toLowerCase();
  let pType = 'spot';
  if (rawType.includes('vehicle') || rawType.includes('seizure')) pType = 'seizure';
  else if (rawType.includes('search') || rawType.includes('raid')) pType = 'search_raid';
  else if (rawType.includes('digital') || rawType.includes('mobile')) pType = 'digital';
  else if (rawType.includes('release') || rawType.includes('supurd')) pType = 'property_release';
  else if (rawType.includes('disclosure') || rawType.includes('voluntary')) pType = 'voluntary_disclosure';
  else if (rawType.includes('tip')) pType = 'tip';
  else pType = 'spot';

  const builder = new CleanPanchanamaBuilder(pdfDoc, kannadaFont, englishFont, englishBoldFont);
  builder.addNewPage();

  const p1 = data.panch_1 || data.panch1 || (Array.isArray(data.panchas) ? data.panchas[0] : {});
  const p2 = data.panch_2 || data.panch2 || (Array.isArray(data.panchas) ? data.panchas[1] : {});
  const p1Name = p1?.name || p1?.full_name || '';
  const p2Name = p2?.name || p2?.full_name || '';
  const ioName = data.io_name || data.ioName || '';
  const ioDesignation = data.io_designation || data.ioDesignation || data.io_details?.designation || '';

  // 1. Double Border Header
  const boxH = 44;
  builder.currentPage.drawRectangle({
    x: builder.ML,
    y: builder.y - boxH,
    width: builder.CW,
    height: boxH,
    borderWidth: 1.5,
    borderColor: builder.black
  });
  // Dynamic District Police Title
  const headerKn = (data.header_district_kn || (data.district_kn ? `${data.district_kn} ಜಿಲ್ಲಾ ಪೊಲೀಸ್` : '')).trim();
  const headerEn = (data.header_district_en || (data.district_en ? `${String(data.district_en).toUpperCase()} DISTRICT POLICE` : (data.district && !data.district.match(/[\u0C80-\u0CFF]/) ? `${String(data.district).toUpperCase()} DISTRICT POLICE` : ''))).trim();

  let headerTitle = 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KARNATAKA STATE POLICE)';
  if (headerKn && headerEn) {
    headerTitle = `${headerKn} (${headerEn})`;
  } else if (headerKn) {
    headerTitle = headerKn;
  }
  const headerFs = headerTitle.length > 55 ? 11.5 : 12.5;
  builder.drawCenteredBold(headerTitle, builder.CX, builder.y - 18, headerFs);
  builder.drawCenteredBold('ಪಂಚನಾಮಾ ವರದಿ (OFFICIAL PANCHANAMA RECORD)', builder.CX, builder.y - 34, 11);
  builder.y -= (boxH + 24);

  // Title Dispatcher based on Type
  const titles = {
    spot: 'ಸ್ಥಳ ಪಂಚನಾಮೆ (SPOT PANCHANAMA)',
    seizure: 'ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ (VEHICLE SEIZURE PANCHANAMA)',
    search_raid: 'ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ ಪಂಚನಾಮೆ (SEARCH & RECOVERY PANCHANAMA)',
    digital: 'ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ ಪಂಚನಾಮೆ (DIGITAL EVIDENCE SEIZURE)',
    property_release: 'ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ (PROPERTY RELEASE / SUPURDNAMA)',
    voluntary_disclosure: 'ಸ್ವಯಂಪ್ರೇರಿತ ಹೇಳಿಕೆ ಹಾಗೂ ಸ್ವತ್ತು ಅಮಾನತು ಪಂಚನಾಮೆ',
    tip: 'ಆರೋಪಿಯ ಗುರುತು ಪತ್ತೆ ಪರೇಡ್ ಮಹಜರ್ (TIP)'
  };
  const sections = {
    spot: '(Under Sec 176 BNSS / Sec 100 CrPC)',
    seizure: '(Under Sec 105 BNSS / Sec 102 CrPC)',
    search_raid: '(Under Sec 103, 105 & 185 BNSS)',
    digital: '(Under Sec 63 BSA & 105 BNSS)',
    property_release: '(Under Sec 497 / 503 BNSS)'
  };

  const mainTitle = titles[pType] || 'ಪಂಚನಾಮಾ ವರದಿ';
  builder.drawCenteredBold(mainTitle, builder.CX, builder.y, builder.MAIN_TITLE_SIZE);
  builder.y -= 18;
  if (sections[pType]) {
    builder.drawCenteredBold(sections[pType], builder.CX, builder.y, 10, builder.darkGray);
    builder.y -= 14;
  } else {
    builder.y -= 8;
  }
  builder.drawSectionLine();

  // 2. Case Docket Section (100% Dynamic)
  const station = val(data.police_station || data.policeStation || data.police_station_name);
  const crNo = data.crime_number ? `${data.crime_number} / ${data.crime_year || new Date().getFullYear()}` : '—';
  builder.drawDocketRow2Col('ಪೊಲೀಸ್ ಠಾಣೆ: ', station, 'ಅಪರಾಧ ಸಂಖ್ಯೆ: ', crNo);
  builder.drawDocketRowFull('ಕಲಂ (Sections of Law): ', val(data.sections_of_law || data.sectionsOfLaw));

  const sTime = val(data.start_time, '—');
  const eTime = val(data.end_time, '—');
  const timeRange = (data.start_time && data.end_time) 
    ? `${sTime} ರಿಂದ ${eTime} ವರೆಗೆ` 
    : (data.start_time ? `${sTime} ಗಂಟೆಗೆ` : (data.end_time ? `${eTime} ಗಂಟೆಯವರೆಗೆ` : '—'));
  builder.drawDocketRow2Col('ತಪಾಸಣೆ ದಿನಾಂಕ: ', val(data.inspection_date || data.inspectionDate), 'ಸಮಯಾವಧಿ: ', timeRange);

  if (pType === 'spot' && (data.complainant_info || data.complainant_name)) {
    builder.drawDocketRowFull('ಫಿರ್ಯಾದಿ / ಸ್ಥಳ ತೋರಿಸಿದವರು: ', val(data.complainant_info || data.complainant_name));
  } else if (pType === 'seizure') {
    const pf = data.pf_number || data.type_specific_data?.pf_number;
    const loc = data.seizure_location || data.type_specific_data?.seizure_location;
    builder.drawDocketRow2Col('ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ: ', val(pf), 'ವಶಕ್ಕೆ ಪಡೆದ ಸ್ಥಳ: ', val(loc));
  } else if (pType === 'search_raid') {
    const pf = data.pf_number || data.type_specific_data?.pf_number;
    const loc = data.search_location || data.type_specific_data?.search_location;
    builder.drawDocketRow2Col('ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ: ', val(pf), 'ಶೋಧನಾ ಸ್ಥಳ: ', val(loc));
  } else if (pType === 'digital') {
    const pf = data.pf_number || data.type_specific_data?.pf_number;
    const pos = data.possessor_name || data.type_specific_data?.possessor_name;
    builder.drawDocketRow2Col('ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ: ', val(pf), 'ಸ್ವಾಧೀನದಾರರು: ', val(pos));
  } else if (pType === 'property_release') {
    const court = data.court_name || data.type_specific_data?.court_name || data.release_details?.court_name;
    const cOrder = data.court_order_no || data.type_specific_data?.court_order_no || data.release_details?.court_order_no;
    builder.drawDocketRowFull('ಮಾನ್ಯ ನ್ಯಾಯಾಲಯ: ', val(court ? `${court} (${cOrder || ''})` : cOrder));
  }

  if (ioName || ioDesignation) {
    builder.drawDocketRowFull('ತನಿಖಾಧಿಕಾರಿಗಳು: ', `${ioName || '—'}, ${ioDesignation || '—'}`);
  }
  builder.drawSectionLine();

  // 3. Panch Witnesses Block (100% Dynamic)
  builder.drawPanchBlock(p1, p2);
  builder.drawSectionLine();

  const stripSectionHeader = (str) => {
    if (!str) return '';
    return String(str)
      .replace(/^\s*(\*\*)?([೧1]\s*[\.\:\-]\s*|)(ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ|STATUTORY INVOCATION)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')
      .replace(/^\s*(\*\*)?([೨2]\s*[\.\:\-]\s*|)(ಸ್ಥಳ ಪರಿಶೀಲನೆ|SCENE FORENSICS)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')
      .replace(/^\s*(\*\*)?([೩3]\s*[\.\:\-]\s*|)(ಮುಕ್ತಾಯ|CONCLUDING ATTESTATION)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')
      .trim();
  };

  // 4. Section 1: ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ (Scribe Invocation & Notice) - Pure Prose
  let b1 = stripSectionHeader(data.body_paragraph_1 || data.summary_narrative || data.incident_summary || '');
  if (!b1 && data.panchanama_text) {
    b1 = stripSectionHeader(data.panchanama_text);
  }

  if (b1) {
    builder.drawWrappedParagraph(String(b1).replace(/\*\*/g, '').replace(/\*/g, ''));
    builder.y -= 8;
  }

  // 5. Section 2: ಸ್ಥಳ ಪರಿಶೀಲನೆ, ಭೌತಿಕ ಲಕ್ಷಣಗಳು & ಚತುಸ್ಸೀಮೆಗಳು (Scene Forensics & Boundaries) - Pure Prose with Bold Bullets
  let b2 = stripSectionHeader(data.body_paragraph_2 || data.spot_observation || '');
  if (!b2) {
    // Synthesize fallback with bold bullets if legacy record
    const bullets = [];
    let bData = data.boundaries || data.boundaries_data;
    if (bData && typeof bData === 'object' && !Array.isArray(bData)) {
      if (bData.east) bullets.push(`• ಪೂರ್ವಕ್ಕೆ: ${bData.east}`);
      if (bData.west) bullets.push(`• ಪಶ್ಚಿಮಕ್ಕೆ: ${bData.west}`);
      if (bData.north) bullets.push(`• ಉತ್ತರಕ್ಕೆ: ${bData.north}`);
      if (bData.south) bullets.push(`• ದಕ್ಷಿಣಕ್ಕೆ: ${bData.south}`);
    } else if (Array.isArray(bData) && bData.length > 0) {
      bData.forEach(b => {
        bullets.push(`• ${b.direction || 'ದಿಕ್ಕು'}: ${b.landmark || b.description || '—'}`);
      });
    }

    const veh = data.vehicle_details || data.type_specific_data?.vehicle_details;
    if (veh) {
      if (veh.make_model) bullets.push(`• ವಾಹನದ ಮಾದರಿ ಹಾಗೂ ಕಂಪನಿ: ${veh.make_model}`);
      if (veh.registration_no) bullets.push(`• ನೋಂದಣಿ ಸಂಖ್ಯೆ: ${veh.registration_no}`);
      if (veh.engine_no) bullets.push(`• ಎಂಜಿನ್ ಸಂಖ್ಯೆ: ${veh.engine_no}`);
      if (veh.chassis_no) bullets.push(`• ಚಾಸಿಸ್ ಸಂಖ್ಯೆ: ${veh.chassis_no}`);
      if (veh.color_condition) bullets.push(`• ಬಣ್ಣ ಹಾಗೂ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ: ${veh.color_condition}`);
      if (veh.approx_value) bullets.push(`• ಅಂದಾಜು ಮೌಲ್ಯ: ${veh.approx_value}`);
    }

    const dig = data.digital_details || data.type_specific_data?.digital_details;
    if (dig) {
      if (dig.device_make_model) bullets.push(`• ಡಿಜಿಟಲ್ ಉಪಕರಣ: ${dig.device_make_model}`);
      if (dig.imei_numbers) bullets.push(`• IMEI ಸಂಖ್ಯೆಗಳು: ${dig.imei_numbers}`);
      if (dig.sim_details) bullets.push(`• ಸಿಮ್ ಕಾರ್ಡ್ ವಿವರ: ${dig.sim_details}`);
      if (dig.screen_condition) bullets.push(`• ಸ್ಕ್ರೀನ್ ಸ್ಥಿತಿ: ${dig.screen_condition}`);
      if (dig.hash_value) bullets.push(`• SHA-256 ಹ್ಯಾಶ್: ${dig.hash_value}`);
    }

    const articles = (Array.isArray(data.seized_articles) && data.seized_articles.length > 0)
      ? data.seized_articles
      : (Array.isArray(data.seizure_items) ? data.seizure_items : []);
    if (articles.length > 0) {
      articles.forEach((it, idx) => {
        bullets.push(`• ಮುದ್ದೇಮಾಲು ${idx + 1}: ${it.item_name || 'ವಸ್ತು'} - ${it.description || it.specifications || ''} (ಅಂದಾಜು ಮೌಲ್ಯ: ${it.approx_value || it.estimated_value || '—'})`);
      });
    }

    if (bullets.length > 0) {
      b2 = bullets.join('\n');
    }
  }

  if (b2) {
    builder.drawWrappedParagraph(String(b2).replace(/\*\*/g, '').replace(/\*/g, ''));
    builder.y -= 8;
  }

  // 6. Section 3: ಮುಕ್ತಾಯ ಹಾಗೂ ಓದಿ ಹೇಳಿದ ಹೇಳಿಕೆ (Concluding Attestation) - Pure Prose
  let conc = stripSectionHeader(data.concluding_paragraph || data.concluding_statement || '');
  if (!conc && (b1 || b2)) {
    conc = `ಈ ಮೇಲ್ಕಂಡ ಪಂಚನಾಮೆಯನ್ನು ದಿನಾಂಕ ${val(data.panchanama_date || data.incident_date, 'ದಿನಾಂಕದಂದು')} ಅಪರಾಧ ಸ್ಥಳದಲ್ಲೇ ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿಸಿ, ಪ್ರಿಂಟರ್ ಮೂಲಕ ಮುದ್ರಿಸಿ, ಹಾಜರಿದ್ದ ಪಂಚರಾದ ನಮಗೆ ಕನ್ನಡ ಭಾಷೆಯಲ್ಲಿ ಓದಿ ಹೇಳಿ ತಿಳಿಸಲಾಯಿತು. ಇದರಲ್ಲಿ ದಾಖಲಿಸಿದ ಎಲ್ಲಾ ವಿವರಗಳು ನಾವು ಕಣ್ಣಾರೆ ಕಂಡ ಸತ್ಯ ಸಂಗತಿಗಳಾಗಿದ್ದು, ಇದರಲ್ಲಿ ಯಾವುದೇ ಅಸತ್ಯ ಅಥವಾ ಉತ್ಪ್ರೇಕ್ಷೆ ಇರುವುದಿಲ್ಲವೆಂದು ಒಪ್ಪಿ ನಮ್ಮ ಸ್ವಂತ ಸಹಿಗಳನ್ನು ಹಾಕಿರುತ್ತೇವೆ.`;
  }

  if (conc) {
    builder.drawWrappedParagraph(String(conc).replace(/\*\*/g, '').replace(/\*/g, ''));
    builder.y -= 12;
  }

  // 7. Signatures Block on Final Page (100% Dynamic)
  builder.drawSignatures(p1Name, p2Name, ioName, ioDesignation);
}

module.exports = {
  generatePanchanamaPdf,
  CleanPanchanamaBuilder
};
