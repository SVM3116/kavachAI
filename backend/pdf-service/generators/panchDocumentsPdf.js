const { rgb } = require('pdf-lib');
const {
  drawMixedText,
  drawShapedText,
  getTextWidth,
  wrapTextByWidth,
  splitTextIntoRuns,
  getShapedKannadaWidth
} = require('../../pdf/kannadaPdfEngine');

// ─── Helper Functions for Exact Alignment ─────────────────────────────────────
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
    const lines = wrapTextByWidth(para, maxWidth, size, kf, ef);
    for (const line of lines) {
      drawText(page, line, startX, y, kf, ef, size);
      y -= lineH;
    }
    y -= 4;
  }
  return y;
}

// ─── Dynamic Name Extraction Helpers ──────────────────────────────────────────
function extractPanchNameFromConsent(text) {
  if (!text) return null;
  const clean = String(text).trim();
  const mKn = clean.match(/^(?:ನಾನು|ನನ್ನ ಹೆಸರು)\s+(?:ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+ವಯಸ್ಸು|\s+ಆದ|\s+ಜಾತಿ|\s+ಉದ್ಯೋಗ|\s+ಸಾಕಿನ್|\s+ತಮಗೆ|\s+ಎಂಬ|\.|$|\n)/i);
  if (mKn && mKn[1]?.trim()) return mKn[1].trim();
  const mEn = clean.match(/^I,?\s+(?:Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+age|\s+residing|\s+s\/o|\s+d\/o|\s+w\/o|\.|$|\n)/i);
  if (mEn && mEn[1]?.trim()) return mEn[1].trim();
  return null;
}

function extractPanchNameFromNotice(text) {
  if (!text) return null;
  const clean = String(text).trim();
  const mAddressee = clean.match(/(?:ಇವರಿಗೆ|ರಿಗೆ)[,:]?\s*\n+([^\n,]+)/);
  if (mAddressee && mAddressee[1]?.trim()) return mAddressee[1].trim();
  const m = clean.match(/(?:ಪಂಚರಾದ|ಪಂಚರು\s+|ಇವರಿಗೆ[,:]?\s*|ರಿಗೆ[,:]?\s*|ಶ್ರೀ|ಶ್ರೀಮತಿ)\s*([^\n,:]+?)(?:,\s*|ರವರಿಗೆ|ಅವರಿಗೆ|\s+ವಾಸ|\s+ಇವರಿಗೆ|\s+ಆದ|\s+ತಮಗೆ|$|\n)/);
  if (m && m[1]?.trim()) return m[1].trim();
  return null;
}

// ─── Substantive Body Paragraph Cleaners ──────────────────────────────────────
function cleanNoticeBodyText(text) {
  if (!text) return '';
  let t = String(text).trim();
  const idx = t.indexOf('ಈ ಮೂಲಕ');
  if (idx !== -1) {
    t = t.substring(idx);
  } else {
    const lines = t.split('\n');
    const cleaned = [];
    let skip = true;
    for (const line of lines) {
      const l = line.trim();
      if (!l) continue;
      if (skip) {
        if (['ಪೊಲೀಸ್ ಠಾಣೆ', 'ದಿನಾಂಕ:', 'ಪಂಚರ ನೋಟಿಸ್', 'ನೋಟೀಸ್', 'Notice', 'BNSS', 'CrPC', 'ಗೆ,', 'ಇವರಿಗೆ,', 'ವಿಷಯ:'].some(kw => l.includes(kw))) {
          continue;
        }
        if (/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ)\s+.*(?:ವಯಸ್ಸು|ವಾಸ:)/.test(l)) {
          continue;
        }
        skip = false;
      }
      cleaned.push(l);
    }
    t = cleaned.join(' ');
  }
  return t.replace(/\n*(?:ತನಿಖಾಧಿಕಾರಿ|ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು|PSI|Police Sub-Inspector)[\s\S]*$/i, '').trim();
}

