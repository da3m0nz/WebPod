import { podMark } from '@/shared/pod-mark';
import { insertText } from '@/shared/field';
import { call } from '@/shared/rpc';
import type { RewriteTone } from '@/shared/messages';
import { writeStore, type WriteSettings } from '@/shared/settings';
import { UI_STACK, useUiFont } from '@/shared/ui-font';
import { findIssues, settle, textStats, wordAround, type Issue } from './check';
import { mapText, offsetAt, rangeOf, type TextMap } from './text-map';

/**
 * Writing assistant in text boxes, in the manner of Grammarly. While a box
 * has focus, a small badge sits in its corner with the number of issues;
 * issues get a wavy line (the CSS Custom Highlight API in rich editors, a
 * see-through copy of the text over plain boxes). Putting the caret on an
 * issue opens a card with the fix; the badge opens a panel with all issues,
 * word and character counts, and rewriting by the user's AI key. Persian
 * rules run here; LanguageTool runs only when the user turned it on. Fixes go
 * through execCommand('insertText'), so site editors and undo keep working.
 * Nothing is written into the page's own DOM except the highlight style.
 */

type Plain = HTMLTextAreaElement | HTMLInputElement;
type Box = Plain | HTMLElement;

const MAX_TEXT = 50_000;
const LOCAL_DELAY = 250;
const ONLINE_DELAY = 1500;
/** LanguageTool's public service takes about 20 requests a minute. */
const ONLINE_GAP = 3500;
/** Sites whose editors draw text on a canvas: nothing to read. */
const SKIP_HOSTS = /(^|\.)docs\.google\.com$/;

let settings: WriteSettings = writeStore.defaults as WriteSettings;
let box: Box | null = null;
let text = '';
let map: TextMap | null = null;
let issues: Issue[] = [];
let local: Issue[] = [];
let online: Issue[] = [];
let onlineFor = '';
let onlineError = '';
let lastOnline = 0;
const ignored = new Set<string>();
let localTimer = 0;
let onlineTimer = 0;
let frame = 0;
let lastGeometry = '';

const isPlain = (b: Box): b is Plain => b instanceof HTMLTextAreaElement || b instanceof HTMLInputElement;
const ignoreKey = (i: Issue, t: string) => `${i.rule}|${t.slice(i.start, i.end)}`;

// ── which boxes ──────────────────────────────────────────────────────────

/** Sign-in and form fields (user name, email, codes, numbers): nothing to write there. */
const FORM_FIELD = /user|login|e-?mail|account|otp|code|captcha|phone|mobile|tel|search|query|zip|postal|card|national|id$/i;
function isFormField(el: HTMLInputElement): boolean {
  const ac = el.autocomplete.toLowerCase();
  if (ac && ac !== 'on' && ac !== 'off') return true; // any named autofill field
  return [el.name, el.id, el.placeholder, el.getAttribute('aria-label') ?? ''].some((v) => v && FORM_FIELD.test(v));
}

function candidate(target: EventTarget | null): Box | null {
  let el = target as Element | null;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  if (!(el instanceof HTMLElement) || el.closest('webpod-ui, webpod-write')) return null;
  let found: Box | null = null;
  if (el instanceof HTMLTextAreaElement) found = el;
  else if (el instanceof HTMLInputElement) found = el.type === 'text' && !el.list && !isFormField(el) ? el : null;
  else if (el.isContentEditable) {
    let root: HTMLElement = el;
    while (root.parentElement?.isContentEditable) root = root.parentElement;
    found = root;
  }
  if (!found || (found as HTMLInputElement).readOnly || (found as HTMLInputElement).disabled) return null;
  // Code editors and boxes that ask not to be checked.
  if (found.getAttribute('spellcheck') === 'false' || found.closest('[data-gramm="false"], [data-enable-grammarly="false"], .CodeMirror, .monaco-editor, .cm-editor')) return null;
  const r = found.getBoundingClientRect();
  if (r.width < 140 || r.height < 18) return null;
  return found;
}

// ── reading and writing the box ──────────────────────────────────────────

function read(): string {
  if (!box) return '';
  if (isPlain(box)) {
    map = null;
    return box.value;
  }
  map = mapText(box);
  return map.text;
}

