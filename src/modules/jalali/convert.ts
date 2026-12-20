/**
 * Find Gregorian dates in text and write them in the Persian (Jalali)
 * calendar. The conversion uses the browser's own calendar data
 * (Intl, `fa-IR-u-ca-persian`), so no date library is bundled.
 */

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
  jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9,
  nov: 10, november: 10, dec: 11, december: 11,
  ژانویه: 0, ژانویهٔ: 0, فوریه: 1, فوریهٔ: 1, مارس: 2, آوریل: 3, مه: 4, می: 4, ژوئن: 5, ژوئیه: 6, ژوئیهٔ: 6, جولای: 6,
  اوت: 7, آگوست: 7, سپتامبر: 8, اکتبر: 9, نوامبر: 10, دسامبر: 11,
};

const EN_MONTH = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
const FA_MONTH = '(ژانویهٔ?|فوریهٔ?|مارس|آوریل|مه|ژوئن|ژوئیهٔ?|جولای|اوت|آگوست|سپتامبر|اکتبر|نوامبر|دسامبر)';
const DIGIT = '[0-9۰-۹]';
const DAY = `(${DIGIT}{1,2})(?:st|nd|rd|th)?`;
const YEAR = `(${DIGIT}{4})`;

/** Each pattern gives the year, month and day groups by name. */
const PATTERNS: { re: RegExp; order: ('y' | 'm' | 'd')[] }[] = [
  // Dec 13, 2026 · December 13 2026
  { re: new RegExp(`\\b${EN_MONTH} ${DAY},? ${YEAR}\\b`, 'gi'), order: ['m', 'd', 'y'] },
  // 13 Dec 2026 · 13 December, 2026
  { re: new RegExp(`\\b${DAY} ${EN_MONTH},? ${YEAR}\\b`, 'gi'), order: ['d', 'm', 'y'] },
  // ۱۳ دسامبر ۲۰۲۶
  { re: new RegExp(`(?<![0-9۰-۹])${DAY} ${FA_MONTH} ${YEAR}(?![0-9۰-۹])`, 'g'), order: ['d', 'm', 'y'] },
  // 2026-12-13 (not part of a longer number or a version string)
  { re: new RegExp(`(?<![\\w.\\-/])(${DIGIT}{4})-(${DIGIT}{2})-(${DIGIT}{2})(?![\\w\\-/]|\\.\\d)`, 'g'), order: ['y', 'm', 'd'] },
  // Dec 13 (current year), only with an English month: "on Dec 13", GitHub style
  { re: new RegExp(`\\b${EN_MONTH} ${DAY}\\b(?!,? ${DIGIT})`, 'gi'), order: ['m', 'd'] },
];

const toLatin = (s: string) => s.replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));

export interface DateMatch {
  start: number;
  end: number;
  date: Date;
  /** The year was not written; the current one was assumed. */
  yearless: boolean;
}

/** All Gregorian dates in the text, in order, without overlaps. */
export function findDates(text: string, now = new Date()): DateMatch[] {
  const found: DateMatch[] = [];
  for (const { re, order } of PATTERNS) {
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const start = m.index;
      const end = start + m[0].length;
      if (found.some((f) => start < f.end && end > f.start)) continue;
      const parts: Partial<Record<'y' | 'm' | 'd', string>> = {};
      order.forEach((k, i) => (parts[k] = m![i + 1]));
      const raw = parts.m!;
      const month = /^\d|^[۰-۹]/.test(raw) ? Number(toLatin(raw)) - 1 : MONTHS[raw.toLowerCase().replace(/\.$/, '')];
      const day = Number(toLatin(parts.d!));
      const year = parts.y ? Number(toLatin(parts.y)) : now.getFullYear();
      if (month === undefined || month < 0 || month > 11 || day < 1 || day > 31 || year < 1000 || year > 2999) continue;
      const date = new Date(year, month, day);
      if (date.getDate() !== day) continue; // 31 Feb and similar
      found.push({ start, end, date, yearless: !parts.y });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

const full = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', { day: 'numeric', month: 'long', year: 'numeric' });
const short = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', { day: 'numeric', month: 'long' });

/** «۲۲ آذر ۱۴۰۵»; without the year when the source had none. */
export const toJalali = (date: Date, withYear = true): string => (withYear ? full : short).format(date);

/** The text with every Gregorian date rewritten in Jalali. */
export function convertText(text: string, now = new Date()): string {
  let out = '';
  let at = 0;
  for (const m of findDates(text, now)) {
    out += text.slice(at, m.start) + toJalali(m.date, !m.yearless);
    at = m.end;
  }
  return out + text.slice(at);
}
