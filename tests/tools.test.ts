import { describe, expect, it } from 'vitest';
import { addressToEnglish, transliterate } from '@/shared/address';
import { Cal, dayEvents, formatDate, fromDay, gregorianDay, holiday, span, toDay, untilBirthday, weekday } from '@/shared/calendar';
import { card, checkId, fieldKind, mobile, nationalId, postal, sheba } from '@/shared/iran';
import { describeNumber, findNumber, ordinalFa, toPersianDigits, wordsEn, wordsFa } from '@/shared/numbers';

describe('calendar', () => {
  it('converts between Jalali, Gregorian and Hijri', () => {
    const j = gregorianDay({ y: 2026, m: 12, d: 13 });
    expect(fromDay(Cal.Jalali, j)).toEqual({ y: 1405, m: 9, d: 22 });
    expect(toDay(Cal.Jalali, { y: 1405, m: 9, d: 22 })).toBe(j);
    expect(fromDay(Cal.Jalali, gregorianDay({ y: 2025, m: 3, d: 21 }))).toEqual({ y: 1404, m: 1, d: 1 });
    // 1 Muharram 1447 was 26 June 2025 in Iran.
    expect(fromDay(Cal.Hijri, gregorianDay({ y: 2025, m: 6, d: 27 }))).toEqual({ y: 1447, m: 1, d: 1 });
    expect(weekday(j)).toBe(1); // Sunday
    expect(formatDate(Cal.Jalali, j, { weekday: true })).toBe('یکشنبه ۲۲ آذر ۱۴۰۵');
  });

  it('refuses dates that do not exist', () => {
    expect(toDay(Cal.Jalali, { y: 1403, m: 12, d: 31 })).toBe(0);
    expect(toDay(Cal.Gregorian, { y: 2025, m: 2, d: 29 })).toBe(0);
  });

  it('knows holidays and events', () => {
    const nowruz = toDay(Cal.Jalali, { y: 1405, m: 1, d: 1 });
    expect(holiday(nowruz)).toBe(1);
    expect(dayEvents(nowruz).some((e) => e.title.includes('نوروز') && e.holiday)).toBe(true);
    // A plain working day: 22 Azar 1405, a Sunday.
    expect(holiday(toDay(Cal.Jalali, { y: 1405, m: 9, d: 22 }))).toBe(0);
    // Fridays are holidays.
    expect(holiday(toDay(Cal.Jalali, { y: 1405, m: 9, d: 27 }))).toBe(1);
  });

  it('measures spans and ages', () => {
    const a = toDay(Cal.Jalali, { y: 1370, m: 6, d: 31 });
    const b = toDay(Cal.Jalali, { y: 1405, m: 9, d: 22 });
    expect(span(a, b)).toMatchObject({ years: 35, months: 2, days: 21 });
    expect(untilBirthday(a, b)).toBe(toDay(Cal.Jalali, { y: 1406, m: 6, d: 31 }) - b);
  });
});

describe('numbers', () => {
  it('reads numbers in Persian words', () => {
    expect(wordsFa('1250000')).toBe('یک میلیون و دویست و پنجاه هزار');
    expect(wordsFa('۱۰۰۱')).toBe('هزار و یک');
    expect(wordsFa('2.5')).toBe('دو و پنج دهم');
    expect(wordsFa('-15')).toBe('منفی پانزده');
    expect(wordsFa('0')).toBe('صفر');
    expect(wordsFa('abc')).toBe('');
    expect(ordinalFa('3')).toBe('سوم');
    expect(ordinalFa('21')).toBe('بیست و یکم');
    expect(ordinalFa('30')).toBe('سی‌ام');
  });

  it('reads numbers in English words and converts digits', () => {
    expect(wordsEn('1250000')).toBe('one million two hundred fifty thousand');
    expect(wordsEn('42.05')).toBe('forty-two point zero five');
    expect(toPersianDigits('2026')).toBe('۲۰۲۶');
    expect(describeNumber('۱٬۲۵۰٬۰۰۰')).toMatchObject({ latin: '1250000', grouped: '1,250,000', persian: '۱٬۲۵۰٬۰۰۰' });
  });
});

describe('Iranian identifiers', () => {
  it('checks national IDs', () => {
    expect(nationalId('0499370899')?.valid).toBe(true);
    expect(nationalId('0499370898')?.valid).toBe(false);
    expect(nationalId('1111111111')?.valid).toBe(false);
  });

  it('checks cards and names the bank', () => {
    const c = card('6037-9917-0000-0005');
    expect(c?.owner).toBe('بانک ملی');
    expect(card('6104337000000006')).toMatchObject({ owner: 'بانک ملت' });
    expect(card('6037991700000004')?.valid).toBe(false);
  });

  it('checks Sheba numbers and names the bank', () => {
    expect(sheba('IR820540102680020817909002')).toMatchObject({ valid: true, owner: 'بانک پارسیان' });
    expect(sheba('IR820540102680020817909003')?.valid).toBe(false);
  });

  it('names mobile operators and checks postal codes', () => {
    expect(mobile('+98 912 345 6789')).toMatchObject({ valid: true, owner: 'همراه اول', value: '09123456789' });
    expect(mobile('۰۹۳۵۱۲۳۴۵۶۷')?.owner).toBe('ایرانسل');
    expect(mobile('09211234567')?.owner).toBe('رایتل');
    expect(postal('1983969411')?.valid).toBe(true);
    expect(postal('0123456789')?.valid).toBe(false);
  });

  it('guesses the kind from the value or the field', () => {
    expect(checkId('6104337000000006')?.kind).toBe('card');
    expect(checkId('09123456789')?.kind).toBe('mobile');
    expect(fieldKind('postal_code کد پستی')).toBe('postal');
    expect(fieldKind('شماره شبا')).toBe('sheba');
  });
});

describe('address to English', () => {
  it('reverses the parts and translates address words', () => {
    expect(addressToEnglish('تهران، خیابان ولیعصر، کوچه نیلوفر، پلاک ۱۲، طبقه ۳، واحد ۵')).toBe(
      'Unit 5, Floor 3, No. 12, Nilufar Alley, Valiasr St., Tehran, Iran',
    );
  });

  it('splits addresses written without commas and keeps the postal code last', () => {
    expect(addressToEnglish('شیراز خیابان زند نبش کوچه ۱۵ پلاک ۴ کد پستی ۷۱۳۴۸۵۶۷۸۹')).toBe(
      'No. 4, corner of 15 Alley, Zand St., Shiraz, Iran, Postal Code: 7134856789',
    );
  });

  it('spells out unknown names', () => {
    expect(transliterate('زند')).toBe('Zand');
    expect(transliterate('نیلوفر')).toBe('Nilufar');
    expect(transliterate('شهرام')).toBe('Shahram');
    expect(transliterate('کوچه')).toBe('Kucheh');
  });
});

it('finds the first number in text', () => {
  expect(findNumber('قیمت: ۱۲٬۵۰۰ تومان')).toBe('۱۲٬۵۰۰');
  expect(findNumber('1,250,000 Rials')).toBe('1,250,000');
  expect(findNumber('در سال 1402 و 5 روز')).toBe('1402');
  expect(findNumber('3.14 pi')).toBe('3.14');
  expect(findNumber('هیچ')).toBe(null);
  expect(describeNumber('۱۲٬۵۰۰')!.words).toBe('دوازده هزار و پانصد');
});
