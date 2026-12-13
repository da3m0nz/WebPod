import { describe, expect, it } from 'vitest';
import { directionalHtml } from '@/modules/rtl/copy';
import { markdownToHtml } from '@/modules/rtl/markdown';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('markdownToHtml', () => {
  it('converts the structures AI answers use', () => {
    const md = [
      '## عنوان',
      '',
      'یک **پاراگراف** با `code` و [پیوند](https://x.dev).',
      '',
      '- مورد اول',
      '- مورد دوم',
      '  - زیرمورد',
      '1. یک',
      '2. دو',
      '',
      '| نام | مقدار |',
      '|---|---|',
      '| الف | ۱ |',
      '',
      '```js',
      'const a = "<b>";',
      '```',
      '> نقل قول',
    ].join('\n');
    const doc = parse(markdownToHtml(md));
    expect(doc.querySelector('h2')!.textContent).toBe('عنوان');
    expect(doc.querySelector('p strong')!.textContent).toBe('پاراگراف');
    expect(doc.querySelector('p code')!.textContent).toBe('code');
    expect(doc.querySelector('a')!.getAttribute('href')).toBe('https://x.dev');
    expect(doc.querySelectorAll('body > ul > li').length).toBe(2);
    expect(doc.querySelector('ul li ul li')!.textContent).toBe('زیرمورد');
    expect(doc.querySelectorAll('ol > li').length).toBe(2);
    expect(doc.querySelectorAll('td').length).toBe(2);
    expect(doc.querySelector('pre code')!.textContent).toBe('const a = "<b>";');
    expect(doc.querySelector('blockquote p')!.textContent).toBe('نقل قول');
  });

  it('escapes HTML in plain text', () => {
    expect(markdownToHtml('a <script>x</script>')).not.toContain('<script>');
  });
});

describe('directionalHtml', () => {
  it('wraps content with an explicit RTL direction', () => {
    const doc = parse(directionalHtml('<p>سلام</p><p>Hello.</p>'));
    expect(doc.querySelector('div')!.getAttribute('dir')).toBe('rtl');
    const [fa, en] = doc.querySelectorAll('p');
    expect(fa!.getAttribute('dir')).toBe('rtl');
    expect(en!.getAttribute('dir')).toBe('ltr');
  });
});
