const { rgb, degrees } = require('pdf-lib');
const fs = require('fs');
const path = require('path');
const {
  drawMixedText,
  drawShapedText,
  getTextWidth,
  wrapTextByWidth,
  drawCenteredMixedText,
  splitTextIntoRuns,
  getShapedKannadaWidth
} = require('../../pdf/kannadaPdfEngine');

// ─── String Safety Helper ────────────────────────────────────────────────────
// Converts any value to a clean non-empty string, or returns the fallback.
function cleanVal(val, fallback) {
  const fb = (fallback !== undefined && fallback !== null) ? String(fallback) : 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ';
  if (val === null || val === undefined) return fb;
  const s = String(val).trim();
  return s.length > 0 ? s : fb;
}

// ─── Text Drawing Helpers ────────────────────────────────────────────────────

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

function drawCenteredBoldMixedText(page, text, centerX, y, kannadaFont, englishBoldFont, size, color) {
  if (text === null || text === undefined) return;
  text = String(text);
  const totalWidth = getTextWidth(text, size, kannadaFont, englishBoldFont);
  const startX = centerX - totalWidth / 2;
  drawBoldMixedText(page, text, startX, y, kannadaFont, englishBoldFont, size, color);
}

// ─── Main Generator ──────────────────────────────────────────────────────────

