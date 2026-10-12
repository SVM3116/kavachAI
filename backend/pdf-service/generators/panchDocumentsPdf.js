const { rgb } = require('pdf-lib');
const {
  drawBold,
  drawText,
  drawCenteredBold,
  wrapTextByWidth,
  splitTextIntoRuns,
  getShapedKannadaWidth,
  drawShapedText,
  drawJustifiedMixedText,
  getTextWidth
} = require('./pdfHelpers');

// ─── Dynamic Name Extraction Helpers ──────────────────────────────────────────
function extractPanchNameFromConsent(text) {
  if (!text) return null;
  const clean = String(text).trim();
  const mKn = clean.match(/^(?:ನಾನು|ನನ್ನ ಹೆಸರು)\s+(?:ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+ವಯಸ್ಸು|\s+ಆದ|\s+ಜಾತಿ|\s+ಉದ್ಯೋಗ|\s+ಸಾಕಿನ್|\s+ತಮಗೆ|\s+ಎಂಬ|\.|$|\n)/i);
  if (mKn && mKn[1]?.trim()) {
    const val = mKn[1].trim();
    if (!['ಪಂಚರಾದ', 'ಮೇಲೆ ತಿಳಿಸಿದ', 'ಪಂಚಾಯ್ತುದಾರ', 'ಫಿರ್ಯಾದಿ', 'ದೂರುದಾರ'].some(kw => val.includes(kw))) {
      return val;
    }
  }
  const mEn = clean.match(/^I,?\s+(?:Mr\.|Mrs\.|Ms\.)?\s*([^,:\n]+?)(?:,|\s+age|\s+residing|\s+s\/o|\s+d\/o|\s+w\/o|\.|$|\n)/i);
  if (mEn && mEn[1]?.trim()) return mEn[1].trim();
  return null;
}

