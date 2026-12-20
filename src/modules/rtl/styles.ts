import { ICONS, KEEP_TREE } from '@/shared/fonts';
import type { RtlSettings } from '@/shared/settings';
import { ALIGN, BOX, DIR, MARK, RUN } from './attrs';

const R = `[${MARK}="rtl"]`;
const MIXED = `[${MARK}="ltr-mixed"]`;
const TYPED = `${R},${MIXED}`;
/** Headings keep the site's own size, line height and weight; readability tunes body text only. */
const HEADINGS = 'h1,h2,h3,h4,h5,h6,[role="heading"],.markdown-title,.js-issue-title,heading-element-view';
const BODY = `:is(${TYPED}):not(${HEADINGS})`;
const NOT_IN_HEADING = `:not(:is(${HEADINGS}) *)`;

/** Sites that style inner text nodes directly, so typography must reach descendants. */
const DEEP_SITES = new Set(['notebooklm', 'kimi']);
const deep = (sel: string, extra = '') =>
  sel
    .split(',')
    .map((s) => `${s} *:not(pre):not(pre *):not(code):not(code *):not([${RUN}]):not([${RUN}] *)${extra}`)
    .join(',');

/**
 * Descendants that should take the font even when the site sets one on them
 * directly (YouTube comments, X and Instagram style inner spans); icons, code
 * and math keep theirs.
 */
const fontDeep = (sel: string) =>
  sel
    .split(',')
    .map((s) => `${s} *:not(${ICONS}):not(:is(${KEEP_TREE}), :is(${KEEP_TREE}) *)`)
    .join(',');

/** Blocks inside a text box: each line or paragraph takes the direction of its own text. */
const LINES = 'p,div,li,h1,h2,h3,h4,h5,h6,blockquote';

/**
 * The whole stylesheet, generated from settings. The same text is adopted by
 * the document and by every open shadow root, so there is one source of truth.
 * Typography values live in custom properties on <html>; they inherit across
 * shadow boundaries, so slider changes never touch page elements.
 */
export function buildCss(s: RtlSettings, site: string | null): string {
  const css = [
    `${R}{direction:rtl!important;text-align:start!important;unicode-bidi:isolate!important}`,
    // isolate-override is only safe for Latin-only text; mixed text gets 'ltr-mixed'.
    `[${MARK}="ltr"]{direction:ltr!important;text-align:start!important;unicode-bidi:isolate-override!important}`,
    `${MIXED},[${RUN}]{direction:ltr!important;text-align:start!important;unicode-bidi:isolate!important}`,
    `[${BOX}="rtl"]{direction:rtl!important}`,
    `${R} pre,${R} code[${MARK}^="ltr"]{unicode-bidi:isolate}`,
    // More specific than the rules above and than "justify", so centered text stays centered.
    `[${MARK}][${ALIGN}="center"]{text-align:center!important}`,
    // Text boxes: every line picks its own direction, so a Persian line sits
    // right and an English line left in the same box. After the mark rules,
    // and more specific, so it wins over them.
    `[${DIR}],[${DIR}] :is(${LINES}){unicode-bidi:plaintext!important;text-align:start!important}`,
  ];
  const isDeep = site !== null && DEEP_SITES.has(site);

  if (s.fontEnabled) {
    // The face itself is a FontFace added by the content script (see PageFace).
    css.push(`${TYPED},${fontDeep(TYPED)}{font-family:var(--wp-font)!important}`);
  }
  if (s.readabilityEnabled) {
    const sel = isDeep ? `${BODY},${deep(BODY, `:not(sub):not(sup)${NOT_IN_HEADING}`)}` : BODY;
    css.push(`${sel}{font-size:var(--wp-size)!important;line-height:var(--wp-lh)!important}`);
    if (s.fontWeight !== 400) {
      const w = isDeep ? `${BODY},${deep(BODY, `:not(b):not(strong)${NOT_IN_HEADING}`)}` : BODY;
      css.push(`${w}{font-weight:var(--wp-weight)!important;font-synthesis:weight style!important}`);
    }
    if (s.letterSpacing) css.push(`${TYPED}{letter-spacing:var(--wp-ls)!important}`);
    if (s.justify) css.push(`html ${R}{text-align:justify!important}`);
    if (s.measure) css.push(`${R}:not(td):not(th):not(pre):not(code){max-width:var(--wp-measure)!important}`);
  }
  return css.join('\n');
}

export const CHAT_FAMILY = 'WebPod Chat';

export const CSS_VARS = ['--wp-font', '--wp-size', '--wp-lh', '--wp-weight', '--wp-ls', '--wp-measure'] as const;

/** `latin`: the site's font list for Latin letters, with "Persian letters only". */
export function cssVars(s: RtlSettings & { latin?: string }): Record<(typeof CSS_VARS)[number], string> {
  return {
    '--wp-font': `"${CHAT_FAMILY}", ${s.latin ? `${s.latin}, ` : ''}Tahoma, sans-serif`,
    '--wp-size': `${s.fontSize}px`,
    '--wp-lh': String(s.lineHeight),
    '--wp-weight': String(s.fontWeight),
    '--wp-ls': `${s.letterSpacing}px`,
    '--wp-measure': `${s.measure}ch`,
  };
}

/** One stylesheet shared by the document and every shadow root, with a <style> fallback. */
export class SharedSheet {
  private sheet: CSSStyleSheet | null = null;
  private fallbacks = new Map<Document | ShadowRoot, HTMLStyleElement>();
  private text = '';

  constructor() {
    try {
      this.sheet = new CSSStyleSheet();
    } catch {
      this.sheet = null;
    }
  }

  update(text: string): void {
    this.text = text;
    try {
      this.sheet?.replaceSync(text);
    } catch {
      /* keep the previous rules */
    }
    for (const el of this.fallbacks.values()) el.textContent = text;
  }

  attach(root: Document | ShadowRoot): void {
    if (this.sheet) {
      try {
        if (!root.adoptedStyleSheets.includes(this.sheet)) {
          root.adoptedStyleSheets = [...root.adoptedStyleSheets, this.sheet];
        }
        return;
      } catch {
        /* constructed sheets rejected in this context */
      }
    }
    let el = this.fallbacks.get(root);
    if (!el) {
      el = document.createElement('style');
      el.setAttribute('data-wp-style', '');
      this.fallbacks.set(root, el);
    }
    el.textContent = this.text;
    (root instanceof Document ? root.head ?? root.documentElement : root).append(el);
  }

  detach(root: Document | ShadowRoot): void {
    if (this.sheet) {
      try {
        root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== this.sheet);
      } catch {
        /* no-op */
      }
    }
    this.fallbacks.get(root)?.remove();
    this.fallbacks.delete(root);
  }
}
