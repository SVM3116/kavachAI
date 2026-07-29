require('regenerator-runtime');
const express = require('express');
const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');

const { loadKannadaFont } = require('../pdf/kannadaPdfEngine');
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
    
    // Load and Register fonts
    const kannadaFont = await loadKannadaFont(pdfDoc);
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
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${type}_record.pdf`);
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
