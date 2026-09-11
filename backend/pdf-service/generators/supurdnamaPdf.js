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

function drawText(page, text, x, y, kf, ef, size = 13.5, color = rgb(0, 0, 0)) {
  drawMixedText(page, String(text || ''), {
    x, y, size, kannadaFont: kf, latinFont: ef, color
  });
}

function drawCenteredBold(page, text, centerX, y, kf, ebf, size = 14, color = rgb(0, 0, 0)) {
  const w = getTextWidth(String(text), size, kf, ebf);
  drawBold(page, text, centerX - w / 2, y, kf, ebf, size, color);
}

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

// ═══════════════════════════════════════════════════════════════════════════════
// SUPURDNAMA INDEMNITY BOND (BNSS §497 / CrPC §451/457)
// ═══════════════════════════════════════════════════════════════════════════════
async function generateSupurdnamaPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const PW = 595, PH = 842;
  const page = pdfDoc.addPage([PW, PH]);
  const CX = PW / 2;
  const ML = 55;
  const CW = PW - ML - 55;

  const stationName = data.police_station || data.policeStation || '—';
  const crimeNo = data.crime_number || '—';
  const crimeYear = data.crime_year || '';
  const crimeStr = crimeYear ? `${crimeNo}/${crimeYear}` : `${crimeNo}`;
  const sections = data.sections_of_law || '—';
  const courtName = data.court_name || '—';
  const courtOrderNo = data.court_order_number || '—';
  const courtOrderDate = data.court_order_date || '—';
  const claimantName = data.claimant_name || data.complainant_name || '—';
  const claimantAddr = data.claimant_address || data.complainant_address || '—';
  const propertyDesc = data.property_description || '—';
  const bondAmount = data.bond_amount || '—';

  let y = PH - 65;

  drawCenteredBold(page, 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KARNATAKA STATE POLICE)', CX, y, kannadaFont, englishBoldFont, 14);
  y -= 25;
  drawCenteredBold(page, 'ಮುದ್ದೇಮಾಲು ಹಸ್ತಾಂತರ ಸುಪರ್ದನಾಮಾ ಬಾಂಡ್ (SUPURDNAMA BOND)', CX, y, kannadaFont, englishBoldFont, 14);
  y -= 15;

  page.drawLine({ start: { x: ML, y }, end: { x: PW - ML, y }, thickness: 1, color: rgb(0, 0, 0) });
  y -= 25;

  drawBold(page, `ಠಾಣೆ: ${stationName}`, ML, y, kannadaFont, englishBoldFont, 13);
  drawBold(page, `ಅಪರಾಧ ಸಂಖ್ಯೆ: ${crimeStr}`, PW - ML - 180, y, kannadaFont, englishBoldFont, 13);
  y -= 22;
  drawBold(page, `ಕಲಂ: ${sections}`, ML, y, kannadaFont, englishBoldFont, 13);
  y -= 22;
  drawBold(page, `ನ್ಯಾಯಾಲಯದ ಆದೇಶ: ${courtName} (ಆದೇಶ ಸಂ: ${courtOrderNo}, ದಿನಾಂಕ: ${courtOrderDate})`, ML, y, kannadaFont, englishBoldFont, 12);
  y -= 30;

  const bondPledge = `        ನಾನು ${claimantName} ${claimantAddr} ಆದ ನಾನು ಈ ಮೂಲಕ ${stationName} ಪೊಲೀಸ್ ಠಾಣೆಗೆ ಬರೆದುಕೊಡುವ ಸುಪರ್ದನಾಮಾ ಬಾಂಡ್ ಏನೆಂದರೆ:\n\n` +
    `೧. ಮೇಲ್ಕಂಡ ಪ್ರಕರಣದಲ್ಲಿ ಜಪ್ತು ಮಾಡಲಾಗಿದ್ದ ನನ್ನ ಮಾಲೀಕತ್ವದ ${propertyDesc} ಸ್ವತ್ತನ್ನು ನ್ಯಾಯಾಲಯದ ಆದೇಶದ ಮೇರೆಗೆ ಮಧ್ಯಂತರ ಸುಪರ್ದಿಗೆ ಪಡೆದುಕೊಂಡಿರುತ್ತೇನೆ.\n\n` +
    `೨. ಸದರಿ ಸ್ವತ್ತಿನ ಮೌಲ್ಯವಾದ ${bondAmount} ರೂಪಾಯಿಗಳಿಗೆ ನಾನು ವೈಯಕ್ತಿಕ ಬಾಂಡ್ ನೀಡಿದ್ದು, ಈ ಸ್ವತ್ತನ್ನು ಯಾವುದೇ ಕಾರಣಕ್ಕೂ ಮಾರಾಟ ಮಾಡುವುದಿಲ್ಲ, ಪರಭಾರೆ ಮಾಡುವುದಿಲ್ಲ, ಅಥವಾ ಯಾವುದೇ ರೀತಿಯ ಬದಲಾವಣೆ ಮಾಡುವುದಿಲ್ಲ.\n\n` +
    `೩. ನ್ಯಾಯಾಲಯ ಅಥವಾ ತನಿಖಾಧಿಕಾರಿಗಳು ವಿಚಾರಣೆಯ ಯಾವುದೇ ಹಂತದಲ್ಲಿ ಸದರಿ ಸ್ವತ್ತನ್ನು ಹಾಜರುಪಡಿಸಲು ಆದೇಶಿಸಿದಾಗ ಯಾವುದೇ ನೆಪವಿಲ್ಲದೆ ತಕ್ಷಣ ಹಾಜರುಪಡಿಸಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ. ತಪ್ಪಿದಲ್ಲಿ ಬಾಂಡ್ ಮೊತ್ತವನ್ನು ಸರ್ಕಾರಕ್ಕೆ ಮುಟ್ಟುಗೋಲು ಹಾಕಿಕೊಳ್ಳಲು ನನ್ನ ಸಂಪೂರ್ಣ ಒಪ್ಪಿಗೆ ಇರುತ್ತದೆ.`;

  y = drawWrappedBlock(page, bondPledge, ML, y, CW, kannadaFont, englishFont, 13, 21);
  y -= 45;

  drawBold(page, 'ಸುಪರ್ದಿದಾರರ ಸಹಿ:', ML, y, kannadaFont, englishBoldFont, 13.5);
  drawBold(page, 'ನನ್ನ ಸಮಕ್ಷಮ (SHO):', PW - ML - 160, y, kannadaFont, englishBoldFont, 13.5);
  y -= 25;
  const claimantSign = claimantName && claimantName !== '—' ? `(${claimantName})` : '(............................................)';
  drawText(page, claimantSign, ML, y, kannadaFont, englishFont, 13);
  drawText(page, 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು', PW - ML - 160, y, kannadaFont, englishFont, 13);
}

module.exports = {
  generateSupurdnamaPdf
};
