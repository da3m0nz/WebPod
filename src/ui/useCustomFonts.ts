import { ref } from 'vue';
import { ext } from '@/shared/browser';
import { customFontData, listCustomFonts, type CustomFontInfo } from '@/shared/custom-fonts';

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

/** Registers an uploaded font for previews on extension pages. */
export async function previewCustomFont(info: CustomFontInfo, family: string): Promise<void> {
  if (previews.has(info.id)) return;
  previews.add(info.id);
  const data = await customFontData(info.id);
  if (data) document.fonts.add(new FontFace(family, data));
}
