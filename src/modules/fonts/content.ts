import { ICONS, KEEP_TREE, PERSIAN_RANGE, siteFontStack } from '@/shared/fonts';
import { PageFace, whenText } from '@/shared/page-face';
import { RTL_RE } from '@/shared/text';
import { fontFor, fontStore, type FontSettings } from '@/shared/settings';

/**
 * Persian font on every site — CSS and a FontFace, no DOM walking.
 *
 * One stylesheet applies a private family name to all text except code, math
 * and icon fonts (exclusions follow FontARA's icon list, MIT). The family is a
 * FontFace built from the font's bytes once the frame shows text that uses it.
 */

const FAMILY = 'WebPod Font';

function buildCss(s: FontSettings): string {
  // With persianOnly the face covers Persian letters only, so Latin letters
  // fall through to the site's own font list.
  const site = s.persianOnly ? siteFontStack() : '';
  const stack = s.persianOnly ? `"${FAMILY}", ${site || 'system-ui, sans-serif'}` : `"${FAMILY}", sans-serif`;
  const inputs = s.inputs ? '' : ', input, textarea, select, [contenteditable]';
  const skip = `:not(${ICONS}${inputs}):not(:is(${KEEP_TREE}), :is(${KEEP_TREE}) *)`;
  return `html body${skip}, html body *${skip} { font-family: ${stack} !important; }`;
}

const guard = globalThis as { __webpodFonts?: boolean };
if (!guard.__webpodFonts && location.protocol !== 'chrome-extension:') {
  guard.__webpodFonts = true;

  let sheet: CSSStyleSheet | HTMLStyleElement | null = null;

  const attach = (css: string) => {
    try {
      if (!(sheet instanceof CSSStyleSheet)) sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      if (!document.adoptedStyleSheets.includes(sheet)) {
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }
    } catch {
      if (!(sheet instanceof HTMLStyleElement)) sheet = document.createElement('style');
      sheet.textContent = css;
      if (!sheet.isConnected) document.documentElement.append(sheet);
    }
  };

  const detach = () => {
    if (sheet instanceof CSSStyleSheet) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== sheet);
    } else {
      sheet?.remove();
    }
  };

  const host = location.hostname;
  const face = new PageFace(FAMILY);
  // The font's bytes come only once the frame shows text that uses it: Persian
  // letters with "Persian letters only", any letter otherwise. Frames without
  // text (ads, trackers) never load it.
  let seen = { persian: false, any: false };
  let stopWatch: (() => void) | null = null;
  let last: FontSettings | null = null;
  const watch = (persian: boolean) => {
    stopWatch?.();
    stopWatch = whenText(persian ? RTL_RE : /\p{L}/u, () => {
      seen = persian ? { ...seen, persian: true } : { persian: true, any: true };
      if (last) apply(last);
    });
  };
  const apply = (s: FontSettings) => {
    last = s;
    const on = s.enabled && !s.excluded.includes(host);
    if (on) attach(buildCss(s));
    else detach();
    if (on && !(s.persianOnly ? seen.persian : seen.any)) {
      watch(s.persianOnly); // may apply at once, when the frame already has the text
      if (s.persianOnly ? seen.persian : seen.any) return;
    }
    const ready = s.persianOnly ? seen.persian : seen.any;
    const { font, size } = fontFor(s, host);
    void face.use(on && ready ? font : null, s.persianOnly ? PERSIAN_RANGE : undefined, size);
  };

  void fontStore.load().then(apply);
  fontStore.watch(apply);
  // The site's own font is known only once its styles have loaded.
  const again = () => last && apply(last);
  document.addEventListener('DOMContentLoaded', again, { once: true });
  window.addEventListener('load', again, { once: true });
}
