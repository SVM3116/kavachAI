const { rgb } = require('pdf-lib');
const hindiEngine = require('../../pdf/hindiPdfEngine');
const {
  drawMixedText: drawMixedTextKn,
  drawShapedText,
  getTextWidth: getTextWidthKn,
  wrapTextByWidth: wrapTextByWidthKn,
  splitTextIntoRuns,
  getShapedKannadaWidth
} = require('../../pdf/kannadaPdfEngine');

// Kannada-engine bold draw (Kannada shaping + Helvetica-Bold for Latin)
function drawBoldMixedTextKn(page, text, x, y, kannadaFont, englishBoldFont, size, color) {
  if (text === null || text === undefined) return;
  text = String(text);
  const runs = splitTextIntoRuns(text);
  let currentX = x;
  const renderColor = color || rgb(20/255, 20/255, 20/255);
  for (const run of runs) {
    if (run.isKannada) {
      drawShapedText(page, run.text, {
        x: currentX, y, size, font: kannadaFont, color: renderColor, isBold: true
      });
      currentX += getShapedKannadaWidth(run.text, kannadaFont, size);
    } else {
      page.drawText(run.text, { x: currentX, y, size, font: englishBoldFont, color: renderColor });
      currentX += englishBoldFont.widthOfTextAtSize(run.text, size);
    }
  }
}

// Kannada-engine justified draw
function drawJustifiedMixedTextKn(page, lineText, isLastLineOfParagraph, x, y, maxWidth, size, kannadaFont, latinFont, color) {
  const words = String(lineText).split(/\s+/).filter(Boolean);
  if (words.length <= 1 || isLastLineOfParagraph) {
    drawMixedTextKn(page, lineText, { x, y, size, kannadaFont, latinFont, color });
    return;
  }

  let totalWordsWidth = 0;
  for (const word of words) {
    totalWordsWidth += getTextWidthKn(word, size, kannadaFont, latinFont);
  }

  const spaceGapCount = words.length - 1;
  const extraSpaceTotal = maxWidth - totalWordsWidth;
  const wordSpacing = spaceGapCount > 0 ? extraSpaceTotal / spaceGapCount : 0;

  if (wordSpacing > 50 || wordSpacing < 0) {
    drawMixedTextKn(page, lineText, { x, y, size, kannadaFont, latinFont, color });
    return;
  }

  let currentX = x;
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    drawMixedTextKn(page, word, { x: currentX, y, size, kannadaFont, latinFont, color });
    currentX += getTextWidthKn(word, size, kannadaFont, latinFont) + wordSpacing;
  }
}