/** Select characters [start, end) of the box. */
function select(start: number, end: number): boolean {
  if (!box) return false;
  box.focus();
  if (isPlain(box)) {
    box.setSelectionRange(start, end);
    return true;
  }
  map = mapText(box);
  const range = rangeOf(map, start, end);
  const sel = getSelection();
  if (!range || !sel) return false;
  sel.removeAllRanges();
  sel.addRange(range);
  return true;
}

function replace(start: number, end: number, value: string): void {
  if (select(start, end)) insertText(value);
}

/** The caret's position, or null with a selection or no focus. */
function caret(): number | null {
  if (!box) return null;
  if (isPlain(box)) return box.selectionStart === box.selectionEnd ? box.selectionStart : null;
  const sel = getSelection();
  if (!sel?.rangeCount || !sel.isCollapsed || !box.contains(sel.anchorNode)) return null;
  return offsetAt(map ?? mapText(box), sel.anchorNode!, sel.anchorOffset);
}

/** The selected part, or the whole text. */
function target(): [number, number] {
  if (box && isPlain(box) && box.selectionStart !== box.selectionEnd) return [box.selectionStart ?? 0, box.selectionEnd ?? 0];
  const sel = getSelection();
  if (box && !isPlain(box) && sel?.rangeCount && !sel.isCollapsed && box.contains(sel.anchorNode)) {
    const m = map ?? mapText(box);
    const r = sel.getRangeAt(0);
    return [offsetAt(m, r.startContainer, r.startOffset), offsetAt(m, r.endContainer, r.endOffset)];
  }
  return [0, text.length];
}

// ── checking ─────────────────────────────────────────────────────────────

function check(): void {
  if (!box) return;
  text = read();
  if (text.length > MAX_TEXT) {
    issues = local = [];
    render();
    return;
  }
  local = findIssues(text, settings.dictionary);
  merge();
  if (settings.languageTool && text !== onlineFor) {
    clearTimeout(onlineTimer);
    const wait = Math.max(ONLINE_DELAY, lastOnline + ONLINE_GAP - Date.now());
    onlineTimer = window.setTimeout(checkOnline, wait);
  }
}

async function checkOnline(): Promise<void> {
  const asked = text;
  if (!asked.trim() || /^[\s￼]*$/.test(asked)) return;
  lastOnline = Date.now();
  try {
    const res = await call('write:check', { text: asked });
    onlineError = '';
    if (asked !== text) return;
    online = res.issues;
    onlineFor = asked;
  } catch (err) {
    onlineError = err instanceof Error ? err.message : String(err);
  }
  merge();
}

function merge(): void {
  // Online issues for an older text are dropped; local rules win where both speak.
  const extra = onlineFor === text ? online.filter((o) => !local.some((l) => o.start < l.end && o.end > l.start)) : [];
  issues = settle(text, [...local, ...extra], settings.dictionary).filter((i) => !ignored.has(ignoreKey(i, text)));
  render();
}

const schedule = () => {
  clearTimeout(localTimer);
  localTimer = window.setTimeout(check, LOCAL_DELAY);
};

// ── UI ───────────────────────────────────────────────────────────────────

