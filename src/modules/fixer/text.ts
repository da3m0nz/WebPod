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
