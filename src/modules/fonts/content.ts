import { ICONS, KEEP_TREE, PERSIAN_RANGE, siteFontStack } from '@/shared/fonts';
import { PageFace, whenText, type FaceStyle } from '@/shared/page-face';
import { RTL_RE } from '@/shared/text';
import { fontFor, fontStore, type FontSettings } from '@/shared/settings';

/**
 * Persian font on every site — CSS and FontFaces, no DOM walking.
 *
 * All letters: one stylesheet applies a private family name to all text
 * except code, math and icon fonts (exclusions follow FontARA's icon list,
 * MIT).
 *
 * Persian letters only: no element's font is replaced. The font is added,
 * for Persian letters only (unicode-range), to every web font family the
 * site uses, so a heading in the site's heading font keeps it for Latin
 * letters and shows Persian ones in the chosen font. <body> gets the font in
 * front of its own list, for text in system fonts.
 *
 * The font's bytes are read once the frame shows text that uses it.
 */

const FAMILY = 'WebPod Font';

/** The site's web font families (from @font-face), not WebPod's own, with the styles of their faces. */
function webFamilies(): Map<string, FaceStyle[]> {
  const families = new Map<string, FaceStyle[]>();
  document.fonts.forEach((f) => {
    const name = f.family.replace(/^["']|["']$/g, '');
    if (!name || name.startsWith('WebPod ') || [...aliases.values()].some((a) => a.owns(f))) return;
    const styles = families.get(name) ?? [];
    if (!styles.some((s) => s.weight === f.weight && s.stretch === f.stretch && s.style === f.style)) {
      styles.push({ weight: f.weight, stretch: f.stretch, style: f.style });
    }
    families.set(name, styles);
  });
  return families;
}

/** The chosen font under the site's own family names, Persian letters only. */
const aliases = new Map<string, PageFace>();
let aliasKey = '';

function buildCss(s: FontSettings): string {
  if (s.persianOnly) {
    const site = siteFontStack();
    return `html body { font-family: "${FAMILY}", ${site || 'system-ui, sans-serif'} !important; }`;
  }
  const stack = `"${FAMILY}", sans-serif`;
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
  const useAliases = (font: Parameters<PageFace['use']>[0], size: number) => {
    if (!font) {
      for (const a of aliases.values()) void a.use(null);
      aliasKey = '';
      return;
    }
    const families = webFamilies();
    const key = JSON.stringify([font, size, [...families]]);
    if (key === aliasKey) return;
    aliasKey = key;
    for (const [name, styles] of families) {
      let a = aliases.get(name);
      if (!a) aliases.set(name, (a = new PageFace(name)));
      void a.use(font, PERSIAN_RANGE, size, styles);
    }
  };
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
    if (on && !(s.persianOnly ? seen.persian : seen.any)) {
      watch(s.persianOnly); // may apply at once, when the frame already has the text
      if (s.persianOnly ? seen.persian : seen.any) return;
    }
    const ready = s.persianOnly ? seen.persian : seen.any;
    // With Persian letters only, a page without Persian text is left as it is.
    if (on && (ready || !s.persianOnly)) attach(buildCss(s));
    else detach();
    const { font, size } = fontFor(s, host);
    const use = on && ready ? font : null;
    void face.use(use, s.persianOnly ? PERSIAN_RANGE : undefined, size);
    useAliases(use && s.persianOnly ? use : null, size);
  };

  void fontStore.load().then(apply);
  fontStore.watch(apply);
  // The site's own font is known only once its styles have loaded.
  const again = () => last && apply(last);
  document.addEventListener('DOMContentLoaded', again, { once: true });
  window.addEventListener('load', again, { once: true });
  // Web fonts the site adds later get the Persian letters too.
  document.fonts.addEventListener('loadingdone', () => {
    if (last?.persianOnly) again();
  });
}
