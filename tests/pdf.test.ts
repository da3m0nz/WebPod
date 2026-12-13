import { describe, expect, it } from 'vitest';
import { jpegToPdf } from '@/ui/editor/pdf';
import { parseFontCss } from '@/shared/custom-fonts';

describe('screenshot PDF', () => {
  it('writes a valid one-page PDF with correct cross-reference offsets', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const pdf = jpegToPdf(jpeg, 800, 600);
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 600 450]');
    expect(text).toContain('/Width 800 /Height 600');
    const startxref = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const offsets = [...text.matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
    offsets.forEach((o, i) => expect(text.slice(o, o + 7)).toBe(`${i + 1} 0 obj`));
  });
});

describe('Google Fonts stylesheet', () => {
  it('reads the faces with their ranges and weights', () => {
    const css = `/* arabic */
@font-face { font-family: 'Amiri'; font-style: normal; font-weight: 400; src: url(https://fonts.gstatic.com/s/amiri/v27/a.woff2) format('woff2'); unicode-range: U+0600-06FF, U+200C-200E; }
/* latin */
@font-face { font-family: 'Amiri'; font-weight: 100 900; src: url(https://fonts.gstatic.com/s/amiri/v27/b.woff2) format('woff2'); unicode-range: U+0000-00FF; }`;
    expect(parseFontCss(css)).toEqual([
      { url: 'https://fonts.gstatic.com/s/amiri/v27/a.woff2', range: 'U+0600-06FF, U+200C-200E', weight: '400' },
      { url: 'https://fonts.gstatic.com/s/amiri/v27/b.woff2', range: 'U+0000-00FF', weight: '100 900' },
    ]);
  });
});

import { safeFileName } from '@/shared/filename';

describe('file names', () => {
  it('drops characters the downloads API refuses', () => {
    expect(safeFileName('گفتگو با وب‌پاد: نسخه‌ی ۲?', 'md')).toBe('گفتگو با وب پاد نسخه ی ۲.md');
    expect(safeFileName(' ... ', 'pdf', 'chat')).toBe('chat.pdf');
  });
});
