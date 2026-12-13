import { describe, expect, it } from 'vitest';
import { selectionToHtml } from '@/modules/rtl/copy';

function htmlFor(markup: string): Document {
  document.body.innerHTML = markup;
  const range = document.createRange();
  range.selectNodeContents(document.body);
  const out = new DOMParser().parseFromString(selectionToHtml(range), 'text/html');
  return out;
}

describe('clean copy', () => {
  it('gives every Persian block an explicit RTL direction', () => {
    const doc = htmlFor('<div class="markdown"><p class="x">سلام دنیا</p><ul><li>یک</li><li>دو</li></ul></div>');
    const p = doc.querySelector('p')!;
    expect(p.getAttribute('dir')).toBe('rtl');
    expect(p.style.textAlign).toBe('right');
    expect(p.hasAttribute('class')).toBe(false);
    expect(doc.querySelector('ul')!.getAttribute('dir')).toBe('rtl');
    expect(doc.querySelector('li')!.getAttribute('dir')).toBe('rtl');
  });

  it('keeps English paragraphs and code LTR inside a Persian answer', () => {
    const doc = htmlFor('<p>این یک متن است</p><p>Hello world.</p><pre><code>const x = 1;</code></pre>');
    const [fa, en] = doc.querySelectorAll('p');
    expect(fa!.getAttribute('dir')).toBe('rtl');
    expect(en!.getAttribute('dir')).toBe('ltr');
    expect(doc.querySelector('pre')!.getAttribute('dir')).toBe('ltr');
    expect(doc.body.firstElementChild!.getAttribute('dir')).toBe('rtl');
  });

  it('drops buttons and icons', () => {
    const doc = htmlFor('<p>متن <button>Copy</button><svg></svg></p>');
    expect(doc.querySelector('button, svg')).toBeNull();
  });

  it('keeps tables and links', () => {
    const doc = htmlFor('<table><tr><td>نام</td><td colspan="2">مقدار</td></tr></table><a href="https://x.dev" class="c">پیوند</a>');
    expect(doc.querySelector('table')!.getAttribute('dir')).toBe('rtl');
    expect(doc.querySelector('td[colspan="2"]')).not.toBeNull();
    expect(doc.querySelector('a')!.getAttribute('href')).toBe('https://x.dev');
  });
});

describe('clean copy tables', () => {
  it('sets direction on the table and cells, never on rows', () => {
    const doc = htmlFor('<table><tr><th>ابزار</th><th>نسخه</th></tr><tr><td>Node</td><td>20</td></tr></table>');
    expect(doc.querySelector('table')!.getAttribute('dir')).toBe('rtl');
    expect(doc.querySelector('tr, tbody')!.hasAttribute('dir')).toBe(false);
    expect(doc.querySelectorAll('td')[1]!.hasAttribute('dir')).toBe(false);
  });
});
