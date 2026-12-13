import { afterEach, describe, expect, it } from 'vitest';
import { RtlEngine } from '@/modules/rtl/engine';
import { rtlStore } from '@/shared/settings';

const normalizeRtl = rtlStore.normalize;

const settings = normalizeRtl({ fontEnabled: false });

describe('RtlEngine', () => {
  let engine: RtlEngine;
  afterEach(() => engine?.apply(settings, false));

  it('marks Persian blocks, isolates Latin runs, and tears everything down', () => {
    document.body.innerHTML =
      '<div class="markdown"><p id="a">از React Native استفاده کنید.</p><p id="b">Plain English line.</p></div>';
    engine = new RtlEngine(null);
    engine.apply(settings, true);

    const a = document.getElementById('a')!;
    expect(a.getAttribute('data-wp')).toBe('rtl');
    expect(a.querySelector('[data-wp-run]')!.textContent).toBe('React Native');
    expect(document.getElementById('b')!.getAttribute('data-wp')).toBe('ltr');

    engine.apply(settings, false);
    expect(document.querySelector('[data-wp], [data-wp-run]')).toBeNull();
    expect(a.innerHTML).toBe('از React Native استفاده کنید.');
  });

  it('localizes digits reversibly', () => {
    document.body.innerHTML = '<p id="p">سال 2024 بود</p>';
    engine = new RtlEngine(null);
    engine.apply({ ...settings, digits: 'fa' }, true);
    expect(document.getElementById('p')!.textContent).toBe('سال ۲۰۲۴ بود');
    engine.apply(settings, true);
    expect(document.getElementById('p')!.textContent).toBe('سال 2024 بود');
  });

  it('flips a mostly-Persian list as a whole', () => {
    document.body.innerHTML = '<ul><li>اول</li><li>دوم</li><li>third</li></ul>';
    engine = new RtlEngine(null);
    engine.apply(settings, true);
    expect(document.querySelector('ul')!.getAttribute('data-wp-box')).toBe('rtl');
  });

  it('leaves sidebars, menus and flex rows alone', () => {
    document.body.innerHTML =
      '<nav><ul><li id="n"><a>نرم‌افزار نصب خودکار</a></li></ul><input id="q" type="text"></nav>' +
      '<ul><li id="f" style="display:flex"><span>عنوان گفتگو</span><button>…</button></li></ul>' +
      '<div role="menu"><p id="m">تغییر نام</p></div><p id="c">متن اصلی</p>';
    engine = new RtlEngine(null);
    engine.apply(settings, true);
    for (const id of ['n', 'f', 'm']) expect(document.getElementById(id)!.hasAttribute('data-wp')).toBe(false);
    expect(document.getElementById('q')!.getAttribute('dir')).toBe('auto');
    expect(document.getElementById('c')!.getAttribute('data-wp')).toBe('rtl');
  });

  it('gives text fields dir=auto and restores the site value', () => {
    document.body.innerHTML = '<textarea dir="ltr"></textarea>';
    engine = new RtlEngine(null);
    engine.apply(settings, true);
    const ta = document.querySelector('textarea')!;
    expect(ta.getAttribute('dir')).toBe('auto');
    engine.apply(settings, false);
    expect(ta.getAttribute('dir')).toBe('ltr');
  });
});

describe('RtlEngine tables', () => {
  it('ignores number-only cells when voting', () => {
    document.body.innerHTML =
      '<table><tr><th>ابزار</th><th>نسخه</th></tr><tr><td>Node</td><td>20</td></tr><tr><td>جاوا</td><td>17</td></tr></table>';
    const engine = new RtlEngine(null);
    engine.apply(normalizeRtl({ fontEnabled: false }), true);
    expect(document.querySelector('table')!.getAttribute('data-wp-box')).toBe('rtl');
    engine.apply(normalizeRtl({}), false);
  });
});

describe('centered text', () => {
  it('stays centered when marked, and the marker goes on teardown', async () => {
    const { RtlEngine } = await import('@/modules/rtl/engine');
    const { rtlStore } = await import('@/shared/settings');
    document.body.innerHTML =
      '<h1 id="t" align="center">وب‌پاد: وب برای فارسی</h1><div style="text-align:center"><p id="c">متن وسط‌چین زیر تیتر</p></div><p id="n">متن معمولی</p>';
    const engine = new RtlEngine('github');
    const s = rtlStore.normalize({});
    engine.apply(s, true);
    expect(document.getElementById('t')!.getAttribute('data-wp')).toBe('rtl');
    expect(document.getElementById('t')!.getAttribute('data-wp-align')).toBe('center');
    expect(document.getElementById('c')!.getAttribute('data-wp-align')).toBe('center');
    expect(document.getElementById('n')!.hasAttribute('data-wp-align')).toBe(false);
    engine.apply(s, false);
    expect(document.querySelectorAll('[data-wp-align]').length).toBe(0);
  });
});
