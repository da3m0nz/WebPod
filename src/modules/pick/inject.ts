import { UI_STACK, useUiFont } from '@/shared/ui-font';
import { selectorFor } from './selector';

/**
 * Part picker, injected on demand: the part under the mouse is outlined,
 * a click chooses it. Arrow Up widens to the parent, Arrow Down goes back,
 * Escape cancels. The chosen element gets data-wp-pick-target for a moment
 * so the content script that acts on it can find it.
 */

type Mode = 'rtl' | 'translate';
type Win = Window & { __webpodPick?: (mode: Mode) => Promise<string | null> };

const HINTS: Record<Mode, string> = {
  rtl: 'روی بخشی که باید راست‌چین شود کلیک کنید',
  translate: 'روی بخشی که باید ترجمه شود کلیک کنید',
};

(window as Win).__webpodPick ??= (mode: Mode) =>
  new Promise<string | null>((resolve) => {
    useUiFont();
    const host = document.createElement('webpod-ui');
    host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>
      .box { position: fixed; border: 2px solid #70acff; background: rgb(112 172 255 / 0.14); border-radius: 4px; transition: all 0.08s; pointer-events: none; }
      .bar { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); direction: rtl; display: flex; gap: 12px; align-items: center;
        padding: 8px 14px; border-radius: 10px; background: #141a23; color: #fff; font: 13px/1.6 ${UI_STACK};
        box-shadow: 0 8px 24px rgb(0 0 0 / 0.3); pointer-events: none; }
      .bar small { color: #e5cfc5; }
      @media (prefers-reduced-motion: reduce) { .box { transition: none; } }
    </style><div class="box" hidden></div><div class="bar" role="status"><span>${HINTS[mode]}</span><small>↑ بخش بزرگ‌تر · Esc لغو</small></div>`;
    const box = root.querySelector<HTMLElement>('.box')!;
    document.documentElement.append(host);

    let current: Element | null = null;
    const trail: Element[] = [];

    const show = (el: Element | null) => {
      current = el;
      if (!el) return void (box.hidden = true);
      const r = el.getBoundingClientRect();
      box.hidden = false;
      Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    };

    const onMove = (e: MouseEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el !== host && el !== document.documentElement && el !== document.body && !trail.includes(el)) {
        trail.length = 0;
        show(el);
      }
    };
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onClick = (e: MouseEvent) => {
      block(e);
      if (current) finish(current);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        block(e);
        finish(null);
      } else if (e.key === 'ArrowUp' && current?.parentElement && current.parentElement !== document.body) {
        block(e);
        trail.push(current);
        show(current.parentElement);
      } else if (e.key === 'ArrowDown' && trail.length) {
        block(e);
        show(trail.pop()!);
      } else if (e.key === 'Enter' && current) {
        block(e);
        finish(current);
      }
    };

    function finish(el: Element | null) {
      removeEventListener('mousemove', onMove, true);
      removeEventListener('click', onClick, true);
      removeEventListener('mousedown', block, true);
      removeEventListener('mouseup', block, true);
      removeEventListener('keydown', onKey, true);
      host.remove();
      if (!el) return resolve(null);
      document.querySelectorAll('[data-wp-pick-target]').forEach((x) => x.removeAttribute('data-wp-pick-target'));
      el.setAttribute('data-wp-pick-target', '');
      resolve(selectorFor(el));
    }

    addEventListener('mousemove', onMove, true);
    addEventListener('click', onClick, true);
    addEventListener('mousedown', block, true);
    addEventListener('mouseup', block, true);
    addEventListener('keydown', onKey, true);
  });
