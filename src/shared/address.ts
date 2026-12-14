import { toLatinDigits } from './numbers';

/**
 * A Persian postal address in English: «تهران، خیابان ولیعصر، کوچه نیلوفر،
 * پلاک ۱۲، طبقه ۳» → «Floor 3, No. 12, Nilufar Alley, Valiasr St., Tehran,
 * Iran». Parts are reversed into English order, address words are
 * translated, known places come from a gazetteer (PersianToolbox, Apache-2.0,
 * see NOTICE.md) and other names are spelt out by rule. The rule cannot know
 * short vowels, so the result is a draft; the tools page offers to polish it
 * with the user's AI key.
 */

const PLACES: Record<string, string> = {
  // Provinces
  'آذربایجان شرقی': 'East Azerbaijan', 'آذربایجان غربی': 'West Azerbaijan', اردبیل: 'Ardabil', اصفهان: 'Isfahan', البرز: 'Alborz',
  ایلام: 'Ilam', بوشهر: 'Bushehr', 'چهارمحال و بختیاری': 'Chaharmahal and Bakhtiari', 'خراسان جنوبی': 'South Khorasan',
  'خراسان رضوی': 'Razavi Khorasan', 'خراسان شمالی': 'North Khorasan', خوزستان: 'Khuzestan', زنجان: 'Zanjan', سمنان: 'Semnan',
  'سیستان و بلوچستان': 'Sistan and Baluchestan', فارس: 'Fars', قزوین: 'Qazvin', قم: 'Qom', کردستان: 'Kurdistan', کرمان: 'Kerman',
  کرمانشاه: 'Kermanshah', 'کهگیلویه و بویراحمد': 'Kohgiluyeh and Boyer-Ahmad', گلستان: 'Golestan', گیلان: 'Gilan', لرستان: 'Lorestan',
  مازندران: 'Mazandaran', مرکزی: 'Markazi', هرمزگان: 'Hormozgan', همدان: 'Hamedan', یزد: 'Yazd',
  // Cities
  تهران: 'Tehran', مشهد: 'Mashhad', کرج: 'Karaj', شیراز: 'Shiraz', تبریز: 'Tabriz', اهواز: 'Ahvaz', ارومیه: 'Urmia', زاهدان: 'Zahedan',
  بیرجند: 'Birjand', بندرعباس: 'Bandar Abbas', اراک: 'Arak', بجنورد: 'Bojnord', رشت: 'Rasht', ساری: 'Sari', سنندج: 'Sanandaj',
  یاسوج: 'Yasuj', گرگان: 'Gorgan', ایرانشهر: 'Iranshahr', شهرکرد: 'Shahrekord', خرم‌آباد: 'Khorramabad', کاشان: 'Kashan',
  قشم: 'Qeshm', کیش: 'Kish', آمل: 'Amol', بابل: 'Babol', نیشابور: 'Neyshabur', سبزوار: 'Sabzevar', دزفول: 'Dezful', آبادان: 'Abadan',
  'اسلامشهر': 'Eslamshahr', شهریار: 'Shahriar', ورامین: 'Varamin', پردیس: 'Pardis', لواسان: 'Lavasan',
  // Tehran districts and streets
  ونک: 'Vanak', پاسداران: 'Pasdaran', نیاوران: 'Niavaran', زعفرانیه: 'Zaferanieh', قیطریه: 'Qeytarieh', 'سعادت‌آباد': 'Saadat Abad',
  'جنت‌آباد': 'Jannat Abad', 'شهرک غرب': 'Shahrak-e Gharb', شهران: 'Shahran', صادقیه: 'Sadeghiyeh', مجیدیه: 'Majidiyeh', بهشتی: 'Beheshti',
  آزادی: 'Azadi', انقلاب: 'Enqelab', فاطمی: 'Fatemi', مطهری: 'Motahari', شریعتی: 'Shariati', طالقانی: 'Taleghani', ولیعصر: 'Valiasr',
  'ولی‌عصر': 'Valiasr', 'امام خمینی': 'Imam Khomeini', اندیشه: 'Andisheh', بهارستان: 'Baharestan', جمهوری: 'Jomhouri', کارگر: 'Kargar',
  'آیت‌الله سعیدی': 'Ayatollah Saeedi', هاشمی: 'Hashemi', گاندی: 'Gandhi', تجریش: 'Tajrish', 'یوسف‌آباد': 'Yusef Abad', ستارخان: 'Sattar Khan',
  'نارمک': 'Narmak', 'تهرانپارس': 'Tehranpars', 'تهران‌پارس': 'Tehranpars', 'میرداماد': 'Mirdamad', 'جردن': 'Jordan', 'آفریقا': 'Africa',
  'ظفر': 'Zafar', 'دولت': 'Dowlat', 'کامرانیه': 'Kamranieh', 'الهیه': 'Elahieh', 'فرشته': 'Fereshteh', 'پونک': 'Punak',
  'برج میلاد': 'Milad Tower', 'برج آزادی': 'Azadi Tower', 'پارک ملت': 'Mellat Park', ایران: 'Iran',
};