const STYLE = `
:host { all: initial; }
* { box-sizing: border-box; }
.root {
  --bg: #ffffff; --bg-2: #f6f7f9; --text: #1b1d1f; --text-2: #5f6368; --border: #e2e5e9; --hover: #eef0f3;
  --accent: #70acff; --accent-strong: #2563c9; --accent-soft: #e8f1ff; --on-accent: #0a2540; --error: #c2412b; --error-soft: #fdece8;
  font: 400 13px/1.7 ${UI_STACK}; color: var(--text); direction: rtl;
}
@media (prefers-color-scheme: dark) {
  .root {
    --bg: #1b1d20; --bg-2: #222529; --text: #eef0f2; --text-2: #a6abb2; --border: #30343a; --hover: #2a2e33;
    --accent-strong: #a9cdff; --accent-soft: rgb(112 172 255 / .14); --error: #ff8f78; --error-soft: rgb(226 102 76 / .16);
  }
}
.badge {
  position: fixed; height: 24px; min-width: 24px; padding: 0 6px; border: 1px solid var(--border); border-radius: 12px; cursor: pointer;
  display: flex; align-items: center; gap: 4px; background: var(--bg); color: var(--text-2); font: 600 12px/1 ${UI_STACK};
  box-shadow: 0 2px 8px rgb(0 0 0 / .12); transition: transform .12s;
}
.badge:hover { transform: scale(1.06); }
.badge svg { width: 14px; height: 14px; color: var(--accent-strong); }
.badge.has { background: var(--error); border-color: var(--error); color: #fff; }
.badge.has svg { display: none; }
.mirror { position: fixed; overflow: hidden; pointer-events: none; color: transparent !important; background: transparent !important; border-color: transparent !important; }
.mirror mark { color: transparent; background: none; text-decoration: underline wavy var(--line); text-decoration-thickness: 1.5px; text-underline-offset: 3px; text-decoration-skip-ink: none; }
.card {
  position: fixed; width: min(340px, calc(100vw - 16px)); background: var(--bg); border: 1px solid var(--border); border-radius: 14px;
  box-shadow: 0 12px 36px rgb(0 0 0 / .16), 0 2px 6px rgb(0 0 0 / .06); overflow: hidden;
}
.head { display: flex; align-items: center; gap: 8px; padding: 10px 14px 0; font-weight: 600; font-size: 13px; }
.head .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); flex: none; }
.head .dot.err { background: var(--error); }
.head span { flex: 1; }
.x { border: 0; background: none; color: var(--text-2); cursor: pointer; font: inherit; font-size: 16px; line-height: 1; padding: 2px 4px; border-radius: 6px; }
.x:hover { background: var(--hover); }
.note { padding: 2px 14px 0; color: var(--text-2); font-size: 12px; unicode-bidi: plaintext; text-align: start; }
.fixes { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 14px; }
.old { color: var(--text-2); text-decoration: line-through; unicode-bidi: plaintext; white-space: pre; }
button.fix {
  height: 28px; padding: 0 10px; border: 0; border-radius: 8px; background: var(--accent); color: var(--on-accent);
  font: 500 13px/1 ${UI_STACK}; cursor: pointer; unicode-bidi: plaintext; white-space: pre;
}
button.fix:hover { filter: brightness(1.05); }
.actions { display: flex; flex-wrap: wrap; gap: 4px; padding: 0 10px 10px; }
button.ghost {
  height: 28px; padding: 0 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--text-2);
  font: 400 12px/1 ${UI_STACK}; cursor: pointer;
}
button.ghost:hover { background: var(--hover); color: var(--text); }
button.ghost.on { background: var(--accent-soft); color: var(--accent-strong); border-color: transparent; }
button[disabled] { opacity: .5; cursor: default; }
.stats { display: flex; gap: 12px; padding: 6px 14px 10px; color: var(--text-2); font-size: 12px; border-bottom: 1px solid var(--border); }
.stats b { color: var(--text); font-weight: 600; }
.list { max-height: 220px; overflow: auto; padding: 4px 6px; }
.row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; }
.row:hover { background: var(--hover); }
.row .what { flex: 1; min-width: 0; }
.row .what small { display: block; color: var(--text-2); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; unicode-bidi: plaintext; }
.empty { padding: 12px 14px; color: var(--text-2); }
.section { padding: 10px 14px 4px; border-top: 1px solid var(--border); font-weight: 600; font-size: 12px; color: var(--text-2); }
.tones { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px 10px 10px; }
.result { margin: 0 10px 10px; padding: 10px 12px; border-radius: 10px; background: var(--bg-2); white-space: pre-wrap; unicode-bidi: plaintext; text-align: start; max-height: 180px; overflow: auto; font-size: 14px; line-height: 1.8; }
.error { margin: 0 10px 10px; padding: 8px 12px; border-radius: 10px; background: var(--error-soft); color: var(--error); font-size: 12px; }
.foot { display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; border-top: 1px solid var(--border); color: var(--text-2); font-size: 12px; }
.link { border: 0; background: none; padding: 0; color: var(--accent-strong); font: inherit; cursor: pointer; }
.spin { display: inline-block; width: 12px; height: 12px; border: 2px solid var(--accent-soft); border-top-color: var(--accent); border-radius: 50%; animation: s .8s linear infinite; vertical-align: -2px; margin-inline-end: 6px; }
@keyframes s { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } .badge { transition: none; } }
`;

const POD_SVG = podMark('var(--bg)');

let host: HTMLElement | null = null;
let root: HTMLElement;
let badge: HTMLButtonElement;
let mirror: HTMLElement | null = null;
let card: HTMLElement | null = null;
let cardIssue: Issue | null = null;
let panelOpen = false;
let pageStyle: HTMLStyleElement | null = null;

