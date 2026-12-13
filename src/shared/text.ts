/**
 * Directional character classes shared by every module.
 *
 * RTL letters exclude the two Arabic-block digit runs (U+0660–0669, U+06F0–06F9):
 * digits are directionally neutral, and counting them as RTL made a bare "۲۰۲۴"
 * flip a block and made digit localisation irreversible.
 * Latin letters include Latin-1 and Extended-A/B so accented words count as Latin.
 */
const RTL_CLASS =
  '[\\u0590-\\u05FF\\u0600-\\u065F\\u066A-\\u06EF\\u06FA-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF]';
const LATIN_CLASS = '[A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u024F]';

export const RTL_RE = new RegExp(RTL_CLASS);
export const LATIN_RE = new RegExp(LATIN_CLASS);
const RTL_RE_G = new RegExp(RTL_CLASS, 'g');
const LATIN_RE_G = new RegExp(LATIN_CLASS, 'g');

export type Direction = 'rtl' | 'ltr' | 'neutral';

const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0;

/** First strong character, as UAX #9 (P2/P3) and `dir="auto"` decide. */
export function firstStrong(text: string): Direction {
  for (const ch of text) {
    if (LATIN_RE.test(ch)) return 'ltr';
    if (RTL_RE.test(ch)) return 'rtl';
  }
  return 'neutral';
}

export function lastStrong(text: string): Direction {
  let dir: Direction = 'neutral';
  for (const ch of text) {
    if (LATIN_RE.test(ch)) dir = 'ltr';
    else if (RTL_RE.test(ch)) dir = 'rtl';
  }
  return dir;
}

/** Share of RTL letters among all strong letters, or -1 when the text has none. */
export function rtlRatio(text: string): number {
  const rtl = count(text, RTL_RE_G);
  const latin = count(text, LATIN_RE_G);
  return rtl + latin ? rtl / (rtl + latin) : -1;
}

/**
 * Should this block get an RTL base? First-strong leads (a Persian line that
 * quotes long Latin terms is still Persian); the ratio only rescues blocks that
 * open in Latin but are mostly Persian.
 */
export function isRTLBlock(text: string): boolean {
  if (!RTL_RE.test(text)) return false;
  if (!LATIN_RE.test(text) || firstStrong(text) === 'rtl') return true;
  return rtlRatio(text) >= 0.3;
}

/** An LTR-based line that still carries a substantial Persian run (bilingual). */
export function isMixedBlock(text: string): boolean {
  return LATIN_RE.test(text) && rtlRatio(text) >= 0.15;
}

/** Inside an RTL container, a line that closes in RTL belongs to the container. */
export function closesInRTL(text: string): boolean {
  return lastStrong(text) === 'rtl';
}