function cleanConsentBodyText(text) {
  if (!text) return '';
  let t = String(text).trim();
  const m = t.match(/(ನಾನು\s+[\s\S]+)/);
  if (m) {
    t = m[1].trim();
  } else {
    const lines = t.split('\n');
    const cleaned = [];
    let skip = true;
    for (const line of lines) {
      const l = line.trim();
      if (!l) continue;
      if (skip) {
        if (['ಒಪ್ಪಿಗೆ ಪತ್ರ', 'KSP Form', 'ಫಾರ್ಮ್', 'BNSS', 'CrPC', 'ಕಲಂ 190', 'ಗೆ,', 'ಮಾನ್ಯ ಪೊಲೀಸ್'].some(kw => l.includes(kw))) {
          continue;
        }
        skip = false;
      }
      cleaned.push(l);
    }
    t = cleaned.join(' ');
  }
  return t.replace(/\n*(?:ಸ್ಥಳ:|ದಿನಾಂಕ:|ತಮ್ಮ ವಿಶ್ವಾಸಿ)[\s\S]*$/, '').trim();
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1. POLICE NOTICE TO PANCH (Sec 179 BNSS / 100(4) CrPC) — 1:1 Match to Official Format
// ═══════════════════════════════════════════════════════════════════════════════
async function generatePoliceNoticePdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const PW = 595, PH = 842; // A4
  const page = pdfDoc.addPage([PW, PH]);
  const CX = PW / 2;
  const ML = 55;
  const CW = PW - ML - 55; // 485 pt

  const stationName = data.police_station || data.policeStation || '—';
  const stationArea = data.station_area || data.stationArea || data.place_of_offence || data.placeOfOffence || stationName;
  const noticeDate = data.notice_date || data.noticeDate || data.inspection_date || '—';
  const crimeNo = data.crime_number || '—';
  const crimeYear = data.crime_year || '';
  const crimeStr = crimeYear ? `${crimeNo}/${crimeYear}` : `${crimeNo}`;
  const sections = data.sections_of_law || '—';
  
  // Complainant details
  const compName = data.complainant_name || data.complainantName || '—';
  const compAge = data.complainant_age || data.complainantAge || '—';
  const compAddr = data.complainant_address || data.complainantAddress || '—';

  // Panch details (Panch 1 or Panch 2 based on panch_target)
  const targetPanch = data.target_panch === 2 ? (data.panch_2 || data.panch2) : (data.panch_1 || data.panch1);
  let pName = data.panch_name || data.dynamic_panch_name || targetPanch?.name || targetPanch?.full_name || '—';
  const pAddr = targetPanch?.address || '—';

  let y = PH - 65;

  // 1. Top Right: Location & Date
  const locText = `${stationArea}`;
  const dateText = `ದಿನಾಂಕ: ${noticeDate}`;
  const locW = getTextWidth(locText, 13, kannadaFont, englishFont);
  const dateW = getTextWidth(dateText, 13, kannadaFont, englishFont);
  const rightX = PW - 55 - Math.max(locW, dateW);
  drawText(page, locText, rightX, y, kannadaFont, englishFont, 13);
  y -= 20;
  drawText(page, dateText, rightX, y, kannadaFont, englishFont, 13);
  y -= 45;

  // 2. Center Heading: -: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-
  drawCenteredBold(page, '-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-', CX, y, kannadaFont, englishBoldFont, 15);
  // Underline
  const titleW = getTextWidth('-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-', 15, kannadaFont, englishBoldFont);
  page.drawLine({
    start: { x: CX - titleW / 2, y: y - 3 },
    end: { x: CX + titleW / 2, y: y - 3 },
    thickness: 1,
    color: rgb(0, 0, 0)
  });
  y -= 40;

  // 3. Body Requisition Paragraph (Strictly pure substantive paragraph)
  const defaultNotice = `    ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ${stationName} ಅಪರಾಧ ಸಂಖ್ಯೆ ${crimeStr} ${sections} ನೇದ್ದರಲ್ಲಿ ಫಿರ್ಯಾದುದಾರರಾದ ${compName} ವಯಸ್ಸು- ${compAge} ವರ್ಷ, ${compAddr} ಇವರು ತೋರಿಸುವ ಘಟನಾ ಸ್ಥಳವನ್ನು ನೋಡಿ ಆ ಬಗ್ಗೆ ಸವಿಸ್ತಾರ ಪಂಚನಾಮಾ ಬರೆಯಿಸಿಕೊಡಲು ಕೋರಲಾಗಿದೆ.`;
  const rawNotice = (data.notice_text || data.noticeText || defaultNotice).trim();

  // Dynamic Panch Name Extraction from raw notice text if edited by officer:
  const extractedNoticeName = extractPanchNameFromNotice(rawNotice);
  if (extractedNoticeName) {
    pName = extractedNoticeName;
  }

  const bodyText = cleanNoticeBodyText(rawNotice);
  y = drawWrappedBlock(page, bodyText, ML, y, CW, kannadaFont, englishFont, 13.5, 23);
  y -= 35;

  // 4. Right Side Signature: ತನಿಖಾಧಿಕಾರಿ
  const sigText = 'ತನಿಖಾಧಿಕಾರಿ';
  const sigW = getTextWidth(sigText, 14, kannadaFont, englishBoldFont);
  drawBold(page, sigText, PW - 55 - sigW - 30, y, kannadaFont, englishBoldFont, 14);
  y -= 50;

  // 5. Bottom Left Addressee: ಇವರಿಗೆ, ... (Updated from ರಿಗೆ, as strictly requested by user)
  const addresseeStartY = y;
  drawBold(page, 'ಇವರಿಗೆ,', ML, y, kannadaFont, englishBoldFont, 14);
  y -= 22;
  drawBold(page, `${pName}`, ML, y, kannadaFont, englishBoldFont, 13.5);
  y -= 20;

  const addrLines = pAddr.split('\n');
  for (const al of addrLines) {
    drawText(page, al.trim(), ML, y, kannadaFont, englishFont, 13);
    y -= 19;
  }

  // 6. Panch Acknowledgment / Signature Block (Right side)
  const cleanNoticeSignName = pName && pName !== '—'
    ? pName.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)\s+/i, '').trim()
    : '';
  const pAckSignText = cleanNoticeSignName ? `(${cleanNoticeSignName})` : '(............................................)';
  const ackLabel = 'ನೋಟಿಸ್ ಸ್ವೀಕರಿಸಿದ್ದೇನೆ (ಪಂಚರ ಸಹಿ):';
  const ackLabelW = getTextWidth(ackLabel, 12, kannadaFont, englishBoldFont);
  const pAckW = getTextWidth(pAckSignText, 13, kannadaFont, englishBoldFont);
  const ackBlockW = Math.max(ackLabelW, pAckW);
  const ackRightX = PW - 55 - ackBlockW - 20;

  drawBold(page, ackLabel, ackRightX + (ackBlockW - ackLabelW) / 2, addresseeStartY - 22, kannadaFont, englishBoldFont, 12);
  drawBold(page, pAckSignText, ackRightX + (ackBlockW - pAckW) / 2, addresseeStartY - 45, kannadaFont, englishBoldFont, 13);
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. PANCH CONSENT LETTER (ಒಪ್ಪಿಗೆ ಪತ್ರ) — 1:1 Match to Image 2
// ═══════════════════════════════════════════════════════════════════════════════
async function generatePanchConsentPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const PW = 595, PH = 842; // A4
  const page = pdfDoc.addPage([PW, PH]);
  const CX = PW / 2;
  const ML = 55;
  const CW = PW - ML - 55;

  const stationName = data.police_station || data.policeStation || '—';
  const stationCity = data.station_city || data.stationCity || data.district || '';
  const consentPlace = data.consent_place || data.consentPlace || data.station_area || data.place_of_offence || '—';
  const consentDate = data.consent_date || data.consentDate || data.inspection_date || '—';
  const crimeNo = data.crime_number || '—';
  const crimeYear = data.crime_year || '';
  const crimeStr = crimeYear ? `${crimeNo}/${crimeYear}` : `${crimeNo}`;
  const sections = data.sections_of_law || '—';

  // Complainant details
  const compName = data.complainant_name || data.complainantName || '—';
  const compAge = data.complainant_age || data.complainantAge || '—';
  const compAddr = data.complainant_address || data.complainantAddress || '—';

  // Target Panch (Panch 1 or Panch 2)
  const targetPanch = data.target_panch === 2 ? (data.panch_2 || data.panch2) : (data.panch_1 || data.panch1);
  let pName = data.panch_name || data.dynamic_panch_name || targetPanch?.name || targetPanch?.full_name || '—';
  const pAge = targetPanch?.age || '—';
  const pCaste = targetPanch?.caste || '—';
  const pOcc = targetPanch?.occupation || '—';
  const pAddr = targetPanch?.address || '—';

  let y = PH - 65;

  // 1. Center Heading: ಒಪ್ಪಿಗೆ ಪತ್ರ
  drawCenteredBold(page, 'ಒಪ್ಪಿಗೆ ಪತ್ರ', CX, y, kannadaFont, englishBoldFont, 15);
  y -= 35;

  // 2. To Address:
  drawBold(page, 'ಗೆ,', ML, y, kannadaFont, englishBoldFont, 14);
  y -= 20;
  drawBold(page, 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್', ML, y, kannadaFont, englishBoldFont, 13.5);
  y -= 20;

  // Format station display: e.g. "APMC ಪೊಲೀಸ್ ಠಾಣೆ" (prevents duplicate raw strings)
  const cleanStation = (stationName || '').trim();
  const formattedStation = cleanStation.includes('ಠಾಣೆ') || cleanStation.toLowerCase().includes('police')
    ? cleanStation
    : `${cleanStation} ಪೊಲೀಸ್ ಠಾಣೆ`;
  drawBold(page, `${formattedStation}`, ML, y, kannadaFont, englishBoldFont, 13.5);
  y -= 20;

  // Only draw stationCity if it exists AND is DIFFERENT from stationName!
  // Fixes: "why the double times repeated STATION NAME AND PLACE"
  const cleanCity = (stationCity || '').trim();
  if (cleanCity && cleanCity.toLowerCase() !== cleanStation.toLowerCase() && !cleanStation.toLowerCase().includes(cleanCity.toLowerCase())) {
    drawText(page, `${cleanCity}`, ML, y, kannadaFont, englishFont, 13);
    y -= 35;
  } else {
    y -= 20;
  }

  // 3. Body Statement (Strictly pure declaration paragraph)
  const defaultConsent = `        ನಾನು ${pName} ವಯಸ್ಸು- ${pAge} ವರ್ಷ, ಜಾತಿ- ${pCaste}, ಉದ್ಯೋಗ- ${pOcc} ${pAddr} ಆದ ನಾನು ತಮಗೆ ಹೇಳಿ ಟೈಪ ಮಾಡಿಸಿ ಕೊಡುವುದೇನೆಂದರೆ, ${stationName} ಅಪರಾಧ ಸಂಖ್ಯೆ: ${crimeStr} ${sections} ನೇದ್ದರಲ್ಲಿ ಫಿರ್ಯಾದುದಾರರಾದ ${compName} ವಯಸ್ಸು- ${compAge} ವರ್ಷ, ${compAddr} ಇವರು ತೋರಿಸುವ ಸ್ಥಳವನ್ನು ನೋಡಿ ಆ ಬಗ್ಗೆ ಸವಿಸ್ತಾರ ಪಂಚನಾಮಾ ಬರೆಯಿಸಿಕೊಡಲು ನನ್ನದೂ ಒಪ್ಪಿಗೆ ಇರುತ್ತದೆ.`;
  const rawConsent = (data.consent_text || data.consentText || defaultConsent).trim();

  // DYNAMIC NAME EXTRACTION:
  // If the officer edited the name in the editor box (e.g. "ನಾನು [New Name], ವಯಸ್ಸು..."),
  // automatically extract it from the prose so the signature block always matches!
  const extractedConsentName = extractPanchNameFromConsent(rawConsent);
  if (extractedConsentName) {
    pName = extractedConsentName;
  }

  const bodyText = cleanConsentBodyText(rawConsent);
  y = drawWrappedBlock(page, bodyText, ML, y, CW, kannadaFont, englishFont, 13.5, 23);
  y -= 35;

  // 4. Right Side Signature:
  // Dynamically uses the extracted/edited Panch name from the editor box!
  const wishText = 'ತಮ್ಮ ವಿಶ್ವಾಸಿ.';
  const cleanSignName = pName && pName !== '—'
    ? pName.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)\s+/i, '').trim()
    : '';
  const pSignText = cleanSignName ? `(${cleanSignName})` : '(............................................)';
  const pSignW = getTextWidth(pSignText, 13.5, kannadaFont, englishBoldFont);
  const wishW = getTextWidth(wishText, 13.5, kannadaFont, englishBoldFont);
  const blockW = Math.max(wishW, pSignW);
  const rightX = PW - 55 - blockW - 20;

  drawBold(page, wishText, rightX + (blockW - wishW) / 2, y, kannadaFont, englishBoldFont, 13.5);
  y -= 45;
  drawBold(page, pSignText, rightX + (blockW - pSignW) / 2, y, kannadaFont, englishBoldFont, 13.5);
  y -= 40;

  // 5. Bottom Left Place & Date:
  const cleanPlace = consentPlace && consentPlace !== '—' && consentPlace.trim().toLowerCase() !== cleanStation.toLowerCase()
    ? consentPlace
    : (cleanCity || cleanStation);
  drawBold(page, `ಸ್ಥಳ: ${cleanPlace}`, ML, y, kannadaFont, englishBoldFont, 13);
  y -= 20;
  drawBold(page, `ದಿನಾಂಕ: ${consentDate}`, ML, y, kannadaFont, englishBoldFont, 13);
}

module.exports = {
  generatePoliceNoticePdf,
  generatePanchConsentPdf,
  extractPanchNameFromConsent,
  extractPanchNameFromNotice
};
