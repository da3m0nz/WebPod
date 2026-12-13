import { describe, expect, it } from 'vitest';
import { fixArabic, layoutDirection, smartFix, swapLayout, tidy, ZWNJ, latinDigits, wantsDigits } from '@/modules/fixer/text';

const Z = ZWNJ;

describe('Persian text fixer', () => {
  it('turns Arabic Yeh and Kaf into Persian forms', () => {
    expect(fixArabic('كتاب علي')).toBe('کتاب علی');
  });

  it('adds half-spaces after می and before plural and comparative suffixes', () => {
    expect(tidy('من می روم و نمی دانم')).toBe(`من می${Z}روم و نمی${Z}دانم`);
    expect(tidy('کتاب ها و خانه های بزرگ تر')).toBe(`کتاب${Z}ها و خانه${Z}های بزرگ${Z}تر`);
    expect(tidy('بهترین')).toBe('بهترین');
    expect(tidy('هاشم')).toBe('هاشم');
  });

  it('fixes punctuation between Persian words', () => {
    expect(tidy('سلام , خوبی ?')).toBe('سلام، خوبی؟');
    expect(tidy('تمام شد .')).toBe('تمام شد.');
  });

  it('leaves English and code alone', () => {
    expect(tidy('Hello, world? a  b')).toBe('Hello, world? a b');
  });

  it('re-types text from the wrong keyboard layout', () => {
    expect(layoutDirection('sghl')).toBe('fa');
    expect(swapLayout('sghl')).toBe('سلام');
    expect(swapLayout('sghl o,fd')).toBe('سلام خوبی');
    expect(swapLayout('سمخ')).toBe('slo');
    expect(smartFix('ld v,l')).toBe(`می${Z}روم`);
  });
});

describe('digits in number fields', () => {
  const input = (attrs: Record<string, string>) => {
    const el = document.createElement('input');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  it('turns Persian and Arabic digits into 0–9', () => {
    expect(latinDigits('۰۹۱۲ ٣٤٥ abc')).toBe('0912 345 abc');
  });

  it('knows which fields want digits', () => {
    expect(wantsDigits(input({ type: 'tel' }))).toBe(true);
    expect(wantsDigits(input({ type: 'number' }))).toBe(true);
    expect(wantsDigits(input({ inputmode: 'numeric' }))).toBe(true);
    expect(wantsDigits(input({ autocomplete: 'one-time-code' }))).toBe(true);
    expect(wantsDigits(input({ pattern: '[0-9]{11}' }))).toBe(true);
    expect(wantsDigits(input({ placeholder: 'شماره موبایل' }))).toBe(true);
    expect(wantsDigits(input({ name: 'otp_code' }))).toBe(true);
    expect(wantsDigits(input({ type: 'text', name: 'q', placeholder: 'جست‌وجو' }))).toBe(false);
    expect(wantsDigits(document.createElement('textarea'))).toBe(false);
  });
});
