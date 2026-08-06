/**
 * hindiPdfEngine.js
 * -----------------
 * Dedicated PDF rendering engine for Hindi (Devanagari script).
 *
 * WHY a separate engine from kannadaPdfEngine?
 *   The Kannada engine embeds its font with { subset: true }.  During shaped
 *   rendering, the subset-registration loop calls
 *   embedder.subset.includeGlyph(glyph) which crashes for certain Devanagari
 *   glyph objects ("Cannot read properties of null reading 'xCoordinate'").
 *
 *   This engine solves the issue by embedding the Devanagari font with
 *   { subset: false }, which:
 *     1. Completely bypasses the subset-registration loop that caused the crash.
 *     2. Keeps the full glyph table embedded so all conjuncts / matras are
 *        available without extra registration.
 *     3. Lets fontkit's layout() apply proper OpenType Devanagari shaping
 *        (matra reordering, conjunct formation, half-form substitution) via
 *        the same glyph-by-glyph Tm/Tj operator sequence used for Kannada.
 *
 *   Trade-off: the PDF is slightly larger (~200 KB extra) but renders correctly.
 */

'use strict';

const fs   = require('fs');
const path = require('path');
global.regeneratorRuntime = require('../pdf-service/node_modules/regenerator-runtime');
const { PDFOperator, PDFNumber, PDFHexString, rgb } = require('../pdf-service/node_modules/pdf-lib');
const fontkit = require('../pdf-service/node_modules/@pdf-lib/fontkit');

// ─── Font Loading ────────────────────────────────────────────────────────────

/**
 * Loads NotoSansDevanagari-Regular with subset:false.
 * subset:false means the full font is embedded — no subset registration
 * loop, no crash, all glyphs immediately accessible.
 */
function loadDevanagariFont(pdfDoc) {
  const fontPath = path.join(__dirname, '..', 'fonts', 'NotoSansDevanagari-Regular.ttf');
  const fontBytes = fs.readFileSync(fontPath);
  pdfDoc.registerFontkit(fontkit);
  // subset: false is critical — it bypasses the glyph-registration code
  // that crashes when fontkit returns null glyph objects for Devanagari.
  return pdfDoc.embedFont(fontBytes, { subset: false });
}

// ─── Script Detection ─────────────────────────────────────────────────────────

/**
 * Splits text into runs of { text, isScript } where:
 *   isScript = true  → Devanagari / non-ASCII  (use devFont)
 *   isScript = false → Latin / ASCII            (use latinFont)
 *
 * Neutral chars (space, punctuation, digits) extend the current run so
 * words don't get split across font boundaries.
 */
function splitTextIntoRuns(text) {
  if (!text) return [];
  const runs = [];
  let currentRun = '';
  let currentIsScript = null;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const code = char.charCodeAt(0);
    // Anything >= 0x0100 is treated as "script" (Devanagari, Kannada, etc.)
    const isScript = code >= 0x0100;
    const isNeutral =
      char === ' '  || char === '/' || char === '-' ||
      char === ':'  || char === ',' || char === '.' ||
      char === '('  || char === ')' || char === '।' ||
      char === '॥'  ||
      (char >= '0' && char <= '9');

    if (currentRun === '') {
      currentRun = char;
      currentIsScript = isScript;
    } else if (isNeutral) {
      currentRun += char;
    } else if (isScript === currentIsScript) {
      currentRun += char;
    } else {
      runs.push({ text: currentRun, isScript: currentIsScript });
      currentRun = char;
      currentIsScript = isScript;
    }
  }
  if (currentRun !== '') {
    runs.push({ text: currentRun, isScript: currentIsScript });
  }
  return runs;
}

// ─── Width Calculation ────────────────────────────────────────────────────────

/**
 * Computes shaped width using fontkit's layout() — same approach as
 * getShapedKannadaWidth in kannadaPdfEngine, with null safety for positions.
 */
function getShapedWidth(text, font, size) {
  try {
    const fkFont = font.embedder.font;
    const unitsPerEm = fkFont.unitsPerEm;
    const scale = size / unitsPerEm;
    const run = fkFont.layout(text);
    let width = 0;
    for (const pos of run.positions) {
      if (pos) width += pos.xAdvance;
    }
    return width * scale;
  } catch (_) {
    return font.widthOfTextAtSize(text, size);
  }
}

