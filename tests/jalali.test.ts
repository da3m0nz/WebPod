import { describe, expect, it } from 'vitest';
import { convertText, findDates, toJalali } from '@/modules/jalali/convert';

const now = new Date(2026, 11, 13);

describe('Jalali dates', () => {
  it('converts a date with the browser calendar', () => {
    expect(toJalali(new Date(2026, 11, 13))).toBe('۲۲ آذر ۱۴۰۵');
    expect(toJalali(new Date(2025, 2, 21))).toBe('۱ فروردین ۱۴۰۴');
  });

  it('finds English, ISO and Persian-written Gregorian dates', () => {
    expect(convertText('Updated Dec 13, 2026', now)).toBe('Updated ۲۲ آذر ۱۴۰۵');
    expect(convertText('on 13 December 2026.', now)).toBe('on ۲۲ آذر ۱۴۰۵.');
    expect(convertText('2026-12-13', now)).toBe('۲۲ آذر ۱۴۰۵');
    expect(convertText('۱۳ دسامبر ۲۰۲۶', now)).toBe('۲۲ آذر ۱۴۰۵');
    expect(convertText('opened on Mar 21', now)).toBe('opened on ۱ فروردین');
  });

  it('leaves numbers, versions and impossible dates alone', () => {
    expect(findDates('v1.2026-12-13 and 2026-12-130 and Feb 31, 2026 and May I', now)).toEqual([]);
    expect(convertText('build 20261213', now)).toBe('build 20261213');
  });
});
