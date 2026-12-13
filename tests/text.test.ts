import { describe, expect, it } from 'vitest';
import { looksLikeCode } from '@/modules/rtl/code';
import { planLTRIsolates } from '@/modules/rtl/plan';
import { isMixedBlock, isRTLBlock } from '@/shared/text';

describe('direction', () => {
  it('treats Persian prose as RTL', () => expect(isRTLBlock('سلام دنیا')).toBe(true));
  it('keeps a Persian line that opens with a Persian label RTL', () =>
    expect(isRTLBlock('مذکر: ohne + meinen / einen / den')).toBe(true));
  it('leaves an English paragraph with one Persian word LTR', () =>
    expect(isRTLBlock('The word سلام means hello in Persian, a widely spoken language.')).toBe(false));
  it('does not count Persian digits as RTL letters', () => expect(isRTLBlock('۲۰۲۴')).toBe(false));
  it('marks a substantial bilingual line as mixed', () =>
    expect(isMixedBlock('And in that silence, سکوتی که همه چیز را گفت:')).toBe(true));
});

describe('code detection', () => {
  it('detects code', () => expect(looksLikeCode('const x = 1;\nconsole.log(x);')).toBe(true));
  it('does not mistake prose that starts with a keyword', () =>
    expect(looksLikeCode('Return to the menu and select an option')).toBe(false));
});

describe('planLTRIsolates', () => {
  const runs = (t: string) => planLTRIsolates(t).map((s) => t.slice(s.start, s.end));
  it('isolates a Latin run in Persian prose', () =>
    expect(runs('از React Native استفاده کنید.')).toEqual(['React Native']));
  it('keeps brackets that belong to the Latin phrase', () =>
    expect(runs('تابع f(x) را ببینید')).toEqual(['f(x)']));
  it('keeps a parenthetical that encloses Persian out of the run', () =>
    expect(runs('Python (پایتون) زبان خوبی است')).toEqual(['Python']));
  it('keeps in-word apostrophes', () => expect(runs("گفت Let's go و رفت")).toEqual(["Let's go"]));
  it('trims trailing commas', () => expect(runs('مثل Vue, و')).toEqual(['Vue']));
});
