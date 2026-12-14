import { describe, expect, it } from 'vitest';
import { findAll, fold, foldChunks } from '@/modules/find/normalize';

describe('Persian find', () => {
  it('folds Arabic letters, digits, half-spaces and vowels', () => {
    expect(fold('كتابي')).toBe('کتابی');
    expect(fold('می‌خواهم')).toBe('میخواهم');
    expect(fold('۱۴۰۳ و ٢٠٢٤')).toBe('1403و2024');
    expect(fold('آبِ  سرد')).toBe('ابسرد');
    expect(fold('می خواهم')).toBe(fold('می‌خواهم'));
    expect(fold('Hello')).toBe('hello');
  });

  it('finds matches across text nodes and maps them back', () => {
    const f = foldChunks(['سلام دن', 'يا، ', 'سلام']);
    const hits = findAll(f.text, 'دنیا');
    expect(hits).toHaveLength(1);
    const [s, e] = hits[0]!;
    expect([f.chunk[s], f.offset[s]]).toEqual([0, 5]);
    expect([f.chunk[e - 1], f.offset[e - 1]]).toEqual([1, 1]);
    expect(findAll(f.text, 'سلام')).toHaveLength(2);
    expect(findAll(f.text, '   ')).toHaveLength(0);
  });

  it('matches a query typed with Persian letters against Arabic text', () => {
    const f = foldChunks(['مدرسه‌ي كوچك']);
    expect(findAll(f.text, 'مدرسه ی کوچک')).toHaveLength(1);
    expect(findAll(f.text, 'مدرسه‌ی کوچک')).toHaveLength(1);
  });
});