const fa = (n: number) => n.toLocaleString('fa-IR');

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}, ...kids: (Node | string)[]) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function button(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', { className: cls, type: 'button', textContent: label });
  // Keep the focus in the text box.
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

function ensureHost(): void {
  if (host?.isConnected) return;
  useUiFont();
  host = document.createElement('webpod-write');
  host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483646;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.append(el('style', { textContent: STYLE }));
  root = el('div', { className: 'root' });
  // Clicks in the cards keep the focus (and the caret) in the text box.
  root.addEventListener('mousedown', (e) => e.preventDefault());
  shadow.append(root);
  badge = button('', 'badge', togglePanel);
  badge.innerHTML = POD_SVG + '<span></span>';
  root.append(badge);
  document.documentElement.append(host);
}

/** Highlight styles for rich editors; the only thing WebPod adds to the page itself. */
function ensurePageStyle(): void {
  if (pageStyle?.isConnected) return;
  pageStyle = document.createElement('style');
  pageStyle.dataset.wpWrite = '';
  pageStyle.textContent = `
    ::highlight(wp-write-err) { text-decoration: underline wavy #e2664c; text-decoration-thickness: 1.5px; text-underline-offset: 3px; text-decoration-skip-ink: none; }
    ::highlight(wp-write-tip) { text-decoration: underline wavy #70acff; text-decoration-thickness: 1.5px; text-underline-offset: 3px; text-decoration-skip-ink: none; }`;
  (document.head ?? document.documentElement).append(pageStyle);
}

const isError = (i: Issue) => i.kind === 'spelling' || i.kind === 'grammar';

function render(): void {
  if (!box) return;
  ensureHost();
  const count = issues.length;
  badge.classList.toggle('has', count > 0);
  badge.querySelector('span')!.textContent = count ? fa(count) : '';
  const words = textStats(text).words;
  badge.title = count ? `${fa(count)} مورد برای بهتر شدن · ${fa(words)} واژه` : `دستیار نگارش وب‌پاد · ${fa(words)} واژه`;
  badge.setAttribute('aria-label', badge.title);
  drawLines();
  place(true);
  if (panelOpen) showPanel();
  else if (card && cardIssue) {
    // Keep the card only while its issue is still there.
    const same = issues.find((i) => i.rule === cardIssue!.rule && i.start === cardIssue!.start);
    if (same) showCard(same);
    else hideCard();
  }
}

function drawLines(): void {
  const hl = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
  if (!box || !settings.underline) {
    hl?.delete('wp-write-err');
    hl?.delete('wp-write-tip');
    mirror?.remove();
    mirror = null;
    return;
  }
  if (isPlain(box)) {
    if (!mirror) {
      mirror = el('div', { className: 'mirror' });
      root.prepend(mirror);
    }
    const parts: Node[] = [];
    let at = 0;
    for (const i of issues) {
      parts.push(document.createTextNode(text.slice(at, i.start)));
      const mark = el('mark', { textContent: text.slice(i.start, i.end) || ' ' });
      mark.style.setProperty('--line', isError(i) ? '#e2664c' : '#70acff');
      parts.push(mark);
      at = i.end;
    }
    parts.push(document.createTextNode(text.slice(at) + '\n'));
    mirror.replaceChildren(...parts);
    lastGeometry = '';
    return;
  }
  mirror?.remove();
  mirror = null;
  if (!hl || !map) return;
  ensurePageStyle();
  const err: Range[] = [];
  const tip: Range[] = [];
  for (const i of issues) {
    const r = rangeOf(map, i.start, Math.max(i.end, i.start + 1));
    if (r) (isError(i) ? err : tip).push(r);
  }
  const H = (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight;
  hl.set('wp-write-err', new H(...err));
  hl.set('wp-write-tip', new H(...tip));
}

const MIRROR_PROPS = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontStretch', 'fontFeatureSettings', 'letterSpacing', 'wordSpacing',
  'lineHeight', 'textAlign', 'textIndent', 'textTransform', 'direction', 'unicodeBidi', 'tabSize', 'whiteSpace', 'overflowWrap', 'wordBreak',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle', 'boxSizing',
] as const;

/** Keep the badge, the see-through copy and an open card on the box as the page scrolls or the box grows. */
function place(force = false): void {
  if (!box || !host) return;
  const r = box.getBoundingClientRect();
  const geometry = `${r.left},${r.top},${r.width},${r.height},${isPlain(box) ? `${box.scrollTop},${box.scrollLeft}` : ''}`;
  if (!force && geometry === lastGeometry) return;
  lastGeometry = geometry;
  const rtl = getComputedStyle(box).direction === 'rtl';
  const [bx, by] = badgeSpot(box, r, rtl);
  badge.style.left = `${Math.round(bx)}px`;
  badge.style.top = `${Math.round(by)}px`;
  badge.style.display = r.bottom < 0 || r.top > innerHeight ? 'none' : '';
  if (mirror && isPlain(box)) {
    const cs = getComputedStyle(box);
    for (const p of MIRROR_PROPS) (mirror.style as unknown as Record<string, string>)[p] = cs[p];
    Object.assign(mirror.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, boxSizing: 'border-box' });
    // Room for the box's scroll bar, so lines wrap at the same place.
    const bar = box.offsetWidth - box.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
    if (bar > 0) {
      const side = cs.direction === 'rtl' ? 'paddingLeft' : 'paddingRight';
      mirror.style[side] = `${parseFloat(cs[side]) + bar}px`;
    }
    if (box instanceof HTMLInputElement) {
      const inner = r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth);
      mirror.style.whiteSpace = 'pre';
      mirror.style.lineHeight = `${inner}px`;
    } else if (cs.whiteSpace === 'normal') mirror.style.whiteSpace = 'pre-wrap';
    mirror.scrollTop = box.scrollTop;
    mirror.scrollLeft = box.scrollLeft;
  }
  if (card && cardIssue && !panelOpen) moveCard(card, issueRect(cardIssue));
  else if (card && panelOpen) placePanel(card);
}

