const { rgb } = require('pdf-lib');
const {
  drawMixedText,
  drawShapedText,
  getTextWidth,
  wrapTextByWidth,
  splitTextIntoRuns,
  getShapedKannadaWidth
} = require('../../pdf/kannadaPdfEngine');

// Helper to draw bold text with Kannada font shaping & Helvetica-Bold for Latin
function drawBoldMixedText(page, text, x, y, kannadaFont, englishBoldFont, size, color) {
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

// Helper for Justified Text Alignment (Full Justification evenly between margins)
function drawJustifiedMixedText(page, lineText, isLastLineOfParagraph, x, y, maxWidth, size, kannadaFont, latinFont, color) {
  const words = lineText.split(" ");
  if (words.length <= 1 || isLastLineOfParagraph) {
    // Standard left-align for single word or last line of a paragraph
    drawMixedText(page, lineText, { x, y, size, kannadaFont, latinFont, color });
    return;
  }

  // Calculate total width of all words without space character padding
  let totalWordsWidth = 0;
  for (const word of words) {
    totalWordsWidth += getTextWidth(word, size, kannadaFont, latinFont);
  }

  const spaceGapCount = words.length - 1;
  const extraSpaceTotal = maxWidth - totalWordsWidth;
  const wordSpacing = spaceGapCount > 0 ? extraSpaceTotal / spaceGapCount : 0;

  // Safety fallback if word spacing would be unnaturally huge (> 22px per space)
  if (wordSpacing > 22) {
    drawMixedText(page, lineText, { x, y, size, kannadaFont, latinFont, color });
    return;
  }

  let currentX = x;
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    drawMixedText(page, word, { x: currentX, y, size, kannadaFont, latinFont, color });
    currentX += getTextWidth(word, size, kannadaFont, latinFont) + wordSpacing;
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

  // Extract meta headers
  let extractedPlace = null;
  let extractedDate = null;
  let linesToRender = [];
  let checkingHeader = true;

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (checkingHeader) {
      if (!trimmed) continue;
      
      const placeMatch = trimmed.match(/^(?:\*\*|\*|#)*\s*(?:ಸ್ಥಳ|Place)\s*(?:\*\*|\*)*\s*[:：\-]\s*(.+?)(?:\*\*|\*)?$/i);
      if (placeMatch) {
        extractedPlace = placeMatch[1].trim();
        continue;
      }
      
      const dateMatch = trimmed.match(/^(?:\*\*|\*|#)*\s*(?:ದಿನಾಂಕ|Date)\s*(?:\*\*|\*)*\s*[:：\-]\s*(.+?)(?:\*\*|\*)?$/i);
      if (dateMatch) {
        extractedDate = dateMatch[1].trim();
        continue;
      }

      checkingHeader = false;
    }
    linesToRender.push(line);
  }

  const place = extractedPlace || data.place || data.stationNameKn || data.stationName || 'ಉದ್ಯಮಬಾಗ';
  const date = extractedDate || data.date || new Date().toLocaleDateString('kn-IN');

  // Helper for pagination check
  function checkPageSpace(requiredSpace = lineSpacing) {
    if (y - requiredSpace < 40) {
      page = pdfDoc.addPage([595, 842]);
      y = 800 - 40;
    }
  }

  // 1. Top Right Meta Header (Bold Labels)
  checkPageSpace(2 * lineSpacing);
  const placeLabel = "ಸ್ಥಳ: ";
  const dateLabel = "ದಿನಾಂಕ: ";
  
  const placeValWidth = getTextWidth(place, size, kannadaFont, englishFont);
  const placeLabelWidth = getTextWidth(placeLabel, size, kannadaFont, boldFont);
  const placeStartX = 595 - marginX - (placeLabelWidth + placeValWidth);

  drawBoldMixedText(page, placeLabel, placeStartX, y, kannadaFont, boldFont, size, fontColor);
  drawMixedText(page, place, {
    x: placeStartX + placeLabelWidth,
    y: y,
    size: size,
    kannadaFont: kannadaFont,
    latinFont: englishFont,
    color: fontColor
  });
  y -= lineSpacing;

  const dateValWidth = getTextWidth(date, size, kannadaFont, englishFont);
  const dateLabelWidth = getTextWidth(dateLabel, size, kannadaFont, boldFont);
  const dateStartX = 595 - marginX - (dateLabelWidth + dateValWidth);

  drawBoldMixedText(page, dateLabel, dateStartX, y, kannadaFont, boldFont, size, fontColor);
  drawMixedText(page, date, {
    x: dateStartX + dateLabelWidth,
    y: y,
    size: size,
    kannadaFont: kannadaFont,
    latinFont: englishFont,
    color: fontColor
  });
  y -= 1.5 * lineSpacing;

  // 2. Process and draw body lines with Bold Headers, Centered Thanks, Right Signatory & Justified Paragraphs
  for (let i = 0; i < linesToRender.length; i++) {
    const rawLine = linesToRender[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      // Empty line -> add slight compact paragraph gap
      y -= 6;
      checkPageSpace(lineSpacing);
      continue;
    }

    // Special Line Types
    const isToHeading = trimmed === 'ಗೆ,' || trimmed === 'ಗೆ';
    const isSalutation = trimmed === 'ಮಾನ್ಯರೇ,' || trimmed === 'ಮಾನ್ಯರೇ';
    const isThanksLine = trimmed.startsWith('ಧನ್ಯವಾದ') || trimmed.includes('ಧನ್ಯವಾದ');
    const isSignatoryHeading = trimmed.startsWith('ತಮ್ಮ ವಿಶ್ವಾಸಿ') || trimmed.startsWith('ಇಂತಿ ತಮ್ಮ ವಿಶ್ವಾಸಿ');
    const isMarkdownBold = trimmed.startsWith('**') && trimmed.endsWith('**');
    const isComplainantLine = trimmed.startsWith('ಫಿರ್ಯಾದಿದಾರರು:');
    const isSubjectLine = trimmed.startsWith('ವಿಷಯ:');

    if (isToHeading || isSalutation) {
      checkPageSpace(lineSpacing);
      drawBoldMixedText(page, trimmed, marginX, y, kannadaFont, boldFont, size, fontColor);
      y -= lineSpacing;
    } else if (isThanksLine) {
      // Centered Thanks Line above Signatory Block
      y -= 6;
      checkPageSpace(2 * lineSpacing);
      const thanksWidth = getTextWidth(trimmed, size, kannadaFont, boldFont);
      const thanksX = (595 - thanksWidth) / 2; // Exact center of page
      drawBoldMixedText(page, trimmed, thanksX, y, kannadaFont, boldFont, size, fontColor);
      y -= 1.2 * lineSpacing;
    } else if (isComplainantLine) {
      checkPageSpace(lineSpacing);
      const label = "ಫಿರ್ಯಾದಿದಾರರು: ";
      const content = trimmed.replace(/^ಫಿರ್ಯಾದಿದಾರರು:\s*/, '');
      const labelWidth = getTextWidth(label, size, kannadaFont, boldFont);
      
      drawBoldMixedText(page, label, marginX, y, kannadaFont, boldFont, size, fontColor);
      
      const wrappedContent = wrapTextByWidth(content, contentWidth - labelWidth, size, kannadaFont, englishFont);
      if (wrappedContent.length > 0) {
        drawMixedText(page, wrappedContent[0], {
          x: marginX + labelWidth,
          y: y,
          size: size,
          kannadaFont: kannadaFont,
          latinFont: englishFont,
          color: fontColor
        });
        y -= lineSpacing;

        for (let k = 1; k < wrappedContent.length; k++) {
          checkPageSpace(lineSpacing);
          drawMixedText(page, wrappedContent[k], {
            x: marginX,
            y: y,
            size: size,
            kannadaFont: kannadaFont,
            latinFont: englishFont,
            color: fontColor
          });
          y -= lineSpacing;
        }
      }
      y -= 4; // Paragraph gap
    } else if (isSubjectLine) {
      checkPageSpace(lineSpacing);
      const label = "ವಿಷಯ: ";
      const content = trimmed.replace(/^ವಿಷಯ:\s*/, '');
      const labelWidth = getTextWidth(label, size, kannadaFont, boldFont);
      
      drawBoldMixedText(page, label, marginX, y, kannadaFont, boldFont, size, fontColor);
      
      const wrappedContent = wrapTextByWidth(content, contentWidth - labelWidth, size, kannadaFont, boldFont);
      if (wrappedContent.length > 0) {
        drawBoldMixedText(page, wrappedContent[0], marginX + labelWidth, y, kannadaFont, boldFont, size, fontColor);
        y -= lineSpacing;

        for (let k = 1; k < wrappedContent.length; k++) {
          checkPageSpace(lineSpacing);
          drawBoldMixedText(page, wrappedContent[k], marginX, y, kannadaFont, boldFont, size, fontColor);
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
      y -= 6;
      checkPageSpace(3 * lineSpacing);
      
      // Right-aligned "ತಮ್ಮ ವಿಶ್ವಾಸಿ," heading
      const sigWidth = getTextWidth(trimmed, size, kannadaFont, boldFont);
      const sigX = 595 - marginX - sigWidth;
      drawBoldMixedText(page, trimmed, sigX, y, kannadaFont, boldFont, size, fontColor);
      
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

      y -= 1.8 * lineSpacing; // Vertical space for physical signature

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
