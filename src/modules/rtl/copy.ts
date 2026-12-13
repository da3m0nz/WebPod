import { firstStrong, isRTLBlock, LATIN_RE, RTL_RE } from '@/shared/text';
import { ALIGN, BOX, COPY_FLAG, EDITABLE, MARK } from './attrs';

/**
 * Clean copy: when a selection contains Persian, replace the clipboard's HTML
 * with a minimal, direction-explicit document. Word, Google Docs and mail
 * clients ignore the page's CSS, so direction has to travel as `dir` plus
 * inline style on every block; site classes, buttons and icons are dropped.
 */

const DROP = 'button, svg, script, style, template, noscript, input, select, textarea, [role="button"], [aria-hidden="true"]';
const BLOCK_TAGS = new Set([
  'P', 'DIV', 'LI', 'UL', 'OL', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'DL', 'DT', 'DD', 'FIGCAPTION', 'SUMMARY', 'DETAILS', 'SECTION', 'ARTICLE',
]);
/** Rows and row groups inherit the table's direction; their own dir would reorder columns. */
const INHERIT_TAGS = new Set(['THEAD', 'TBODY', 'TFOOT', 'TR']);
const KEEP_ATTRS = new Set(['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'start', 'type', 'lang']);
const MONO = 'Consolas, "Courier New", monospace';

type Dir = 'rtl' | 'ltr';

/** Direction for a cloned block: WebPod's mark if present, else judged from its own text. */
function dirOf(el: Element): Dir | null {
  const text = el.textContent ?? '';
  if (!RTL_RE.test(text) && !LATIN_RE.test(text)) return null; // numbers, symbols: inherit
  const mark = el.getAttribute(MARK);
  if (mark === 'rtl' || el.getAttribute(BOX) === 'rtl') return 'rtl';
  if (mark === 'ltr' || mark === 'ltr-mixed') return 'ltr';
  const own = el.getAttribute('dir');
  if (own === 'rtl' || own === 'ltr') return own;
  if (isRTLBlock(text)) return 'rtl';
  return LATIN_RE.test(text) ? 'ltr' : null;
}

function setDir(el: HTMLElement, dir: Dir, align = true): void {
  el.setAttribute('dir', dir);
  el.style.direction = dir;
  if (align) el.style.textAlign = dir === 'rtl' ? 'right' : 'left';
}

/** Strip page styling and make direction explicit, in place. */
export function cleanFragment(root: DocumentFragment | HTMLElement): void {
  for (const el of root.querySelectorAll(DROP)) el.remove();

  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    const dir = BLOCK_TAGS.has(el.tagName) && !INHERIT_TAGS.has(el.tagName) ? dirOf(el) : null;
    const run = el.getAttribute('dir') === 'ltr' && !BLOCK_TAGS.has(el.tagName);
    const centered = el.getAttribute(ALIGN) === 'center' || el.getAttribute('align') === 'center';
    for (const attr of [...el.attributes]) {
      if (!KEEP_ATTRS.has(attr.name)) el.removeAttribute(attr.name);
    }
    if (el.tagName === 'PRE') {
      setDir(el, 'ltr');
      el.style.fontFamily = MONO;
      el.style.whiteSpace = 'pre-wrap';
    } else if (el.tagName === 'CODE') {
      el.setAttribute('dir', 'ltr');
      el.style.fontFamily = MONO;
    } else if (dir) {
      setDir(el, dir, el.tagName !== 'UL' && el.tagName !== 'OL' && el.tagName !== 'TABLE');
      if (centered) el.style.textAlign = 'center';
    } else if (run) {
      el.setAttribute('dir', 'ltr'); // a Latin run inside RTL prose
    }
  }
}

/** Build the clipboard HTML for a range. Exported for tests. */
export function selectionToHtml(range: Range): string {
  const holder = document.createElement('div');
  holder.append(range.cloneContents());

  // A selection inside a single block clones only its text: keep the block's direction.
  const ancestor = range.commonAncestorContainer;
  const block = (ancestor instanceof Element ? ancestor : ancestor.parentElement)?.closest(
    `[${MARK}], p, li, h1, h2, h3, h4, h5, h6, td, th, blockquote`,
  );
  const text = holder.textContent ?? '';
  const baseDir: Dir =
    block && dirOf(block) === 'ltr' ? 'ltr' : isRTLBlock(text) || firstStrong(text) === 'rtl' ? 'rtl' : 'ltr';

  cleanFragment(holder);
  setDir(holder, baseDir);
  return `<meta charset="utf-8">${holder.outerHTML}`;
}

/** Any HTML string → the same content with explicit directions (for the clipboard wrapper). */
export function directionalHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const holder = doc.body;
  const text = holder.textContent ?? '';
  cleanFragment(holder);
  const wrapper = doc.createElement('div');
  wrapper.append(...holder.childNodes);
  setDir(wrapper, isRTLBlock(text) || firstStrong(text) === 'rtl' ? 'rtl' : 'ltr');
  return `<meta charset="utf-8">${wrapper.outerHTML}`;
}

function onCopy(e: ClipboardEvent): void {
  const sel = document.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount || !e.clipboardData) return;
  const range = sel.getRangeAt(0);
  const anchor = range.commonAncestorContainer;
  const anchorEl = anchor instanceof Element ? anchor : anchor.parentElement;
  // Leave copies out of text fields and code blocks to the browser.
  if (!anchorEl || anchorEl.closest(`${EDITABLE}, pre`)) return;
  const plain = sel.toString();
  if (!RTL_RE.test(plain)) return;

  e.clipboardData.setData('text/html', selectionToHtml(range));
  e.clipboardData.setData('text/plain', plain);
  e.preventDefault();
}

let installed = false;

export function setCleanCopy(on: boolean): void {
  if (on === installed) return;
  installed = on;
  document.documentElement.toggleAttribute(COPY_FLAG, on);
  if (on) document.addEventListener('copy', onCopy, true);
  else document.removeEventListener('copy', onCopy, true);
}
