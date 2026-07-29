/**
 * Kavach AI - IST Time Utility (Indian Standard Time, UTC+5:30)
 * 24-HOUR FORMAT ONLY (matches TopNavbar clock: hour12: false)
 *
 * Usage:
 *   import { fmtIST, fmtISTDate, fmtISTTime } from '../utils/istTime';
 *   fmtIST('2026-07-26T09:08:00Z')  => "26 Jul 2026, 14:38"
 *   fmtISTDate('2026-07-26')         => "26 Jul 2026"
 *   fmtISTTime('2026-07-26T09:08:00Z') => "14:38"
 */

const IST_LOCALE = 'en-IN';
const IST_TZ    = 'Asia/Kolkata';

/**
 * Format any ISO string or Date as IST datetime (24-hour, no AM/PM).
 * Matches TopNavbar clock style exactly.
 * @param {string|Date} isoOrDate
 * @param {boolean} showTime - include time (default true)
 * @returns {string}  e.g. "26 Jul 2026, 14:38"
 */
export function fmtIST(isoOrDate, showTime = true) {
  if (!isoOrDate) return '-';
  const d = new Date(isoOrDate);
  if (isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleString(IST_LOCALE, {
    timeZone: IST_TZ,
    day:    '2-digit',
    month:  'short',
    year:   'numeric',
    ...(showTime ? {
      hour:   '2-digit',
      minute: '2-digit',
      hour12: false,         // 24-HOUR — matches TopNavbar
    } : {}),
  });
}

/** Date only in IST. e.g. "26 Jul 2026" */
export function fmtISTDate(isoOrDate) {
  return fmtIST(isoOrDate, false);
}

/** Time only in IST (24-hour). e.g. "14:38" */
export function fmtISTTime(isoOrDate) {
  if (!isoOrDate) return '-';
  const d = new Date(isoOrDate);
  if (isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleTimeString(IST_LOCALE, {
    timeZone: IST_TZ,
    hour:   '2-digit',
    minute: '2-digit',
    hour12: false,           // 24-HOUR — matches TopNavbar
  });
}

/** Current IST datetime as string (live). e.g. "26 Jul 2026, 14:38" */
export function nowIST() {
  return fmtIST(new Date());
}