const CONTROLS = 'button, a[href], input, select, textarea, label, iframe, [role="button"], [role="link"], [role="menuitem"], [role="checkbox"], [role="switch"], [tabindex]:not([tabindex="-1"])';

/**
 * Whether something else is drawn at this point: a site's button over the box
 * (send, microphone), another extension's icon in a field (password managers),
 * or a control next to the box.
 */
function taken(b: Box, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true;
  for (const el of document.elementsFromPoint(x, y)) {
    if (el === host) continue;
    if (el === b || b.contains(el) || el.contains(b)) return false; // the box itself, or what it sits on
    const control = el.closest(CONTROLS);
    if (control && !control.contains(b)) return true;
    // Something over the box but not part of it, such as a positioned icon.
    const s = getComputedStyle(el);
    return s.position === 'absolute' || s.position === 'fixed' || s.position === 'sticky';
  }
  return false;
}

/** The first corner of the box, inside or just outside it, where the badge covers nothing. */
function badgeSpot(b: Box, r: DOMRect, rtl: boolean): [number, number] {
  const w = badge.offsetWidth || 24;
  const h = 24;
  const gap = 6;
  const startX = rtl ? r.left + gap : r.right - gap - w; // the end corner, where text rarely reaches
  const otherX = rtl ? r.right - gap - w : r.left + gap;
  const outX = rtl ? r.left - gap - w : r.right + gap;
  const bottom = Math.max(r.top + 2, r.bottom - gap - h);
  const top = r.top + Math.min(gap, Math.max(2, (r.height - h) / 2));
  const spots: [number, number][] = [
    [startX, bottom],
    [startX, top],
    [outX, bottom],
    [outX, top],
    [startX, r.bottom + 4],
    [startX, r.top - h - 4],
    [otherX, r.bottom + 4],
  ];
  if (r.height >= h * 3) spots.push([otherX, bottom]);
  for (const [x, y] of spots) {
    const free = [[x + 2, y + 2], [x + w - 2, y + 2], [x + 2, y + h - 2], [x + w - 2, y + h - 2], [x + w / 2, y + h / 2]]
      .every(([px, py]) => !taken(b, px!, py!));
    if (free) return [x, y];
  }
  return spots[0]!;
}

function loop(): void {
  place();
  frame = requestAnimationFrame(loop);
}

/** Where an issue is on screen. */
function issueRect(i: Issue): DOMRect | null {
  if (!box) return null;
  if (isPlain(box)) {
    const marks = mirror?.querySelectorAll('mark');
    const n = issues.indexOf(i);
    const m = n >= 0 ? marks?.[n] : null;
    return m ? m.getBoundingClientRect() : box.getBoundingClientRect();
  }
  const r = map && rangeOf(map, i.start, Math.max(i.end, i.start + 1));
  return r?.getBoundingClientRect() ?? null;
}

