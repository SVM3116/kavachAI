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
  let fullUrl = url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    fullUrl = `${API_BASE_URL}${cleanPath}`;
  }
  const token = customToken || (typeof localStorage !== 'undefined' ? localStorage.getItem('kavach_token') : null);
  if (token && !fullUrl.includes('token=')) {
    fullUrl += `${fullUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  }
  return fullUrl;
};

/**
 * REM-19: Opens a protected PDF securely by fetching with Authorization: Bearer
 * header and rendering the local Blob URL in a new tab.
 * Avoids any token query string leakage.
 */
export const openAuthenticatedPdf = async (url, fallbackTitle = 'kavach_document') => {
  if (!url) return;
  const token = localStorage.getItem('kavach_token');
  // Clean URL of any legacy token query parameter
  let cleanUrl = url;
  if (cleanUrl.includes('token=')) {
    cleanUrl = cleanUrl.replace(/([?&])token=[^&]+(&|$)/, (match, p1, p2) => (p1 === '?' && p2 ? '?' : ''));
    if (cleanUrl.endsWith('?') || cleanUrl.endsWith('&')) {
      cleanUrl = cleanUrl.slice(0, -1);
    }
  }

  try {
    const res = await fetch(cleanUrl, {
      method: 'GET',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      credentials: 'include'
    });
    if (!res.ok) {
      throw new Error(`PDF generation failed (${res.status}: ${res.statusText})`);
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    if (!win) {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${fallbackTitle}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  } catch (err) {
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
