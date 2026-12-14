import { UI_STACK, useUiFont } from '@/shared/ui-font';
import { moneyStore } from '@/shared/settings';
import { describe, findAmount } from './parse';

type Said = NonNullable<ReturnType<typeof describe>>;

/**
 * Rials and tomans: resting the mouse on a price in rials shows it in tomans
 * (and big amounts in words) in a small label above it. Nothing on the page
 * changes; the label lives in its own shadow root and goes when the mouse
 * leaves. Only short pieces of text are read, so hovering costs next to nothing.
 */

const MAX = 80;
const SKIP = 'input, textarea, select, [contenteditable], [contenteditable] *, script, style, webpod-ui';
let on = false;
let host: HTMLElement | null = null;
let label: HTMLElement;
let anchor: Element | null = null;
let frame = 0;

function ensureHost(): void {
  if (host) return;
  useUiFont();
  host = document.createElement('webpod-ui');
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647; pointer-events: none; top: 0; left: 0;';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    .tip { position: fixed; direction: rtl; padding: 4px 10px; border-radius: 8px; background: #141a23; color: #fff;
      font: 500 13px/1.7 ${UI_STACK}; white-space: nowrap;
      box-shadow: 0 8px 20px -8px rgb(0 0 0 / .45); opacity: 0; transform: translateY(3px); transition: opacity .12s, transform .12s; }
    .tip.on { opacity: 1; transform: none; }
    .tip b { display: block; font-weight: 600; }
    .tip small { display: block; color: #a9cdff; font-size: 12px; font-weight: 400; }
    @media (prefers-reduced-motion: reduce) { .tip { transition: none; } }
  </style><div class="tip" role="tooltip"></div>`;
  label = root.querySelector('.tip')!;
  document.documentElement.append(host);
}

function hide(): void {
  anchor = null;
  label?.classList.remove('on');
}

function show(el: Element, said: Said): void {
  ensureHost();
  anchor = el;
  label.replaceChildren();
  const main = document.createElement('b');
  main.textContent = said.main;
  label.append(main);
  if (said.words) {
    const sub = document.createElement('small');
    sub.textContent = said.words;
    label.append(sub);
  }
  // Over the text itself, not the middle of a wide block.
  const range = document.createRange();
  range.selectNodeContents(el);
  const r = range.getBoundingClientRect();
  const w = label.offsetWidth;
  const h = label.offsetHeight;
  const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
  const top = r.top - h - 6 < 4 ? r.bottom + 6 : r.top - h - 6;
  label.style.left = `${left}px`;
  label.style.top = `${top}px`;
  label.classList.add('on');
}

/** The element itself, or its parent when the unit sits in a sibling (<b>12,000</b> <span>ریال</span>). */
function priceAt(el: Element): [Element, Said] | null {
  for (let e: Element | null = el, i = 0; e && i < 2; e = e.parentElement, i++) {
    const text = e.textContent ?? '';
    if (text.length > MAX) return null;
    const a = findAmount(text);
    const d = a && describe(a);
    if (d) return [e, d];
  }
  return null;
}

function onOver(e: MouseEvent): void {
  if (!on) return;
  const el = e.target as Element | null;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (!el || !(el instanceof Element) || el.closest(SKIP)) return hide();
    if (anchor && anchor.contains(el)) return;
    const hit = priceAt(el);
    if (hit) show(hit[0], hit[1]);
    else hide();
  });
}

function setOn(value: boolean): void {
  on = value;
  if (!on) {
    hide();
    host?.remove();
    host = null;
  }
}

void moneyStore.load().then((s) => setOn(s.enabled));
moneyStore.watch((s) => setOn(s.enabled));
document.addEventListener('mouseover', onOver, { capture: true, passive: true });
addEventListener('scroll', hide, { capture: true, passive: true });
addEventListener('blur', hide);
