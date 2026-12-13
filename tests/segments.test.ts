import { describe, expect, it } from 'vitest';
import { decodeSegments, encodeSegments } from '@/modules/translate/segments';

describe('segments', () => {
  it('encodes text nodes as indexed tags and escapes markup', () => {
    expect(encodeSegments(['a < b', 'c'])).toBe('<a i="0">a &lt; b</a><a i="1">c</a>');
  });

  it('maps reordered tags back and keeps loose text', () => {
    // Real Google answer for "<a i=0>The </a><a i=1>quick</a><a i=2> brown fox jumps.</a>"
    const out = decodeSegments('<a i="0">روباه</a> قهوه ای <a i="1">سریع</a> <a i="2">می پرد.</a>', 3);
    expect(out.join('')).toBe('روباه قهوه ای سریع می پرد.');
    expect(out[1]).toBe('سریع ');
  });

  it('keeps text when the translator drops every tag', () => {
    expect(decodeSegments('سلام دنیا', 2)).toEqual(['سلام دنیا', '']);
  });

  it('unescapes entities', () => {
    expect(decodeSegments('<a i="0">a &amp; b</a>', 1)).toEqual(['a & b']);
  });
});
