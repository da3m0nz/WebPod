import { ref } from 'vue';
import { ext } from '@/shared/browser';
import { customFontFaces, listCustomFonts, type CustomFontInfo } from '@/shared/custom-fonts';

/** The uploaded fonts, kept in step with storage across extension pages. */
const fonts = ref<CustomFontInfo[]>([]);
let started = false;

export function useCustomFonts() {
  if (!started) {
    started = true;
    const refresh = () => void listCustomFonts().then((list) => (fonts.value = list));
    refresh();
    ext.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && 'customFonts' in changes) refresh();
    });
  }
  return fonts;
}

const previews = new Set<string>();

/** Registers an added font for previews on extension pages. */
export async function previewCustomFont(info: CustomFontInfo, family: string): Promise<void> {
  if (previews.has(info.id)) return;
  previews.add(info.id);
  for (const f of await customFontFaces(info.id)) {
    document.fonts.add(new FontFace(family, f.src, { ...(f.range ? { unicodeRange: f.range } : {}), ...(f.weight ? { weight: f.weight } : {}) }));
  }
}