/** Words that name a place type; they follow the name in English. */
const AFTER: Record<string, string> = {
  خیابان: 'St.', خ: 'St.', بلوار: 'Blvd.', بلو: 'Blvd.', کوچه: 'Alley', ک: 'Alley', میدان: 'Sq.', م: 'Sq.', چهارراه: 'Crossroads',
  اتوبان: 'Expressway', بزرگراه: 'Hwy.', جاده: 'Rd.', 'بن‌بست': 'Dead End', بنبست: 'Dead End', محله: 'Neighborhood', شهرک: 'Town',
  ساختمان: 'Building', برج: 'Tower', مجتمع: 'Complex', پارک: 'Park', بازار: 'Bazaar', پاساژ: 'Mall', شهرستان: 'County', استان: 'Province',
  روستا: 'Village', منطقه: 'District', فاز: 'Phase', بلوک: 'Block',
};
/** Words that come before a number. */
const BEFORE: Record<string, string> = {
  پلاک: 'No.', پ: 'No.', طبقه: 'Floor', ط: 'Floor', واحد: 'Unit', و: 'Unit', 'کد پستی': 'Postal Code:', کدپستی: 'Postal Code:',
  'صندوق پستی': 'P.O. Box', ورودی: 'Entrance', زنگ: 'Bell', فاز: 'Phase', بلوک: 'Block', منطقه: 'District',
};
const SIDES: Record<string, string> = { شمالی: 'North', جنوبی: 'South', شرقی: 'East', غربی: 'West', اصلی: 'Main', فرعی: 'Side', غربي: 'West' };
const LINKS: Record<string, string> = {
  نبش: 'corner of', جنب: 'next to', روبروی: 'opposite', 'روبه‌روی': 'opposite', روبرو: 'opposite', 'بعد از': 'after', 'قبل از': 'before',
  'بین': 'between', 'پشت': 'behind', 'انتهای': 'end of', 'ابتدای': 'start of', 'نرسیده به': 'before',
};

const LETTERS: Record<string, string> = {
  ب: 'b', پ: 'p', ت: 't', ث: 's', ج: 'j', چ: 'ch', ح: 'h', خ: 'kh', د: 'd', ذ: 'z', ر: 'r', ز: 'z', ژ: 'zh', س: 's', ش: 'sh',
  ص: 's', ض: 'z', ط: 't', ظ: 'z', غ: 'gh', ف: 'f', ق: 'gh', ک: 'k', گ: 'g', ل: 'l', م: 'm', ن: 'n', ه: 'h',
};

