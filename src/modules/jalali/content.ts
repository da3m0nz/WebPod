import { jalaliStore, type JalaliSettings } from '@/shared/settings';
import { findDates, toJalali } from './convert';

/**
 * Jalali dates: Gregorian dates in the page's text are shown in the Persian
 * calendar. Each one is wrapped in <span data-wp-jalali title="original">,
 * and turning the feature off puts the original text back.
 */

const MARK = 'data-wp-jalali';
const SKIP = 'script, style, noscript, textarea, input, select, pre, code, kbd, samp, [contenteditable], [contenteditable] *, svg, math';
/** A cheap test before running every pattern on a text node. */
const HINT = /\d{4}|[۰-۹]{4}|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i;

const host = location.hostname;
let active = false;
let observer: MutationObserver | null = null;
let pending: Node[] = [];
let timer = 0;

function convertNode(node: Text): void {
  const text = node.data;
  if (text.length < 5 || !HINT.test(text)) return;
  const parent = node.parentElement;
  if (!parent || parent.closest(SKIP) || parent.hasAttribute(MARK)) return;
  const dates = findDates(text);
  if (!dates.length) return;
  const frag = document.createDocumentFragment();
  let at = 0;
  for (const d of dates) {
    if (d.start > at) frag.append(text.slice(at, d.start));
    const span = document.createElement('span');
    span.setAttribute(MARK, '');
    // Right to left and isolated: in a left-to-right line the Persian
    // date would otherwise be reordered ("آبان ۱۴۰۵ ۷").
    span.dir = 'rtl';
    span.style.unicodeBidi = 'isolate';
    span.title = text.slice(d.start, d.end);
    span.textContent = toJalali(d.date, !d.yearless);
    frag.append(span);
    at = d.end;
  }
  if (at < text.length) frag.append(text.slice(at));
  node.replaceWith(frag);
}

function scan(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) return convertNode(root as Text);
  if (!(root instanceof Element || root instanceof DocumentFragment || root instanceof Document)) return;
  if (root instanceof Element && root.closest(SKIP)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  for (const n of nodes) convertNode(n);
}

function flush(): void {
  timer = 0;
  const nodes = pending;
  pending = [];
  observer?.disconnect();
  for (const n of nodes) if (n.isConnected) scan(n);
  observer?.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function start(): void {
  if (active || !document.body) return;
  active = true;
  scan(document.body);
  observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') pending.push(r.target);
      else for (const n of r.addedNodes) pending.push(n);
    }
    timer ||= window.setTimeout(flush, 300);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function stop(): void {
  if (!active) return;
  active = false;
  observer?.disconnect();
  observer = null;
  clearTimeout(timer);
  timer = 0;
  pending = [];
  for (const span of document.querySelectorAll<HTMLElement>(`[${MARK}]`)) {
    const parent = span.parentNode;
    span.replaceWith(span.title);
    parent?.normalize();
  }
}

const apply = (s: JalaliSettings) => (s.enabled && !s.excluded.includes(host) ? start() : stop());

void jalaliStore.load().then(apply);
jalaliStore.watch(apply);
