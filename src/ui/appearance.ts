import { PageFace } from '@/shared/page-face';
import { uiStore, type UiSettings } from '@/shared/settings';
import { UI_FAMILY } from '@/shared/ui-font';

/** Applies the chosen theme, accent and interface font to an extension page, and follows changes. */
export function useAppearance(): void {
  const face = new PageFace(UI_FAMILY);
  const set = (s: UiSettings) => {
    const html = document.documentElement;
    html.dataset.theme = s.theme;
    html.dataset.accent = s.accent;
    // Vazirmatn is the page's own @font-face; another choice is registered as "WebPod UI".
    void face.use(s.font === 'Vazirmatn' ? null : s.font).catch(() => {});
  };
  // Remembered copy first, so the page doesn't flash before storage answers.
  const cached = localStorage.getItem('wp-ui');
  if (cached) set(uiStore.normalize(JSON.parse(cached)));
  const save = (s: UiSettings) => {
    set(s);
    localStorage.setItem('wp-ui', JSON.stringify(s));
  };
  void uiStore.load().then(save);
  uiStore.watch(save);
}
