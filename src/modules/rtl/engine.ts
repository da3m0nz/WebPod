import type { RtlSettings } from '@/shared/settings';
import { closesInRTL, isMixedBlock, isRTLBlock, LATIN_RE, RTL_RE } from '@/shared/text';
import { ALIGN, BLOCKS, BOX, CHROME, DIR, EDITABLE, MARK } from './attrs';
import { hasCodeAttrs, looksLikeCode } from './code';
import { localizeDigits, restoreDigits } from './digits';
import { isolateRuns, unwrapRuns } from './runs';
import { buildCss, CSS_VARS, cssVars, SharedSheet } from './styles';

type Root = Document | ShadowRoot;

/** Past this many dirty subtrees a full rescan is cheaper than deduplicating them. */
const FULL_SCAN_AT = 24;
/** Script time allowed per second (about 12% of one core); past it, wait a little. */
const BUDGET_MS = 120;
const PAUSE_MS = 300;

/** Runs a callback right before the next paint, so new text shows up already marked. */
const nextFrame: (cb: () => void) => number =
  typeof requestAnimationFrame === 'function' ? (cb) => requestAnimationFrame(cb) : (cb) => window.setTimeout(cb, 16);
const cancelFrame = (id: number) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));

const html = document.documentElement;

const textOf = (el: Element) =>
  el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : (el.textContent ?? '');

