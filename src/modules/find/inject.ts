import { UI_STACK, useUiFont } from '@/shared/ui-font';
import { findAll, foldChunks } from './normalize';

/**
 * Persian find in page, injected on demand: a small bar at the top of the
 * page. Matches are painted with the CSS Custom Highlight API, so the page's
 * DOM is not touched; only a <style data-wp-find> is added while the bar is
 * open. Enter goes to the next match, Shift + Enter to the previous one and
 * Escape closes the bar.
 */

type Win = Window & { __webpodFind?: () => void };

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'TEXTAREA', 'SELECT', 'OPTION']);
const fa = (n: number) => n.toLocaleString('fa-IR');
const ICON = (d: string) =>
  `<svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const UP = 'M216.49,168.49a12,12,0,0,1-17,0L128,97,56.49,168.49a12,12,0,0,1-17-17l80-80a12,12,0,0,1,17,0l80,80A12,12,0,0,1,216.49,168.49Z';
const DOWN = 'M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z';
const CLOSE = 'M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z';

(window as Win).__webpodFind ??= (() => {
  let host: HTMLElement | null = null;
  let input: HTMLInputElement;
  let count: HTMLElement;
  let sheet: HTMLStyleElement | null = null;
  let ranges: Range[] = [];
  let current = -1;
  let timer = 0;
  const canPaint = typeof CSS !== 'undefined' && 'highlights' in CSS;

  function textNodes(): Text[] {
    const out: Text[] = [];
    const walk = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || SKIP.has(p.tagName) || !n.nodeValue?.trim() || (host && host.contains(p))) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    while (walk.nextNode()) out.push(walk.currentNode as Text);
    return out;
  }

  /** Shown on screen: not inside display:none or visibility:hidden. */
  const shown = (r: Range) => {
    const el = r.startContainer.parentElement;
    return !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  };

  function search(query: string): void {
    ranges = [];
    current = -1;
    if (query.trim()) {
      const nodes = textNodes();
      const f = foldChunks(nodes.map((n) => n.data));
      for (const [s, e] of findAll(f.text, query)) {
        const r = document.createRange();
        r.setStart(nodes[f.chunk[s]!]!, f.offset[s]!);
        r.setEnd(nodes[f.chunk[e - 1]!]!, f.offset[e - 1]! + 1);
        if (shown(r)) ranges.push(r);
      }
    }
    if (ranges.length) current = 0;
    paint();
  }

  function paint(): void {
    const q = input.value.trim();
    count.textContent = !q ? '' : ranges.length ? `${fa(current + 1)} از ${fa(ranges.length)}` : 'پیدا نشد';
    count.classList.toggle('none', !!q && !ranges.length);
    if (canPaint) {
      const reg = (CSS as unknown as { highlights: Map<string, unknown> }).highlights;
      const H = (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight;
      reg.set('webpod-find', new H(...ranges));
      reg.set('webpod-find-now', new H(...(current >= 0 ? [ranges[current]!] : [])));
    }
    const r = ranges[current];
    if (!r) return;
    if (!canPaint) {
      const sel = getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
    const box = r.getBoundingClientRect();
    if (box.top < 70 || box.bottom > innerHeight - 20) {
      scrollBy({ top: box.top - innerHeight / 2 + box.height / 2, behavior: 'instant' as ScrollBehavior });
    }
  }

  function step(by: number): void {
    if (!ranges.length) return search(input.value);
    current = (current + by + ranges.length) % ranges.length;
    paint();
  }

  function close(): void {
    host?.remove();
    host = null;
    sheet?.remove();
    sheet = null;
    if (canPaint) {
      const reg = (CSS as unknown as { highlights: Map<string, unknown> }).highlights;
      reg.delete('webpod-find');
      reg.delete('webpod-find-now');
    }
    ranges = [];
  }

  function open(): void {
    const picked = getSelection()?.toString().trim().slice(0, 80) ?? '';
    if (host) {
      if (picked) input.value = picked;
      input.focus();
      input.select();
      if (picked) search(picked);
      return;
    }
    sheet = document.createElement('style');
    sheet.setAttribute('data-wp-find', '');
    sheet.textContent = `::highlight(webpod-find){background-color:rgb(112 172 255 / .35);color:inherit}
