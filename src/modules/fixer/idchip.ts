import { checkId, CARD_BANKS, fieldKind, ID_LABELS, type IdKind } from '@/shared/iran';
import { toLatinDigits } from '@/shared/numbers';
import { UI_STACK, useUiFont } from '@/shared/ui-font';

/**
 * A small label under form fields that ask for an Iranian number: national
 * ID, card, Sheba, mobile or postal code. It says whether the check digit is
 * right and names the bank or the operator. The field's value is read only;
 * nothing is sent anywhere and nothing on the page changes.
 */

const TEXTUAL = /^(text|tel|number|search|)$/;
const kinds = new WeakMap<HTMLInputElement, IdKind | null>();
let host: HTMLElement | null = null;
let chip: HTMLElement;
let field: HTMLInputElement | null = null;
let frame = 0;

function labelText(el: HTMLInputElement): string {
  const parts: string[] = [];
  for (const l of el.labels ?? []) parts.push(l.textContent ?? '');
  for (const id of (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)) parts.push(document.getElementById(id)?.textContent ?? '');
  return parts.join(' ').slice(0, 200);
}

function kindOf(el: HTMLInputElement): IdKind | null {
  if (kinds.has(el)) return kinds.get(el)!;
  let kind: IdKind | null = null;
  if (TEXTUAL.test(el.type)) {
    const ac = el.autocomplete || el.getAttribute('autocomplete') || '';
    const hints = [el.name, el.id, el.placeholder, el.getAttribute('aria-label'), ac, labelText(el)].filter(Boolean).join(' ');
    kind = ac === 'cc-number' ? 'card' : fieldKind(hints) ?? null;
  }
  kinds.set(el, kind);
  return kind;
}

function ensureHost(): void {
  if (host) return;
  useUiFont();
  host = document.createElement('webpod-ui');
  host.dataset.wpIdchip = '';
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483646; pointer-events: none; top: 0; left: 0;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    .chip { position: fixed; direction: rtl; display: flex; align-items: center; gap: 6px; max-width: 320px; padding: 2px 10px;
      border-radius: 999px; font: 500 12px/1.8 ${UI_STACK}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      box-shadow: 0 4px 12px -6px rgb(0 0 0 / .35); opacity: 0; transition: opacity .12s; }
    .chip.on { opacity: 1; }
    .chip.ok { background: #e3f1e6; color: #24502f; }
    .chip.bad { background: #fbe4de; color: #8a2f1b; }
    .chip.info { background: #e6efff; color: #1d3f73; }
    .chip i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
    @media (prefers-color-scheme: dark) {
      .chip.ok { background: #1f3a26; color: #bfe6c8; }
      .chip.bad { background: #47211a; color: #ffc9bc; }
      .chip.info { background: #1c2c45; color: #cfe0ff; }
    }
    @media (prefers-reduced-motion: reduce) { .chip { transition: none; } }
  </style><div class="chip" role="status" aria-live="polite"></div>`;
  chip = root.querySelector('.chip')!;
  document.documentElement.append(host);
}

function hide(): void {
  field = null;
  chip?.classList.remove('on');
}

function place(): void {
  frame = 0;
  if (!field || !field.isConnected) return hide();
  const r = field.getBoundingClientRect();
  if (!r.width) return hide();
  const w = chip.offsetWidth;
  const rtl = getComputedStyle(field).direction === 'rtl';
  const left = rtl ? r.right - w : r.left;
  chip.style.left = `${Math.min(Math.max(4, left), innerWidth - w - 4)}px`;
  chip.style.top = `${r.bottom + 4 + chip.offsetHeight > innerHeight ? r.top - chip.offsetHeight - 4 : r.bottom + 4}px`;
}

/** The label for a value, or null when there is nothing worth saying yet. */
export function verdict(value: string, kind: IdKind): { tone: 'ok' | 'bad' | 'info'; text: string } | null {
  const digits = toLatinDigits(value).replace(/[\s\-_.]/g, '');
  if (!digits) return null;
  // A card's bank is known from its first six digits, before the rest is typed.
  if (kind === 'card' && /^\d{6,15}$/.test(digits)) {
    const bank = CARD_BANKS[digits.slice(0, 6)];
    return bank ? { tone: 'info', text: bank } : null;
  }
  // National IDs are typed as ten digits; don't judge a half-typed one.
  if (kind === 'national' && !/^\d{10}$/.test(digits)) return null;
  const c = checkId(digits, kind);
  if (!c) return null;
  const label = ID_LABELS[kind];
  if (!c.valid) return { tone: 'bad', text: kind === 'mobile' ? 'پیش‌شماره‌ی موبایل شناخته نشد' : `${label} درست نیست` };
  return { tone: 'ok', text: c.owner ? `${label} درست است · ${c.owner}` : `${label} درست است` };
}

function update(el: HTMLInputElement): void {
  const kind = kindOf(el);
  const v = kind && verdict(el.value, kind);
  if (!v) {
    if (field === el) hide();
    return;
  }
  ensureHost();
  field = el;
  chip.className = `chip ${v.tone}`;
  chip.replaceChildren(document.createElement('i'), v.text);
  place();
  chip.classList.add('on');
}

let enabled = false;

function onInput(e: Event): void {
  const el = e.composedPath()[0];
  if (enabled && el instanceof HTMLInputElement) update(el);
}

function onBlur(e: FocusEvent): void {
  if (e.composedPath()[0] === field) hide();
}

function onMove(): void {
  if (field && !frame) frame = requestAnimationFrame(place);
}

export function setIdChip(on: boolean): void {
  if (on === enabled) return;
  enabled = on;
  const m = on ? 'addEventListener' : 'removeEventListener';
  document[m]('input', onInput, true);
  document[m]('focusin', onInput, true);
  document[m]('focusout', onBlur as EventListener, true);
  window[m]('scroll', onMove, true);
  window[m]('resize', onMove);
  if (!on) {
    hide();
    host?.remove();
    host = null;
  }
}
