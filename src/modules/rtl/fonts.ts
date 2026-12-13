import { ext } from '@/shared/browser';
import { FONTS, type FontName } from '@/shared/settings';

let loaded: { name: FontName; face: FontFace } | null = null;
let seq = 0;

/**
 * Load only the selected font, lazily, via the FontFace API. The previous face
 * is swapped out only once the new one is ready, so switching never flashes.
 */
export async function useFont(name: FontName): Promise<void> {
  if (loaded?.name === name) return;
  const ticket = ++seq;
  const spec = FONTS[name];
  const face = new FontFace(name, `url("${ext.runtime.getURL(spec.file)}") format("woff2")`, {
    weight: spec.weight,
  });
  try {
    await face.load();
  } catch {
    return;
  }
  if (ticket !== seq) return;
  releaseFont();
  document.fonts.add(face);
  loaded = { name, face };
}

export function releaseFont(): void {
  if (loaded) document.fonts.delete(loaded.face);
  loaded = null;
}