async function generateComplaintLetterPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const boldFont = englishBoldFont || englishFont;
  let page = pdfDoc.addPage([595, 842]); // A4 Portrait size
  const fontColor = rgb(0.1, 0.1, 0.1);
  const size = 14;
  const lineSpacing = 22; // Proportional line height for font size 14
  
  let y = 800 - 40; // Top margin
  const marginX = 50;
  const contentWidth = 595 - 2 * marginX;

  const textContent = data.bodyText || data.letterText || data.formalComplaintLetter || data.complaint_letter || data.complaintLetter || '';
  const rawLines = textContent.split('\n');

  // ── Explicit letter language selection (no regex text auto-detection) ─────
  const rawLang = (data.letter_language || data.letterLanguage || 'kn').toLowerCase();
  const lang = ['kn', 'en', 'hi'].includes(rawLang) ? rawLang : 'kn';

  // Labels map per language
  const LABELS = {
    kn: { place: '\u0cb8\u0ccd\u0ca5\u0cb3', date: '\u0ca6\u0cbf\u0ca8\u0cbe\u0c82\u0c95', complainant: '\u0cab\u0cbf\u0cb0\u0ccd\u0caf\u0cbe\u0ca6\u0cbf\u0ca6\u0cbe\u0cb0\u0cb0\u0cc1:', subject: '\u0cb5\u0cbf\u0cb7\u0caf:' },
    en: { place: 'Place', date: 'Date', complainant: 'Complainant:', subject: 'Subject:' },
    hi: { place: '\u0938\u094d\u0925\u093e\u0928', date: '\u0926\u093f\u0928\u093e\u0902\u0915', complainant: '\u092b\u0930\u093f\u092f\u093e\u0926\u0940:', subject: '\u0935\u093f\u0937\u092f:' },
  };
  const LBL = LABELS[lang] || LABELS.kn;

  // ── Engine selection ──────────────────────────────────────────────────────
  // For Hindi, use hindiPdfEngine (page.drawText-based, no fontkit shaping).
  // For Kannada/English, use kannadaPdfEngine (shaped glyph-by-glyph rendering).
  // The aliases use the ORIGINAL function names so all 45+ call sites below are unchanged.
  const isHindi = lang === 'hi';
  const drawMixedText     = isHindi ? hindiEngine.drawMixedText      : drawMixedTextKn;
  const drawBoldMixedText = isHindi ? hindiEngine.drawBoldMixedText  : drawBoldMixedTextKn;
  const getTextWidth      = isHindi ? hindiEngine.getTextWidth       : getTextWidthKn;
  const wrapTextByWidth   = isHindi ? hindiEngine.wrapTextByWidth    : wrapTextByWidthKn;
  // Justified text: Kannada uses drawJustifiedMixedTextKn, Hindi uses hindiEngine.drawJustifiedMixedText
  const drawJustifiedMixedText = isHindi
    ? (page, lineText, isLast, x, y, mw, size, kFont, lFont, color) =>
        hindiEngine.drawJustifiedMixedText(page, lineText, isLast, x, y, mw, size, kFont, lFont, color)
    : drawJustifiedMixedTextKn;

  // Extract meta headers (supports KN, EN and HI patterns)
  let extractedPlace = null;
  let extractedDate = null;
  let linesToRender = [];
  let checkingHeader = true;

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (checkingHeader) {
      if (!trimmed) continue;

      const placeMatch = trimmed.match(/^(?:\*\*|\*|#)*\s*(?:\u0cb8\u0ccd\u0ca5\u0cb3|Place|\u0938\u094d\u0925\u093e\u0928)\s*(?:\*\*|\*)*\s*[::\u2014\-]\s*(.+?)(?:\*\*|\*)?$/i);
      if (placeMatch) { extractedPlace = placeMatch[1].trim(); continue; }

      const dateMatch = trimmed.match(/^(?:\*\*|\*|#)*\s*(?:\u0ca6\u0cbf\u0ca8\u0cbe\u0c82\u0c95|Date|\u0926\u093f\u0928\u093e\u0902\u0915)\s*(?:\*\*|\*)*\s*[::\u2014\-]\s*(.+?)(?:\*\*|\*)?$/i);
      if (dateMatch) { extractedDate = dateMatch[1].trim(); continue; }

      checkingHeader = false;
    }
    linesToRender.push(line);
  }

  const place = extractedPlace || data.place || data.stationNameKn || data.stationName || (lang === 'en' ? 'Police Station Area' : lang === 'hi' ? '\u092a\u0941\u0932\u093f\u0938 \u0925\u093e\u0928\u093e \u0915\u094d\u0937\u0947\u0924\u094d\u0930' : '\u0c89\u0ca6\u0ccd\u0caf\u0cae\u0cac\u0cbe\u0c97');
  const dateLocale = lang === 'en' ? 'en-IN' : lang === 'hi' ? 'hi-IN' : 'kn-IN';
  const date = extractedDate || data.date || new Date().toLocaleDateString(dateLocale);

  // Helper for pagination check
  function checkPageSpace(requiredSpace = lineSpacing) {
    if (y - requiredSpace < 40) {
      page = pdfDoc.addPage([595, 842]);
      y = 800 - 40;
    }
  }

  // 1. Top Right Meta Header (Bold Labels) - dynamically bounded & wrapped
  const placeLabel = `${LBL.place}: `;
  const dateLabel  = `${LBL.date}: `;
  const maxHeaderW = Math.min(contentWidth * 0.55, 300);
  const placeLabelWidth = getTextWidth(placeLabel, size, kannadaFont, boldFont);
  const placeAvail = Math.max(maxHeaderW - placeLabelWidth, 60);
  const placeLines = wrapTextByWidth(String(place || '—'), placeAvail, size, kannadaFont, englishFont);

  const dateValWidth = getTextWidth(String(date || '—'), size, kannadaFont, englishFont);
  const dateLabelWidth = getTextWidth(dateLabel, size, kannadaFont, boldFont);

  const maxPlaceLineWidth = placeLines.length > 0 ? Math.max(...placeLines.map(l => getTextWidth(l, size, kannadaFont, englishFont))) : 0;
  const totalTopBlockW = Math.max(placeLabelWidth + maxPlaceLineWidth, dateLabelWidth + dateValWidth);
  const topBlockStartX = Math.max(595 - marginX - totalTopBlockW, marginX + contentWidth * 0.4);

  checkPageSpace((placeLines.length + 2) * lineSpacing);

  // Line 0 of place with bold label
  drawBoldMixedText(page, placeLabel, topBlockStartX, y, kannadaFont, boldFont, size, fontColor);
  if (placeLines.length > 0) {
    drawMixedText(page, placeLines[0], {
      x: topBlockStartX + placeLabelWidth,
      y: y,
      size: size,
      kannadaFont: kannadaFont,
      latinFont: englishFont,
      color: fontColor
    });
    y -= lineSpacing;
    for (let pIdx = 1; pIdx < placeLines.length; pIdx++) {
      drawMixedText(page, placeLines[pIdx], {
        x: topBlockStartX + placeLabelWidth,
        y: y,
        size: size,
        kannadaFont: kannadaFont,
        latinFont: englishFont,
        color: fontColor
      });
      y -= lineSpacing;
    }
  } else {
    y -= lineSpacing;
  }

  // Date line
  drawBoldMixedText(page, dateLabel, topBlockStartX, y, kannadaFont, boldFont, size, fontColor);
  drawMixedText(page, date, {
    x: topBlockStartX + dateLabelWidth,
    y: y,
    size: size,
    kannadaFont: kannadaFont,
    latinFont: englishFont,
    color: fontColor
  });
  y -= 1.5 * lineSpacing;

  // 2. Process and draw body lines
  for (let i = 0; i < linesToRender.length; i++) {
    const rawLine = linesToRender[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      // Empty line -> add slight compact paragraph gap
      y -= 6;
      checkPageSpace(lineSpacing);
      continue;
    }

    // Special Line Types - detect all three languages
    const isToHeading = trimmed === '\u0c97\u0cc6,' || trimmed === '\u0c97\u0cc6' ||
      trimmed === 'To,' || trimmed === 'To' ||
      trimmed === '\u0938\u0947\u0935\u093e \u092e\u0947\u0902,' || trimmed === '\u0938\u0947\u0935\u093e \u092e\u0947\u0902';
    const isSalutation = trimmed === '\u0cae\u0cbe\u0ca8\u0ccd\u0caf\u0cb0\u0cc7,' || trimmed === '\u0cae\u0cbe\u0ca8\u0ccd\u0caf\u0cb0\u0cc7' ||
      trimmed === 'Sir/Madam,' || trimmed === 'Sir/Madam' || trimmed === 'Sir,' || trimmed === 'Madam,' ||
      trimmed === '\u092e\u093e\u0928\u094d\u092f\u0935\u0930,' || trimmed === '\u092e\u093e\u0928\u094d\u092f\u0935\u0930';
    const isThanksLine = trimmed.startsWith('\u0ca7\u0ca8\u0ccd\u0caf\u0cb5\u0cbe\u0ca6') || trimmed.includes('\u0ca7\u0ca8\u0ccd\u0caf\u0cb5\u0cbe\u0ca6') ||
      trimmed.startsWith('Thanking you') ||
      trimmed.startsWith('\u0927\u0928\u094d\u092f\u0935\u093e\u0926');
    const isSignatoryHeading = trimmed.startsWith('\u0ca4\u0cae\u0ccd\u0cae \u0cb5\u0cbf\u0cb6\u0ccd\u0cb5\u0cbe\u0cb8\u0cbf') || trimmed.startsWith('\u0c87\u0c82\u0ca4\u0cbf \u0ca4\u0cae\u0ccd\u0cae \u0cb5\u0cbf\u0cb6\u0ccd\u0cb5\u0cbe\u0cb8\u0cbf') ||
      trimmed.startsWith('Yours faithfully') || trimmed.startsWith('Yours sincerely') ||
      trimmed.startsWith('\u0906\u092a\u0915\u093e \u0935\u093f\u0936\u094d\u0935\u093e\u0938\u0940');
    const isMarkdownBold = trimmed.startsWith('**') && trimmed.endsWith('**');
    const isComplainantLine = trimmed.startsWith('\u0cab\u0cbf\u0cb0\u0ccd\u0caf\u0cbe\u0ca6\u0cbf\u0ca6\u0cbe\u0cb0\u0cb0\u0cc1:') ||
      trimmed.startsWith('Complainant:') ||
      trimmed.startsWith('\u092b\u0930\u093f\u092f\u093e\u0926\u0940:');
    const isSubjectLine = trimmed.startsWith('\u0cb5\u0cbf\u0cb7\u0caf:') ||
      trimmed.startsWith('Subject:') ||
      trimmed.startsWith('\u0935\u093f\u0937\u092f:');

    if (isToHeading || isSalutation) {
      checkPageSpace(lineSpacing);
      drawBoldMixedText(page, trimmed, marginX, y, kannadaFont, boldFont, size, fontColor);
      y -= lineSpacing;
    } else if (isThanksLine) {
      y -= 6;
      checkPageSpace(2 * lineSpacing);
      const thanksWidth = getTextWidth(trimmed, size, kannadaFont, boldFont);
      const thanksX = (595 - thanksWidth) / 2;
      drawBoldMixedText(page, trimmed, thanksX, y, kannadaFont, boldFont, size, fontColor);
      y -= 1.2 * lineSpacing;
    } else if (isComplainantLine) {
      checkPageSpace(lineSpacing);
      const label = `${LBL.complainant} `;
      const content = trimmed
        .replace(/^\u0cab\u0cbf\u0cb0\u0ccd\u0caf\u0cbe\u0ca6\u0cbf\u0ca6\u0cbe\u0cb0\u0cb0\u0cc1:\s*/, '')
        .replace(/^Complainant:\s*/, '')
        .replace(/^\u092b\u0930\u093f\u092f\u093e\u0926\u0940:\s*/, '');
      const labelWidth = getTextWidth(label, size, kannadaFont, boldFont);
      
      drawBoldMixedText(page, label, marginX, y, kannadaFont, boldFont, size, fontColor);
      
      const wrappedContent = wrapTextByWidth(content, contentWidth - labelWidth, size, kannadaFont, englishFont);
      if (wrappedContent.length > 0) {
        const isLine0Last = wrappedContent.length === 1;
        drawJustifiedMixedText(
          page,
          wrappedContent[0],
          isLine0Last,
          marginX + labelWidth,
          y,
          contentWidth - labelWidth,
          size,
          kannadaFont,
          englishFont,
          fontColor
        );
        y -= lineSpacing;

        for (let k = 1; k < wrappedContent.length; k++) {
          checkPageSpace(lineSpacing);
          const isLastLine = k === wrappedContent.length - 1;
          drawJustifiedMixedText(
            page,
            wrappedContent[k],
            isLastLine,
            marginX,
            y,
            contentWidth,
            size,
            kannadaFont,
            englishFont,
            fontColor
          );
          y -= lineSpacing;
        }
      }
      y -= 4; // Paragraph gap
    } else if (isSubjectLine) {
      checkPageSpace(lineSpacing);
      const label = `${LBL.subject} `;
      // Strip whichever language prefix is present
      const content = trimmed
        .replace(/^ವಿಷಯ:\s*/, '')
        .replace(/^Subject:\s*/, '')
        .replace(/^विषय:\s*/, '');
      const labelWidth = getTextWidth(label, size, kannadaFont, boldFont);
      
      drawBoldMixedText(page, label, marginX, y, kannadaFont, boldFont, size, fontColor);
      
      const wrappedContent = wrapTextByWidth(content, contentWidth - labelWidth, size, kannadaFont, boldFont);
      if (wrappedContent.length > 0) {
        const isLine0Last = wrappedContent.length === 1;
        drawJustifiedMixedText(
          page,
          wrappedContent[0],
          isLine0Last,
          marginX + labelWidth,
          y,
          contentWidth - labelWidth,
          size,
          kannadaFont,
          boldFont,
          fontColor
        );
        y -= lineSpacing;

        for (let k = 1; k < wrappedContent.length; k++) {
          checkPageSpace(lineSpacing);
          const isLastLine = k === wrappedContent.length - 1;
          drawJustifiedMixedText(
            page,
            wrappedContent[k],
            isLastLine,
            marginX,
            y,
            contentWidth,
            size,
            kannadaFont,
            boldFont,
            fontColor
          );
          y -= lineSpacing;
        }
      }
      y -= 4; // Paragraph gap

    } else if (isMarkdownBold) {
      checkPageSpace(lineSpacing);
      const cleanHeader = trimmed.replace(/\*\*/g, '');
      drawBoldMixedText(page, cleanHeader, marginX, y, kannadaFont, boldFont, size, fontColor);
      y -= lineSpacing;
    } else if (isSignatoryHeading) {
      y -= 10;
      checkPageSpace(4 * lineSpacing);
      
      // 1. Right-aligned "ತಮ್ಮ ವಿಶ್ವಾಸಿ," heading
      const sigWidth = getTextWidth(trimmed, size, kannadaFont, boldFont);
      const sigX = 595 - marginX - sigWidth;
      drawBoldMixedText(page, trimmed, sigX, y, kannadaFont, boldFont, size, fontColor);
      y -= (lineSpacing + 4); // Advance Y down properly!

      // Search forward past empty lines to locate the signatory complainant name line
      let nameLine = null;
      let nextIdx = i + 1;
      while (nextIdx < linesToRender.length) {
        if (linesToRender[nextIdx].trim()) {
          nameLine = linesToRender[nextIdx].trim();
          i = nextIdx; // Advance main loop index to consume name line
          break;
        }
        nextIdx++;
      }

      y -= 1.5 * lineSpacing; // Vertical space for physical handwritten signature

      if (nameLine) {
        checkPageSpace(lineSpacing);
        const nameWidth = getTextWidth(nameLine, size, kannadaFont, boldFont);
        const nameX = 595 - marginX - nameWidth; // RIGHT ALIGNED SIGNATURE NAME
        drawBoldMixedText(page, nameLine, nameX, y, kannadaFont, boldFont, size, fontColor);
      }
      y -= lineSpacing;
    } else {
      // Normal narrative body paragraph line or list item
      const isListItem = /^\d+[\.\)]\s*/.test(trimmed);
      const currentIndent = isListItem ? marginX + 15 : marginX;
      const currentWidth = isListItem ? contentWidth - 15 : contentWidth;

      const wrappedLines = wrapTextByWidth(trimmed, currentWidth, size, kannadaFont, englishFont);
      
      for (let lineIdx = 0; lineIdx < wrappedLines.length; lineIdx++) {
        const wl = wrappedLines[lineIdx];
        const isLastLine = lineIdx === wrappedLines.length - 1;
        checkPageSpace(lineSpacing);

        if (isListItem) {
          drawMixedText(page, wl, {
            x: currentIndent,
            y: y,
            size: size,
            kannadaFont: kannadaFont,
            latinFont: englishFont,
            color: fontColor
          });
        } else {
          // JUSTIFIED TEXT ALIGNMENT (evenly distributed between margins)
          drawJustifiedMixedText(
            page,
            wl,
            isLastLine,
            currentIndent,
            y,
            currentWidth,
            size,
            kannadaFont,
            englishFont,
            fontColor
          );
        }
        y -= lineSpacing;
      }
      y -= 4; // Paragraph gap
    }
  }
}

module.exports = { generateComplaintLetterPdf };
