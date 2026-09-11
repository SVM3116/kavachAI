const fs = require('fs');
const path = require('path');
global.regeneratorRuntime = require('../pdf-service/node_modules/regenerator-runtime');
const { PDFOperator, PDFNumber, PDFHexString, rgb } = require('../pdf-service/node_modules/pdf-lib');
const fontkit = require('../pdf-service/node_modules/@pdf-lib/fontkit');

function loadKannadaFont(pdfDoc) {
  const fontPath = path.join(__dirname, '..', 'fonts', 'NudiUni01e.ttf');
  const fontBytes = fs.readFileSync(fontPath);
  pdfDoc.registerFontkit(fontkit);
  return pdfDoc.embedFont(fontBytes, { subset: false });
}

function splitTextIntoRuns(text) {
  if (!text) return [];
  const runs = [];
  let currentRun = "";
  let currentIsKannada = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const code = char.charCodeAt(0);
    const isKannada = (code >= 0x0C80 && code <= 0x0CFF) || code >= 0x0100;
    const isNeutral =
      char === " " ||
      char === "/" ||
      char === "-" ||
      char === ":" ||
      char === "," ||
      char === "." ||
      char === "(" ||
      char === ")" ||
      (char >= "0" && char <= "9");

    if (currentRun === "") {
      currentRun = char;
      currentIsKannada = isKannada;
    } else {
      if (isNeutral) {
        currentRun += char;
      } else if (isKannada === currentIsKannada) {
        currentRun += char;
      } else {
        runs.push({ text: currentRun, isKannada: currentIsKannada });
        currentRun = char;
        currentIsKannada = isKannada;
      }
    }
  }

  if (currentRun !== "") {
    runs.push({ text: currentRun, isKannada: currentIsKannada });
  }

  return runs;
}

function getShapedKannadaWidth(text, font, size) {
  try {
    const fkFont = font.embedder.font;
    const unitsPerEm = fkFont.unitsPerEm;
    const scale = size / unitsPerEm;
    const run = fkFont.layout(text);
    let width = 0;
    for (const pos of run.positions) {
      width += pos.xAdvance;
    }
    return width * scale;
  } catch (err) {
    console.error("Error computing shaped width:", err);
    return font.widthOfTextAtSize(text, size);
  }
}

function getTextWidth(text, size, kannadaFont, latinFont) {
  const runs = splitTextIntoRuns(text);
  let totalWidth = 0;
  for (const run of runs) {
    if (run.isKannada) {
      totalWidth += getShapedKannadaWidth(run.text, kannadaFont, size);
    } else {
      totalWidth += latinFont.widthOfTextAtSize(run.text, size);
    }
  }
  return totalWidth;
}

function wrapTextByWidth(text, maxWidth, size, kannadaFont, latinFont) {
  if (!text) return [];
  const paragraphs = text.split('\n');
  const lines = [];
  
  const dependent_vowels_list = ["್", "ಾ", "ಿ", "ೀ", "ು", "ೂ", "ೃ", "ೆ", "ೇ", "ೈ", "ೊ", "ೋ", "ೌ", "ಂ", "ಃ"];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(" ");
    let currentLine = "";

    for (const word of words) {
      const testLine = currentLine === "" ? word : currentLine + " " + word;
      const testWidth = getTextWidth(testLine, size, kannadaFont, latinFont);
      if (testWidth <= maxWidth) {
        currentLine = testLine;
      } else {
        if (currentLine !== "") {
          lines.push(currentLine);
        }
        
        let tempWord = word;
        let tempWidth = getTextWidth(tempWord, size, kannadaFont, latinFont);
        
        while (tempWidth > maxWidth) {
          let splitIdx = 1;
          while (
            splitIdx < tempWord.length &&
            getTextWidth(tempWord.slice(0, splitIdx + 1), size, kannadaFont, latinFont) <= maxWidth
          ) {
            splitIdx++;
          }
          while (splitIdx > 0 && dependent_vowels_list.includes(tempWord[splitIdx])) {
            splitIdx--;
          }
          if (splitIdx > 1 && tempWord[splitIdx - 1] === "್") {
            splitIdx -= 2;
          }
          if (splitIdx <= 0) {
            splitIdx = 1;
          }
          lines.push(tempWord.slice(0, splitIdx));
          tempWord = tempWord.slice(splitIdx);
          tempWidth = getTextWidth(tempWord, size, kannadaFont, latinFont);
        }
        currentLine = tempWord;
      }
    }
    if (currentLine !== "") {
      lines.push(currentLine);
    }
  }
  return lines;
}