/** FNV-1a over the whole text: unchanged elements are skipped on rescans. */
function signature(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}:${(h >>> 0).toString(36)}`;
}

/**
 * Marks force `text-align: start`. Centered text (a README title, a centered
 * caption) stays centered: its alignment is read once, before the first mark.
 */
function setMark(el: Element, value: string) {
  if (el.getAttribute(MARK) === value) return;
  if (!el.hasAttribute(MARK) && isCentered(el)) el.setAttribute(ALIGN, 'center');
  el.setAttribute(MARK, value);
}

const isCentered = (el: Element) =>
  el.getAttribute('align')?.toLowerCase() === 'center' || getComputedStyle(el).textAlign.includes('center');

function clearMark(el: Element) {
  el.removeAttribute(MARK);
  el.removeAttribute(ALIGN);
}

/** Latin-only text may be force-overridden; mixed text must keep bidi or Persian renders backwards. */
const ltrMark = (text: string) => (RTL_RE.test(text) ? 'ltr-mixed' : 'ltr');

/** Ancestor check instead of getComputedStyle, to stay off the layout path. */
const inRTLContext = (el: Element) =>
  Boolean((el.parentElement ?? el).closest(`[dir="rtl"], [${MARK}="rtl"], [${BOX}="rtl"]`));

export class RtlEngine {
  private settings: RtlSettings | null = null;
  private active = false;
  private cache = new WeakMap<Element, string>();
  private pending = new Set<Element | ShadowRoot>();
  private frame = 0;
  private pause = 0;
  private spent = 0;
  private windowStart = 0;
  private shadows = new Set<ShadowRoot>();
  private sheet = new SharedSheet();
  private editableDir = new WeakMap<Element, string | null>();
  private observer = new MutationObserver((records) => {
    for (const r of records) {
      const t = r.target;
      const node = t instanceof Element || t instanceof ShadowRoot ? t : t.parentElement;
      if (node) this.pending.add(node);
    }
    this.requestFlush();
  });
  private onInput = (e: Event) => {
    // Field values are properties and do not always produce mutations.
    if (e.target instanceof Element && e.target.matches(EDITABLE)) this.schedule(e.target);
  };

  constructor(private readonly site: string | null) {}

  get isActive(): boolean {
    return this.active;
  }

  apply(settings: RtlSettings, active: boolean): void {
    this.settings = settings;
    this.cache = new WeakMap();
    if (!active) {
      if (this.active) this.stop();
      return;
    }
    this.sheet.update(buildCss(settings, this.site));
    for (const [k, v] of Object.entries(cssVars(settings))) html.style.setProperty(k, v);
    if (!this.active) {
      this.active = true;
      this.sheet.attach(document);
      for (const root of this.shadows) this.sheet.attach(root);
      this.observer.observe(html, { childList: true, subtree: true, characterData: true });
      for (const root of this.shadows) this.observer.observe(root, { childList: true, subtree: true, characterData: true });
      document.addEventListener('input', this.onInput, true);
    }
    // Settings may change marks (digits, input dir), so re-classify everything.
    this.scan(document);
    for (const root of this.shadows) this.scan(root);
  }

  /** Full teardown: every attribute, span, digit and font WebPod added is removed. */
  private stop(): void {
    this.active = false;
    cancelFrame(this.frame);
    clearTimeout(this.pause);
    this.frame = this.pause = 0;
    this.pending.clear();
    this.observer.disconnect();
    document.removeEventListener('input', this.onInput, true);
    for (const v of CSS_VARS) html.style.removeProperty(v);
    if (!html.getAttribute('style')) html.removeAttribute('style');
    for (const root of [document, ...this.shadows]) {
      this.clean(root);
      this.sheet.detach(root);
    }
  }

  private clean(root: Root): void {
    restoreDigits(root, 'tree');
    unwrapRuns(root, 'tree');
    for (const el of root.querySelectorAll(`[${DIR}]`)) this.restoreEditableDir(el);
    for (const el of root.querySelectorAll(`[${MARK}], [${BOX}]`)) {
      clearMark(el);
      el.removeAttribute(BOX);
    }
  }

  // ── scheduling ───────────────────────────────────────────────────────────

  private schedule(node: Element | ShadowRoot): void {
    if (!this.active) return;
    this.pending.add(node);
    this.requestFlush();
  }

  /** One flush per frame. A busy page (streaming, a long page still parsing) is held to the budget. */
  private requestFlush(): void {
    if (!this.active || this.frame || this.pause) return;
    this.frame = nextFrame(() => {
      this.frame = 0;
      const t0 = performance.now();
      if (t0 - this.windowStart > 1000) {
        this.windowStart = t0;
        this.spent = 0;
      }
      this.flush();
      this.spent += performance.now() - t0;
      if (this.spent > BUDGET_MS) {
        this.pause = window.setTimeout(() => {
          this.pause = 0;
          this.spent = 0;
          this.windowStart = performance.now();
          if (this.pending.size) this.requestFlush();
        }, PAUSE_MS);
      }
    });
  }

  private flush(): void {
    let roots = [...this.pending].filter((r) => r.isConnected);
    this.pending.clear();
    if (!this.active) return;
    if (roots.length > FULL_SCAN_AT) {
      roots = [html, ...this.shadows];
    } else {
      roots = roots.filter((r) => !roots.some((o) => o !== r && o.contains(r)));
    }
    for (const root of roots) this.scan(root);
  }

  // ── scanning ─────────────────────────────────────────────────────────────

  private scan(root: Root | Element): void {
    for (const el of collect(root, BLOCKS)) this.classify(el);
    for (const pre of collect(root, 'pre')) this.classifyCode(pre, true);
    for (const code of collect(root, 'code')) this.classifyCode(code, false);
    this.discoverShadows(root);
  }

  /** Open shadow roots get the shared sheet, the observer and a scan. Closed ones stay untouched. */
  private discoverShadows(root: Root | Element): void {
    const hosts = collect(root, '*').filter((el) => el.shadowRoot);
    for (const host of hosts) {
      const shadow = host.shadowRoot!;
      if (this.shadows.has(shadow)) continue;
      this.shadows.add(shadow);
      this.sheet.attach(shadow);
      this.observer.observe(shadow, { childList: true, subtree: true, characterData: true });
      this.scan(shadow);
    }
  }

  private fresh(el: Element, key: string): boolean {
    if (this.cache.get(el) === key) return false;
    this.cache.set(el, key);
    return true;
  }

  private classify(el: Element): void {
    const s = this.settings!;
    const text = textOf(el);
    if (!this.fresh(el, signature(text)) || el.closest('pre')) return;

    const editable = el.matches(EDITABLE);
    if (editable) {
      if (!s.inputDir) {
        this.restoreEditableDir(el);
        clearMark(el);
        return;
      }
      this.applyEditableDir(el);
    }

    const wasRTL = el.getAttribute(MARK) === 'rtl';
    if (!editable && (el.closest(CHROME) || isLayoutRow(el))) {
      unwrapRuns(el);
      restoreDigits(el);
      clearMark(el);
      return;
    }
    const hasText = text.trim() !== '';

    if (isRTLBlock(text) || (hasText && closesInRTL(text) && inRTLContext(el))) {
      setMark(el, 'rtl');
      if (!editable) {
        restoreDigits(el);
        unwrapRuns(el);
        isolateRuns(el);
        if (s.digits !== 'off') localizeDigits(el, s.digits);
      }
      if (el.matches('td, th, li')) this.promoteContainer(el);
      if (!wasRTL) this.reclassifyInside(el);
      return;
    }

    unwrapRuns(el);
    if (!editable) restoreDigits(el);
    // An LTR line inside RTL context needs its own LTR base, or its trailing
    // punctuation jumps to the wrong end. A bilingual line on an LTR page is
    // marked too, so its Persian run gets the typography.
    if (hasText && (inRTLContext(el) || isMixedBlock(text))) setMark(el, ltrMark(text));
    else clearMark(el);
    if (wasRTL) this.reclassifyInside(el);
  }

  /** <pre> and inline <code>: Persian prose stays RTL, code stays LTR without reversing its strings. */
  private classifyCode(el: Element, block: boolean): void {
    if (!block && el.closest('pre')) return;
    const text = textOf(el);
    if (!this.fresh(el, `code:${signature(text)}`)) return;
    const codey = looksLikeCode(text) || hasCodeAttrs(el);
    if (isRTLBlock(text) && !codey) setMark(el, 'rtl');
    else if (block || (text.trim() && inRTLContext(el))) setMark(el, ltrMark(text));
    else clearMark(el);
  }

  /**
   * A list/table that is mostly RTL is flipped as a whole (bullet side, column
   * order). Majority vote, so one Latin-heavy row doesn't strand the rest;
   * cells without letters (numbers, symbols) don't vote.
   */
  private promoteContainer(el: Element): void {
    const box = el.closest('table, ul, ol');
    if (!box || box.getAttribute(BOX) === 'rtl') return;
    const kids = [...box.querySelectorAll(box.tagName === 'TABLE' ? 'td, th' : 'li')];
    let voters = 0;
    let rtl = 0;
    for (const kid of kids) {
      const t = textOf(kid);
      if (!RTL_RE.test(t) && !LATIN_RE.test(t)) continue;
      voters++;
      if (isRTLBlock(t)) rtl++;
    }
    if (!voters || rtl * 2 <= voters) return;
    box.setAttribute(BOX, 'rtl');
    // The ambient direction changed for every item: re-judge them.
    for (const kid of kids) {
      this.cache.delete(kid);
      this.classify(kid);
    }
  }

  /** Gaining or losing RTL changes the context every descendant was judged in. */
  private reclassifyInside(el: Element): void {
    if (!el.firstElementChild) return;
    for (const kid of el.querySelectorAll(BLOCKS)) {
      this.cache.delete(kid);
      this.classify(kid);
    }
    for (const code of el.querySelectorAll('code')) {
      this.cache.delete(code);
      this.classifyCode(code, false);
    }
  }

  private applyEditableDir(el: Element): void {
    if (el.getAttribute('dir') === 'auto') return;
    if (!this.editableDir.has(el)) this.editableDir.set(el, el.getAttribute('dir'));
    el.setAttribute('dir', 'auto');
    el.setAttribute(DIR, '');
  }

  /** Put back the site's own dir attribute, if it had one. */
  private restoreEditableDir(el: Element): void {
    if (!el.hasAttribute(DIR)) return;
    const original = this.editableDir.get(el);
    if (original == null) el.removeAttribute('dir');
    else el.setAttribute('dir', original);
    this.editableDir.delete(el);
    el.removeAttribute(DIR);
  }
}

/** A list item or summary laid out as a flex/grid row is interface, not prose. */
function isLayoutRow(el: Element): boolean {
  if (!el.matches('li, summary')) return false;
  const d = getComputedStyle(el).display;
  return d.includes('flex') || d.includes('grid');
}

function collect(root: Root | Element, selector: string): Element[] {
  const out = root instanceof Element && root.matches(selector) ? [root] : [];
  out.push(...root.querySelectorAll(selector));
  return out;
}
