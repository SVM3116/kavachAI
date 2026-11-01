/**
 * kannadaTypingEngine.js — Universal Kannada Typing Engine (Strict Nudi 4.0 / KGP Standard)
 * 
 * Complies 100% with Karnataka Government Standard Nudi 4.0 (KP Rao / KGP) Layout:
 * 1. Halant / Virama (್): 'f' and 'F' key.
 *    - Standalone halant at word end: consonant + 'f' -> (e.g. j + f -> 'ಜ್' in ಮನೋಜ್).
 *    - Ottakshara (Conjuncts): consonant1 + 'f' + consonant2 -> (e.g. k + f + k -> 'ಕ್ಕ', k + f + n -> 'ಕ್ನ').
 * 2. Official Nudi 4.0 Consonant Mapping:
 *    - q = ಟ, Q = ಠ, w = ಡ, W = ಢ, N = ಣ
 *    - t = ತ, T = ಥ, d = ದ, D = ಧ, n = ನ
 *    - p = ಪ, P = ಫ, b = ಬ, B = ಭ, m = ಮ
 *    - S = ಶ, x = ಷ, s = ಸ, h = ಹ, L = ಳ
 *    - k = ಕ, K = ಖ, g = ಗ, G = ಘ, z = ಙ
 *    - c = ಚ, C = ಛ, j = ಜ, J = ಝ, Z = ಞ
 *    - y = ಯ, r = ರ, l = ಲ, v = ವ
 * 3. Matras & Vowels:
 *    - A = ಾ, i = ಿ, I = ೀ, u = ು, U = ೂ, R = ೃ, e = ೆ, E = ೇ, Y = ೈ, o = ೊ, O = ೋ, V = ೌ
 *    - M = ಂ (Anusvara), H = ಃ (Visarga), & = ರ್ (Arkavattu)
 * 4. Dual-compatibility: Supports both single-key Nudi capitals (K, G, T, D, P) and Baraha aspiration ('kh', 'gh', 'th', 'dh', etc.).
 * 5. Legacy Nudi 4.0/Baraha ANSI auto-convert on copy-paste (e.g. PÀ£ÁðlPÀ -> ಕರ್ನಾಟಕ).
 */

// Official Nudi 4.0 Consonant Map
export const NUDI_CONSONANTS = {
  // Gutturals (ಕಂಠ್ಯ)
  'k': 'ಕ', 'K': 'ಖ',
  'g': 'ಗ', 'G': 'ಘ',
  'z': 'ಙ',

  // Palatals (ತಾಲವ್ಯ)
  'c': 'ಚ', 'C': 'ಛ',
  'j': 'ಜ', 'J': 'ಝ',
  'Z': 'ಞ',

  // Retroflex (ಮೂರ್ಧನ್ಯ) - NUDI 4.0: q=ಟ, w=ಡ, N=ಣ
  'q': 'ಟ', 'Q': 'ಠ',
  'w': 'ಡ', 'W': 'ಢ',
  'N': 'ಣ',

  // Dentals (ದಂತ್ಯ) - NUDI 4.0: t=ತ, d=ದ, n=ನ
  't': 'ತ', 'T': 'ಥ',
  'd': 'ದ', 'D': 'ಧ',
  'n': 'ನ',

  // Labials (ಓಷ್ಠ್ಯ) - NUDI 4.0: p=ಪ, P=ಫ, b=ಬ, B=ಭ, m=ಮ
  'p': 'ಪ', 'P': 'ಫ',
  'b': 'ಬ', 'B': 'ಭ',
  'm': 'ಮ',

  // Semi-vowels & Liquids (ಅಂತಸ್ಥ)
  'y': 'ಯ',
  'r': 'ರ',
  'l': 'ಲ',
  'v': 'ವ',

  // Sibilants & Aspirate (ಊಷ್ಮ & ಮಹಾಪ್ರಾಣ) - NUDI 4.0: S=ಶ, x=ಷ, s=ಸ, h=ಹ, L=ಳ
  'S': 'ಶ',
  'x': 'ಷ',
  's': 'ಸ',
  'h': 'ಹ',
  'L': 'ಳ'
};

