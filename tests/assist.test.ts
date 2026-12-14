import { describe, expect, it } from 'vitest';
import { blocksText, chunks, groupBlocks, pickChunks, toBlocks } from '@/modules/assist/text';

describe('page assistant text', () => {
  it('splits at paragraph breaks and never past the size', () => {
    const text = ['الف'.repeat(30), 'ب'.repeat(30), 'پ'.repeat(130)].join('\n');
    const parts = chunks(text, 100);
    expect(parts.every((p) => p.length <= 100)).toBe(true);
    expect(parts[0]).toBe(`${'الف'.repeat(30)}`);
    expect(parts.join('')).toBe(text.replace(/\n/g, ''));
  });

  it('keeps the start and the parts that match the question', () => {
    const paras = Array.from({ length: 40 }, (_, i) => `بند ${i} ${'متن '.repeat(40)}`);
    paras[25] = `قیمت نهایی کالا ۲۵۰ هزار تومان است ${'متن '.repeat(30)}`;
    const picked = pickChunks(paras.join('\n'), 'قیمت نهایی چند است؟', 1200, 300);
    expect(picked.length).toBeLessThanOrEqual(1200 + 20);
    expect(picked).toContain('بند 0');
    expect(picked).toContain('۲۵۰ هزار تومان');
    expect(pickChunks('کوتاه', 'هر چیز', 1000)).toBe('کوتاه');
  });

  it('reads replies as paragraphs and lists without Markdown', () => {
    const blocks = toBlocks('## خلاصه\nاین صفحه درباره‌ی **کتاب** است.\n\n- نکته‌ی یک\n* نکته‌ی `دو`\n1. سه\n---\nپایان');
    expect(blocks).toEqual([
      { kind: 'p', text: 'خلاصه' },
      { kind: 'p', text: 'این صفحه درباره‌ی کتاب است.' },
      { kind: 'li', text: 'نکته‌ی یک' },
      { kind: 'li', text: 'نکته‌ی دو' },
      { kind: 'li', text: 'سه' },
      { kind: 'p', text: 'پایان' },
    ]);
    expect(groupBlocks(blocks).map((g) => g.kind)).toEqual(['p', 'p', 'ul', 'p']);
    expect(blocksText(blocks.slice(1, 3))).toBe('این صفحه درباره‌ی کتاب است.\n• نکته‌ی یک');
  });
});
