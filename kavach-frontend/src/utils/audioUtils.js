import { API_BASE_URL } from '../config';

export const formatAudioDisplayName = (fileName, module) => {
  // Detect module from parameter or current URL path
  let currentModule = module;
  if (!currentModule && typeof window !== 'undefined' && window.location) {
    const p = (window.location.pathname || '').toLowerCase();
    if (p.includes('/inquest')) currentModule = 'inquest';
    else if (p.includes('/panchanama')) currentModule = 'panchanama';
    else if (p.includes('/witness')) currentModule = 'witness';
    else if (p.includes('/complaint')) currentModule = 'complaint';
  }
  if (!currentModule) currentModule = 'complaint';

  const defaultName = `${currentModule}_statement.mp3`;
  if (!fileName || typeof fileName !== 'string') return defaultName;

  const rawLower = fileName.toLowerCase();

  // If the file name references any module or is a generic statement/recording/audio name
  if (
    rawLower.includes('inquest') ||
    rawLower.includes('panchanama') ||
    rawLower.includes('witness') ||
    rawLower.includes('complaint') ||
    rawLower.includes('audio_enhanced') ||
    rawLower.includes('original') ||
    rawLower.includes('cleaned') ||
    rawLower.includes('transcribe') ||
    rawLower.includes('statement') ||
    rawLower.includes('recording') ||
    rawLower.includes('audio')
  ) {
    return defaultName;
  }

  // Strip system prefixes across all modules
  let clean = fileName.replace(
    /^(?:COMPLAINT|PANCHANAMA|INQUEST|WITNESS|AUDIO)_(?:ENHANCED|ORIGINAL|DIRECT)_|^cleaned_|^transcribe_[0-9a-fA-F]+_|^panch_direct_[0-9a-fA-F]+_|^inq_[0-9a-fA-F]+_|^wit_[0-9a-fA-F]+_/i,
    ''
  );

  const nameWithoutExt = clean.replace(/\.[^/.]+$/, '').trim();
  const isHexOrUuid = /^[0-9a-fA-F_-]{16,}$/.test(nameWithoutExt);

  if (isHexOrUuid || !nameWithoutExt) {
    return defaultName;
  }

  // Otherwise keep user's file base name, ensuring .mp3 extension
  return `${nameWithoutExt}.mp3`;
};

/**
 * Resolves any relative media or document URL to a fully qualified URL.
 * Automatically appends ?token= for HTML5 <audio>, <img>, and <video> tags
 * which cannot attach Authorization: Bearer headers natively.
 */
