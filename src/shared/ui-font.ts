import { PageFace } from './page-face';
import { uiStore } from './settings';

/**
 * The font of WebPod's own interface, Vazirmatn unless the user picks another
 * one in Settings → Appearance. Extension pages and every box WebPod draws on
 * a page (translation, find, prices, picker, screenshot) use the same family.
 */
export const UI_FAMILY = 'WebPod UI';
export const UI_STACK = `"${UI_FAMILY}", Vazirmatn, Tahoma, system-ui, sans-serif`;

type Win = Window & { __webpodUiFont?: boolean };

/**
 * Registers the interface font in this document, once per page even when
 * several WebPod scripts draw boxes, and follows changes. Fonts declared inside
 * a shadow root are ignored, so the font goes on the document; it comes from
 * bytes, because pages can't load the extension's files.
 */
export function useUiFont(): void {
  const w = window as Win;
  if (w.__webpodUiFont) return;
  w.__webpodUiFont = true;
  const face = new PageFace(UI_FAMILY);
  const apply = (font: string) => void face.use(font as Parameters<PageFace['use']>[0]).catch(() => {});
  void uiStore.load().then((s) => apply(s.font));
  uiStore.watch((s) => apply(s.font));
}
