const { rgb } = require('pdf-lib');
const {
  drawBold,
  drawText,
  drawCenteredBold,
  wrapTextByWidth,
  drawJustifiedMixedText,
  getTextWidth
} = require('./pdfHelpers');

// ═══════════════════════════════════════════════════════════════════════════════
// SUPURDNAMA INDEMNITY BOND (BNSS §497 / CrPC §451/457) — 100% Dynamic Layout
// ═══════════════════════════════════════════════════════════════════════════════
async function generateSupurdnamaPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const PW = 595, PH = 842;
  let page = pdfDoc.addPage([PW, PH]);
  const CX = PW / 2;
  const ML = 55;
  const MR = 55;
  const MB = 55;
  const CW = PW - ML - MR;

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

  function ensureSpace(needed) {
    if (y - needed < MB) {
      page = pdfDoc.addPage([PW, PH]);
      y = PH - 65;
    }
  }

  // 1. Dynamic District Police Header Title
  const headerKn = (data.header_district_kn || (data.district_kn ? `${data.district_kn} ಜಿಲ್ಲಾ ಪೊಲೀಸ್` : '')).trim();
  const headerEn = (data.header_district_en || (data.district_en ? `${String(data.district_en).toUpperCase()} DISTRICT POLICE` : (data.district && !data.district.match(/[\u0C80-\u0CFF]/) ? `${String(data.district).toUpperCase()} DISTRICT POLICE` : ''))).trim();

  let headerTitle = 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KARNATAKA STATE POLICE)';
  if (headerKn && headerEn) {
    headerTitle = `${headerKn} (${headerEn})`;
  } else if (headerKn) {
    headerTitle = headerKn;
  }
  const headerFs = headerTitle.length > 55 ? 12 : 13.5;
  drawCenteredBold(page, headerTitle, CX, y, kannadaFont, englishBoldFont, headerFs);
  y -= 25;
  drawCenteredBold(page, 'ಮುದ್ದೇಮಾಲು ಹಸ್ತಾಂತರ ಸುಪರ್ದನಾಮಾ ಬಾಂಡ್ (SUPURDNAMA BOND)', CX, y, kannadaFont, englishBoldFont, 14);
  y -= 15;

  page.drawLine({ start: { x: ML, y }, end: { x: PW - MR, y }, thickness: 1, color: rgb(0, 0, 0) });
  y -= 22;

  // 2. Dynamic 2-Column Docket Row (Station & Crime No) - strictly bounded, zero collision
  const colGap = 16;
  const colW = (CW - colGap) / 2;
  const c1x = ML;
  const c2x = ML + colW + colGap;

  const fsDocket = 12.5;
  const lineHDocket = 17;

  const l1 = 'ಠಾಣೆ: ';
  const l2 = 'ಅಪರಾಧ ಸಂಖ್ಯೆ: ';
  const l1W = getTextWidth(l1, fsDocket, kannadaFont, englishBoldFont) + 4;
  const l2W = getTextWidth(l2, fsDocket, kannadaFont, englishBoldFont) + 4;

  const v1W = Math.max(colW - l1W, 50);
  const v2W = Math.max(colW - l2W, 50);

  const v1Lines = wrapTextByWidth(String(stationName || '—'), v1W, fsDocket, kannadaFont, englishFont);
  const v2Lines = wrapTextByWidth(String(crimeStr || '—'), v2W, fsDocket, kannadaFont, englishFont);

  const maxRow1Lines = Math.max(v1Lines.length, v2Lines.length, 1);
  const row1H = maxRow1Lines * lineHDocket;
  ensureSpace(row1H + 4);

  drawBold(page, l1, c1x, y, kannadaFont, englishBoldFont, fsDocket);
  for (let i = 0; i < v1Lines.length; i++) {
    drawText(page, v1Lines[i], c1x + l1W, y - (i * lineHDocket), kannadaFont, englishFont, fsDocket);
  }

  drawBold(page, l2, c2x, y, kannadaFont, englishBoldFont, fsDocket);
  for (let j = 0; j < v2Lines.length; j++) {
    drawText(page, v2Lines[j], c2x + l2W, y - (j * lineHDocket), kannadaFont, englishFont, fsDocket);
  }
  y -= (row1H + 6);

  // 3. Dynamic Full-Width Row: ಕಲಂ (Sections of Law)
  const lSec = 'ಕಲಂ: ';
  const lSecW = getTextWidth(lSec, fsDocket, kannadaFont, englishBoldFont) + 4;
  const secLines = wrapTextByWidth(String(sections || '—'), CW - lSecW, fsDocket, kannadaFont, englishFont);
  const secH = Math.max(secLines.length, 1) * lineHDocket;
  ensureSpace(secH + 4);

  drawBold(page, lSec, ML, y, kannadaFont, englishBoldFont, fsDocket);
  for (let i = 0; i < secLines.length; i++) {
    drawText(page, secLines[i], ML + lSecW, y - (i * lineHDocket), kannadaFont, englishFont, fsDocket);
  }
  y -= (secH + 6);

  // 4. Dynamic Full-Width Row: ನ್ಯಾಯಾಲಯದ ಆದೇಶ (Court Order)
  const lCourt = 'ನ್ಯಾಯಾಲಯದ ಆದೇಶ: ';
  const lCourtW = getTextWidth(lCourt, 12, kannadaFont, englishBoldFont) + 4;
  const courtOrderText = `${courtName} (ಆದೇಶ ಸಂ: ${courtOrderNo}, ದಿನಾಂಕ: ${courtOrderDate})`;
  const courtLines = wrapTextByWidth(courtOrderText, CW - lCourtW, 12, kannadaFont, englishFont);
  const courtH = Math.max(courtLines.length, 1) * 16;
  ensureSpace(courtH + 4);

  drawBold(page, lCourt, ML, y, kannadaFont, englishBoldFont, 12);
  for (let i = 0; i < courtLines.length; i++) {
    drawText(page, courtLines[i], ML + lCourtW, y - (i * 16), kannadaFont, englishFont, 12);
  }
  y -= (courtH + 16);

  // 5. Dynamic Multi-Paragraph Bond Declaration with Pagination
  const bondPledge = `        ನಾನು ${claimantName} ${claimantAddr} ಆದ ನಾನು ಈ ಮೂಲಕ ${stationName} ಪೊಲೀಸ್ ಠಾಣೆಗೆ ಬರೆದುಕೊಡುವ ಸುಪರ್ದನಾಮಾ ಬಾಂಡ್ ಏನೆಂದರೆ:\n\n` +
    `೧. ಮೇಲ್ಕಂಡ ಪ್ರಕರಣದಲ್ಲಿ ಜಪ್ತು ಮಾಡಲಾಗಿದ್ದ ನನ್ನ ಮಾಲೀಕತ್ವದ ${propertyDesc} ಸ್ವತ್ತನ್ನು ನ್ಯಾಯಾಲಯದ ಆದೇಶದ ಮೇರೆಗೆ ಮಧ್ಯಂತರ ಸುಪರ್ದಿಗೆ ಪಡೆದುಕೊಂಡಿರುತ್ತೇನೆ.\n\n` +
    `೨. ಸದರಿ ಸ್ವತ್ತಿನ ಮೌಲ್ಯವಾದ ${bondAmount} ರೂಪಾಯಿಗಳಿಗೆ ನಾನು ವೈಯಕ್ತಿಕ ಬಾಂಡ್ ನೀಡಿದ್ದು, ಈ ಸ್ವತ್ತನ್ನು ಯಾವುದೇ ಕಾರಣಕ್ಕೂ ಮಾರಾಟ ಮಾಡುವುದಿಲ್ಲ, ಪರಭಾರೆ ಮಾಡುವುದಿಲ್ಲ, ಅಥವಾ ಯಾವುದೇ ರೀತಿಯ ಬದಲಾವಣೆ ಮಾಡುವುದಿಲ್ಲ.\n\n` +
    `೩. ನ್ಯಾಯಾಲಯ ಅಥವಾ ತನಿಖಾಧಿಕಾರಿಗಳು ವಿಚಾರಣೆಯ ಯಾವುದೇ ಹಂತದಲ್ಲಿ ಸದರಿ ಸ್ವತ್ತನ್ನು ಹಾಜರುಪಡಿಸಲು ಆದೇಶಿಸಿದಾಗ ಯಾವುದೇ ನೆಪವಿಲ್ಲದೆ ತಕ್ಷಣ ಹಾಜರುಪಡಿಸಲು ಬದ್ಧನಾಗಿರುತ್ತೇನೆ. ತಪ್ಪಿದಲ್ಲಿ ಬಾಂಡ್ ಮೊತ್ತವನ್ನು ಸರ್ಕಾರಕ್ಕೆ ಮುಟ್ಟುಗೋಲು ಹಾಕಿಕೊಳ್ಳಲು ನನ್ನ ಸಂಪೂರ್ಣ ಒಪ್ಪಿಗೆ ಇರುತ್ತದೆ.`;

  const paragraphs = bondPledge.split('\n');
  const lineHBody = 21;
  const fsBody = 13;

  for (const para of paragraphs) {
    if (!para.trim()) {
      y -= lineHBody * 0.6;
      continue;
    }
    const lines = wrapTextByWidth(para.trim(), CW, fsBody, kannadaFont, englishFont);
    for (let i = 0; i < lines.length; i++) {
      ensureSpace(lineHBody);
      const isLast = (i === lines.length - 1);
      drawJustifiedMixedText(page, lines[i], isLast, ML, y, CW, fsBody, kannadaFont, englishFont);
      y -= lineHBody;
    }
    y -= 4;
  }

  // 6. Signatures Block with Dynamic Space Check
  ensureSpace(120);
  y -= 25;

  const shoTitle = 'ನನ್ನ ಸಮಕ್ಷಮ (SHO):';
  const shoDesig = 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು';
  const shoTitleW = getTextWidth(shoTitle, 13.5, kannadaFont, englishBoldFont);
  const shoDesigW = getTextWidth(shoDesig, 13, kannadaFont, englishFont);
  const shoBlockW = Math.max(shoTitleW, shoDesigW, 160);
  const shoX = PW - MR - shoBlockW;

  drawBold(page, 'ಸುಪರ್ದಿದಾರರ ಸಹಿ:', ML, y, kannadaFont, englishBoldFont, 13.5);
  drawBold(page, shoTitle, shoX, y, kannadaFont, englishBoldFont, 13.5);
  y -= 25;

  const claimantSign = claimantName && claimantName !== '—' ? `(${claimantName})` : '(............................................)';
  const claimantLines = wrapTextByWidth(claimantSign, shoX - ML - 20, 13, kannadaFont, englishFont);
  for (let i = 0; i < claimantLines.length; i++) {
    drawText(page, claimantLines[i], ML, y - (i * 18), kannadaFont, englishFont, 13);
  }
  drawText(page, shoDesig, shoX, y, kannadaFont, englishFont, 13);
}

module.exports = {
  generateSupurdnamaPdf
};