function getTextWidth(text, size, devFont, latinFont) {
  const runs = splitTextIntoRuns(text);
  let total = 0;
  for (const run of runs) {
    if (run.isScript) {
      total += getShapedWidth(run.text, devFont, size);
    } else {
      total += latinFont.widthOfTextAtSize(run.text, size);
    }
  }
  return total;
}

// ─── Word Wrapping ────────────────────────────────────────────────────────────

function wrapTextByWidth(text, maxWidth, size, devFont, latinFont) {
  if (!text) return [];
  const paragraphs = text.split('\n');
  const lines = [];

  for (const para of paragraphs) {
    const words = para.split(' ');
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine === '' ? word : currentLine + ' ' + word;
      if (getTextWidth(testLine, size, devFont, latinFont) <= maxWidth) {
        currentLine = testLine;
      } else {
        if (currentLine !== '') lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine !== '') lines.push(currentLine);
  }
  return lines;
}

// ─── Shaped Drawing ───────────────────────────────────────────────────────────

/**
 * Draws shaped Devanagari (or any script) text using per-glyph Tm/Tj
 * operators — the same technique as kannadaPdfEngine's drawShapedText.
 *
 * Key difference: since the font uses subset:false, embedder.subset is
 * falsy and the crash-prone subset-registration loop is never entered.
 * Null safety guards are added for robustness.
 */
function drawShapedText(page, text, options) {
  page.setFont(options.font);
  const fontKey  = page.fontKey;
  const embedder = options.font.embedder;
  const fkFont   = embedder.font;
  const scale    = options.size / fkFont.unitsPerEm;

  const run       = fkFont.layout(text);
  const glyphs    = run.glyphs;
  const positions = run.positions;

  // subset:false → embedder.subset is falsy → skip registration loop entirely
  // (the crash with subset:true happened inside embedder.subset.includeGlyph())

  const operators = [];
  operators.push(PDFOperator.of('q'));  // push graphics state
  operators.push(PDFOperator.of('BT')); // begin text

  operators.push(PDFOperator.of('Tf', [fontKey, PDFNumber.of(options.size)]));

  const color = options.color || rgb(0.1, 0.1, 0.1);
  operators.push(PDFOperator.of('rg', [
    PDFNumber.of(color.red),
    PDFNumber.of(color.green),
    PDFNumber.of(color.blue),
  ]));

  if (options.isBold) {
    operators.push(PDFOperator.of('Tr', [PDFNumber.of(2)]));
    operators.push(PDFOperator.of('w',  [PDFNumber.of(options.size * 0.03)]));
    operators.push(PDFOperator.of('RG', [
      PDFNumber.of(color.red),
      PDFNumber.of(color.green),
      PDFNumber.of(color.blue),
    ]));
  }

  let currentX = 0;
  for (let i = 0; i < glyphs.length; i++) {
    const glyph = glyphs[i];
    const pos   = positions[i];

    // Null safety: fontkit can return null glyph objects for some Devanagari
    // sequences (e.g. the ै matra in है).  Still advance x even for null
    // glyphs so subsequent glyphs stay correctly positioned.
    if (!pos) continue;
    if (!glyph) {
      currentX += pos.xAdvance;
      continue;
    }

    // With subset:false, use the raw glyph id directly (no glyphIdMap lookup)
    const glyphId = embedder.subset
      ? (embedder.glyphIdMap.get(glyph.id) ?? glyph.id)
      : glyph.id;

    if (glyphId == null) {
      currentX += pos.xAdvance;
      continue;
    }

    const hex   = glyphId.toString(16).toUpperCase().padStart(4, '0');
    // In NotoSansDevanagari, combining mark glyphs (top/bottom matras) are pre-aligned
    // in font outlines. Fontkit GPOS mark positioning returns negative xOffset (-220..-360)
    // and negative yOffset (-622) for matras on 'ह', 'र', 'क', 'द', causing matras to
    // double-shift left over preceding characters or drop into the consonant body.
    // Ignoring negative offsets keeps matras perfectly centered over their base consonant.
    const effectiveXOffset = (pos.xOffset && pos.xOffset < 0) ? 0 : (pos.xOffset || 0);
    const effectiveYOffset = (pos.yOffset && pos.yOffset < 0) ? 0 : (pos.yOffset || 0);
    const drawX = options.x + (currentX + effectiveXOffset) * scale;
    const drawY = options.y + effectiveYOffset * scale;

    operators.push(PDFOperator.of('Tm', [
      PDFNumber.of(1), PDFNumber.of(0),
      PDFNumber.of(0), PDFNumber.of(1),
      PDFNumber.of(drawX), PDFNumber.of(drawY),
    ]));
    operators.push(PDFOperator.of('Tj', [PDFHexString.of(hex)]));

    currentX += pos.xAdvance;
  }

  operators.push(PDFOperator.of('ET')); // end text
  operators.push(PDFOperator.of('Q'));  // pop graphics state

  page.pushOperators(...operators);
}

