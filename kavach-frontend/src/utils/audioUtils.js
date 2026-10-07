import { API_BASE_URL } from '../config';

export const formatAudioDisplayName = (fileName, module) => {
  // Detect module from parameter or current URL path
  let currentModule = module;
  if (!currentModule && typeof window !== 'undefined' && window.location) {
    const p = (window.location.pathname || '').toLowerCase();
    if (p.includes('/inquest')) currentModule = 'inquest';
    else if (p.includes('/panchanama')) currentModule = 'panchanama';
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
    /^(?:COMPLAINT|PANCHANAMA|INQUEST|AUDIO)_(?:ENHANCED|ORIGINAL|DIRECT)_|^cleaned_|^transcribe_[0-9a-fA-F]+_|^panch_direct_[0-9a-fA-F]+_|^inq_[0-9a-fA-F]+_/i,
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
 * Resolves any relative media or document URL to a fully qualified,
 * authenticated URL by appending the officer's JWT token via ?token=.
 * Works seamlessly for <audio>, <img>, <video>, <iframe>, and <a target="_blank">.
 */
export const resolveAuthenticatedMediaUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('blob:') || url.startsWith('data:')) return url;
  let fullUrl = url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    fullUrl = `${API_BASE_URL}${cleanPath}`;
  }
  const token = localStorage.getItem('kavach_token');
  if (token && !fullUrl.includes('token=')) {
    fullUrl += `${fullUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  }
  return fullUrl;
};
