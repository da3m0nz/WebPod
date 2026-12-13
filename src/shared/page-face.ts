import { customFontFaces, fromBase64, isCustomFont, narrow, type FaceSource } from './custom-fonts';
import { FONTS, type FontChoice, type FontName } from './fonts';
import { call } from './rpc';

/**
 * A bundled font's faces, built from bytes the background reads from the
 * extension. A page never loads an extension URL, so pages that refuse them
 * still get the font, and the font files need not be web-accessible (pages
 * can't probe for the extension through them).
 */
async function bundledFaces(name: FontName): Promise<FaceSource[]> {
  const { faces } = await call('font:bytes', { font: name });
  return faces.map((f) => ({ src: fromBase64(f.b64), weight: f.weight }));
}

/**
 * Keeps one font, bundled or added by the user, registered in a document under
 * a fixed family name. `use(null)` removes it.
 */
export class PageFace {
  private faces: FontFace[] = [];
  private current: string | null = null;

  constructor(
    private readonly family: string,
    private readonly fonts: FontFaceSet = document.fonts,
  ) {}

  async use(choice: FontChoice | null, unicodeRange?: string, size = 100): Promise<void> {
    const key = choice ? `${choice}|${unicodeRange ?? ''}|${size}` : null;
    if (key === this.current) return;
    this.current = key;
    for (const f of this.faces) this.fonts.delete(f);
    this.faces = [];
    if (!choice) return;
    let sources: FaceSource[] = [];
    try {
      if (isCustomFont(choice)) sources = await customFontFaces(choice);
      else if (choice in FONTS) sources = await bundledFaces(choice as FontName);
    } catch {
      return; // extension reloaded or the file is missing: the page keeps its fallback font
    }
    if (!sources.length || this.current !== key) return;
    if (unicodeRange) sources = narrow(sources, unicodeRange);
    for (const s of sources) {
      const face = new FontFace(this.family, s.src, {
        weight: s.weight ?? (typeof s.src === 'string' ? 'normal' : '100 900'),
        display: 'swap',
        ...(s.range ? { unicodeRange: s.range } : {}),
        ...(size !== 100 ? { sizeAdjust: `${size}%` } : {}),
      } as FontFaceDescriptors);
      this.fonts.add(face);
      this.faces.push(face);
    }
  }
}

/**
 * Calls `start` once the page shows text matching `re`: right away if it
 * already does, else on the first added text or typed input that matches.
 * Pages without it pay for one observer that reads only new nodes.
 */
export function whenText(re: RegExp, start: () => void): () => void {
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    observer.disconnect();
    document.removeEventListener('input', onInput, true);
    start();
  };
  const onInput = (e: Event) => {
    const data = (e as InputEvent).data;
    const t = e.composedPath()[0];
    const value = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement ? t.value : '';
    if ((data && re.test(data)) || re.test(value)) finish();
  };
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') {
        if (re.test((r.target as CharacterData).data)) return finish();
        continue;
      }
      for (const n of r.addedNodes) if (re.test(n.textContent ?? '')) return finish();
    }
  });
  if (re.test(document.documentElement.textContent ?? '')) {
    finish();
  } else {
    observer.observe(document, { childList: true, subtree: true, characterData: true });
    document.addEventListener('input', onInput, true);
  }
  return () => {
    done = true;
    observer.disconnect();
    document.removeEventListener('input', onInput, true);
  };
}
