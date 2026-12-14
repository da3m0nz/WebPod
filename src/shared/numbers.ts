/**
 * Numbers: Persian, Arabic and Latin digits, and numbers in words, Persian
 * and English. Whole numbers of any size (as digit strings), decimals and
 * negatives. Pure functions.
 */

const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export const toLatinDigits = (s: string): string => s.replace(/[۰-۹٠-٩]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
export const toPersianDigits = (s: string): string => toLatinDigits(s).replace(/\d/g, (d) => FA[Number(d)]!);
export const toArabicDigits = (s: string): string => toLatinDigits(s).replace(/\d/g, (d) => AR[Number(d)]!);

/** Group a whole number's digits by three: 1250000 → 1,250,000 (Persian separator «٬» with Persian digits). */
export function group(digits: string, sep = ','): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/** A number written with any digits, separators («,», «٬», «،», spaces) and an optional decimal point («.» or «/» or «٫»). */
export function parseNumber(raw: string): { negative: boolean; whole: string; fraction: string } | null {
  let s = toLatinDigits(raw.trim()).replace(/[\s,٬،']/g, '');
  const negative = /^[-−]/.test(s);
  s = s.replace(/^[-−+]/, '');
  const m = s.match(/^(\d+)(?:[.٫/](\d+))?$/);
  if (!m) return null;
  const whole = m[1]!.replace(/^0+(?=\d)/, '');
  return { negative, whole, fraction: m[2] ?? '' };
}

// ── Persian ──────────────────────────────────────────────────────────────

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'تریلیارد', 'کوادریلیون', 'کوادریلیارد', 'کوینتیلیون', 'کوینتیلیارد'];
const FRACTIONS = ['', 'دهم', 'صدم', 'هزارم', 'ده‌هزارم', 'صدهزارم', 'میلیونیم'];

function threeFa(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h) parts.push(HUNDREDS[h]!);
  if (rest >= 10 && rest < 20) parts.push(TEENS[rest - 10]!);
  else {
    if (rest >= 20) parts.push(TENS[Math.floor(rest / 10)]!);
    if (rest % 10) parts.push(ONES[rest % 10]!);
  }
  return parts.join(' و ');
}

function wholeFa(digits: string): string {
  if (/^0*$/.test(digits)) return 'صفر';
  const groups: number[] = [];
  for (let end = digits.length; end > 0; end -= 3) groups.unshift(Number(digits.slice(Math.max(0, end - 3), end)));
  if (groups.length > SCALES.length) return '';
  const parts: string[] = [];
  groups.forEach((g, i) => {
    if (!g) return;
    const scale = SCALES[groups.length - 1 - i]!;
    // «هزار», not «یک هزار».
    parts.push(scale === 'هزار' && g === 1 ? 'هزار' : [threeFa(g), scale].filter(Boolean).join(' '));
  });
  return parts.join(' و ');
}

/** «1250000» → «یک میلیون و دویست و پنجاه هزار»; «2.5» → «دو و پنج دهم». Empty when it is not a number or is too big. */
export function wordsFa(raw: string): string {
  const n = parseNumber(raw);
  if (!n) return '';
  let out = wholeFa(n.whole);
  if (!out) return '';
  const fraction = n.fraction.replace(/0+$/, '');
  if (fraction && fraction.length < FRACTIONS.length) {
    const f = `${wholeFa(fraction)} ${FRACTIONS[fraction.length]}`;
    out = n.whole === '0' || /^0+$/.test(n.whole) ? f : `${out} و ${f}`;
  }
  return n.negative && out !== 'صفر' ? `منفی ${out}` : out;
}

/** Ordinal: «۳» → «سوم», «۲۱» → «بیست و یکم». */
export function ordinalFa(raw: string): string {
  const w = wordsFa(raw);
  if (!w || /\s(دهم|صدم|هزارم)$/.test(w) && raw.includes('.')) return '';
  if (w === 'یک') return 'اول';
  if (w.endsWith('سه')) return `${w.slice(0, -2)}سوم`;
  if (w.endsWith('ی')) return `${w}‌ام`;
  return `${w}م`;
}

// ── English ──────────────────────────────────────────────────────────────

const EN_ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion'];

function threeEn(n: number): string {
  const parts: string[] = [];
  if (n >= 100) parts.push(`${EN_ONES[Math.floor(n / 100)]} hundred`);
  const rest = n % 100;
  if (rest >= 20) parts.push(EN_TENS[Math.floor(rest / 10)]! + (rest % 10 ? `-${EN_ONES[rest % 10]}` : ''));
  else if (rest) parts.push(EN_ONES[rest]!);
  return parts.join(' ');
}

/** «1250000» → «one million two hundred fifty thousand»; decimals read digit by digit. */
export function wordsEn(raw: string): string {
  const n = parseNumber(raw);
  if (!n) return '';
  const groups: number[] = [];
  for (let end = n.whole.length; end > 0; end -= 3) groups.unshift(Number(n.whole.slice(Math.max(0, end - 3), end)));
  if (groups.length > EN_SCALES.length) return '';
  let out = groups.every((g) => !g)
    ? 'zero'
    : groups.map((g, i) => (g ? [threeEn(g), EN_SCALES[groups.length - 1 - i]].filter(Boolean).join(' ') : '')).filter(Boolean).join(' ');
  const fraction = n.fraction.replace(/0+$/, '');
  if (fraction) out += ` point ${[...fraction].map((d) => (d === '0' ? 'zero' : EN_ONES[Number(d)])).join(' ')}`;
  return n.negative && out !== 'zero' ? `minus ${out}` : out;
}

/** Everything the number tools show for a piece of text. Null when it is not one number. */
export function describeNumber(raw: string): {
  latin: string; persian: string; arabic: string; grouped: string; words: string; wordsEn: string; toman?: string;
} | null {
  const n = parseNumber(raw);
  if (!n) return null;
  const sign = n.negative ? '-' : '';
  const latin = sign + n.whole + (n.fraction ? `.${n.fraction}` : '');
  const grouped = sign + group(n.whole) + (n.fraction ? `.${n.fraction}` : '');
  const words = wordsFa(latin);
  if (!words) return null;
  return {
    latin,
    persian: toPersianDigits(grouped).replace(/,/g, '٬').replace('.', '٫'),
    arabic: toArabicDigits(latin),
    grouped,
    words,
    wordsEn: wordsEn(latin),
  };
}

/** The first number in a piece of text («قیمت: ۱۲٬۵۰۰ تومان» → «۱۲٬۵۰۰»), or null. */
export function findNumber(text: string): string | null {
  const m = text.match(/[-−]?[\d۰-۹٠-٩](?:[\d۰-۹٠-٩]|[,٬،'](?=[\d۰-۹٠-٩]{3})|\s(?=[\d۰-۹٠-٩]{3}(?![\d۰-۹٠-٩])))*(?:[.٫/][\d۰-۹٠-٩]+)?/);
  return m ? m[0] : null;
}
