import { toLatinDigits } from './numbers';

/**
 * Iranian identifiers: national ID (کد ملی), bank card with its bank, Sheba
 * (IBAN) with its bank, mobile number with its operator, postal code. Checks
 * are the published check-digit rules (national ID mod 11, card Luhn, IBAN
 * mod 97); the validators follow PersianToolbox (Apache-2.0, see NOTICE.md).
 * Bank and operator tables are public facts; banks merged into others keep
 * their old prefixes. Nothing is looked up online.
 */

export type IdKind = 'national' | 'card' | 'sheba' | 'mobile' | 'postal';

export interface IdCheck {
  kind: IdKind;
  valid: boolean;
  /** The number as digits only (Sheba with «IR»). */
  value: string;
  /** Bank or operator, when known. */
  owner?: string;
  /** A readable form: 6037-9912-3456-7890, IR06 0170 …, 0912 345 6789. */
  pretty: string;
}

const clean = (s: string) => toLatinDigits(s).replace(/[\s\-_.()]/g, '');

export function nationalId(input: string): IdCheck | null {
  const v = clean(input);
  if (!/^\d{8,10}$/.test(v)) return null;
  const d = v.padStart(10, '0');
  let valid = !/^(\d)\1{9}$/.test(d);
  if (valid) {
    const sum = [...d.slice(0, 9)].reduce((s, c, i) => s + Number(c) * (10 - i), 0) % 11;
    valid = Number(d[9]) === (sum < 2 ? sum : 11 - sum);
  }
  return { kind: 'national', valid, value: d, pretty: `${d.slice(0, 3)}-${d.slice(3, 9)}-${d[9]}` };
}

/** Card prefixes (first six digits) → bank. */
export const CARD_BANKS: Record<string, string> = {
  '603799': 'بانک ملی', '589210': 'بانک سپه', '627648': 'بانک توسعه صادرات', '207177': 'بانک توسعه صادرات',
  '627961': 'بانک صنعت و معدن', '603770': 'بانک کشاورزی', '639217': 'بانک کشاورزی', '628023': 'بانک مسکن',
  '627760': 'پست بانک', '502908': 'بانک توسعه تعاون', '627412': 'بانک اقتصاد نوین', '622106': 'بانک پارسیان',
  '639194': 'بانک پارسیان', '627884': 'بانک پارسیان', '502229': 'بانک پاسارگاد', '639347': 'بانک پاسارگاد',
  '627488': 'بانک کارآفرین', '502910': 'بانک کارآفرین', '621986': 'بانک سامان', '639346': 'بانک سینا',
  '639607': 'بانک سرمایه', '636214': 'بانک آینده', '502806': 'بانک شهر', '504706': 'بانک شهر', '502938': 'بانک دی',
  '603769': 'بانک صادرات', '610433': 'بانک ملت', '991975': 'بانک ملت', '627353': 'بانک تجارت', '585983': 'بانک تجارت',
  '589463': 'بانک رفاه کارگران', '627381': 'بانک انصار (سپه)', '639370': 'بانک مهر اقتصاد (سپه)',
  '505785': 'بانک ایران زمین', '504172': 'بانک قرض‌الحسنه رسالت', '606373': 'بانک قرض‌الحسنه مهر ایران',
  '505416': 'بانک گردشگری', '636949': 'بانک حکمت ایرانیان (سپه)', '585947': 'بانک خاورمیانه', '585949': 'بانک خاورمیانه',
  '507677': 'مؤسسه‌ی اعتباری نور', '606256': 'مؤسسه‌ی اعتباری ملل', '628157': 'مؤسسه‌ی اعتباری توسعه',
  '505801': 'مؤسسه‌ی اعتباری کوثر (سپه)', '639599': 'بانک قوامین (سپه)', '636795': 'بانک مرکزی', '581874': 'بانک ایران و ونزوئلا',
};

export function card(input: string): IdCheck | null {
  const v = clean(input);
  if (!/^\d{16}$/.test(v)) return null;
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let n = Number(v[i]);
    if (i % 2 === 0) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return { kind: 'card', valid: sum % 10 === 0, value: v, owner: CARD_BANKS[v.slice(0, 6)], pretty: v.replace(/(\d{4})(?=\d)/g, '$1-') };
}