export const resolveAuthenticatedMediaUrl = (url, customToken = null) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('blob:') || url.startsWith('data:')) return url;

  let cleanUrl = url.trim();

  // If the URL contains gs://, gs:/, /gs:/, /gs://, or points to cloud storage paths, route to evidence streaming endpoint
  if (
    cleanUrl.startsWith('gs://') ||
    cleanUrl.startsWith('gs:/') ||
    cleanUrl.startsWith('/gs:/') ||
    cleanUrl.startsWith('/gs://') ||
    cleanUrl.includes('storage.googleapis.com') ||
    cleanUrl.includes('/media/documents/') ||
    cleanUrl.includes('/media/images/') ||
    cleanUrl.includes('/media/videos/') ||
    cleanUrl.includes('/media/audio/') ||
    cleanUrl.includes('/media/complaint/') ||
    cleanUrl.includes('/media/panchanama/') ||
    cleanUrl.includes('/media/inquest/') ||
    cleanUrl.includes('/media/witness/')
  ) {
    const filename = cleanUrl.split('/').pop().split('?')[0];
    if (filename) {
      cleanUrl = `/api/cases/evidence/${filename}`;
    }
  }

  let fullUrl = cleanUrl;
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    const cleanPath = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
    fullUrl = `${API_BASE_URL}${cleanPath}`;
  }
  const token = customToken || (
    typeof localStorage !== 'undefined'
      ? (localStorage.getItem('kavach_token') || localStorage.getItem('token') || localStorage.getItem('ksp_token') || sessionStorage.getItem('kavach_token'))
      : null
  );
  if (token && !fullUrl.includes('token=')) {
    fullUrl += `${fullUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  }
  return fullUrl;
};

/**
 * REM-19: Opens a protected PDF securely by fetching with Authorization: Bearer
 * header and rendering the local Blob URL in a new tab.
 * Pre-opens the window synchronously on user click to bypass browser popup blockers,
 * renders the PDF inline inside the new tab, and never triggers an automatic file download.
 */
export const openAuthenticatedPdf = async (url, fallbackTitle = 'kavach_document') => {
  if (!url) return;

  const origin = window.location.origin;

  // Strictly adhere to the language selection from the navigation bar (persisted in localStorage)
  const currentLang = localStorage.getItem('kavach_language') || 'en';
  const isKn = currentLang === 'kn';

  // Strictly single-language text based on navbar selection: no bilingual mixing
  const titleText = isKn ? 'ಕವಚ AI' : 'KavachAI';
  const subTitleText = isKn ? 'ಎಐ-ಆಧಾರಿತ ಪೊಲೀಸ್ ದಾಖಲೀಕರಣ ವ್ಯವಸ್ಥೆ' : 'AI-Based Police Documentation System';
  const stageText = isKn ? 'ಅಧಿಕೃತ PDF ದಾಖಲೆ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ' : 'Generating Official Legal Document PDF';
  const subMsgText = isKn
    ? 'ದಯವಿಟ್ಟು ನಿರೀಕ್ಷಿಸಿ, ಶಾಸನಬದ್ಧ ಮುದ್ರಣ ಪ್ರತಿ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ...'
    : 'Formatting official Karnataka Police PDF document...';
  const tabTitle = isKn
    ? `${fallbackTitle} | ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • ಕವಚ AI`
    : `${fallbackTitle} | Karnataka State Police • Kavach AI`;

  // 1. Immediately open a blank window synchronously during the user click gesture.
  // Renders the official PoliceWorkstationLoading design in the selected language.
  let newTab = null;
  try {
    newTab = window.open('about:blank', '_blank');
    if (newTab) {
      newTab.document.title = tabTitle;
      newTab.document.body.innerHTML = `
        <!DOCTYPE html>
        <html lang="${currentLang}">
        <head>
          <meta charset="UTF-8">
          <base href="${origin}/">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${tabTitle}</title>
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              margin: 0;
              padding: 1rem;
              min-height: 100vh;
              display: flex;
              align-items: center;
              justify-content: center;
              background-color: rgba(11, 25, 44, 0.85);
              backdrop-filter: blur(8px);
              -webkit-backdrop-filter: blur(8px);
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            }
            .ksp-card {
              background: #ffffff;
              border-radius: 16px;
              width: 100%;
              max-width: 440px;
              box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
              padding: 1.75rem 1.5rem;
              text-align: center;
              animation: kspFadeIn 0.3s ease-out;
            }
            @keyframes kspFadeIn {
              from { opacity: 0; transform: scale(0.96); }
              to { opacity: 1; transform: scale(1); }
            }
            .ksp-logo-wrap {
              margin-bottom: 1.25rem;
              display: flex;
              justify-content: center;
            }
            .ksp-logo {
              width: 52px;
              height: 52px;
              object-fit: contain;
              filter: drop-shadow(0 3px 6px rgba(0,0,0,0.15));
            }
            .ksp-title {
              font-size: 18px;
              font-weight: 800;
              color: #0b192c;
              letter-spacing: -0.02em;
              margin-bottom: 2px;
            }
            .ksp-title-kn {
              font-size: 15px;
              font-weight: 700;
              color: #d4860b;
            }
            .ksp-subtitle {
              font-size: 12px;
              font-weight: 600;
              color: #64748b;
              margin-bottom: 1.75rem;
            }
            .ksp-stage {
              font-size: 15px;
              font-weight: 700;
              color: #0b192c;
              margin-bottom: 1.25rem;
              line-height: 1.4;
            }
            .ksp-progress-wrap {
              margin-bottom: 1rem;
              width: 100%;
            }
            .ksp-progress-track {
              width: 100%;
              height: 8px;
              background: #f1f5f9;
              border-radius: 4px;
              overflow: hidden;
              margin-bottom: 8px;
            }
            .ksp-progress-fill {
              height: 100%;
              width: 18%;
              background: linear-gradient(90deg, #d4860b 0%, #0b192c 100%);
              border-radius: 4px;
              transition: width 0.05s ease-out;
            }
            .ksp-progress-val {
              font-size: 13px;
              font-weight: 800;
              color: #d4860b;
              font-family: monospace;
            }
            .ksp-submsg {
              font-size: 12.5px;
              color: #64748b;
              font-weight: 500;
              line-height: 1.4;
            }
          </style>
        </head>
        <body>
          <div class="ksp-card">
            <div class="ksp-logo-wrap">
              <img src="/ksp_logo.svg" alt="Karnataka State Police Logo" class="ksp-logo" />
            </div>
            <div class="ksp-title">
              ${titleText}
            </div>
            <div class="ksp-subtitle">
              ${subTitleText}
            </div>
            <div class="ksp-stage">
              ${stageText}
            </div>
            <div class="ksp-progress-wrap">
              <div class="ksp-progress-track">
                <div id="kspProgressFill" class="ksp-progress-fill" style="width: 18%; transition: width 0.05s ease-out;"></div>
              </div>
              <div id="kspProgressVal" class="ksp-progress-val">18%</div>
            </div>
            <div class="ksp-submsg">
              ${subMsgText}
            </div>
          </div>
        </body>
        </html>
      `;
    }
  } catch (e) {
    console.warn("Could not pre-open blank tab:", e);
  }

  // 2. Drive the progress animation actively from the parent window at high speed (40ms ticks)
  let currentProgress = 18;
  const progressInterval = setInterval(() => {
    if (!newTab || newTab.closed) {
      clearInterval(progressInterval);
      return;
    }
    try {
      const doc = newTab.document;
      if (!doc) return;
      const bar = doc.getElementById('kspProgressFill');
      const val = doc.getElementById('kspProgressVal');
      if (bar && val && currentProgress < 98) {
        // Fast, energetic progression advancing smoothly to 90%+ in ~800ms
        const step = currentProgress < 65
          ? Math.floor(Math.random() * 5) + 5   // fast initial acceleration (+5 to +9)
          : Math.floor(Math.random() * 3) + 2;  // smooth glide towards 98%
        currentProgress = Math.min(98, currentProgress + step);
        bar.style.width = `${currentProgress}%`;
        val.innerText = `${currentProgress}%`;
      }
    } catch (_) {}
  }, 40);

  const token = localStorage.getItem('kavach_token');
  // Clean URL of any legacy token query parameter
  let cleanUrl = url;
  if (cleanUrl.includes('token=')) {
    cleanUrl = cleanUrl.replace(/([?&])token=[^&]+(&|$)/, (match, p1, p2) => (p1 === '?' && p2 ? '?' : ''));
    if (cleanUrl.endsWith('?') || cleanUrl.endsWith('&')) {
      cleanUrl = cleanUrl.slice(0, -1);
    }
  }

  if (
    cleanUrl.startsWith('gs://') ||
    cleanUrl.startsWith('gs:/') ||
    cleanUrl.startsWith('/gs:/') ||
    cleanUrl.startsWith('/gs://') ||
    cleanUrl.includes('storage.googleapis.com') ||
    cleanUrl.includes('/media/')
  ) {
    const filename = cleanUrl.split('/').pop().split('?')[0];
    if (filename) {
      cleanUrl = `/api/cases/evidence/${filename}`;
    }
  }

  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    const cleanPath = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
    cleanUrl = `${API_BASE_URL}${cleanPath}`;
  }

  try {
    const res = await fetch(cleanUrl, {
      method: 'GET',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      credentials: 'include'
    });
    if (!res.ok) {
      clearInterval(progressInterval);
      const errMsg = `PDF generation failed (${res.status}: ${res.statusText})`;
      if (newTab && !newTab.closed) {
        newTab.document.body.innerHTML = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background-color: rgba(11, 25, 44, 0.85); margin: 0; padding: 1rem;">
            <div style="background: #ffffff; border-radius: 16px; width: 100%; max-width: 440px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35); padding: 1.75rem 1.5rem; text-align: center; border-top: 4px solid #ef4444;">
              <img src="/ksp_logo.svg" alt="Karnataka State Police Logo" style="width: 52px; height: 52px; object-fit: contain; margin-bottom: 1rem;" />
              <div style="font-size: 18px; font-weight: 800; color: #0b192c; margin-bottom: 2px;">${titleText}</div>
              <div style="font-size: 15px; font-weight: 700; color: #ef4444; margin: 1.25rem 0 0.5rem 0;">${isKn ? `PDF ರಚನೆ ವಿಫಲವಾಗಿದೆ (${res.status})` : `PDF Generation Failed (${res.status})`}</div>
              <div style="font-size: 13px; color: #64748b; line-height: 1.4;">${isKn ? 'ಅಧಿಕೃತ PDF ದಾಖಲೆಯನ್ನು ಪ್ರದರ್ಶಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಪುನಃ ಪ್ರಯತ್ನಿಸಿ.' : 'Unable to render the official PDF document. Please verify backend status and retry.'}</div>
            </div>
          </div>
        `;
      }
      throw new Error(errMsg);
    }

    const rawBlob = await res.blob();
    // Enforce explicit application/pdf MIME type
    const pdfBlob = new Blob([rawBlob], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(pdfBlob);

    // Stop timer and set 100% completion before rendering PDF
    clearInterval(progressInterval);
    try {
      if (newTab && !newTab.closed) {
        const doc = newTab.document;
        const bar = doc?.getElementById('kspProgressFill');
        const val = doc?.getElementById('kspProgressVal');
        if (bar && val) {
          bar.style.width = '100%';
          val.innerText = '100%';
        }
      }
    } catch (_) {}

    // Brief smooth transition pause so the user sees 100% complete
    await new Promise(resolve => setTimeout(resolve, 60));

    if (newTab && !newTab.closed) {
      // In new tab, embed the PDF via a full-viewport iframe so it renders inline in native PDF viewer
      newTab.document.title = `${fallbackTitle}.pdf`;
      newTab.document.body.style.margin = '0';
      newTab.document.body.style.padding = '0';
      newTab.document.body.style.height = '100vh';
      newTab.document.body.style.overflow = 'hidden';
      newTab.document.body.style.background = '#525659';
      newTab.document.body.innerHTML = `<iframe src="${blobUrl}" type="application/pdf" style="width: 100%; height: 100%; border: none; display: block;" title="${fallbackTitle}"></iframe>`;
    } else {
      // Fallback: direct window.open without triggering a download
      window.open(blobUrl, '_blank');
    }
  } catch (err) {
    clearInterval(progressInterval);
    console.error("Failed to load authenticated PDF:", err);
    throw err;
  }
};