function drawShapedText(page, text, options) {
  page.setFont(options.font);
  const fontKey = page.fontKey;
  const embedder = options.font.embedder;
  const fkFont = embedder.font;
  const unitsPerEm = fkFont.unitsPerEm;
  const scale = options.size / unitsPerEm;

  const run = fkFont.layout(text);
  const glyphs = run.glyphs;
  const positions = run.positions;

  // Register the shaped glyphs manually in the subset if subsetting is enabled
  if (embedder.subset) {
    for (const glyph of glyphs) {
      if (glyph && glyph.id != null && !embedder.glyphIdMap.has(glyph.id)) {
        try {
          if (!glyph.path || !glyph.path.commands) continue;
          const subsetGlyphId = embedder.subset.includeGlyph(glyph);
          embedder.glyphs[subsetGlyphId - 1] = glyph;
          embedder.glyphIdMap.set(glyph.id, subsetGlyphId);
        } catch (err) {
          // Safely skip unsupported or invalid glyphs without crashing PDF generation
          continue;
        }
      }
    }
    if (embedder.glyphCache && typeof embedder.glyphCache.invalidate === 'function') {
      embedder.glyphCache.invalidate();
    }
  }

  const operators = [];
  operators.push(PDFOperator.of("q")); // Push graphics state
  operators.push(PDFOperator.of("BT")); // Begin Text
  operators.push(PDFOperator.of("Tf", [fontKey, PDFNumber.of(options.size)])); // Set Font and Size
  
  const color = options.color || rgb(0.1, 0.1, 0.1);
  operators.push(
    PDFOperator.of("rg", [
      PDFNumber.of(color.red),
      PDFNumber.of(color.green),
      PDFNumber.of(color.blue),
    ])
  );

  if (options.isBold) {
    // Synthetic bolding: Fill then Stroke mode (2)
    operators.push(PDFOperator.of("Tr", [PDFNumber.of(2)]));
    const strokeWidth = options.size * 0.03;
    operators.push(PDFOperator.of("w", [PDFNumber.of(strokeWidth)]));
    operators.push(
      PDFOperator.of("RG", [
        PDFNumber.of(color.red),
        PDFNumber.of(color.green),
        PDFNumber.of(color.blue),
      ])
    );
  }

  let currentX = 0;
  for (let i = 0; i < glyphs.length; i++) {
    const glyph = glyphs[i];
    const pos = positions[i];

    if (!pos) continue;
    if (!glyph || glyph.id == null) {
      currentX += pos.xAdvance;
      continue;
    }

    // Get subsetted glyph ID or fallback to raw glyph.id
    const glyphId = embedder.subset ? embedder.glyphIdMap.get(glyph.id) : glyph.id;
    if (glyphId == null) {
      currentX += pos.xAdvance;
      continue;
    }
    const hex = glyphId.toString(16).toUpperCase().padStart(4, "0");

    const drawX = options.x + (currentX + pos.xOffset) * scale;
    const drawY = options.y + pos.yOffset * scale;

    operators.push(
      PDFOperator.of("Tm", [
        PDFNumber.of(1),
        PDFNumber.of(0),
        PDFNumber.of(0),
        PDFNumber.of(1),
        PDFNumber.of(drawX),
        PDFNumber.of(drawY),
      ])
    );
    operators.push(PDFOperator.of("Tj", [PDFHexString.of(hex)]));

    currentX += pos.xAdvance;
  }

  operators.push(PDFOperator.of("ET")); // End Text
  operators.push(PDFOperator.of("Q")); // Pop graphics state

  page.pushOperators(...operators);
}

function drawMixedText(page, text, options) {
  const runs = splitTextIntoRuns(text);
  let currentX = options.x;
  for (const run of runs) {
    if (run.isKannada) {
      drawShapedText(page, run.text, {
        x: currentX,
        y: options.y,
        size: options.size,
        font: options.kannadaFont,
        color: options.color,
        isBold: options.isBold,
      });
      currentX += getShapedKannadaWidth(run.text, options.kannadaFont, options.size);
    } else {
      page.drawText(run.text, {
        x: currentX,
        y: options.y,
        size: options.size,
        font: options.latinFont,
        color: options.color,
      });
      currentX += options.latinFont.widthOfTextAtSize(run.text, options.size);
    }
  }
}

function drawCenteredMixedText(page, text, options) {
  const totalWidth = getTextWidth(text, options.size, options.kannadaFont, options.latinFont);
  const startX = options.centerX - totalWidth / 2;
  drawMixedText(page, text, {
    x: startX,
    y: options.y,
    size: options.size,
    kannadaFont: options.kannadaFont,
    latinFont: options.latinFont,
    color: options.color,
    isBold: options.isBold,
  });
}

function drawJustifiedMixedText(page, lineText, isLastLineOfParagraph, x, y, maxWidth, size, kannadaFont, latinFont, color) {
  if (!lineText) return;
  const words = String(lineText).trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1 || isLastLineOfParagraph) {
    drawMixedText(page, lineText, { x, y, size, kannadaFont, latinFont, color });
    return;
  }

  let totalWordsWidth = 0;
  for (const word of words) {
    totalWordsWidth += getTextWidth(word, size, kannadaFont, latinFont);
  }

  const spaceGapCount = words.length - 1;
  const extraSpaceTotal = maxWidth - totalWordsWidth;
  const wordSpacing = spaceGapCount > 0 ? extraSpaceTotal / spaceGapCount : 0;

  if (wordSpacing > 45 || wordSpacing < 0) {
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

module.exports = {
  loadKannadaFont,
  splitTextIntoRuns,
  getShapedKannadaWidth,
  getTextWidth,
  wrapTextByWidth,
  drawShapedText,
  drawMixedText,
  drawCenteredMixedText,
  drawJustifiedMixedText
};