async function generateComplaintRegistrationPdf(pdfDoc, kannadaFont, englishFont, data) {
  const englishBoldFont = await pdfDoc.embedFont('Helvetica-Bold');

  const PAGE_WIDTH = 595;
  const PAGE_HEIGHT = 842;
  const MARGIN_LEFT = 51;
  const MARGIN_RIGHT = 51;
  const MARGIN_TOP = 42.5;
  const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

  const navyColor     = rgb(10/255, 37/255, 64/255);
  const amberColor    = rgb(180/255, 100/255, 0/255);
  const borderColor   = rgb(120/255, 120/255, 120/255);
  const textColor     = rgb(20/255, 20/255, 20/255);
  const labelTextColor= rgb(60/255, 60/255, 60/255);
  const labelBgColor  = rgb(242/255, 242/255, 242/255);
  const whiteColor    = rgb(1, 1, 1);
  const greenBgColor  = rgb(230/255, 245/255, 230/255);
  const greenTextColor= rgb(0/255, 120/255, 0/255);
  const redColor      = rgb(180/255, 0/255, 0/255);
  const lightAmberBg  = rgb(255/255, 248/255, 225/255);
  const amendGray     = rgb(0.80, 0.80, 0.80);
  const amendRowBg    = rgb(250/255, 245/255, 235/255);
  const amendHdrBg    = rgb(90/255, 60/255, 20/255);

  // Has the case been amended?
  const editHistory = Array.isArray(data.editHistory) ? data.editHistory : [];
  const hasEdits = editHistory.length > 0;

  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let pages = [page];
  let currentPageIndex = 0;
  let y = PAGE_HEIGHT - MARGIN_TOP;

  function addNewPage() {
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);
    currentPageIndex = pages.length - 1;
    drawCompactHeader(page);
    y = PAGE_HEIGHT - MARGIN_TOP - 32;
  }

  function checkPageSpace(height) {
    if (y - height < 75) addNewPage();
  }

  function drawCompactHeader(pg) {
    const titleKn = 'ದೂರು ನೋಂದಣಿ ದಾಖಲೆ';
    let caseRefVal = cleanVal(data.caseRefNo, 'Will be generated');
    if (data.isPreview || data.draft ||
        caseRefVal.includes('Will be generated') ||
        caseRefVal.includes('ನೋಂದಣಿ ಸಮಯದಲ್ಲಿ')) {
      caseRefVal = 'Will be generated';
    }
    const textY = PAGE_HEIGHT - MARGIN_TOP - 16;
    drawBoldMixedText(pg, titleKn, MARGIN_LEFT, textY, kannadaFont, englishBoldFont, 10, labelTextColor);
    const refText = `Case Ref: ${caseRefVal}`;
    const refWidth = getTextWidth(refText, 10, kannadaFont, englishBoldFont);
    drawBoldMixedText(pg, refText, PAGE_WIDTH - MARGIN_RIGHT - refWidth, textY, kannadaFont, englishBoldFont, 10, textColor);
    pg.drawLine({
      start: { x: MARGIN_LEFT, y: PAGE_HEIGHT - MARGIN_TOP - 22 },
      end:   { x: PAGE_WIDTH - MARGIN_RIGHT, y: PAGE_HEIGHT - MARGIN_TOP - 22 },
      thickness: 0.5, color: borderColor
    });
  }

  // ─── First Page: Government Header Block ──────────────────────────────────
  let kspLogoImage = null;
  let karnatakaEmblemImage = null;

  try {
    const kspLogoPath = path.join(__dirname, '..', 'assets', 'ksp_logo.jpeg');
    if (fs.existsSync(kspLogoPath)) {
      kspLogoImage = await pdfDoc.embedJpg(fs.readFileSync(kspLogoPath));
    }
  } catch (e) { console.error('KSP logo embed failed:', e); }

  try {
    const govtLogoPath = path.join(__dirname, '..', 'assets', 'karnataka_govt_logo.png');
    if (fs.existsSync(govtLogoPath)) {
      karnatakaEmblemImage = await pdfDoc.embedPng(fs.readFileSync(govtLogoPath));
    }
  } catch (e) { console.error('Govt logo embed failed:', e); }

  // ─── Taller header so all 3 title lines + 70×70 logos all fit without overlap
  const headerHeight = 95;
  const LOGO_SIZE    = 70;
  const LOGO_PAD     = 8;   // padding from header box edges

  page.drawRectangle({
    x: MARGIN_LEFT, y: y - headerHeight, width: CONTENT_WIDTH, height: headerHeight,
    color: whiteColor, borderColor, borderWidth: 0.5
  });

  // Left logo — KSP emblem
  if (kspLogoImage) {
    page.drawImage(kspLogoImage, {
      x: MARGIN_LEFT + LOGO_PAD,
      y: y - headerHeight + (headerHeight - LOGO_SIZE) / 2,   // vertically centred
      width: LOGO_SIZE, height: LOGO_SIZE
    });
  }

  // Right logo — Karnataka Govt seal
  if (karnatakaEmblemImage) {
    page.drawImage(karnatakaEmblemImage, {
      x: PAGE_WIDTH - MARGIN_RIGHT - LOGO_SIZE - LOGO_PAD,
      y: y - headerHeight + (headerHeight - LOGO_SIZE) / 2,   // vertically centred
      width: LOGO_SIZE, height: LOGO_SIZE
    });
  }

  // 3 centred title lines — spaced within the available width (between the two logos)
  const textCenterX = PAGE_WIDTH / 2;
  // Line 1: Government of Karnataka — top of header
  drawCenteredBoldMixedText(page, 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ (GOVERNMENT OF KARNATAKA)',
    textCenterX, y - 20, kannadaFont, englishBoldFont, 11, labelTextColor);
  // Line 2: Karnataka State Police — middle
  drawCenteredBoldMixedText(page, 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ (KARNATAKA STATE POLICE)',
    textCenterX, y - 40, kannadaFont, englishBoldFont, 13, navyColor);
  // Line 3: Complaint Registration Record — lower
  drawCenteredBoldMixedText(page, 'ದೂರು ನೋಂದಣಿ ದಾಖಲೆ (COMPLAINT REGISTRATION RECORD)',
    textCenterX, y - 62, kannadaFont, englishBoldFont, 10, textColor);

  // Navy separator runs BELOW the header rectangle (not inside it)
  page.drawLine({
    start: { x: MARGIN_LEFT,             y: y - headerHeight },
    end:   { x: PAGE_WIDTH - MARGIN_RIGHT, y: y - headerHeight },
    thickness: 2.5, color: navyColor
  });

  y -= (headerHeight + 2.5); // move below header + separator

  // Station + Case Ref subheader bar
  page.drawRectangle({ x: MARGIN_LEFT, y: y - 24, width: CONTENT_WIDTH, height: 24, color: labelBgColor });

  const stationLabel = cleanVal(data.stationNameKn || data.stationName, 'ಠಾಣಾ ವಿವರ ಲಭ್ಯವಿಲ್ಲ');
  const stationCode  = cleanVal(data.stationCode, '');
  const stationStr   = stationCode ? `${stationLabel} (${stationCode})` : stationLabel;
  drawBoldMixedText(page, stationStr, MARGIN_LEFT + 6, y - 14, kannadaFont, englishBoldFont, 10, textColor);

  let headerRefVal = cleanVal(data.complaintReferenceNumber || data.caseRefNo, 'Will be generated');
  if (data.isPreview || data.draft ||
      headerRefVal.includes('Will be generated') ||
      headerRefVal.includes('ನೋಂದಣಿ ಸಮಯದಲ್ಲಿ')) {
    headerRefVal = 'Will be generated';
  }
  const refStr   = `Complaint Ref: ${headerRefVal}`;
  const refWidth = getTextWidth(refStr, 10, kannadaFont, englishBoldFont);
  drawBoldMixedText(page, refStr, PAGE_WIDTH - MARGIN_RIGHT - refWidth - 6, y - 14, kannadaFont, englishBoldFont, 10, textColor);

  y -= 26;
  page.drawLine({ start: { x: MARGIN_LEFT, y }, end: { x: PAGE_WIDTH - MARGIN_RIGHT, y }, thickness: 0.5, color: borderColor });
  y -= 12;

  // ─── Section Header & Table Row Helpers ──────────────────────────────────

  function drawSectionHeader(numStr, titleKn, titleEn, bgColor) {
    checkPageSpace(30);
    const bg = bgColor || navyColor;
    page.drawRectangle({ x: MARGIN_LEFT, y: y - 22, width: CONTENT_WIDTH, height: 22, color: bg });
    const combinedTitle = `${numStr}. ${titleKn} / ${titleEn}`;
    drawBoldMixedText(page, combinedTitle, MARGIN_LEFT + 6, y - 15, kannadaFont, englishBoldFont, 10, whiteColor);
    y -= 22;
  }

  function drawTableRows(rowsData) {
    const colWidthLabel = 187.34;
    const colWidthValue = CONTENT_WIDTH - colWidthLabel;

    for (const row of rowsData) {
      const labelText = cleanVal(row.label, '');
      const rawValue  = row.value;

      // Use cleanVal: empty string "" or whitespace → fallback
      let valueText;
      if (row.valueRaw !== undefined) {
        valueText = cleanVal(row.valueRaw, 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ');
      } else {
        valueText = cleanVal(rawValue, 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ');
      }

      const minHeight = row.minHeight || 20;
      const isValueBold = !!row.bold;
      const valueFg = row.valueColor || textColor;

      const labelLines = wrapTextByWidth(labelText, colWidthLabel - 12, 9, kannadaFont, englishFont);
      const valueFont  = isValueBold ? englishBoldFont : englishFont;
      const valueLines = wrapTextByWidth(valueText, colWidthValue - 12, 10, kannadaFont, valueFont);

      const labelCellHeight = labelLines.length * 11 + 6;
      const valueCellHeight = valueLines.length * 13 + 6;
      const rowHeight = Math.max(labelCellHeight, valueCellHeight, minHeight);

      if (y - rowHeight < 75) addNewPage();

      page.drawRectangle({ x: MARGIN_LEFT, y: y - rowHeight, width: colWidthLabel, height: rowHeight, color: labelBgColor });
      page.drawRectangle({ x: MARGIN_LEFT + colWidthLabel, y: y - rowHeight, width: colWidthValue, height: rowHeight, color: whiteColor });
      page.drawLine({ start: { x: MARGIN_LEFT, y }, end: { x: MARGIN_LEFT, y: y - rowHeight }, thickness: 0.5, color: borderColor });
      page.drawLine({ start: { x: PAGE_WIDTH - MARGIN_RIGHT, y }, end: { x: PAGE_WIDTH - MARGIN_RIGHT, y: y - rowHeight }, thickness: 0.5, color: borderColor });
      page.drawLine({ start: { x: MARGIN_LEFT + colWidthLabel, y }, end: { x: MARGIN_LEFT + colWidthLabel, y: y - rowHeight }, thickness: 0.5, color: borderColor });
      page.drawLine({ start: { x: MARGIN_LEFT, y: y - rowHeight }, end: { x: PAGE_WIDTH - MARGIN_RIGHT, y: y - rowHeight }, thickness: 0.5, color: borderColor });

      let textY = y - 3 - 9;
      for (const line of labelLines) {
        const isEnLine = line.includes('(') || line.includes(')');
        drawMixedText(page, line, { x: MARGIN_LEFT + 6, y: textY, size: isEnLine ? 8 : 9, kannadaFont, latinFont: englishFont, color: labelTextColor });
        textY -= 11;
      }

      textY = y - 3 - 10;
      for (const line of valueLines) {
        drawMixedText(page, line, { x: MARGIN_LEFT + colWidthLabel + 6, y: textY, size: 10, kannadaFont, latinFont: valueFont, color: valueFg });
        textY -= 13;
      }

      y -= rowHeight;
    }
    y -= 4;
  }

  // ─── SECTION 1: CASE & OFFICE DETAILS ───────────────────────────────────
  drawSectionHeader('೧', 'ಪ್ರಕರಣ ಮತ್ತು ಠಾಣೆಯ ವಿವರಗಳು', 'CASE AND OFFICE DETAILS');

  const jc = cleanVal(data.jurisdictionConfirmed, 'yes').replace(/\s+/g, ' ').toLowerCase();
  const jcVal = (jc === 'yes' || jc === 'true' || jc === 'ಹೌದು' || jc.includes('within'))
    ? 'ಹೌದು — ವ್ಯಾಪ್ತಿ ಒಳಗೆ (Yes — Within Jurisdiction)'
    : 'ಇಲ್ಲ — ವ್ಯಾಪ್ತಿ ಹೊರಗೆ (No — Outside Jurisdiction)';

  const formattedReceivedOn = cleanVal(
    data.receivedOn || data.dateOfComplaint || data.incidentDateTime,
    new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
  );

  const caseDetailsRows = [
    { label: 'ಪ್ರಕರಣ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ\n(Case Reference Number)', value: data.caseRefNo, bold: true },
    { label: 'ದಾಖಲಾದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ\n(Received On)', value: formattedReceivedOn },
    { label: 'ಸ್ವೀಕರಿಸಿದ ಪೊಲೀಸ್ ಠಾಣೆ\n(Police Station Name)', value: data.stationNameKn || data.stationName },
    { label: 'ಠಾಣಾ ಸಂಕೇತ\n(Station Code)', value: data.stationCode },
    { label: 'ಜಿಲ್ಲೆ\n(District)', value: data.districtKn || data.district },
    { label: 'ಠಾಣಾ ವ್ಯಾಪ್ತಿ ದೃಢೀಕರಣ\n(Jurisdiction Confirmed)', value: jcVal },
  ];

  // If edited, add last-edited info to Section 1
  if (hasEdits) {
    const lastEdit = editHistory[editHistory.length - 1];
    caseDetailsRows.push({
      label: 'ಕೊನೆಯ ತಿದ್ದುಪಡಿ ದಿನಾಂಕ\n(Last Amended On)',
      value: cleanVal(lastEdit.editedAt, '—'),
      valueColor: amberColor,
      bold: true,
    });
    caseDetailsRows.push({
      label: 'ತಿದ್ದುಪಡಿ ಮಾಡಿದ ಅಧಿಕಾರಿ\n(Last Amended By)',
      value: `${cleanVal(lastEdit.editedByName, '—')} (${cleanVal(lastEdit.editedByKgid, '—')}, ${cleanVal(lastEdit.editedByDesignation, '—')})`,
      valueColor: amberColor,
    });
  }

  drawTableRows(caseDetailsRows);

  // ─── SECTION 2: COMPLAINANT DETAILS ─────────────────────────────────────
  drawSectionHeader('೨', 'ದೂರುದಾರರ ವಿವರಗಳು', 'COMPLAINANT DETAILS');

  const genderKnMap = { 'Male': 'ಪುರುಷ (Male)', 'Female': 'ಮಹಿಳೆ (Female)', 'Other': 'ಇತರೆ (Other)' };
  const genderVal = cleanVal(genderKnMap[data.gender] || data.gender, 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ');
  const rawAge = cleanVal(data.age, '');
  const ageVal = rawAge ? `${rawAge} ವರ್ಷ (Years)` : 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ';

  drawTableRows([
    { label: 'ದೂರುದಾರರ ಹೆಸರು\n(Complainant Name)', value: data.complainantName },
    { label: 'ತಂದೆ / ಪತಿಯ ಹೆಸರು\n(Father\'s / Husband\'s Name)', value: data.fatherOrHusbandName },
    { label: 'ವಯಸ್ಸು\n(Age)', valueRaw: ageVal },
    { label: 'ಲಿಂಗ\n(Gender)', valueRaw: genderVal },
    { label: 'ವಾಸದ ಪೂರ್ಣ ವಿಳಾಸ\n(Residential Address)', value: data.address, minHeight: 30 },
    { label: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ\n(Mobile Number)', value: data.mobileNumber },
    { label: 'ಗುರುತಿನ ವಿವರ (ಆಧಾರ್ / ಇತರೆ)\n(Identification Details (Aadhaar / Other))', value: data.aadhaarNumber },
  ]);

  // ─── SECTION 3: INCIDENT DETAILS ────────────────────────────────────────
  drawSectionHeader('೩', 'ಘಟನೆಯ ವಿವರಗಳು', 'INCIDENT DETAILS');

  const natureMap = {
    'theft': 'ಕಳ್ಳತನ (Theft)', 'assault': 'ಹಲ್ಲೆ (Assault)',
    'missing_person': 'ನಾಪತ್ತೆ ವ್ಯಕ್ತಿ (Missing Person)',
    'property_dispute': 'ಆಸ್ತಿ ವಿವಾದ (Property Dispute)',
    'fraud': 'ವಂಚನೆ (Fraud / Cheating)', 'harassment': 'ಕಿರುಕುಳ (Harassment)',
    'accident': 'ರಸ್ತೆ ಅಪಘಾತ (Road Accident)',
    'domestic_violence': 'ಗೃಹ ಹಿಂಸಾಚಾರ (Domestic Violence)',
    'other': 'ಇತರ (Other)',
    'Theft': 'ಕಳ್ಳತನ (Theft)', 'Assault': 'ಹಲ್ಲೆ (Assault)',
    'Fraud': 'ವಂಚನೆ (Fraud / Cheating)', 'Harassment': 'ಕಿರುಕುಳ (Harassment)',
    'Accident': 'ರಸ್ತೆ ಅಪಘಾತ (Road Accident)',
    'Robbery': 'ದರೋಡೆ (Robbery)', 'Murder': 'ಕೊಲೆ (Murder)',
    'Kidnapping': 'ಅಪಹರಣ (Kidnapping)',
    'Domestic Violence': 'ಗೃಹ ಹಿಂಸಾಚಾರ (Domestic Violence)',
    'Other': 'ಇತರ (Other)',
  };
  const rawNature = cleanVal(data.incidentNature, '');
  const natureVal = rawNature ? (natureMap[rawNature] || rawNature) : 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ';

  drawTableRows([
    { label: 'ಘಟನೆ ನಡೆದ ದಿನಾಂಕ\n(Incident Date)', value: (() => {
      const raw = data.incidentDate;
      if (!raw) return '';
      const d = new Date(raw);
      if (isNaN(d)) return raw;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
    })() },
    { label: 'ಘಟನೆ ನಡೆದ ಸಮಯ\n(Incident Time)', value: data.incidentTime },
    { label: 'ಘಟನೆ ನಡೆದ ಸ್ಥಳ\n(Incident Location)', value: data.incidentLocation },
    { label: 'ಘಟನೆಯ ಸ್ವರೂಪ\n(Nature of Incident)', valueRaw: natureVal },
  ]);

  // ─── SECTION 4: INCIDENT NARRATIVE ──────────────────────────────────────
  drawSectionHeader('೪', 'ಘಟನೆಯ ವಿವರಣೆ', 'INCIDENT NARRATIVE DESCRIPTION');

  const descText = cleanVal(data.incidentDescription, 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ');
  const descLines = wrapTextByWidth(descText, CONTENT_WIDTH - 16, 9.5, kannadaFont, englishFont);
  const descHeight = Math.max(descLines.length * 14 + 10, 80);

  checkPageSpace(descHeight);
  page.drawRectangle({ x: MARGIN_LEFT, y: y - descHeight, width: CONTENT_WIDTH, height: descHeight, color: whiteColor, borderColor, borderWidth: 0.5 });

  let descY = y - 5 - 9.5;
  for (const line of descLines) {
    drawMixedText(page, line, { x: MARGIN_LEFT + 8, y: descY, size: 9.5, kannadaFont, latinFont: englishFont, color: textColor });
    descY -= 14;
  }
  y -= (descHeight + 4);

  // ─── SECTION 5: RECEIVING OFFICER DETAILS ───────────────────────────────
  drawSectionHeader('೫', 'ಸ್ವೀಕರಿಸಿದ ಅಧಿಕಾರಿಯ ವಿವರಗಳು', 'RECEIVING OFFICER DETAILS');

  drawTableRows([
    { label: 'ಸ್ವೀಕರಿಸಿದ ಅಧಿಕಾರಿಯ ಹೆಸರು\n(Receiving Officer Name)', value: data.receivingOfficerKn || data.receivingOfficer },
    { label: 'ಅಧಿಕಾರಿಯ ಹುದ್ದೆ\n(Designation)', value: data.receivingOfficerDesignationKn || data.receivingOfficerDesignation },
    { label: 'ಕೆ.ಜಿ.ಐ.ಡಿ ಸಂಖ್ಯೆ\n(KGID / Police ID)', value: data.receivingOfficerKgid || data.receivingOfficerKgid },
  ]);

  // ─── SECTION 6: SUPPORTING DOCUMENTS ────────────────────────────────────
  drawSectionHeader('೬', 'ಪೂರಕ ದಾಖಲೆಗಳು', 'SUPPORTING DOCUMENTS');

  let filesText;
  if (data.files && data.files.length > 0) {
    filesText = data.files.map(f => {
      if (typeof f === 'string') return path.basename(f);
      return f.name || path.basename(String(f));
    }).join('\n');
  } else {
    filesText = 'ಯಾವುದೇ ದಾಖಲೆಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ\n(No supporting documents attached)';
  }
  drawTableRows([{ label: 'ಲಗತ್ತಿಸಿದ ದಾಖಲೆಗಳು\n(Attached Documents)', valueRaw: filesText }]);

  // ─── SECTION 7: STATUS AND SIGNATURE BLOCK ──────────────────────────────
  const statusBlockHeight = 22;
  const sigBlockHeight    = 95;
  const stampBoxHeight    = 55;
  const stampBoxWidth     = 130;
  const totalS7Height     = statusBlockHeight + sigBlockHeight + stampBoxHeight + 15 + 22;

  if (y - totalS7Height < 75) addNewPage();

  drawSectionHeader('೭', 'ಸ್ಥಿತಿ ಮತ್ತು ಸಹಿ ಬ್ಲಾಕ್', 'STATUS AND SIGNATURE BLOCK');

  const isPreview = data.isPreview || false;
  const isDraftStatus = isPreview || data.status === 'draft' || data.status === 'pending' ||
    !data.caseRefNo || String(data.caseRefNo).includes('Will be generated') ||
    String(data.caseRefNo).includes('ರಚಿಸಲಾಗುವುದು');

  let statusText    = hasEdits ? 'ತಿದ್ದುಪಡಿ ನೋಂದಾಯಿಸಲಾಗಿದೆ (Registered — Amended)' : 'ನೋಂದಾಯಿಸಲಾಗಿದೆ (Registered)';
  let statusBg      = hasEdits ? lightAmberBg : greenBgColor;
  let statusTextCol = hasEdits ? amberColor : greenTextColor;

  if (isDraftStatus) {
    statusText    = 'ನೋಂದಣಿಗಾಗಿ ಬಾಕಿ (Pending Registration)';
    statusBg      = rgb(255/255, 248/255, 220/255);
    statusTextCol = rgb(180/255, 100/255, 0/255);
  }

  page.drawRectangle({ x: MARGIN_LEFT, y: y - statusBlockHeight, width: CONTENT_WIDTH, height: statusBlockHeight, color: statusBg, borderColor, borderWidth: 0.5 });
  drawMixedText(page, 'ದೂರು ಸ್ಥಿತಿ', { x: MARGIN_LEFT + 8, y: y - 15, size: 9, kannadaFont, latinFont: englishFont, color: labelTextColor });
  const statusLabelKnW = getTextWidth('ದೂರು ಸ್ಥಿತಿ', 9, kannadaFont, englishFont);
  drawMixedText(page, ' (Complaint Status)', { x: MARGIN_LEFT + 8 + statusLabelKnW, y: y - 15, size: 8, kannadaFont, latinFont: englishFont, color: labelTextColor });
  const statusWidth = getTextWidth(statusText, 10, kannadaFont, englishBoldFont);
  drawBoldMixedText(page, statusText, PAGE_WIDTH - MARGIN_RIGHT - statusWidth - 8, y - 15, kannadaFont, englishBoldFont, 10, statusTextCol);
  y -= statusBlockHeight;

  // Signature block
  page.drawRectangle({ x: MARGIN_LEFT, y: y - sigBlockHeight, width: CONTENT_WIDTH, height: sigBlockHeight, color: whiteColor, borderColor, borderWidth: 0.5 });
  page.drawLine({ start: { x: PAGE_WIDTH / 2, y }, end: { x: PAGE_WIDTH / 2, y: y - sigBlockHeight }, thickness: 0.5, color: borderColor });

  // Left — Complainant
  drawMixedText(page, 'ದೂರುದಾರರ ಸಹಿ / ಹೆಬ್ಬೆರಳಿನ ಗುರುತು', { x: MARGIN_LEFT + 8, y: y - 14, size: 9, kannadaFont, latinFont: englishFont, color: labelTextColor });
  drawMixedText(page, 'Signature / Thumb Impression of Complainant', { x: MARGIN_LEFT + 8, y: y - 24, size: 8, kannadaFont, latinFont: englishFont, color: labelTextColor });
  
  const isOtpVerified = data.verificationMethod === 'MOBILE_OTP' || data.verification_method === 'MOBILE_OTP' || data.verificationMethod === 'mobile_otp' || data.verificationStatus === 'VERIFIED' || data.complainantOtpVerified;
  
  if (isOtpVerified) {
    const rawTime = data.verifiedAt || data.complainantOtpVerifiedAt || data.verified_at;
    const verifiedTimeStr = (rawTime && rawTime !== 'Verified') 
      ? rawTime 
      : (data.receivedOn || data.dateOfComplaint || formattedReceivedOn);

    drawMixedText(page, '✓ ಮೊಬೈಲ್ ಒಟಿಪಿ ಮೂಲಕ ಸಹಿ ಮಾಡಲಾಗಿದೆ', { x: MARGIN_LEFT + 8, y: y - 42, size: 8.5, kannadaFont, latinFont: englishBoldFont, color: greenTextColor });
    drawMixedText(page, `Mobile: ${cleanVal(data.mobileNumber || data.complainantMobile, 'Verified')} (Mobile OTP Signed & Verified)`, { x: MARGIN_LEFT + 8, y: y - 54, size: 7.5, kannadaFont, latinFont: englishFont, color: labelTextColor });
    drawMixedText(page, `Verified Timestamp: ${verifiedTimeStr}`, { x: MARGIN_LEFT + 8, y: y - 66, size: 7.0, kannadaFont, latinFont: englishFont, color: labelTextColor });
  } else {
    drawMixedText(page, '______________________', { x: MARGIN_LEFT + 8, y: y - 55, size: 10, kannadaFont, latinFont: englishFont, color: labelTextColor });
  }
  
  drawMixedText(page, cleanVal(data.complainantName, 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ'), { x: MARGIN_LEFT + 8, y: y - 84, size: 10, kannadaFont, latinFont: englishBoldFont, color: textColor });

  // Right — Officer
  drawMixedText(page, 'ಸ್ವೀಕರಿಸಿದ ಅಧಿಕಾರಿಯ ಸಹಿ', { x: PAGE_WIDTH / 2 + 8, y: y - 14, size: 9, kannadaFont, latinFont: englishFont, color: labelTextColor });
  drawMixedText(page, 'Signature of Receiving Officer', { x: PAGE_WIDTH / 2 + 8, y: y - 24, size: 8, kannadaFont, latinFont: englishFont, color: labelTextColor });

  const offName  = cleanVal(data.receivingOfficerKn  || data.receivingOfficer,             'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ');
  const offDesig = cleanVal(data.receivingOfficerDesignationKn || data.receivingOfficerDesignation, 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ');
  const offBadge = (data.receivingOfficerKgid || data.receivingOfficerKgid) ? `KGID / Police ID: ${data.receivingOfficerKgid || data.receivingOfficerKgid}` : 'ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ';

  drawMixedText(page, offName,  { x: PAGE_WIDTH / 2 + 8, y: y - 56, size: 10, kannadaFont, latinFont: englishBoldFont, color: textColor });
  drawMixedText(page, offDesig, { x: PAGE_WIDTH / 2 + 8, y: y - 68, size: 9,  kannadaFont, latinFont: englishFont,     color: labelTextColor });
  drawMixedText(page, offBadge, { x: PAGE_WIDTH / 2 + 8, y: y - 80, size: 9,  kannadaFont, latinFont: englishFont,     color: labelTextColor });

  y -= sigBlockHeight;

  // Seal box
  const stampX = PAGE_WIDTH - MARGIN_RIGHT - stampBoxWidth;
  const stampY = y - 10 - stampBoxHeight;
  page.drawRectangle({ x: stampX, y: stampY, width: stampBoxWidth, height: stampBoxHeight, color: whiteColor, borderColor, borderWidth: 1.0 });
  const sealLine1 = 'ಠಾಣಾ ಮುದ್ರೆ';
  const sealLine2 = '(Official Station Seal)';
  const sW1 = getTextWidth(sealLine1, 9, kannadaFont, englishFont);
  const sW2 = getTextWidth(sealLine2, 8, kannadaFont, englishFont);
  drawMixedText(page, sealLine1, { x: stampX + (stampBoxWidth - sW1) / 2, y: stampY + stampBoxHeight - 18, size: 9,  kannadaFont, latinFont: englishFont, color: labelTextColor });
  drawMixedText(page, sealLine2, { x: stampX + (stampBoxWidth - sW2) / 2, y: stampY + stampBoxHeight - 34, size: 8,  kannadaFont, latinFont: englishFont, color: labelTextColor });

  y -= (stampBoxHeight + 15);

  // ─── SECTION 8: AMENDMENT RECORD ────────────────────────────────────────
  // Always start Section 8 (AMENDMENT RECORD) on a new page after Section 7 (Official Station Seal)
  addNewPage();

  drawSectionHeader('೮', 'ತಿದ್ದುಪಡಿ ದಾಖಲೆ', 'AMENDMENT RECORD', amendHdrBg);

  if (!hasEdits) {
    // Show 2-line no-amendments row (no em dash — avoid Kannada shaping issue)
    checkPageSpace(42);
    const noAmendHeight = 40;
    page.drawRectangle({ x: MARGIN_LEFT, y: y - noAmendHeight, width: CONTENT_WIDTH, height: noAmendHeight, color: greenBgColor, borderColor, borderWidth: 0.5 });
    const noAmendL1 = 'ಯಾವುದೇ ತಿದ್ದುಪಡಿ ಇಲ್ಲ (No amendments have been made to this record)';
    const noAmendL2 = 'ಮೂಲ ನೋಂದಣಿ ಬದಲಾಗಿಲ್ಲ (Original registration is unchanged)';
    drawMixedText(page, noAmendL1, { x: MARGIN_LEFT + 8, y: y - 12, size: 9, kannadaFont, latinFont: englishFont, color: greenTextColor });
    drawMixedText(page, noAmendL2, { x: MARGIN_LEFT + 8, y: y - 26, size: 9, kannadaFont, latinFont: englishFont, color: greenTextColor });
    y -= (noAmendHeight + 4);

  } else {
    // Render each edit event
    for (let idx = 0; idx < editHistory.length; idx++) {
      const edit = editHistory[idx];
      const editNum = idx + 1;

      // ── Amendment entry header bar
      const amendHdrH = 22;
      checkPageSpace(amendHdrH + 40);

      page.drawRectangle({ x: MARGIN_LEFT, y: y - amendHdrH, width: CONTENT_WIDTH, height: amendHdrH, color: amendRowBg, borderColor, borderWidth: 0.5 });

      const editLabel = `#${editNum}  ${cleanVal(edit.editedAt, '—')}`;
      drawBoldMixedText(page, editLabel, MARGIN_LEFT + 8, y - 15, kannadaFont, englishBoldFont, 9.5, amberColor);

      const reasonText = `ಕಾರಣ: "${cleanVal(edit.editReason, '—')}"`;
      const reasonWidth = getTextWidth(reasonText, 8.5, kannadaFont, englishFont);
      drawMixedText(page, reasonText, { x: PAGE_WIDTH - MARGIN_RIGHT - reasonWidth - 6, y: y - 15, size: 8.5, kannadaFont, latinFont: englishFont, color: labelTextColor });

      y -= amendHdrH;

      // ── Officer sub-row
      const officerLine = `ಅಧಿಕಾರಿ: ${cleanVal(edit.editedByName, '—')}  |  ${cleanVal(edit.editedByDesignation, '—')}  |  Badge: ${cleanVal(edit.editedByKgid, '—')}`;
      const offH = 20;
      checkPageSpace(offH);
      page.drawRectangle({ x: MARGIN_LEFT, y: y - offH, width: CONTENT_WIDTH, height: offH, color: rgb(248/255, 244/255, 240/255), borderColor, borderWidth: 0.5 });
      drawMixedText(page, officerLine, { x: MARGIN_LEFT + 8, y: y - 13, size: 8.5, kannadaFont, latinFont: englishFont, color: navyColor });
      y -= offH;

      // ── Fields changed table header
      const fieldsChanged = Array.isArray(edit.fieldsChanged) ? edit.fieldsChanged : [];
      if (fieldsChanged.length > 0) {
        const colW = [CONTENT_WIDTH * 0.22, CONTENT_WIDTH * 0.39, CONTENT_WIDTH * 0.39];
        const tblHdrH = 18;
        checkPageSpace(tblHdrH);

        const colX = [MARGIN_LEFT, MARGIN_LEFT + colW[0], MARGIN_LEFT + colW[0] + colW[1]];
        page.drawRectangle({ x: MARGIN_LEFT, y: y - tblHdrH, width: CONTENT_WIDTH, height: tblHdrH, color: navyColor });

        const tblHeaders = ['ಕ್ಷೇತ್ರ (Field)', 'ಹಳೆಯ ಮಾಹಿತಿ (Old Value)', 'ಹೊಸ ಮಾಹಿತಿ (New Value)'];
        for (let ci = 0; ci < 3; ci++) {
          drawBoldMixedText(page, tblHeaders[ci], colX[ci] + 4, y - 12, kannadaFont, englishBoldFont, 8, whiteColor);
        }
        y -= tblHdrH;

        for (const fc of fieldsChanged) {
          const cellLines = [
            wrapTextByWidth(cleanVal(fc.label || fc.field, '—'), colW[0] - 8, 8.5, kannadaFont, englishFont),
            wrapTextByWidth(cleanVal(fc.old_value, '—'),         colW[1] - 8, 8.5, kannadaFont, englishFont),
            wrapTextByWidth(cleanVal(fc.new_value, '—'),         colW[2] - 8, 8.5, kannadaFont, englishFont),
          ];
          const maxLines = Math.max(...cellLines.map(l => l.length));
          const fcRowH   = Math.max(maxLines * 12 + 8, 22);

          checkPageSpace(fcRowH);
          const fcRowBg = fieldsChanged.indexOf(fc) % 2 === 0 ? whiteColor : rgb(252/255, 252/255, 252/255);
          page.drawRectangle({ x: MARGIN_LEFT, y: y - fcRowH, width: CONTENT_WIDTH, height: fcRowH, color: fcRowBg, borderColor, borderWidth: 0.5 });

          // Column dividers
          page.drawLine({ start: { x: colX[1], y }, end: { x: colX[1], y: y - fcRowH }, thickness: 0.5, color: borderColor });
          page.drawLine({ start: { x: colX[2], y }, end: { x: colX[2], y: y - fcRowH }, thickness: 0.5, color: borderColor });

          for (let ci = 0; ci < 3; ci++) {
            let lineY = y - 6 - 8.5;
            const cellColor = ci === 1 ? redColor : (ci === 2 ? greenTextColor : textColor);
            for (const ln of cellLines[ci]) {
              drawMixedText(page, ln, { x: colX[ci] + 4, y: lineY, size: 8.5, kannadaFont, latinFont: englishFont, color: cellColor });
              lineY -= 12;
            }
          }
          y -= fcRowH;
        }
      } else {
        // No specific field records
        const noFieldH = 18;
        checkPageSpace(noFieldH);
        page.drawRectangle({ x: MARGIN_LEFT, y: y - noFieldH, width: CONTENT_WIDTH, height: noFieldH, color: whiteColor, borderColor, borderWidth: 0.5 });
        drawMixedText(page, '(Field-level change details not recorded)', { x: MARGIN_LEFT + 8, y: y - 12, size: 8.5, kannadaFont, latinFont: englishFont, color: labelTextColor });
        y -= noFieldH;
      }

      y -= 6; // gap between amendment entries
    }
  }

  // ─── Footer on all pages ─────────────────────────────────────────────────
  const totalPages = pages.length;
  // Footer IST timestamp — 24-hour format, Asia/Kolkata timezone
  const printTimestamp = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).replace(',', '');

  for (let i = 0; i < totalPages; i++) {
    const pg = pages[i];

    // DRAFT watermark
    if (data.isPreview || data.draft) {
      pg.drawText('DRAFT COPY', {
        x: 100, y: 280, size: 60, font: englishBoldFont,
        color: rgb(0.85, 0.85, 0.85), rotate: degrees(45), opacity: 0.15
      });
    }

    // AMENDED watermark
    if (hasEdits && !data.isPreview && !data.draft) {
      pg.drawText('AMENDED', {
        x: 80, y: 260, size: 72, font: englishBoldFont,
        color: amendGray, rotate: degrees(45), opacity: 0.08
      });
    }

    // Footer line
    pg.drawLine({ start: { x: MARGIN_LEFT, y: 35 }, end: { x: PAGE_WIDTH - MARGIN_RIGHT, y: 35 }, thickness: 0.5, color: borderColor });

    const footerY = 22;
    drawMixedText(pg, 'ಅಧಿಕೃತ ದಾಖಲೆ (OFFICIAL RECORD)', { x: MARGIN_LEFT, y: footerY, size: 7, kannadaFont, latinFont: englishFont, color: labelTextColor });

    const centerText  = 'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್';
    const centerWidth = getTextWidth(centerText, 7, kannadaFont, englishFont);
    drawMixedText(pg, centerText, { x: PAGE_WIDTH / 2 - centerWidth / 2, y: footerY, size: 7, kannadaFont, latinFont: englishFont, color: labelTextColor });

    const rightText  = `Page ${i + 1}/${totalPages} | ${printTimestamp}`;
    const rightWidth = getTextWidth(rightText, 7, kannadaFont, englishFont);
    drawMixedText(pg, rightText, { x: PAGE_WIDTH - MARGIN_RIGHT - rightWidth, y: footerY, size: 7, kannadaFont, latinFont: englishFont, color: labelTextColor });
  }
}

module.exports = { generateComplaintRegistrationPdf };
