/**
 * pdfHelpers.js — Shared PDF Drawing Utilities for KavachAI Generators
 * 
 * Extracted from the duplicate helper functions that were copy-pasted across
 * supurdnamaPdf.js, panchDocumentsPdf.js, and panchanamaPdf.js.
 * 
 * All functions use the custom Kannada OpenType shaping engine from kannadaPdfEngine.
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


// ─── Page Constants ────────────────────────────────────────────────────────────
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_LEFT = 55;
const MARGIN_RIGHT = 55;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
const CENTER_X = PAGE_WIDTH / 2;


/**
 * Draw bold mixed-script text (Kannada glyphs shaped, Latin via bold font).
 */
function drawBold(page, text, x, y, kf, ebf, size = 13.5, color = rgb(0, 0, 0)) {
  if (!text) return;
  const runs = splitTextIntoRuns(String(text));
  let cx = x;
  for (const run of runs) {
    if (run.isKannada) {
      drawShapedText(page, run.text, { x: cx, y, size, font: kf, color, isBold: true });
      cx += getShapedKannadaWidth(run.text, kf, size);
    } else {
      page.drawText(run.text, { x: cx, y, size, font: ebf, color });
      cx += ebf.widthOfTextAtSize(run.text, size);
    }
  }
}


/**
 * Draw regular mixed-script text (Kannada shaped, Latin via regular font).
 */
function drawText(page, text, x, y, kf, ef, size = 13.5, color = rgb(0, 0, 0)) {
  drawMixedText(page, String(text || ''), {
    x, y, size, kannadaFont: kf, latinFont: ef, color
  });
}


/**
 * Draw centered bold text — calculates width and offsets from center X.
 */
function drawCenteredBold(page, text, centerX, y, kf, ebf, size = 14, color = rgb(0, 0, 0)) {
  const w = getTextWidth(String(text), size, kf, ebf);
  drawBold(page, text, centerX - w / 2, y, kf, ebf, size, color);
}


/**
 * Draw a multi-paragraph wrapped block with justified alignment.
 * Returns the final Y coordinate after all text is drawn.
 */
function drawWrappedBlock(page, text, startX, startY, maxWidth, kf, ef, size = 13.5, lineH = 22) {
  const rawText = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const paragraphs = rawText.split('\n');
  let y = startY;
  for (const para of paragraphs) {
    if (!para.trim()) {
      y -= lineH * 0.6;
      continue;
    }
    const lines = wrapTextByWidth(para.trim(), maxWidth, size, kf, ef);
    for (let i = 0; i < lines.length; i++) {
      const isLast = (i === lines.length - 1);
      drawJustifiedMixedText(page, lines[i], isLast, startX, y, maxWidth, size, kf, ef);
      y -= lineH;
    }
    y -= 4;
  }
  return y;
}


module.exports = {
  // Drawing helpers
  drawBold,
  drawText,
  drawCenteredBold,
  drawWrappedBlock,
  // Page constants
  PAGE_WIDTH,
  PAGE_HEIGHT,
  MARGIN_LEFT,
  MARGIN_RIGHT,
  CONTENT_WIDTH,
  CENTER_X,
  // Re-export kannadaPdfEngine utilities for convenience
  drawMixedText,
  drawShapedText,
  getTextWidth,
  wrapTextByWidth,
  splitTextIntoRuns,
  getShapedKannadaWidth,
  drawJustifiedMixedText,
  rgb
};
