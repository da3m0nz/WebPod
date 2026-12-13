import { describe, expect, it } from 'vitest';
import { applyAll, findIssues, textStats, ZWNJ } from '@/modules/write/check';

const rules = (s: string) => findIssues(s).map((i) => i.rule);
const fixed = (s: string) => applyAll(s, findIssues(s));

describe('writing checks', () => {
  it('finds Arabic letters and digits', () => {
    expect(rules('علي كتاب')).toEqual(['arabic-letter', 'arabic-letter']);
    expect(fixed('علي كتاب ٣٤')).toBe('علی کتاب ۳۴');
  });

  it('asks for half-spaces after «می» and before suffixes', () => {
    expect(fixed('من نمی دانم')).toBe(`من نمی${ZWNJ}دانم`);
    expect(fixed('کتاب ها بزرگ تر شدند')).toBe(`کتاب${ZWNJ}ها بزرگ${ZWNJ}تر شدند`);
    // «کمی» and «سمی» are words of their own.
    expect(rules('کمی آب')).toEqual([]);
  });

  it('fixes Persian punctuation', () => {
    expect(fixed('سلام , خوبی ?')).toBe('سلام، خوبی؟');
    expect(fixed('رفتم .')).toBe('رفتم.');
    expect(fixed('رفتم،آمدم')).toBe('رفتم، آمدم');
    expect(fixed('گفت "سلام دوست من"')).toBe('گفت «سلام دوست من»');
    expect(fixed('واقعا!!!')).toBe('واقعا!');
  });

  it('leaves abbreviations, ellipses, links and code alone', () => {
    expect(rules('سال ۵۰ ق.م بود')).toEqual([]);
    expect(rules('صبر کن ...')).toEqual([]);
    expect(rules('ببینید https://example.com/a,b?x=1 را')).toEqual([]);
    expect(rules('دستور `a  ,b` را بزنید')).toEqual([]);
  });

  it('flags only mistaken repeats', () => {
    expect(fixed('از از خانه')).toBe('از خانه');
    expect(fixed('I saw the the cat')).toBe('I saw the cat');
    expect(rules('آرام آرام رفت')).toEqual([]);
  });

  it('tidies spaces, half-spaces and keshide', () => {
    expect(fixed('یک  دو')).toBe('یک دو');
    expect(fixed(`می${ZWNJ}${ZWNJ}روم`)).toBe(`می${ZWNJ}روم`);
    expect(fixed('ســلام')).toBe('سلام');
  });

  it('skips words in the dictionary', () => {
    expect(findIssues('علي', ['علي'])).toEqual([]);
  });

  it('never returns overlapping issues', () => {
    const issues = findIssues('كتاب ها , ?? "علي"  ');
    for (let i = 1; i < issues.length; i++) expect(issues[i]!.start).toBeGreaterThanOrEqual(issues[i - 1]!.end);
  });

  it('counts words with half-spaces as one', () => {
    const s = textStats(`من می${ZWNJ}روم. تو نمی${ZWNJ}آیی؟\n\nفردا 12 ساعت.`);
    expect(s.words).toBe(7);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.readingMinutes).toBe(1);
    expect(textStats('  ').words).toBe(0);
  });
});