function moveCard(c: HTMLElement, anchor: DOMRect | null): void {
  const a = anchor ?? box!.getBoundingClientRect();
  const w = c.offsetWidth;
  const h = c.offsetHeight;
  let top = a.bottom + 6;
  if (top + h > innerHeight - 8) top = Math.max(8, a.top - h - 6);
  const left = Math.min(Math.max(8, a.right - w), innerWidth - w - 8);
  c.style.left = `${Math.round(left)}px`;
  c.style.top = `${Math.round(top)}px`;
}

/** The panel goes below the box, or above it, so the text stays in view; with no room, next to the badge. */
function placePanel(c: HTMLElement): void {
  const r = box!.getBoundingClientRect();
  const b = badge.getBoundingClientRect();
  const h = c.offsetHeight;
  const w = c.offsetWidth;
  const rtl = getComputedStyle(box!).direction === 'rtl';
  let top: number;
  let left = rtl ? r.left : r.right - w;
  const sideTop = Math.max(8, Math.min(r.top, innerHeight - h - 8));
  if (r.bottom + 6 + h <= innerHeight - 8) top = r.bottom + 6;
  else if (r.top - 6 - h >= 8) top = r.top - 6 - h;
  else if (r.left - 6 - w >= 8) [top, left] = [sideTop, r.left - 6 - w];
  else if (r.right + 6 + w <= innerWidth - 8) [top, left] = [sideTop, r.right + 6];
  else top = Math.max(8, Math.min(b.top - h - 6, innerHeight - h - 8));
  left = Math.min(Math.max(8, left), innerWidth - w - 8);
  c.style.left = `${Math.round(left)}px`;
  c.style.top = `${Math.round(top)}px`;
}

function hideCard(): void {
  card?.remove();
  card = null;
  cardIssue = null;
  panelOpen = false;
}

/** The small card for the issue under the caret. */
function showCard(i: Issue): void {
  ensureHost();
  card?.remove();
  cardIssue = i;
  panelOpen = false;
  const c = el('div', { className: 'card' });
  c.setAttribute('role', 'dialog');
  const dot = el('i', { className: isError(i) ? 'dot err' : 'dot' });
  c.append(el('div', { className: 'head' }, dot, el('span', { textContent: i.title }), button('×', 'x', hideCard)));
  if (i.note) c.append(el('div', { className: 'note', textContent: i.note }));
  const fixes = el('div', { className: 'fixes' });
  const [old] = preview(i, '');
  if (old.trim()) fixes.append(el('span', { className: 'old', textContent: old }));
  for (const f of i.fixes) {
    const b = button(preview(i, f)[1] || 'حذف', 'fix', () => fix(i, f));
    b.setAttribute('aria-label', `اصلاح به ${preview(i, f)[1] || 'حذف'}`);
    fixes.append(b);
  }
  c.append(fixes);
  const actions = el('div', { className: 'actions' });
  actions.append(button('نادیده گرفتن', 'ghost', () => ignore(i)));
  if (i.kind === 'spelling' && i.rule.startsWith('lt:')) actions.append(button('افزودن به واژه‌نامه', 'ghost', () => learn(i)));
  c.append(actions);
  root.append(c);
  card = c;
  moveCard(c, issueRect(i));
}

const IN_WORD = /[\p{L}\p{M}\p{N}\u200c]/u;

/** The words around an issue, before and after a fix: «نمی دانم» → «نمی‌دانم». A space or half-space alone is invisible. */
function preview(i: Issue, fix: string): [string, string] {
  let a = i.start;
  let b = i.end;
  while (a > 0 && a > i.start - 30 && IN_WORD.test(text[a - 1]!)) a--;
  while (b < text.length && b < i.end + 30 && IN_WORD.test(text[b]!)) b++;
  return [text.slice(a, b).trim(), (text.slice(a, i.start) + fix + text.slice(i.end, b)).trim()];
}

function fix(i: Issue, value: string): void {
  hideCard();
  replace(i.start, i.end, value);
  check();
}

function ignore(i: Issue): void {
  ignored.add(ignoreKey(i, text));
  hideCard();
  merge();
}

function learn(i: Issue): void {
  const word = wordAround(text, i.start, i.end);
  hideCard();
  if (word) void writeStore.save({ ...settings, dictionary: [...settings.dictionary, word] });
}