// ─── Mixed-text Drawing ──────────────────────────────────────────────────────

/**
 * Draws mixed Devanagari + Latin text.
 * Devanagari runs use shaped rendering (drawShapedText).
 * Latin runs use pdf-lib's native page.drawText().
 */
function drawMixedText(page, text, options) {
  if (!text) return;
  text = String(text);
  const { x, y, size, kannadaFont: devFont, latinFont, color } = options;
  const runs = splitTextIntoRuns(text);
  let currentX = x;

  for (const run of runs) {
    if (run.isScript) {
      drawShapedText(page, run.text, {
        x: currentX, y, size, font: devFont, color,
      });
      currentX += getShapedWidth(run.text, devFont, size);
    } else {
      try {
        page.drawText(run.text, { x: currentX, y, size, font: latinFont, color });
      } catch (_) { /* skip unencodable sequences */ }
      currentX += latinFont.widthOfTextAtSize(run.text, size);
    }
  }
}

/**
 * Draws bold mixed text.
 * Devanagari: shaped with isBold:true (synthetic bold via fill+stroke).
 * Latin: page.drawText() with the bold font.
 */
function drawBoldMixedText(page, text, x, y, devFont, boldFont, size, color) {
  if (!text) return;
  text = String(text);
  const runs = splitTextIntoRuns(text);
  let currentX = x;
  const renderColor = color || rgb(20/255, 20/255, 20/255);

  for (const run of runs) {
    if (run.isScript) {
      drawShapedText(page, run.text, {
        x: currentX, y, size, font: devFont, color: renderColor, isBold: true,
      });
      currentX += getShapedWidth(run.text, devFont, size);
    } else {
      try {
        page.drawText(run.text, {
          x: currentX, y, size, font: boldFont, color: renderColor,
        });
      } catch (_) { /* skip */ }
      currentX += boldFont.widthOfTextAtSize(run.text, size);
    }
  }
}

/**
 * Draws centered mixed text.
 */
function drawCenteredMixedText(page, text, options) {
  const totalWidth = getTextWidth(text, options.size, options.kannadaFont, options.latinFont);
  const startX = options.centerX - totalWidth / 2;
  drawMixedText(page, text, { ...options, x: startX });
}

/**
 * Draws justified mixed text for Hindi (evenly distributed between margins).
 */
function drawJustifiedMixedText(page, lineText, isLastLineOfParagraph, x, y, maxWidth, size, devFont, latinFont, color) {
  const words = String(lineText).split(/\s+/).filter(Boolean);
  if (words.length <= 1 || isLastLineOfParagraph) {
    drawMixedText(page, lineText, { x, y, size, kannadaFont: devFont, latinFont, color });
    return;
  }

  let totalWordsWidth = 0;
  for (const word of words) {
    totalWordsWidth += getTextWidth(word, size, devFont, latinFont);
  }

  const spaceGapCount = words.length - 1;
  const extraSpaceTotal = maxWidth - totalWordsWidth;
  const wordSpacing = spaceGapCount > 0 ? extraSpaceTotal / spaceGapCount : 0;

  if (wordSpacing > 48 || wordSpacing < 0) {
    drawMixedText(page, lineText, { x, y, size, kannadaFont: devFont, latinFont, color });
    return;
  }

  let currentX = x;
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    drawMixedText(page, word, { x: currentX, y, size, kannadaFont: devFont, latinFont, color });
    currentX += getTextWidth(word, size, devFont, latinFont) + wordSpacing;
  }
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  loadDevanagariFont,
  splitTextIntoRuns,
  getShapedWidth,
  getTextWidth,
  wrapTextByWidth,
  drawShapedText,
  drawMixedText,
  drawBoldMixedText,
  drawCenteredMixedText,
  drawJustifiedMixedText
};