// Independent vowels (when starting a word or after space/punctuation/matra)
export const NUDI_INDEPENDENT_VOWELS = {
  'a': 'ಅ', 'A': 'ಆ',
  'i': 'ಇ', 'I': 'ಈ',
  'u': 'ಉ', 'U': 'ಊ',
  'R': 'ಋ',
  'e': 'ಎ', 'E': 'ಏ',
  'Y': 'ಐ',
  'o': 'ಒ', 'O': 'ಓ',
  'V': 'ಔ',
  'M': 'ಂ', 'H': 'ಃ'
};

// Dependent vowel signs (Matras attached to consonants)
export const NUDI_MATRAS = {
  'a': '',      // Inherent vowel (confirmed base consonant)
  'A': 'ಾ',
  'i': 'ಿ',
  'I': 'ೀ',
  'u': 'ು',
  'U': 'ೂ',
  'R': 'ೃ',
  'e': 'ೆ',
  'E': 'ೇ',
  'Y': 'ೈ',
  'o': 'ೊ',
  'O': 'ೋ',
  'V': 'ೌ',
  'M': 'ಂ',
  'H': 'ಃ'
};

export const VIRAMA = '್'; // Kannada halant \u0CCD

// Check if character is a Kannada consonant (ಕ to ಹ, ಳ)
export function isKannadaConsonant(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (code >= 0x0C95 && code <= 0x0CB9) || code === 0x0CB3 || code === 0x0CB1 || code === 0x0CDE;
}

// Check if character is a Kannada matra (dependent vowel sign)
export function isKannadaMatra(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (code >= 0x0CBE && code <= 0x0CCC && code !== 0x0CCD) || code === 0x0C82 || code === 0x0C83;
}

// Aspiration pairs for 'h' modifier (e.g. k + h -> ಖ, t + h -> ಥ, d + h -> ಧ)
const ASPIRATION_MAP = {
  'ಕ': 'ಖ', 'ಗ': 'ಘ',
  'ಚ': 'ಛ', 'ಜ': 'ಝ',
  'ಟ': 'ಠ', 'ಡ': 'ಢ',
  'ತ': 'ಥ', 'ದ': 'ಧ',
  'ಪ': 'ಫ', 'ಬ': 'ಭ',
  'ಸ': 'ಶ', 'ಶ': 'ಷ'
};

/**
 * Inserts text at the current cursor position while preserving React state and history.
 */