function extractPanchNameFromNotice(text) {
  if (!text) return null;
  const clean = String(text).trim();
  const mAddressee = clean.match(/(?:ಇವರಿಗೆ|ರಿಗೆ)[,:]?\s*\n+([^\n,]+)/);
  if (mAddressee && mAddressee[1]?.trim()) {
    const val = mAddressee[1].trim();
    if (!['ಶ್ರೀ', 'ಫಿರ್ಯಾದುದಾರ', 'ಫಿರ್ಯಾದಿ', 'ಈ ಮೂಲಕ', 'ದೂರುದಾರ'].some(kw => val.includes(kw))) {
      return val;
    }
  }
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
// 1. POLICE NOTICE TO PANCH (Sec 179 BNSS / 100(4) CrPC) — 100% Dynamic Layout
// ═══════════════════════════════════════════════════════════════════════════════
async function generatePoliceNoticePdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const PW = 595, PH = 842;
  let page = pdfDoc.addPage([PW, PH]);
  const CX = PW / 2;
  const ML = 55;
  const MR = 55;
  const MB = 50;
  const CW = PW - ML - MR;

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

  // Panch details (Panch 1 or Panch 2 based on target_panch)
  const targetPanch = data.target_panch === 2 ? (data.panch_2 || data.panch2) : (data.panch_1 || data.panch1);
  let pName = targetPanch?.full_name || targetPanch?.name || data.panch_name || data.dynamic_panch_name || '—';
  const pAddr = targetPanch?.address || '—';

  let y = PH - 65;

  function ensureSpace(needed) {
    if (y - needed < MB) {
      page = pdfDoc.addPage([PW, PH]);
      y = PH - 65;
    }
  }

  // 1. Top Right: Location & Date (dynamically bounded so it never collides with left margin)
  const maxHeaderW = CW * 0.45;
  const locLines = wrapTextByWidth(String(stationArea || '—'), maxHeaderW, 13, kannadaFont, englishFont);
  const dateText = `ದಿನಾಂಕ: ${noticeDate}`;
  const dateW = getTextWidth(dateText, 13, kannadaFont, englishFont);
  const locWidths = locLines.map(l => getTextWidth(l, 13, kannadaFont, englishFont));
  const maxTopW = Math.max(...locWidths, dateW);
  const rightX = Math.max(PW - MR - maxTopW, CX + 10);

  for (const ll of locLines) {
    drawText(page, ll, rightX, y, kannadaFont, englishFont, 13);
    y -= 19;
  }
  drawText(page, dateText, rightX, y, kannadaFont, englishFont, 13);
  y -= 38;

  // 2. Center Heading: -: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-
  const noticeTitle = data.notice_title || '-: ಪೊಲೀಸ್ ನೋಟೀಸ್ :-';
  drawCenteredBold(page, noticeTitle, CX, y, kannadaFont, englishBoldFont, 15);
  const titleW = getTextWidth(noticeTitle, 15, kannadaFont, englishBoldFont);
  page.drawLine({
    start: { x: CX - titleW / 2, y: y - 3 },
    end: { x: CX + titleW / 2, y: y - 3 },
    thickness: 1,
    color: rgb(0, 0, 0)
  });
  y -= 35;

  // 3. Body Requisition Paragraph (Strictly pure substantive paragraph with pagination)
  const defaultNotice = `    ಈ ಮೂಲಕ ನಿಮಗೆ ತಿಳಿಯಪಡಿಸುವುದೇನೆಂದರೆ, ${stationName} ಅಪರಾಧ ಸಂಖ್ಯೆ ${crimeStr} ${sections} ನೇದ್ದರಲ್ಲಿ ಫಿರ್ಯಾದುದಾರರಾದ ${compName} ವಯಸ್ಸು- ${compAge} ವರ್ಷ, ${compAddr} ಇವರು ತೋರಿಸುವ ಘಟನಾ ಸ್ಥಳವನ್ನು ನೋಡಿ ಆ ಬಗ್ಗೆ ಸವಿಸ್ತಾರ ಪಂಚನಾಮಾ ಬರೆಯಿಸಿಕೊಡಲು ಕೋರಲಾಗಿದೆ.`;
  const rawNotice = (data.notice_text || data.noticeText || defaultNotice).trim();

  if (!pName || pName === '—') {
    const extractedNoticeName = extractPanchNameFromNotice(rawNotice);
    if (extractedNoticeName) {
      pName = extractedNoticeName;
    }
  }

  const bodyText = cleanNoticeBodyText(rawNotice);
  const bodyParas = bodyText.split('\n');
  const lineHBody = 23;
  const fsBody = 13.5;

  for (const para of bodyParas) {
    if (!para.trim()) {
      y -= lineHBody * 0.5;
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
  y -= 25;

  // 4. Right Side Signature: ತನಿಖಾಧಿಕಾರಿಗಳು (Official Investigating Officer Signature)
  ensureSpace(140);

  const sigText = 'ತನಿಖಾಧಿಕಾರಿಗಳು';
  const sigW = getTextWidth(sigText, 14, kannadaFont, englishBoldFont);
  drawBold(page, sigText, PW - MR - sigW - 30, y, kannadaFont, englishBoldFont, 14);

  const ioName = data.io_name || data.investigating_officer || '';
  const ioDesig = data.io_designation || data.officer_designation || '';
  let officerY = y - 22;
  if (ioName && ioName !== '—') {
    const ioText = ioDesig ? `(${ioName}) ${ioDesig}` : `(${ioName})`;
    const ioW = getTextWidth(ioText, 12, kannadaFont, englishBoldFont);
    drawBold(page, ioText, PW - MR - ioW - 30, officerY, kannadaFont, englishBoldFont, 12);
    officerY -= 18;
  }
  y = Math.min(y - 45, officerY - 10);

  // 5. Bottom Left Addressee: ಇವರಿಗೆ, ... (Dynamically wrapped address, never overflow)
  drawBold(page, 'ಇವರಿಗೆ,', ML, y, kannadaFont, englishBoldFont, 14);
  y -= 22;
  drawBold(page, `${pName}`, ML, y, kannadaFont, englishBoldFont, 13.5);
  y -= 20;

  const cleanAddr = String(pAddr || '—').replace(/\r?\n/g, ', ').trim();
  const addrLines = wrapTextByWidth(cleanAddr, CW - 50, 13, kannadaFont, englishFont);
  for (const al of addrLines) {
    ensureSpace(19);
    drawText(page, al.trim(), ML, y, kannadaFont, englishFont, 13);
    y -= 19;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. PANCH CONSENT LETTER (ಒಪ್ಪಿಗೆ ಪತ್ರ) — 100% Dynamic Layout
// ═══════════════════════════════════════════════════════════════════════════════
async function generatePanchConsentPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data) {
  const PW = 595, PH = 842;
  let page = pdfDoc.addPage([PW, PH]);
  const CX = PW / 2;
  const ML = 55;
  const MR = 55;
  const MB = 50;
  const CW = PW - ML - MR;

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

  function ensureSpace(needed) {
    if (y - needed < MB) {
      page = pdfDoc.addPage([PW, PH]);
      y = PH - 65;
    }
  }

  // 1. Center Heading: ಒಪ್ಪಿಗೆ ಪತ್ರ
  const consentTitle = data.consent_title || 'ಒಪ್ಪಿಗೆ ಪತ್ರ';
  drawCenteredBold(page, consentTitle, CX, y, kannadaFont, englishBoldFont, 15);
  y -= 35;

  // 2. To Address:
  drawBold(page, 'ಗೆ,', ML, y, kannadaFont, englishBoldFont, 14);
  y -= 20;
  const toDesig = data.to_designation || 'ಮಾನ್ಯ ಪೊಲೀಸ್ ಸಬ್ ಇನ್ಸ್‌ಪೆಕ್ಟರ್';
  drawBold(page, toDesig, ML, y, kannadaFont, englishBoldFont, 13.5);
  y -= 20;

  // Format station display with multi-line auto-wrapping
  const cleanStation = (stationName || '').trim();
  const formattedStation = cleanStation.includes('ಠಾಣೆ') || cleanStation.toLowerCase().includes('police')
    ? cleanStation
    : `${cleanStation} ಪೊಲೀಸ್ ಠಾಣೆ`;
  
  const stationLines = wrapTextByWidth(formattedStation, CW - 50, 13.5, kannadaFont, englishBoldFont);
  for (const sl of stationLines) {
    drawBold(page, sl, ML, y, kannadaFont, englishBoldFont, 13.5);
    y -= 19;
  }

  const cleanCity = (stationCity || '').trim();
  if (cleanCity && cleanCity.toLowerCase() !== cleanStation.toLowerCase() && !cleanStation.toLowerCase().includes(cleanCity.toLowerCase())) {
    drawText(page, `${cleanCity}`, ML, y, kannadaFont, englishFont, 13);
    y -= 25;
  } else {
    y -= 10;
  }

  // 3. Body Statement (Strictly pure declaration paragraph with pagination)
  const defaultConsent = `        ನಾನು ${pName} ವಯಸ್ಸು- ${pAge} ವರ್ಷ, ಜಾತಿ- ${pCaste}, ಉದ್ಯೋಗ- ${pOcc} ${pAddr} ಆದ ನಾನು ತಮಗೆ ಹೇಳಿ ಟೈಪ ಮಾಡಿಸಿ ಕೊಡುವುದೇನೆಂದರೆ, ${stationName} ಅಪರಾಧ ಸಂಖ್ಯೆ: ${crimeStr} ${sections} ನೇದ್ದರಲ್ಲಿ ಫಿರ್ಯಾದುದಾರರಾದ ${compName} ವಯಸ್ಸು- ${compAge} ವರ್ಷ, ${compAddr} ಇವರು ತೋರಿಸುವ ಸ್ಥಳವನ್ನು ನೋಡಿ ಆ ಬಗ್ಗೆ ಸವಿಸ್ತಾರ ಪಂಚನಾಮಾ ಬರೆಯಿಸಿಕೊಡಲು ನನ್ನದೂ ಒಪ್ಪಿಗೆ ಇರುತ್ತದೆ.`;
  const rawConsent = (data.consent_text || data.consentText || defaultConsent).trim();

  const extractedConsentName = extractPanchNameFromConsent(rawConsent);
  if (extractedConsentName) {
    pName = extractedConsentName;
  }

  const bodyText = cleanConsentBodyText(rawConsent);
  const bodyParas = bodyText.split('\n');
  const lineHBody = 23;
  const fsBody = 13.5;

  for (const para of bodyParas) {
    if (!para.trim()) {
      y -= lineHBody * 0.5;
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

  // 4. Right Side Signature & Left Side Place/Date with Dynamic Space Check
  ensureSpace(140);
  y -= 25;

  const wishText = 'ತಮ್ಮ ವಿಶ್ವಾಸಿ.';
  const cleanSignName = pName && pName !== '—'
    ? pName.replace(/^(ಶ್ರೀ|ಶ್ರೀಮತಿ|ಕುಮಾರಿ|Mr\.|Mrs\.|Ms\.)\s+/i, '').trim()
    : '';
  const pSignText = cleanSignName ? `(${cleanSignName})` : '(............................................)';
  
  const wishW = getTextWidth(wishText, 13.5, kannadaFont, englishBoldFont);
  const pSignW = getTextWidth(pSignText, 13.5, kannadaFont, englishBoldFont);
  const blockW = Math.max(wishW, pSignW, 140);
  const rightX = Math.max(PW - MR - blockW - 20, CX);

  drawBold(page, wishText, rightX + (blockW - wishW) / 2, y, kannadaFont, englishBoldFont, 13.5);
  y -= 45;
  drawBold(page, pSignText, rightX + (blockW - pSignW) / 2, y, kannadaFont, englishBoldFont, 13.5);
  y -= 35;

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
