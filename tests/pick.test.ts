import { describe, expect, it } from 'vitest';
import { pickedCss, selectorFor } from '@/modules/pick/selector';

describe('picked parts', () => {
  it('finds a stable selector', () => {
    document.body.innerHTML = `
      <div id="main"><article class="post css-1x2y3z"><p>a</p><p>b</p></article><article class="post"><p>c</p></article></div>
      <div id="r12345"><section class="content"><p id="intro">d</p></section></div>`;
    const second = document.querySelectorAll('article')[1]!;
    const sel = selectorFor(second);
    expect(document.querySelector(sel)).toBe(second);
    expect(sel).not.toContain('css-');
    const p = document.querySelectorAll('article p')[1]!;
    expect(document.querySelector(selectorFor(p))).toBe(p);
    expect(selectorFor(document.getElementById("intro")!)).toBe("#intro");
    const section = document.querySelector('section')!;
    expect(selectorFor(section)).not.toContain('r12345');
    expect(document.querySelector(selectorFor(section))).toBe(section);
  });

  it('builds direction CSS that keeps code left to right', () => {
    const css = pickedCss(['#a', '.b']);
    expect(css).toContain('#a,\n.b { direction: rtl');
    expect(css).toContain('#a :is(pre');
    expect(pickedCss([])).toBe('');
  });
});