/** Sheba bank codes (the three digits after «IRkk0») → bank. */
export const SHEBA_BANKS: Record<string, string> = {
  '10': 'بانک مرکزی', '11': 'بانک صنعت و معدن', '12': 'بانک ملت', '13': 'بانک رفاه کارگران', '14': 'بانک مسکن',
  '15': 'بانک سپه', '16': 'بانک کشاورزی', '17': 'بانک ملی', '18': 'بانک تجارت', '19': 'بانک صادرات',
  '20': 'بانک توسعه صادرات', '21': 'پست بانک', '22': 'بانک توسعه تعاون', '51': 'مؤسسه‌ی اعتباری توسعه',
  '53': 'بانک کارآفرین', '54': 'بانک پارسیان', '55': 'بانک اقتصاد نوین', '56': 'بانک سامان', '57': 'بانک پاسارگاد',
  '58': 'بانک سرمایه', '59': 'بانک سینا', '60': 'بانک قرض‌الحسنه مهر ایران', '61': 'بانک شهر', '62': 'بانک آینده',
  '63': 'بانک انصار (سپه)', '64': 'بانک گردشگری', '65': 'بانک حکمت ایرانیان (سپه)', '66': 'بانک دی', '69': 'بانک ایران زمین',
  '70': 'بانک قرض‌الحسنه رسالت', '73': 'مؤسسه‌ی اعتباری کوثر (سپه)', '75': 'مؤسسه‌ی اعتباری ملل', '78': 'بانک خاورمیانه',
  '80': 'مؤسسه‌ی اعتباری نور', '95': 'بانک ایران و ونزوئلا',
};

export function sheba(input: string): IdCheck | null {
  let v = clean(input).toUpperCase();
  if (/^\d{24}$/.test(v)) v = `IR${v}`;
  if (!/^IR\d{24}$/.test(v)) return null;
  // Move «IRkk» to the end, I=18 R=27, then mod 97 must be 1.
  const expanded = (v.slice(4) + '1827' + v.slice(2, 4));
  let rem = 0;
  for (const c of expanded) rem = (rem * 10 + Number(c)) % 97;
  return { kind: 'sheba', valid: rem === 1, value: v, owner: SHEBA_BANKS[v.slice(5, 7)], pretty: v.replace(/(.{4})(?=.)/g, '$1 ') };
}

/** Mobile prefixes (0 + three digits) → operator. */
const OPERATORS: [RegExp, string][] = [
  [/^091\d|^099[0-4]/, 'همراه اول'],
  [/^090[1-5]|^093[0359]|^093[6-8]|^0941/, 'ایرانسل'],
  [/^092[0-3]/, 'رایتل'],
  [/^0998/, 'شاتل موبایل'],
  [/^0999/, 'اپراتورهای مجازی'],
];

export function mobile(input: string): IdCheck | null {
  let v = clean(input).replace(/^\+98|^0098/, '0');
  if (/^9\d{9}$/.test(v)) v = `0${v}`;
  if (!/^09\d{9}$/.test(v)) return null;
  const owner = OPERATORS.find(([re]) => re.test(v))?.[1];
  return { kind: 'mobile', valid: !!owner, value: v, owner, pretty: `${v.slice(0, 4)} ${v.slice(4, 7)} ${v.slice(7)}` };
}

export function postal(input: string): IdCheck | null {
  const v = clean(input);
  if (!/^\d{10}$/.test(v)) return null;
  // Ten digits; no 0 or 2 in the first five, no 2 in the fifth, no four equal digits at the start.
  const valid = /^(?!(\d)\1{3})[13-9]{4}[1346-9][013-9]{5}$/.test(v);
  return { kind: 'postal', valid, value: v, pretty: `${v.slice(0, 5)}-${v.slice(5)}` };
}

export const ID_LABELS: Record<IdKind, string> = {
  national: 'کد ملی', card: 'شماره‌ی کارت', sheba: 'شماره‌ی شبا', mobile: 'شماره‌ی موبایل', postal: 'کد پستی',
};

/**
 * Check a value, as the kind the field asks for, or else as whatever its
 * shape says (16 digits a card, IR… a Sheba, 09… a mobile). Ten digits are a
 * national ID unless `hint` says postal.
 */
export function checkId(input: string, hint?: IdKind): IdCheck | null {
  if (hint) {
    const fn = { national: nationalId, card, sheba, mobile, postal }[hint];
    return fn(input);
  }
  const v = clean(input);
  if (/^(IR)?\d{24}$/i.test(v)) return sheba(v);
  if (/^\d{16}$/.test(v)) return card(v);
  if (/^(\+98|0098|0)?9\d{9}$/.test(v)) return mobile(v);
  if (/^\d{10}$/.test(v)) return nationalId(v);
  return null;
}

/** Which kind a form field asks for, from its name, id, label, placeholder and autocomplete. */
export function fieldKind(hints: string): IdKind | undefined {
  const h = hints.toLowerCase();
  if (/sheba|shaba|iban|شبا/.test(h)) return 'sheba';
  if (/card.?(no|num)|cardnumber|cc-number|pan\b|شماره\s*(ی\s*)?کارت/.test(h)) return 'card';
  if (/national.?(id|code)|melli|meli|nid\b|کد\s*ملی|شماره\s*ملی/.test(h)) return 'national';
  if (/postal|zip|post.?code|کد\s*پستی/.test(h)) return 'postal';
  if (/mobile|cell|phone|tel\b|موبایل|همراه|تلفن/.test(h)) return 'mobile';
  return undefined;
}
