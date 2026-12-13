import { uiStore, type UiSettings } from '@/shared/settings';

/** Applies the chosen theme and accent to an extension page, and follows changes. */
export function useAppearance(): void {
  const set = (s: UiSettings) => {
    const html = document.documentElement;
    html.dataset.theme = s.theme;
    html.dataset.accent = s.accent;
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
