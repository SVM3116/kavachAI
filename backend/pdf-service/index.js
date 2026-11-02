require('regenerator-runtime');
const express = require('express');
const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');

const { loadKannadaFont } = require('../pdf/kannadaPdfEngine');
const { loadDevanagariFont } = require('../pdf/hindiPdfEngine');
const { generateComplaintLetterPdf } = require('./generators/complaintLetterPdf');
const { generateComplaintRegistrationPdf } = require('./generators/complaintRegistrationPdf');
const { generatePanchanamaPdf } = require('./generators/panchanamaPdf');
const { generatePoliceNoticePdf, generatePanchConsentPdf } = require('./generators/panchDocumentsPdf');
const { generateSupurdnamaPdf } = require('./generators/supurdnamaPdf');
const { generateInquestPdf } = require('./generators/inquestPdf');
const { generateWitnessPdf } = require('./generators/witnessPdf');

const app = express();
app.use(express.json({ limit: '50mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'pdf-service' });
});

// ── Internal API Key Guard ───────────────────────────────────────────────────
// Prevents unauthorized PDF generation. The Python backend sends this header
// on every request. In production, PDF_INTERNAL_KEY is set via environment.
const PDF_INTERNAL_KEY = process.env.PDF_INTERNAL_KEY || 'kavach_pdf_dev_key_2026';

app.use('/generate-pdf', (req, res, next) => {
  const clientKey = req.headers['x-internal-key'];
  if (clientKey !== PDF_INTERNAL_KEY) {
    return res.status(403).json({ error: 'Forbidden: invalid internal key' });
  }
  next();
});

app.post('/generate-pdf', async (req, res) => {
  const { type, data } = req.body;

  if (!type || !data) {
    return res.status(400).json({ error: 'Missing type or data' });
  }

  try {
    const pdfDoc = await PDFDocument.create();

    // Set clean PDF document metadata title using Reference Number or Crime Number
    const rawRef = data.witness_ref_no || data.witnessRefNo || data.crime_number || data.complaintReferenceNumber || data.caseRefNo || data.case_reference_number || 'UNKNOWN';
    const cleanRef = String(rawRef).replace(/[\/\\:\*\?"<>\|]/g, '_');
    let docTitle = `Document_${cleanRef}`;
    if (type === 'letter') docTitle = `Complaint_Letter_${cleanRef}`;
    else if (type === 'registration') docTitle = `Complaint_Registration_${cleanRef}`;
    else if (type === 'panchanama') docTitle = `Panchanama_${cleanRef}`;
    else if (type === 'panch_notice') docTitle = `Panch_Notice_${cleanRef}`;
    else if (type === 'panch_consent') docTitle = `Panch_Consent_${cleanRef}`;
    else if (type === 'supurdnama') docTitle = `Supurdnama_Bond_${cleanRef}`;
    else if (type === 'inquest') docTitle = `Inquest_Report_${cleanRef}`;
    else if (type === 'witness') docTitle = `Witness_Statement_${cleanRef}`;

    const policeEntityEn = (type === 'registration' || type === 'letter')
      ? 'Karnataka State Police'
      : (data.header_district_en || (data.district_en ? `${data.district_en} District Police` : (data.district && !data.district.match(/[\u0C80-\u0CFF]/) ? `${data.district} District Police` : 'Karnataka State Police')));

    pdfDoc.setTitle(docTitle);
    pdfDoc.setSubject(`${policeEntityEn} Official Investigation Record`);
    pdfDoc.setProducer(`${policeEntityEn} - Kavach AI Workstation`);
    pdfDoc.setCreator(policeEntityEn);

    // Read explicit letter language strictly from user selection / DB
    const rawLang = (data.letter_language || data.letterLanguage || 'kn').toLowerCase();
    const resolvedLang = ['kn', 'en', 'hi'].includes(rawLang) ? rawLang : 'kn';

    // Load script font:
    // Registration & Panchanamas strictly use official Nudi Unicode Kannada font
    const isHindiLetter = type === 'letter' && resolvedLang === 'hi';
    const kannadaFont = isHindiLetter
      ? await loadDevanagariFont(pdfDoc)
      : await loadKannadaFont(pdfDoc);

    // English / Latin rendering: strictly use Times New Roman as standard official police typeface
    const englishFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const englishBoldFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

    if (type === 'letter') {
      await generateComplaintLetterPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'registration') {
      await generateComplaintRegistrationPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'panchanama') {
      await generatePanchanamaPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'panch_notice') {
      await generatePoliceNoticePdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'panch_consent') {
      await generatePanchConsentPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'supurdnama') {
      await generateSupurdnamaPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'inquest') {
      await generateInquestPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'witness') {
      await generateWitnessPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else {
      return res.status(400).json({ error: 'Invalid pdf type specified' });
    }

    const pdfBytes = await pdfDoc.save();

    const safeFilename = String(docTitle).replace(/[^\x20-\x7E]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}.pdf"; filename*=UTF-8''${encodeURIComponent(docTitle)}.pdf`);
    res.send(Buffer.from(pdfBytes));
  } catch (err) {
    console.error('Error generating PDF:', err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PDF_SERVICE_PORT || 3001;
app.listen(PORT, () => {
  console.log(`[PDF Service] Running on http://localhost:${PORT}`);
});