export function insertTextAtCursor(element, textToInsert, charsToDelete = 0) {
  if (!element) return;

  const start = element.selectionStart;
  const end = element.selectionEnd;
  const currentVal = element.value || '';

  const replaceStart = Math.max(0, start - charsToDelete);
  const newVal = currentVal.substring(0, replaceStart) + textToInsert + currentVal.substring(end);

  let nativeValueSetter = null;
  if (typeof window !== 'undefined') {
    const proto = (window.HTMLTextAreaElement && element instanceof window.HTMLTextAreaElement)
      ? window.HTMLTextAreaElement.prototype
      : (window.HTMLInputElement && element instanceof window.HTMLInputElement)
        ? window.HTMLInputElement.prototype
        : null;
    nativeValueSetter = proto ? Object.getOwnPropertyDescriptor(proto, 'value')?.set : null;
  }

  if (nativeValueSetter) {
    nativeValueSetter.call(element, newVal);
  } else {
    element.value = newVal;
  }

  const newCursor = replaceStart + textToInsert.length;
  element.selectionStart = newCursor;
  element.selectionEnd = newCursor;

  // Dispatch standard input event
  element.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Handles Nudi 4.0 keystroke processing on textareas and input fields.
 */
export function handleNudiKeydown(e) {
  // Only process standard single-character keys without modifier keys (except Shift)
  if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) {
    return;
  }

  const target = e.target;
  if (!target || (target.tagName !== 'TEXTAREA' && target.tagName !== 'INPUT')) {
    return;
  }

  // Ignore password, number, or file inputs
  if (target.type && !['text', 'textarea', 'search'].includes(target.type.toLowerCase())) {
    return;
  }

  const key = e.key;
  const start = target.selectionStart;
  const currentVal = target.value || '';

  // Get previous characters before cursor
  const prevChar = start > 0 ? currentVal[start - 1] : '';

  const prevIsConsonant = isKannadaConsonant(prevChar);
  const prevIsVirama = prevChar === VIRAMA;
  const prevIsMatra = isKannadaMatra(prevChar);

  // 1. Yogavahas: Anusvara (M -> ಂ) and Visarga (H -> ಃ)
  // In Nudi 4.0, 'M' and 'H' attach to any consonant, vowel matra, or independent vowel!
  if (key === 'M' || key === 'H') {
    e.preventDefault();
    const yogavaha = key === 'M' ? 'ಂ' : 'ಃ';
    if (prevChar === yogavaha) {
      return;
    }
    insertTextAtCursor(target, yogavaha, 0);
    return;
  }

  // 2. NUDI 4.0 HALANT / VIRAMA KEY: 'f' or 'F'
  // When 'f' or 'F' is pressed:
  // - If after a consonant: adds virama '್' (e.g., ಜ + f -> 'ಜ್' in ಮನೋಜ್, ಕ + f -> 'ಕ್').
  // - If after virama: already has halant, prevent duplicate.
  if (key === 'f' || key === 'F') {
    if (prevIsConsonant) {
      e.preventDefault();
      insertTextAtCursor(target, VIRAMA, 0);
      return;
    }
    if (prevIsVirama) {
      e.preventDefault();
      return;
    }
    // If not after consonant, ignore or pass through
    return;
  }

  // 2. Arkavattu '&': Produces 'ರ್' directly
  if (key === '&') {
    e.preventDefault();
    insertTextAtCursor(target, 'ರ್', 0);
    return;
  }

  // 3. Aspiration with 'h' (e.g. k + h -> ಖ, g + h -> ಘ, t + h -> ಥ, d + h -> ಧ, p + h -> ಫ)
  if (key === 'h' && prevIsConsonant && ASPIRATION_MAP[prevChar]) {
    e.preventDefault();
    insertTextAtCursor(target, ASPIRATION_MAP[prevChar], 1);
    return;
  }

  // 4. Double consonant / Ottakshara shortcut (e.g., ಕ + k -> ಕ್ಕ, ತ + t -> ತ್ತ, ನ + n -> ನ್ನ)
  if (prevIsConsonant && NUDI_CONSONANTS[key] === prevChar) {
    e.preventDefault();
    insertTextAtCursor(target, VIRAMA + NUDI_CONSONANTS[key], 0);
    return;
  }

  // 5. Consonant typed AFTER Virama (Ottakshara conjoining: e.g. ಕ್ + k -> ಕ್ಕ, ತ್ + r -> ತ್ರ, ಸ್ + q -> ಸ್ಟ)
  if (prevIsVirama && NUDI_CONSONANTS[key]) {
    e.preventDefault();
    insertTextAtCursor(target, NUDI_CONSONANTS[key], 0);
    return;
  }

  // 6. Vowel typed AFTER Virama (e.g., ಕ್ + i -> ಕಿ, ಕ್ + a -> ಕ, ಕ್ + A -> ಕಾ)
  if (prevIsVirama && NUDI_MATRAS[key] !== undefined) {
    e.preventDefault();
    insertTextAtCursor(target, NUDI_MATRAS[key], 1); // remove virama, insert matra
    return;
  }

  // 7. Matra Elongation (e.g., ೆ + e -> ೇ, ೊ + o -> ೋ, ಿ + i -> ೀ, ು + u -> ೂ, ಾ + a -> ಾ)
  if (prevChar === 'ೆ' && (key === 'e' || key === 'E')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ೇ', 1);
    return;
  }
  if (prevChar === 'ೊ' && (key === 'o' || key === 'O')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ೋ', 1);
    return;
  }
  if (prevChar === 'ಿ' && (key === 'i' || key === 'I' || key === 'e')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ೀ', 1);
    return;
  }
  if (prevChar === 'ು' && (key === 'u' || key === 'U' || key === 'o')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ೂ', 1);
    return;
  }
  if (prevChar === 'ಾ' && (key === 'a' || key === 'A')) {
    e.preventDefault();
    return; // Already elongated
  }

  // 8. Vowel Matra after Consonant (e.g., ನ + o/O -> ನೋ, ಕ + i -> ಕಿ, ಕ + A -> ಕಾ)
  if (prevIsConsonant && NUDI_MATRAS[key] !== undefined) {
    e.preventDefault();
    if (NUDI_MATRAS[key] !== '') {
      insertTextAtCursor(target, NUDI_MATRAS[key], 0);
    }
    return;
  }

  // 9. Independent Vowel Elongation (e.g. ಅ + a -> ಆ, ಇ + i -> ಈ, ಉ + u -> ಊ, ಎ + e -> ಏ, ಒ + o -> ಓ)
  if (prevChar === 'ಅ' && (key === 'a' || key === 'A')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ಆ', 1);
    return;
  }
  if (prevChar === 'ಇ' && (key === 'i' || key === 'I')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ಈ', 1);
    return;
  }
  if (prevChar === 'ಉ' && (key === 'u' || key === 'U')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ಊ', 1);
    return;
  }
  if (prevChar === 'ಎ' && (key === 'e' || key === 'E')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ಏ', 1);
    return;
  }
  if (prevChar === 'ಒ' && (key === 'o' || key === 'O')) {
    e.preventDefault();
    insertTextAtCursor(target, 'ಓ', 1);
    return;
  }

  // 10. Intuitive Diphthongs (ai -> ೈ, au/ou -> ೌ)
  if (prevIsConsonant && key === 'i' && currentVal[start - 1] === 'ೆ') {
    e.preventDefault();
    insertTextAtCursor(target, 'ೈ', 1);
    return;
  }

  // 11. New Consonant (e.g. m -> ಮ, n -> ನ, j -> ಜ, d -> ದ, q -> ಟ, w -> ಡ, etc.)
  if (NUDI_CONSONANTS[key]) {
    e.preventDefault();
    insertTextAtCursor(target, NUDI_CONSONANTS[key], 0);
    return;
  }

  // 12. Standalone Independent Vowel (at beginning of text, or after space/punctuation/matra)
  if (NUDI_INDEPENDENT_VOWELS[key]) {
    e.preventDefault();
    insertTextAtCursor(target, NUDI_INDEPENDENT_VOWELS[key], 0);
    return;
  }
}