/**
 * Downloads a protected PDF securely using Authorization: Bearer.
 */
export const downloadAuthenticatedPdf = async (url, filename = 'document.pdf') => {
  if (!url) return;
  const token = localStorage.getItem('kavach_token');
  let cleanUrl = url;
  if (cleanUrl.includes('token=')) {
    cleanUrl = cleanUrl.replace(/([?&])token=[^&]+(&|$)/, (match, p1, p2) => (p1 === '?' && p2 ? '?' : ''));
    if (cleanUrl.endsWith('?') || cleanUrl.endsWith('&')) {
      cleanUrl = cleanUrl.slice(0, -1);
    }
  }

  if (
    cleanUrl.startsWith('gs://') ||
    cleanUrl.startsWith('gs:/') ||
    cleanUrl.startsWith('/gs:/') ||
    cleanUrl.startsWith('/gs://') ||
    cleanUrl.includes('storage.googleapis.com') ||
    cleanUrl.includes('/media/')
  ) {
    const filename = cleanUrl.split('/').pop().split('?')[0];
    if (filename) {
      cleanUrl = `/api/cases/evidence/${filename}`;
    }
  }

  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    const cleanPath = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
    cleanUrl = `${API_BASE_URL}${cleanPath}`;
  }

  const res = await fetch(cleanUrl, {
    method: 'GET',
    headers: token ? { 'Authorization': `Bearer ${token}` } : {},
    credentials: 'include'
  });
  if (!res.ok) {
    throw new Error(`PDF download failed (${res.status})`);
  }
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
};
