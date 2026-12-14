import { pickStore, type PickSettings } from '@/shared/settings';
import { pickedCss } from './selector';

/**
 * Parts of a page the user picked for right-to-left: one stylesheet, no DOM
 * walking. Works on any site, and on content the site adds later.
 */

const host = location.hostname;
let sheet: CSSStyleSheet | null = null;

const valid = (sel: string) => {
  try {
    document.createDocumentFragment().querySelector(sel);
    return true;
  } catch {
    return false;
  }
};

function apply(s: PickSettings) {
  const css = pickedCss((s.sites[host] ?? []).filter(valid));
  if (!css && !sheet) return;
  sheet ??= new CSSStyleSheet();
  try {
    sheet.replaceSync(css);
  } catch {
    return; // a selector the browser rejects
  }
  const has = document.adoptedStyleSheets.includes(sheet);
  if (css && !has) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  else if (!css && has) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== sheet);
}

if (location.protocol !== 'chrome-extension:') {
  void pickStore.load().then(apply);
  pickStore.watch(apply);
}
