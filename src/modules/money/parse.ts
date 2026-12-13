/**
 * Prices in rials and tomans: read an amount from a short piece of text and
 * describe it the other way. A toman is ten rials.
 */

export type Unit = 'rial' | 'toman';
export interface Amount {
  value: number;
  unit: Unit;
}

const DIGIT = '[0-9\\u06f0-\\u06f9\\u0660-\\u0669]';
const SCALE: Record<string, number> = { هزار: 1e3, میلیون: 1e6, ميليون: 1e6, میلیارد: 1e9, ميليارد: 1e9 };
const PRICE = new RegExp(
  `(${DIGIT}[${DIGIT.slice(1, -1)},٬،.\\s]*?)\\s*(هزار|میلیون|ميليون|میلیارد|ميليارد)?\\s*(ریال|ريال|rials?|irr|تومان|تومن|toman)(?![\\p{L}])`,
  'iu',
);

const latin = (s: string) => s.replace(/[۰-۹٠-٩]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));

/** «12,500» «۱۲٬۵۰۰» «12.500.000» «2.5» → a number. */
export function readNumber(raw: string): number {
  let s = latin(raw).replace(/[\s,٬،]/g, '');
  // Dots between groups of three digits are thousands separators.
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Number(s);
}

/** The first price in the text, or null. */
export function findAmount(text: string): Amount | null {
  const m = PRICE.exec(text);
  if (!m) return null;
  const n = readNumber(m[1]!) * (m[2] ? SCALE[m[2]]! : 1);
  if (!Number.isFinite(n) || n <= 0) return null;
  return { value: n, unit: /ریال|ريال|rial|irr/i.test(m[3]!) ? 'rial' : 'toman' };
}

const fa = (n: number, digits = 0) => n.toLocaleString('fa-IR', { maximumFractionDigits: digits });

/** «۱۲٫۵ میلیون» for big numbers, or '' below a thousand. */
export function inWords(n: number): string {
  if (n >= 1e9) return `${fa(n / 1e9, 2)} میلیارد`;
  if (n >= 1e6) return `${fa(n / 1e6, 2)} میلیون`;
  if (n >= 1e3) return `${fa(n / 1e3, 1)} هزار`;
  return '';
}

/**
 * What to show for a price: rials as tomans (with the size in words when big);
 * tomans of a million and more in words. Null when there is nothing to add.
 */
export function describe(a: Amount): { main: string; words?: string } | null {
  if (a.unit === 'rial') {
    const toman = a.value / 10;
    if (toman < 1) return null;
    return toman >= 1e4 ? { main: `${fa(toman, 1)} تومان`, words: `${inWords(toman)} تومان` } : { main: `${fa(toman, 1)} تومان` };
  }
  if (a.value < 1e6) return null;
  return { main: `${inWords(a.value)} تومان` };
}
