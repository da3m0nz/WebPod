import { describe as group, expect, it } from 'vitest';
import { describe, findAmount, readNumber } from '@/modules/money/parse';

group('rials and tomans', () => {
  it('reads numbers written in different ways', () => {
    expect(readNumber('12,500')).toBe(12500);
    expect(readNumber('۱۲٬۵۰۰٬۰۰۰')).toBe(12500000);
    expect(readNumber('12.500.000')).toBe(12500000);
    expect(readNumber('2.5')).toBe(2.5);
  });

  it('finds prices with their unit', () => {
    expect(findAmount('قیمت: ۱۲۵,۰۰۰ ریال')).toEqual({ value: 125000, unit: 'rial' });
    expect(findAmount('۲۵۰ میلیون ريال')).toEqual({ value: 250e6, unit: 'rial' });
    expect(findAmount('1,250,000 IRR')).toEqual({ value: 1250000, unit: 'rial' });
    expect(findAmount('۴۹۰ هزار تومان')).toEqual({ value: 490000, unit: 'toman' });
    expect(findAmount('ریالی نیست')).toBeNull();
    expect(findAmount('سال ۱۴۰۳')).toBeNull();
  });

  it('describes rials as tomans and big tomans in words', () => {
    expect(describe({ value: 125000, unit: 'rial' })).toEqual({ main: '۱۲٬۵۰۰ تومان', words: '۱۲٫۵ هزار تومان' });
    expect(describe({ value: 9000, unit: 'rial' })).toEqual({ main: '۹۰۰ تومان' });
    expect(describe({ value: 250e6, unit: 'rial' })).toEqual({ main: '۲۵٬۰۰۰٬۰۰۰ تومان', words: '۲۵ میلیون تومان' });
    expect(describe({ value: 12_500_000, unit: 'toman' })).toEqual({ main: '۱۲٫۵ میلیون تومان' });
    expect(describe({ value: 49000, unit: 'toman' })).toBeNull();
  });
});
