import { ext } from '@/shared/browser';
import { CustomFace, isCustomFont } from '@/shared/custom-fonts';
import { fontFaceCss, PERSIAN_RANGE } from '@/shared/fonts';
import { fontFor, fontStore, type FontSettings } from '@/shared/settings';

/**
 * Persian font on every site — pure CSS, no DOM walking.
 *
 * One stylesheet declares the chosen font under a private family name and
 * applies it to all text except code, math and icon fonts. The browser fetches
 * the font file only when text uses it. Exclusion selectors follow FontARA's
 * icon list (MIT).
 */

const FAMILY = 'WebPod Font';

const ICONS = [
  '[aria-hidden="true"]', '[class*="fa-"]', '.fa', '.fab', '.fad', '.fal', '.far', '.fas', '.fass', '.fasr', '.fat',
  '.icofont', '[class*="icon"]', '[class*="Icon"]', '[class*="symbol"]', '[class*="Symbol"]', '.glyphicon',
  '[class*="material-symbol"]', '[class*="material-icon"]', 'mu', '[class*="mu-"]', '.typcn', '[class*="vjs-"]',
  '.dashicons', '.codicon', '[data-icon]', 'i:empty',
].join(',');

/** Code, math and preformatted text keep their own fonts (descendants too). */
const KEEP_TREE = 'pre, code, kbd, samp, tt, var, svg, math, .katex, .MathJax, mjx-container, .monaco-editor, .CodeMirror, .cm-editor, .ace_editor';

function buildCss(s: FontSettings, host: string): string {
  const { font, size } = fontFor(s, host);
  const faces = fontFaceCss(font, FAMILY, (p) => ext.runtime.getURL(p), s.persianOnly ? PERSIAN_RANGE : undefined, size);
  // With persianOnly, Latin characters fall through to the next family. The
  // site's own font can't be named here, so use the platform UI font.
  const stack = s.persianOnly ? `"${FAMILY}", system-ui, sans-serif` : `"${FAMILY}", sans-serif`;
  const inputs = s.inputs ? '' : ', input, textarea, select, [contenteditable]';
  const skip = `:not(${ICONS}${inputs}):not(:is(${KEEP_TREE}), :is(${KEEP_TREE}) *)`;
  return `${faces}\nhtml body${skip}, html body *${skip} { font-family: ${stack} !important; }`;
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
  const custom = new CustomFace(FAMILY);
  const apply = (s: FontSettings) => {
    const on = s.enabled && !s.excluded.includes(host);
    if (on) attach(buildCss(s, host));
    else detach();
    const { font, size } = fontFor(s, host);
    void custom.use(on && isCustomFont(font) ? font : null, s.persianOnly ? PERSIAN_RANGE : undefined, size);
  };

  void fontStore.load().then(apply);
  fontStore.watch(apply);
}