// ── the panel ────────────────────────────────────────────────────────────

let rewriting: RewriteTone | null = null;
let rewriteResult: { text: string; range: [number, number]; source: string } | null = null;
let rewriteError = '';

const TONES: [RewriteTone, string][] = [
  ['fix', 'اصلاح غلط‌ها'],
  ['clear', 'روان‌تر'],
  ['formal', 'رسمی'],
  ['friendly', 'دوستانه'],
  ['shorter', 'کوتاه‌تر'],
];

function togglePanel(): void {
  if (panelOpen) hideCard();
  else {
    panelOpen = true;
    showPanel();
  }
}

function showPanel(): void {
  ensureHost();
  card?.remove();
  cardIssue = null;
  panelOpen = true;
  const c = el('div', { className: 'card' });
  c.setAttribute('role', 'dialog');
  c.setAttribute('aria-label', 'دستیار نگارش');
  c.append(el('div', { className: 'head' }, el('span', { textContent: 'دستیار نگارش' }), button('×', 'x', hideCard)));
  const s = textStats(text);
  const stat = (n: number, label: string) => el('span', {}, el('b', { textContent: fa(n) }), ` ${label}`);
  const stats = el('div', { className: 'stats' }, stat(s.words, 'واژه'), stat(s.characters, 'نویسه'), stat(s.sentences, 'جمله'));
  if (s.readingMinutes) stats.append(stat(s.readingMinutes, 'دقیقه خواندن'));
  c.append(stats);

  const list = el('div', { className: 'list' });
  if (!issues.length) list.append(el('div', { className: 'empty', textContent: text.trim() ? 'ایرادی پیدا نشد.' : 'چیزی بنویسید تا بررسی شود.' }));
  for (const i of issues.slice(0, 60)) {
    const [old, fixed] = preview(i, i.fixes[0] ?? '');
    const what = el('div', { className: 'what' }, el('span', { textContent: i.title }));
    what.append(el('small', { textContent: i.fixes.length ? `${old} ← ${fixed || 'حذف'}` : old }));
    const row = el('div', { className: 'row' }, el('i', { className: isError(i) ? 'dot err' : 'dot' }), what);
    row.querySelector('i')!.style.cssText = `width:8px;height:8px;border-radius:50%;flex:none;background:var(${isError(i) ? '--error' : '--accent'})`;
    if (i.fixes.length) row.append(button('اصلاح', 'ghost', () => fixFromPanel(i)));
    row.append(button('نادیده', 'ghost', () => ignore(i)));
    list.append(row);
  }
  c.append(list);
  const fixable = issues.filter((i) => i.fixes.length);
  if (fixable.length > 1) {
    const all = el('div', { className: 'actions' });
    all.append(button(`اصلاح همه (${fa(fixable.length)})`, 'ghost on', fixAll));
    c.append(all);
  }
  if (onlineError) c.append(el('div', { className: 'error', textContent: onlineError }));

  c.append(el('div', { className: 'section', textContent: 'بازنویسی با هوش مصنوعی' }));
  const tones = el('div', { className: 'tones' });
  for (const [tone, label] of TONES) {
    const b = button(label, rewriting === tone ? 'ghost on' : 'ghost', () => void runRewrite(tone));
    b.disabled = !!rewriting || !text.trim();
    if (rewriting === tone) b.prepend(el('i', { className: 'spin' }));
    tones.append(b);
  }
  c.append(tones);
  if (rewriteError) {
    const err = el('div', { className: 'error', textContent: rewriteError + ' ' });
    if (/کلید|تنظیمات/.test(rewriteError)) err.append(button('باز کردن تنظیمات', 'link', () => void call('options:open', { section: 'translate' })));
    c.append(err);
  }
  if (rewriteResult) {
    c.append(el('div', { className: 'result', textContent: rewriteResult.text }));
    const act = el('div', { className: 'actions' });
    act.append(
      button('جایگزین کردن', 'fix', applyRewrite),
      button('کپی', 'ghost', () => void navigator.clipboard.writeText(rewriteResult?.text ?? '')),
      button('بستن', 'ghost', () => {
        rewriteResult = null;
        showPanel();
      }),
    );
    c.append(act);
  }
  c.append(
    el('div', { className: 'foot' },
      el('span', { textContent: settings.languageTool ? 'فارسی در مرورگر؛ زبان‌های دیگر با LanguageTool' : 'بررسی در همین مرورگر' }),
      button('خاموش در این سایت', 'link', turnOffHere),
    ),
  );
  root.append(c);
  card = c;
  placePanel(c);
}

