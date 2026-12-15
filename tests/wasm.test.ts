import { describe, expect, it } from 'vitest';
import { Cal, dayEvents, engineTs, FIRST_DAY, fromDay, holiday, LAST_DAY, toDay, usingRust } from '@/shared/calendar';
import { EVENTS } from '@/shared/calendar-data';
import { foldChunksTs } from '@/modules/find/normalize';
import { foldChunksWasm } from '@/shared/wasm/fold';

// The Rust modules (rust/) must give exactly what the TypeScript fallbacks give.

describe('Rust calendar', () => {
  it('is running', () => expect(usingRust).toBe(true));

  it('converts every covered day like the TypeScript', () => {
    for (let j = FIRST_DAY; j <= LAST_DAY; j++) {
      for (const cal of [Cal.Jalali, Cal.Hijri]) {
        const ts = engineTs.fromDay(cal, j);
        expect(fromDay(cal, j)).toEqual(ts);
        if (ts) expect(toDay(cal, ts)).toBe(j);
      }
    }
    expect(toDay(Cal.Jalali, { y: 1403, m: 12, d: 30 })).toBe(engineTs.toDay(Cal.Jalali, { y: 1403, m: 12, d: 30 }));
    expect(toDay(Cal.Jalali, { y: 1404, m: 12, d: 30 })).toBe(engineTs.toDay(Cal.Jalali, { y: 1404, m: 12, d: 30 }));
    expect(toDay(Cal.Gregorian, { y: 2026, m: 2, d: 29 })).toBe(0);
  });

  it('finds the same events and holidays', () => {
    const all = [1, 2, 3, 4, 5];
    const days: number[] = [];
    // Seven whole years (lunar dates turn computed in 1406), then one day in nineteen across the whole range.
    for (let j = toDay(Cal.Jalali, { y: 1400, m: 1, d: 1 }); j < toDay(Cal.Jalali, { y: 1407, m: 1, d: 1 }); j++) days.push(j);
    for (let j = FIRST_DAY; j <= LAST_DAY; j += 19) days.push(j);
    for (const j of days) {
      expect(holiday(j), `holiday ${j}`).toBe(engineTs.holiday(j));
      const ts = engineTs.dayEventIndexes(j, all).map((i) => EVENTS[i]![11]);
      expect(dayEvents(j, all).map((e) => e.title).sort(), `events ${j}`).toEqual(ts.sort());
    }
  }, 120_000);

  it('filters by group', () => {
    const j = toDay(Cal.Jalali, { y: 1405, m: 1, d: 1 });
    expect(dayEvents(j, [1]).every((e) => e.group === 1)).toBe(true);
    expect(dayEvents(j, [3]).every((e) => e.group === 3)).toBe(true);
  });
});

describe('Rust fold', () => {
  const ALPHABET = [...'abcXYZ 09 ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیيكىئةۀؤأإآٱ۰۱۹٠١٩ـًٌٍَُِّْٰ‌‍‎‏ \t\nİÄÖ😀'];

  it('folds random text exactly like the TypeScript', () => {
    let seed = 7;
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), seed % n);
    for (let round = 0; round < 200; round++) {
      const chunks = Array.from({ length: 1 + rand(6) }, () => Array.from({ length: rand(40) }, () => ALPHABET[rand(ALPHABET.length)]!).join(''));
      const rs = foldChunksWasm(chunks)!;
      const ts = foldChunksTs(chunks);
      expect(rs.text).toBe(ts.text);
      expect(Array.from(rs.chunk)).toEqual(Array.from(ts.chunk));
      expect(Array.from(rs.offset)).toEqual(Array.from(ts.offset));
    }
  });

  it('handles a big page', () => {
    const page = Array.from({ length: 5000 }, (_, i) => `پاراگراف ${i} با متنی که مي خواهم پیدا کنم`);
    expect(foldChunksWasm(page)!.text).toBe(foldChunksTs(page).text);
  });
});
