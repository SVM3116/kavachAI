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

const app = express();
app.use(express.json());

app.post('/generate-pdf', async (req, res) => {
  const { type, data } = req.body;
  
  if (!type || !data) {
    return res.status(400).json({ error: 'Missing type or data' });
  }

  try {
    const pdfDoc = await PDFDocument.create();
    
    // Set clean PDF document metadata title using Complaint Reference Number
    const rawRef = data.complaintReferenceNumber || data.caseRefNo || data.case_reference_number || 'UNKNOWN';
    const cleanRef = String(rawRef).replace(/[\/\\:\*\?"<>\|]/g, '_');
    const docTitle = type === 'letter' 
      ? `Complaint_Letter_${cleanRef}` 
      : `Complaint_Registration_${cleanRef}`;

    pdfDoc.setTitle(docTitle);
    pdfDoc.setSubject('Karnataka State Police Official Complaint Record');
    pdfDoc.setProducer('Karnataka State Police - Kavach AI Workstation');
    pdfDoc.setCreator('Karnataka State Police');

    // Read explicit letter language
    const rawLang = (data.letter_language || data.letterLanguage || 'kn').toLowerCase();
    let resolvedLang = ['kn', 'en', 'hi'].includes(rawLang) ? rawLang : 'kn';

    // Safety fallback: if letter_language in DB was 'kn' but the letter body is in Devanagari script,
    // use Devanagari font engine to prevent fontkit layout null glyph crashes.
    const textSample = data.bodyText || data.letterText || data.formalComplaintLetter || data.complaint_letter || '';
    if (resolvedLang === 'kn' && type === 'letter' && /[\u0900-\u097F]/.test(textSample)) {
      resolvedLang = 'hi';
    }

    // Load script font:
    //   Registration Copy (type === 'registration') → STRICTLY ALWAYS Kannada font (NudiUni01e)
    //   Letter PDF (type === 'letter') → Devanagari font if Hindi letter ('hi'), Kannada font for 'kn' / 'en'
    const isRegistrationType = type === 'registration';
    const kannadaFont = (!isRegistrationType && resolvedLang === 'hi')
      ? await loadDevanagariFont(pdfDoc)
      : await loadKannadaFont(pdfDoc);

    const englishFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const englishBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    if (type === 'letter') {
      await generateComplaintLetterPdf(pdfDoc, kannadaFont, englishFont, englishBoldFont, data);
    } else if (type === 'registration') {
      await generateComplaintRegistrationPdf(pdfDoc, kannadaFont, englishFont, data);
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

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`[PDF Service] Running on http://localhost:${PORT}`);
});
