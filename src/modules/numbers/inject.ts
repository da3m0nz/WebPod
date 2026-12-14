import { ext } from '@/shared/browser';
import { focusedField, insertText } from '@/shared/field';
import type { TabCommand } from '@/shared/messages';
import { describeNumber, findNumber, ordinalFa, parseNumber, wordsFa } from '@/shared/numbers';
import { UI_STACK, useUiFont } from '@/shared/ui-font';

/**
 * «عدد به حروف» from the page menu: a small card beside the selected number
 * with its forms (words, Persian, English and Arabic digits, English words,
 * tomans). A click copies a form; inside a text box, «جایگزینی» puts it in
 * place of the selection. Injected only when asked.
 */

declare global {
  interface Window {
    __wpNumbers?: boolean;
  }
}

let host: HTMLElement | null = null;
let card: HTMLElement;

const STYLE = `
  .card { position: fixed; direction: rtl; width: 320px; max-width: calc(100vw - 16px); padding: 6px; border-radius: 14px;
    background: #fff; color: #1b2230; border: 1px solid rgb(0 0 0 / .08);
    box-shadow: 0 18px 40px -16px rgb(0 0 0 / .35); font: 400 13px/1.7 ${UI_STACK}; }
  header { display: flex; align-items: center; gap: 8px; padding: 6px 10px 8px; }
  header b { flex: 1; font-size: 16px; font-weight: 600; }
  header button { width: 26px; height: 26px; border: 0; border-radius: 8px; background: none; color: inherit; font: inherit; font-size: 16px; cursor: pointer; }
  header button:hover, .row:hover { background: rgb(112 172 255 / .14); }
  .row { display: grid; grid-template-columns: 78px 1fr auto; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; }
  .row small { color: #6b7380; font-size: 12px; }
  .row span { overflow-wrap: anywhere; }
  .row .acts { display: flex; gap: 2px; }
  .row button { height: 26px; padding: 0 8px; border: 0; border-radius: 8px; background: rgb(112 172 255 / .18); color: #1d4f99;
    font: inherit; font-size: 12px; font-weight: 500; cursor: pointer; }
  .row button:hover { background: rgb(112 172 255 / .32); }
  .none { padding: 4px 10px 10px; color: #6b7380; }
  @media (prefers-color-scheme: dark) {
    .card { background: #1a1f28; color: #e8ecf2; border-color: rgb(255 255 255 / .1); }
    .row small, .none { color: #9aa3b2; }
    .row button { color: #b9d6ff; }
  }
`;

function close(): void {
  host?.remove();
  host = null;
  document.removeEventListener('mousedown', onOutside, true);
  document.removeEventListener('keydown', onKey, true);
}

function onOutside(e: MouseEvent): void {
  if (host && !e.composedPath().includes(host)) close();
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') close();
}

/** Where the selection is: the text box's own box, or the selected text. */
function anchorRect(): DOMRect {
  const field = focusedField();
  if (field && !(field instanceof HTMLElement && field.isContentEditable)) return field.getBoundingClientRect();
  const sel = getSelection();
  if (sel?.rangeCount) {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r.width || r.height) return r;
  }
  return new DOMRect(innerWidth / 2 - 160, innerHeight / 3, 320, 0);
}

function rows(raw: string): [string, string, boolean][] {
  const n = describeNumber(raw);
  if (!n) return [];
  const out: [string, string, boolean][] = [
    ['به حروف', n.words, false],
    ['رقم فارسی', n.persian, false],
    ['رقم انگلیسی', n.grouped, true],
    ['بی‌جداکننده', n.latin, true],
    ['انگلیسی', n.wordsEn, true],
    ['ترتیبی', ordinalFa(n.latin), false],
    ['رقم عربی', n.arabic, false],
  ];
  const p = parseNumber(n.latin);
  if (p && !p.fraction && !p.negative && p.whole.length > 1) out.push(['ریال به تومان', `${wordsFa(p.whole.slice(0, -1))} تومان`, false]);
  return out.filter(([, v]) => v);
}

function show(selection: string): void {
  close();
  useUiFont();
  // «Replace» only when the selection is inside the focused text box.
  const field = focusedField();
  const sel = getSelection();
  const editable = !!field && ('selectionStart' in field
    ? (field.selectionEnd ?? 0) > (field.selectionStart ?? 0)
    : !!sel?.rangeCount && !sel.isCollapsed && field.contains(sel.getRangeAt(0).commonAncestorContainer));
  host = document.createElement('webpod-ui');
  host.dataset.wpNumbers = '';
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647; top: 0; left: 0;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${STYLE}</style><div class="card" role="dialog" aria-label="عدد به حروف"></div>`;
  card = root.querySelector('.card')!;

  const raw = findNumber(selection);
  const list = raw ? rows(raw) : [];
  const head = document.createElement('header');
  const title = document.createElement('b');
  title.textContent = list.length ? list.find(([l]) => l === 'رقم فارسی')![1] : 'عدد به حروف';
  const x = document.createElement('button');
  x.type = 'button';
  x.textContent = '×';
  x.setAttribute('aria-label', 'بستن');
  x.onclick = close;
  head.append(title, x);
  card.append(head);

  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'none';
    p.textContent = 'در متن انتخاب‌شده عددی پیدا نشد.';
    card.append(p);
  }
  for (const [label, value, ltr] of list) {
    const row = document.createElement('div');
    row.className = 'row';
    const l = document.createElement('small');
    l.textContent = label;
    const v = document.createElement('span');
    v.textContent = value;
    if (ltr) v.dir = 'ltr';
    const acts = document.createElement('div');
    acts.className = 'acts';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'کپی';
    copy.onclick = async () => {
      await navigator.clipboard.writeText(value).catch(() => {});
      copy.textContent = 'کپی شد';
      setTimeout(() => (copy.textContent = 'کپی'), 1200);
    };
    acts.append(copy);
    if (editable) {
      const put = document.createElement('button');
      put.type = 'button';
      put.textContent = 'جایگزینی';
      put.onclick = () => {
        // The text box still holds the selection: typing over it keeps the site's undo.
        close();
        const field = focusedField();
        if (field && field instanceof HTMLElement) field.focus();
        const keep = field && 'selectionStart' in field ? field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0) : getSelection()?.toString() ?? '';
        insertText(raw && keep.includes(raw) ? keep.replace(raw, value) : value);
      };
      acts.append(put);
    }
    row.append(l, v, acts);
    card.append(row);
  }

  document.documentElement.append(host);
  const r = anchorRect();
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
  const top = r.bottom + 8 + h < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8);
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
  // Keep the page's selection: clicks inside the card don't take focus.
  card.addEventListener('mousedown', (e) => e.preventDefault());
  document.addEventListener('mousedown', onOutside, true);
  document.addEventListener('keydown', onKey, true);
}

if (!window.__wpNumbers) {
  window.__wpNumbers = true;
  ext.runtime.onMessage.addListener((msg: TabCommand) => {
    if (msg?.type === 'numbers:show') show(msg.text);
  });
}
