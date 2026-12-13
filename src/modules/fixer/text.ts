/**
 * Persian text fixes, as pure functions: Arabic letter forms, half-spaces
 * (ZWNJ) and punctuation spacing, plus undoing text typed on the wrong
 * keyboard layout (Persian standard ISIRI 9147 ↔ US QWERTY).
 */

export const ZWNJ = '‌';

const ARABIC_FORMS: Record<string, string> = { ي: 'ی', ى: 'ی', ك: 'ک' };

/** Arabic Yeh and Kaf → Persian forms. */
export const fixArabic = (s: string): string => s.replace(/[يىك]/g, (c) => ARABIC_FORMS[c]!);

const FA = 'آ-یپچژکگی';
const WORD_END = `(?=$|[^${FA}${ZWNJ}])`;

/** Suffixes written with a half-space after the stem. */
const SUFFIXES = ['هایشان', 'هایتان', 'هایمان', 'هایش', 'هایت', 'هایم', 'هایی', 'های', 'ها', 'ترین', 'تر'];

/**
 * Tidy Persian text: Arabic forms, half-spaces after «می»/«نمی» and before
 * plural/comparative suffixes, Persian comma and question mark between
 * Persian words, and no space before punctuation.
 */
export function tidy(input: string): string {
  let s = fixArabic(input);
  // «می رود» → «می‌رود», «نمی دانم» → «نمی‌دانم» (only before a Persian letter).
  s = s.replace(new RegExp(`(^|[^${FA}${ZWNJ}])(ن?می) +(?=[${FA}])`, 'g'), `$1$2${ZWNJ}`);
  // «کتاب ها» → «کتاب‌ها», «بزرگ تر» → «بزرگ‌تر».
  s = s.replace(new RegExp(`([${FA}]) +(${SUFFIXES.join('|')})${WORD_END}`, 'g'), `$1${ZWNJ}$2`);
  // Latin comma and question mark next to Persian text.
  s = s.replace(new RegExp(`([${FA}]) *, *(?=[${FA}])`, 'g'), '$1، ');
  s = s.replace(new RegExp(`([${FA}]) *\\?`, 'g'), '$1؟');
  // No space before punctuation, one after it.
  s = s.replace(/[ \t]+([،؛:.!؟])/g, '$1');
  s = s.replace(new RegExp(`([،؛؟])(?=[${FA}])`, 'g'), '$1 ');
  // Collapse repeated spaces and half-spaces; drop half-spaces next to spaces.
  s = s.replace(/[ \t]{2,}/g, ' ');
  s = s.replace(new RegExp(`${ZWNJ}{2,}`, 'g'), ZWNJ);
  s = s.replace(new RegExp(` ${ZWNJ}|${ZWNJ} `, 'g'), ' ');
  return s;
}

// ── wrong keyboard layout ──────────────────────────────────────────────────

/** US QWERTY key → Persian standard layout (ISIRI 9147), unshifted keys plus the common shifted ones. */
const KEYS: Record<string, string> = {
  q: 'ض', w: 'ص', e: 'ث', r: 'ق', t: 'ف', y: 'غ', u: 'ع', i: 'ه', o: 'خ', p: 'ح', '[': 'ج', ']': 'چ',
  a: 'ش', s: 'س', d: 'ی', f: 'ب', g: 'ل', h: 'ا', j: 'ت', k: 'ن', l: 'م', ';': 'ک', "'": 'گ',
  z: 'ظ', x: 'ط', c: 'ز', v: 'ر', b: 'ذ', n: 'د', m: 'پ', ',': 'و',
  H: 'آ', C: 'ژ', '?': '؟',
};
const toFa = new Map<string, string>();
const toEn = new Map<string, string>();
for (const [en, fa] of Object.entries(KEYS)) {
  toFa.set(en, fa);
  toEn.set(fa, en);
  // Caps Lock: other capitals mean the same key.
  if (/[a-z]/.test(en) && !KEYS[en.toUpperCase()]) toFa.set(en.toUpperCase(), fa);
}
toEn.set('ي', 'd');
toEn.set('ك', ';');

const LATIN = /[A-Za-z]/g;
const PERSIAN = /[؀-ۿ]/g;

/** Which way a mistyped text should be converted: Latin letters → Persian, or the reverse. */
export function layoutDirection(s: string): 'fa' | 'en' | null {
  const latin = s.match(LATIN)?.length ?? 0;
  const persian = s.match(PERSIAN)?.length ?? 0;
  if (!latin && !persian) return null;
  return latin >= persian ? 'fa' : 'en';
}

/** Re-type the text on the other layout: «sghl» → «سلام», «سمخ» → «slo». */
export function swapLayout(s: string, to = layoutDirection(s)): string {
  if (!to) return s;
  const map = to === 'fa' ? toFa : toEn;
  return [...s].map((c) => map.get(c) ?? c).join('');
}

/** One-key fix: Persian text gets tidied; Latin gibberish typed for Persian gets re-typed. */
export function smartFix(s: string): string {
  return layoutDirection(s) === 'fa' ? tidy(swapLayout(s, 'fa')) : tidy(s);
}

/** Persian (۰–۹) and Arabic (٠–٩) digits as 0–9. */
export const latinDigits = (s: string): string =>
  s.replace(/[\u06f0-\u06f9\u0660-\u0669]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));

const NUMERIC_TYPE = /^(number|tel)$/i;
const NUMERIC_MODE = /^(numeric|decimal|tel)$/i;
const NUMERIC_AUTOCOMPLETE = /one-time-code|tel|cc-number|cc-csc|cc-exp|postal-code|bday/i;
/** Names and labels of fields that want digits (English and Persian). */
const NUMERIC_NAME =
  /otp|code|phone|mobile|cell|tel|card|cvv|cvc|zip|postal|pin|national|melli|amount|price|شماره|موبایل|همراه|تلفن|کد|کارت|مبلغ|قیمت/i;

/** A field meant for digits: a number or phone input, or one whose hints ask for digits. */
export function wantsDigits(el: {
  tagName: string; type?: string; inputMode?: string; autocomplete?: string; pattern?: string;
  name?: string; id?: string; placeholder?: string; getAttribute(n: string): string | null;
}): boolean {
  if (el.tagName !== 'INPUT') return false;
  if (NUMERIC_TYPE.test(el.type ?? '')) return true;
  if (NUMERIC_MODE.test(el.inputMode || el.getAttribute('inputmode') || '')) return true;
  if (NUMERIC_AUTOCOMPLETE.test(el.autocomplete || el.getAttribute('autocomplete') || '')) return true;
  if (/\\d|\[0-9/.test(el.pattern || el.getAttribute('pattern') || '')) return true;
  const hints = [el.name, el.id, el.placeholder, el.getAttribute('aria-label')].filter(Boolean).join(' ');
  return NUMERIC_NAME.test(hints);
}