// Nudi 4.0 / 5.0 / Baraha ANSI Font Glyphs to Unicode Mapping
const NUDI_ANSI_MAP = {
  'C': 'ಅ', 'D': 'ಆ', 'E': 'ಇ', 'F': 'ಈ', 'G': 'ಉ', 'H': 'ಊ', 'I': 'ಋ',
  'J': 'ಎ', 'K': 'ಏ', 'L': 'ಐ', 'M': 'ಒ', 'N': 'ಓ', 'O': 'ಔ',
  'P': 'ಕ', 'Q': 'ಖ', 'R': 'ಗ', 'S': 'ಘ', 'T': 'ಙ',
  'U': 'ಚ', 'V': 'ಛ', 'W': 'ಜ', 'X': 'ಝ', 'Y': 'ಞ',
  'Z': 'ಟ', '[': 'ಠ', '\\': 'ಡ', ']': 'ಢ', '^': 'ಣ',
  'a': 'ತ', 'b': 'ಥ', 'c': 'ದ', 'd': 'ಧ', 'e': 'ನ',
  'f': 'ಪ', 'g': 'ಫ', 'h': 'ಬ', 'i': 'ಭ', 'j': 'ಮ',
  'k': 'ಯ', 'l': 'ರ', 'm': 'ಲ', 'n': 'ವ',
  'o': 'ಶ', 'p': 'ಷ', 'q': 'ಸ', 'r': 'ಹ', 's': 'ಳ',
  'Á': 'ಾ', 'A': 'ಿ', 'B': 'ೀ', 'À': 'ು', 'Ä': 'ೂ', 'È': 'ೃ',
  'É': 'ೆ', 'Ê': 'ೇ', 'Ë': 'ೈ', 'ÉÆ': 'ೊ', 'ÉÆÃ': 'ೋ', 'ËÆ': 'ೌ',
  'Ì': '್', 'ð': 'ರ್'
};

/**
 * Checks if a string contains legacy Nudi ANSI characters.
 */
export function isNudiAnsi(text) {
  if (!text || typeof text !== 'string') return false;
  return /[ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏðñòóôõö]/.test(text) ||
         /PÀ|¥ÉÇ|gÁdå|oÁuÉ|zÀÆ|ªÀgÀ|Cfx|£Áð/.test(text);
}

/**
 * Converts legacy Nudi ANSI text to clean standard Unicode Kannada.
 */