function fixFromPanel(i: Issue): void {
  replace(i.start, i.end, i.fixes[0]!);
  check();
  panelOpen = true;
  showPanel();
}

function fixAll(): void {
  // From the end, so earlier positions stay valid; the text is re-read before each edit.
  for (const i of [...issues].filter((x) => x.fixes.length).sort((a, b) => b.start - a.start)) {
    if (read().slice(i.start, i.end) === text.slice(i.start, i.end)) replace(i.start, i.end, i.fixes[0]!);
  }
  check();
  showPanel();
}

async function runRewrite(tone: RewriteTone): Promise<void> {
  const range = target();
  const source = text.slice(...range);
  rewriting = tone;
  rewriteError = '';
  rewriteResult = null;
  showPanel();
  try {
    const res = await call('write:rewrite', { text: source, tone });
    rewriteResult = { text: res.text, range, source };
  } catch (err) {
    rewriteError = err instanceof Error ? err.message : String(err);
  }
  rewriting = null;
  if (panelOpen) showPanel();
}

function applyRewrite(): void {
  const r = rewriteResult;
  if (!r) return;
  // Only if that part of the text is still what was sent.
  const now = read();
  const [start, end] = now.slice(...r.range) === r.source ? r.range : [0, now.length];
  rewriteResult = null;
  replace(start, end, r.text);
  check();
  showPanel();
}

function turnOffHere(): void {
  const hostName = location.hostname;
  detach();
  if (hostName) void writeStore.save({ ...settings, excluded: [...settings.excluded, hostName] });
}

// ── focus and typing ─────────────────────────────────────────────────────

function attach(b: Box): void {
  if (box === b) return;
  detach();
  box = b;
  issues = local = online = [];
  onlineFor = onlineError = rewriteError = '';
  rewriteResult = null;
  box.addEventListener('input', schedule);
  check();
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(loop);
}

function detach(): void {
  if (!box) return;
  box.removeEventListener('input', schedule);
  box = null;
  map = null;
  issues = [];
  clearTimeout(localTimer);
  clearTimeout(onlineTimer);
  cancelAnimationFrame(frame);
  hideCard();
  mirror?.remove();
  mirror = null;
  const hl = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
  hl?.delete('wp-write-err');
  hl?.delete('wp-write-tip');
  host?.remove();
  host = null;
}

const active = () => settings.enabled && !SKIP_HOSTS.test(location.hostname) && !settings.excluded.includes(location.hostname);

function onFocus(e: FocusEvent): void {
  if (!active()) return;
  const b = candidate(e.composedPath()[0] ?? e.target);
  if (b) attach(b);
}

function onBlur(): void {
  // The UI keeps focus in the box (mousedown is cancelled), so a real blur means the user left.
  setTimeout(() => {
    if (!box) return;
    let el: Element | null = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (!el || (el !== box && !box.contains(el))) detach();
  }, 150);
}

/** After a click or arrow key: a card for the issue under the caret. */
function onCaret(e: Event): void {
  if (!box || panelOpen || !settings.underline || (host && e.composedPath().includes(host))) return;
  if (e instanceof KeyboardEvent && !/^(Arrow|Home|End)/.test(e.key)) {
    if (card) hideCard();
    return;
  }
  setTimeout(() => {
    const at = caret();
    const hit = at === null ? undefined : issues.find((i) => at > i.start && at < i.end) ?? issues.find((i) => at === i.end && i.end > i.start);
    if (hit) showCard(hit);
    else if (card) hideCard();
  }, 0);
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && card) {
    hideCard();
    e.stopPropagation();
  }
}

void writeStore.load().then((s) => {
  settings = s;
  if (!active()) return;
  const b = candidate(document.activeElement);
  if (b) attach(b);
});
writeStore.watch((s) => {
  settings = s;
  if (!active()) detach();
  else if (box) check();
});

document.addEventListener('focusin', onFocus, true);
document.addEventListener('focusout', onBlur, true);
document.addEventListener('mouseup', onCaret, true);
document.addEventListener('keyup', onCaret, true);
document.addEventListener('keydown', onKey, true);
addEventListener('resize', () => place(true));
