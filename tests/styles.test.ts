import { describe, expect, it } from 'vitest';
import { buildCss } from '@/modules/rtl/styles';
import { rtlStore } from '@/shared/settings';

describe('readability styles', () => {
  it('leave headings at the site size and weight', () => {
    document.body.innerHTML = '<h1 data-wp="rtl">عنوان</h1><p data-wp="rtl">متن</p>';
    const css = buildCss({ ...rtlStore.normalize({}), fontEnabled: false, fontWeight: 500 }, 'github');
    const sized = css.split('\n').filter((r) => r.includes('--wp-size') || r.includes('--wp-weight'));
    expect(sized).toHaveLength(2);
    for (const rule of sized) {
      const sel = rule.slice(0, rule.indexOf('{'));
      expect(document.querySelector('p')!.matches(sel)).toBe(true);
      expect(document.querySelector('h1')!.matches(sel)).toBe(false);
    }
  });
});

describe('direction and font rules', () => {
  const css = buildCss({ ...rtlStore.normalize({}), fontEnabled: true }, null);
  const rules = css.split('\n');
  const selectorOf = (needle: string) => {
    const rule = rules.find((r) => r.includes(needle))!;
    return rule.slice(0, rule.indexOf('{'));
  };

  it('let every line of a text box take its own direction', () => {
    document.body.innerHTML = '<div contenteditable data-wp-dir data-wp="rtl"><div id="a">سلام</div><p id="b">hello</p></div><p id="c">x</p>';
    const sel = selectorOf('plaintext');
    expect(document.querySelector('[data-wp-dir]')!.matches(sel)).toBe(true);
    expect(document.getElementById('a')!.matches(sel)).toBe(true);
    expect(document.getElementById('b')!.matches(sel)).toBe(true);
    expect(document.getElementById('c')!.matches(sel)).toBe(false);
  });

  it('give the font to spans with their own font, not to icons or code', () => {
    document.body.innerHTML =
      '<p data-wp="rtl">متن <span id="s" style="font-family:Georgia">دیگر</span> <i id="i" class="material-icons">home</i> <code id="k">x</code> <span class="katex"><span id="m">x</span></span></p>';
    const sel = selectorOf('--wp-font');
    expect(document.getElementById('s')!.matches(sel)).toBe(true);
    expect(document.getElementById('i')!.matches(sel)).toBe(false);
    expect(document.getElementById('k')!.matches(sel)).toBe(false);
    expect(document.getElementById('m')!.matches(sel)).toBe(false);
  });

  it('declare no font file URL in the page', () => {
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });
});

describe('centered text rule', () => {
  it('beats the start alignment of marks and justify', () => {
    const css = buildCss({ ...rtlStore.normalize({}), justify: true }, null);
    const rule = css.split('\n').find((r) => r.includes('data-wp-align'))!;
    document.body.innerHTML = '<h1 data-wp="rtl" data-wp-align="center">x</h1>';
    expect(document.querySelector('h1')!.matches(rule.slice(0, rule.indexOf('{')))).toBe(true);
    expect(rule).toContain('text-align:center!important');
  });
});