export function convertNudiAnsiToUnicode(ansiText) {
  if (!ansiText || typeof ansiText !== 'string') return '';
  let str = ansiText;

  // 1. Multi-char vowel combinations (Nudi 01 e / 02 e / Baraha)
  str = str.replace(/ÉÆÃ/g, 'ೋ');
  str = str.replace(/ÉÆ/g, 'ೊ');
  str = str.replace(/ËÆ/g, 'ೌ');
  str = str.replace(/ÉÃ/g, 'ೇ');
  str = str.replace(/AiÀÄ/g, 'ಯ');

  // 2. Multi-char base consonants with inherent vowel (talekattu)
  const multiConsonants = [
    [/PÀ/g, 'ಕ'], [/UÀ/g, 'ಗ'], [/ZÀ/g, 'ಚ'], [/vÀ/g, 'ತ'],
    [/xÀ/g, 'ಥ'], [/zÀ/g, 'ದ'], [/zs/g, 'ಧ'], [/£À/g, 'ನ'],
    [/¥À/g, 'ಪ'], [/¥s/g, 'ಫ'], [/¨s/g, 'ಭ'], [/ªÀ/g, 'ಮ'],
    [/gÀ/g, 'ರ'], [/±À/g, 'ಶ'], [/µÀ/g, 'ಷ'], [/¸À/g, 'ಸ'],
    [/ºÀ/g, 'ಹ'], [/¼À/g, 'ಳ']
  ];
  for (const [re, rep] of multiConsonants) {
    str = str.replace(re, rep);
  }

  // 3. Single base consonants
  const singleConsonants = [
    [/P/g, 'ಕ'], [/R/g, 'ಖ'], [/U/g, 'ಗ'], [/W/g, 'ಘ'], [/Z/g, 'ಚ'],
    [/b/g, 'ಛ'], [/d/g, 'ಜ'], [/jh/g, 'ಝ'], [/l/g, 'ಟ'], [/o/g, 'ಠ'],
    [/q/g, 'ಡ'], [/qs/g, 'ಢ'], [/t/g, 'ಣ'], [/u/g, 'ಣ'], [/v/g, 'ತ'], [/x/g, 'ಥ'],
    [/z/g, 'ದ'], [/£/g, 'ನ'], [/¥/g, 'ಪ'], [/§/g, 'ಬ'], [/ª/g, 'ಮ'],
    [/g/g, 'ರ'], [/®/g, 'ಲ'], [/±/g, 'ಶ'], [/µ/g, 'ಷ'], [/¸/g, 'ಸ'],
    [/º/g, 'ಹ'], [/¼/g, 'ಳ']
  ];
  for (const [re, rep] of singleConsonants) {
    str = str.replace(re, rep);
  }

  // 4. Subscript consonants (Ottaksharas in Nudi ANSI)
  str = str.replace(/å/g, '್ಯ');
  str = str.replace(/æ/g, '್ರ');
  str = str.replace(/ç/g, '್ಲ');
  str = str.replace(/è/g, '್ವ');

  // 5. Dependent Vowel signs (Matras)
  str = str.replace(/Á/g, 'ಾ');
  str = str.replace(/Â/g, 'ಿ');
  str = str.replace(/Ã/g, 'ೀ');
  str = str.replace(/Ä/g, 'ು');
  str = str.replace(/Æ/g, 'ೂ');
  str = str.replace(/È/g, 'ೃ');
  str = str.replace(/É/g, 'ೆ');
  str = str.replace(/Ê/g, 'ೇ');
  str = str.replace(/Ë/g, 'ೈ');
  str = str.replace(/Ì/g, '್');
  str = str.replace(/A/g, 'ಂ');
  str = str.replace(/B/g, 'ಃ');

  // 6. Arkavattu 'ð': in Nudi, it appears after the consonant + vowel, but in Unicode it precedes the consonant
  // e.g. ನಾð -> ರ್ನಾ, ಕð -> ರ್ಕ
  str = str.replace(/([ಕ-ಹ][ಾ-ೌ]?)ð/g, (m, g1) => 'ರ್' + g1);

  // 7. Clean any remaining standalone 'À'
  str = str.replace(/À/g, '');

  return str;
}

/**
 * Handles paste events to automatically convert legacy Nudi/Baraha ANSI text.
 */
export function handleNudiPaste(e) {
  const clipboardData = e.clipboardData || window.clipboardData;
  if (!clipboardData) return;

  const pastedText = clipboardData.getData('text');
  if (pastedText && isNudiAnsi(pastedText)) {
    e.preventDefault();
    const converted = convertNudiAnsiToUnicode(pastedText);
    insertTextAtCursor(e.target, converted, 0);
  }
}
