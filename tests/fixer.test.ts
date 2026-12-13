import { describe, expect, it } from 'vitest';
import { fixArabic, layoutDirection, smartFix, swapLayout, tidy, ZWNJ } from '@/modules/fixer/text';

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