::highlight(webpod-find-now){background-color:#70acff;color:#0a2540}`;
    document.head?.append(sheet) ?? document.documentElement.append(sheet);

    useUiFont();
    host = document.createElement('webpod-ui');
    host.style.cssText = 'all: initial; position: fixed; top: 12px; right: 16px; z-index: 2147483647;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>
      :host { --bg: rgb(255 255 255 / .92); --text: #141a23; --muted: #5a6472; --line: rgb(15 23 42 / .12); --hover: rgb(15 23 42 / .06); }
      @media (prefers-color-scheme: dark) { :host { --bg: rgb(24 28 36 / .92); --text: #e8ecf2; --muted: #9aa4b2; --line: rgb(255 255 255 / .12); --hover: rgb(255 255 255 / .08); } }
      .bar { direction: rtl; display: flex; align-items: center; gap: 4px; padding: 6px; border: 1px solid var(--line); border-radius: 14px;
        background: var(--bg); color: var(--text); backdrop-filter: blur(18px) saturate(160%);
        box-shadow: 0 12px 32px -12px rgb(0 0 0 / .35); font: 400 14px/1.7 ${UI_STACK};
        animation: in .18s ease-out; }
      @keyframes in { from { opacity: 0; transform: translateY(-6px); } }
      input { inline-size: 220px; block-size: 32px; padding: 0 10px; border: 0; border-radius: 10px; outline: none;
        background: var(--hover); color: inherit; font: inherit; }
      input:focus { box-shadow: 0 0 0 2px rgb(112 172 255 / .6); }
      .count { min-inline-size: 64px; padding-inline: 6px; color: var(--muted); font-size: 12px; text-align: center; white-space: nowrap; }
      .count.none { color: #c2412d; }
      button { display: grid; place-items: center; inline-size: 32px; block-size: 32px; border: 0; border-radius: 10px;
        background: transparent; color: var(--muted); cursor: pointer; }
      button:hover { background: var(--hover); color: var(--text); }
      button:focus-visible { outline: 2px solid #70acff; }
      @media (prefers-reduced-motion: reduce) { .bar { animation: none; } }
    </style>
    <div class="bar" role="search" aria-label="جست‌وجوی فارسی در صفحه">
      <input type="text" dir="auto" placeholder="جست‌وجو در صفحه" aria-label="عبارت جست‌وجو" autocomplete="off" spellcheck="false" />
      <span class="count" role="status" aria-live="polite"></span>
      <button type="button" class="prev" title="قبلی (Shift + Enter)" aria-label="قبلی">${ICON(UP)}</button>
      <button type="button" class="next" title="بعدی (Enter)" aria-label="بعدی">${ICON(DOWN)}</button>
      <button type="button" class="close" title="بستن (Esc)" aria-label="بستن">${ICON(CLOSE)}</button>
    </div>`;
    input = root.querySelector('input')!;
    count = root.querySelector('.count')!;
    root.querySelector('.prev')!.addEventListener('click', () => step(-1));
    root.querySelector('.next')!.addEventListener('click', () => step(1));
    root.querySelector('.close')!.addEventListener('click', close);
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => search(input.value), 120);
    });
    // Keys stay in the bar, so page shortcuts don't fire while typing.
    root.addEventListener('keydown', (e) => {
      const k = e as KeyboardEvent;
      k.stopPropagation();
      if (k.key === 'Escape') close();
      else if (k.key === 'Enter') {
        k.preventDefault();
        clearTimeout(timer);
        if (input.value && !ranges.length) search(input.value);
        else step(k.shiftKey ? -1 : 1);
      }
    });
    document.documentElement.append(host);
    if (picked) {
      input.value = picked;
      search(picked);
    }
    input.focus();
    input.select();
  }

  return open;
})();

(window as Win).__webpodFind!();