/** Spell a Persian name in Latin letters by rule. Persian leaves short vowels out, so «a» is guessed: after the first consonant, inside a run of three consonants, and before a final consonant that follows a long vowel («نیلوفر» → «Nilufar»). */
export function transliterate(word: string): string {
  const w = word.replace(/[\u064b-\u065f\u0670ـ]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک');
  return w
    .split(/([ \u200c])/)
    .map((part) => (part === ' ' ? ' ' : part === '\u200c' ? '-' : spell(part)))
    .join('')
    .replace(/(^|[ -])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** Units are consonants or vowels; `short` marks a guessed vowel. */
function spell(word: string): string {
  const chars = [...word];
  const units: { text: string; vowel: boolean; short?: boolean }[] = [];
  const lastVowel = () => [...units].reverse().find((u) => u.vowel);
  chars.forEach((c, i) => {
    const first = i === 0;
    const last = i === chars.length - 1;
    const prev = units[units.length - 1];
    let text: string;
    let vowel = false;
    if (c === 'آ') [text, vowel] = ['a', true];
    else if (c === 'ا') [text, vowel] = [first && chars[1] === 'ی' ? 'e' : 'a', true];
    else if (c === 'و') [text, vowel] = first || (prev?.vowel && !last) ? ['v', false] : ['u', true];
    else if (c === 'ی') [text, vowel] = first || (prev?.vowel && !last) ? ['y', false] : ['i', true];
    else if (c === 'ه' && last && !first) [text, vowel] = prev?.vowel ? ['h', false] : ['eh', true];
    else if (c === 'ع' || c === 'ء') return;
    else if (c === 'ئ' || c === 'أ' || c === 'إ') [text, vowel] = ['e', true];
    else if (c === 'ؤ') [text, vowel] = ['o', true];
    else text = LETTERS[c] ?? c;
    if (!vowel && prev && !prev.vowel) {
      const prev2 = units[units.length - 2];
      const lv = lastVowel();
      if (units.length === 1 || (prev2 && !prev2.vowel) || (last && lv && !lv.short)) units.push({ text: 'a', vowel: true, short: true });
    }
    units.push({ text, vowel });
  });
  return units.map((u) => u.text).join('');
}

const norm = (s: string) =>
  toLatinDigits(s).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ً-ٟ]/g, '').replace(/\s+/g, ' ').trim();

function place(name: string): string {
  const n = name.trim();
  if (!n) return '';
  if (/^\d[\d/-]*$/.test(n)) return n;
  if (PLACES[n]) return PLACES[n]!;
  // «شهید بهشتی» and the like: translate known words, spell out the rest.
  return n
    .split(' ')
    .map((w) => PLACES[w] ?? SIDES[w] ?? (w === 'شهید' ? 'Shahid' : /^\d+$/.test(w) ? w : transliterate(w)))
    .join(' ');
}

const keys = (o: Record<string, string>) => Object.keys(o).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const BEFORE_RE = new RegExp(`^(${keys(BEFORE).join('|')})\\.?\\s*:?\\s*(.+)$`);
const AFTER_RE = new RegExp(`^(${keys(AFTER).join('|')})\\.?\\s+(.+)$`);
const LINK_RE = new RegExp(`^(${keys(LINKS).join('|')})\\s+(.+)$`);
const SIDE_RE = new RegExp(`\\s+(${keys(SIDES).join('|')})$`);

/** One part of the address, between commas, in English. */
function part(raw: string): string {
  let s = raw.trim();
  let link = '';
  const l = s.match(LINK_RE);
  if (l) {
    link = LINKS[l[1]!]!;
    s = l[2]!;
  }
  let text: string;
  const b = s.match(BEFORE_RE);
  const a = s.match(AFTER_RE);
  if (b && /^[\d\s/-]+$|^\d/.test(b[2]!)) text = `${BEFORE[b[1]!]} ${b[2]!.trim()}`;
  else if (a) {
    let name = a[2]!;
    let side = '';
    const sd = name.match(SIDE_RE);
    if (sd) {
      side = SIDES[sd[1]!]!;
      name = name.slice(0, sd.index);
    }
    // «خیابان ۱۲» → «12th St.» reads oddly; keep the number.
    text = [side, place(name), AFTER[a[1]!]].filter(Boolean).join(' ');
  } else text = place(s);
  return link ? `${link} ${text}` : text;
}

/** A Persian address in English, parts in English order, ending with «Iran». */
const TERM_WORDS = [...keys(AFTER), ...keys(BEFORE), ...keys(LINKS)].filter((k) => k.length >= 3);
const LINK_WORDS = keys(LINKS).join('|');
/** Addresses written without commas: a break before each address word, unless it follows «نبش», «بعد از» and the like. */
const BREAK_RE = new RegExp(`(?<!(?:^|\\s)(?:${LINK_WORDS}))\\s+(?=(?:${TERM_WORDS.join('|')})(?:[\\s.:]|\\d))`, 'g');

export function addressToEnglish(input: string): string {
  const s = norm(input).replace(BREAK_RE, '، ');
  if (!s) return '';
  const parts = s
    .split(/[،,؛;\n]|\s-\s/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(part)
    .filter(Boolean);
  // The postal code goes last, after the country.
  const postal = parts.filter((p) => p.startsWith('Postal Code'));
  const rest = parts.filter((p) => !p.startsWith('Postal Code')).reverse();
  if (!rest.some((p) => /\bIran$/.test(p))) rest.push('Iran');
  return [...rest, ...postal].join(', ');
}
