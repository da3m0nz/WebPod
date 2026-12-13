import { assetUrl } from '@/shared/browser';

/**
 * WebPod's in-page UI lives in one shadow root, so page CSS can't touch it and
 * its CSS can't touch the page. Created on first use only.
 */

const FONT_FAMILY = 'WebPod UI';
let fontLoaded = false;

/** Fonts declared inside a shadow root are ignored by Chrome, so register on the document. */
function loadFont(): void {
  if (fontLoaded) return;
  fontLoaded = true;
  const face = new FontFace(FONT_FAMILY, `url("${assetUrl('fonts/vazir/variable/Vazirmatn[wght].woff2')}")`, { weight: '100 900' });
  void face.load().then(() => document.fonts.add(face), () => {});
}

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.root {
  --bg: #fbfaf7; --text: #1f1e1c; --text-2: #6e6d66; --border: #d9d6cc; --hover: #e8e5dc; --chip: rgb(31 30 28 / .05);
  --primary: #1f1e1c; --on-primary: #f2f1ec;
  font: 400 14px/1.7 "${FONT_FAMILY}", Tahoma, system-ui, sans-serif; color: var(--text);
}
@media (prefers-color-scheme: dark) {
  .root { --bg: #14140f; --text: #f2f1ec; --text-2: #a0a098; --border: #34332e; --hover: #2a2925; --chip: rgb(242 241 236 / .06); --primary: #f2f1ec; --on-primary: #1f1e1c; }
}
.icon {
  position: absolute; width: 28px; height: 28px; border: 0; border-radius: 8px; padding: 0; cursor: pointer;
  background: var(--primary); display: grid; place-items: center; box-shadow: 0 1px 2px rgba(0,0,0,.08);
}
.icon svg { width: 16px; height: 16px; }
.bubble {
  position: absolute; width: min(360px, calc(100vw - 24px)); background: var(--bg); border: 1px solid var(--border);
  border-radius: 14px; box-shadow: 0 4px 16px rgba(0,0,0,.08); direction: rtl; overflow: hidden;
}
.head { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; color: var(--text-2); font-size: 12.5px; border-bottom: 1px solid var(--border); }
.head span { flex: 1; }
.body { padding: 10px 14px 12px; max-height: 320px; overflow: auto; font-size: 15px; line-height: 1.8; white-space: pre-wrap; unicode-bidi: plaintext; }
.muted { color: var(--text-2); }
.dict { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--border); font-size: 13px; color: var(--text-2); white-space: normal; }
.dict b { color: var(--text); font-weight: 500; }
.actions { display: flex; gap: 4px; padding: 0 8px 8px; }
button.ghost {
  height: 28px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: var(--text-2);
  font: inherit; font-size: 13px; cursor: pointer;
}
button.ghost:hover { background: var(--hover); color: var(--text); }
.pill {
  position: fixed; bottom: 16px; left: 16px; display: flex; align-items: center; gap: 4px; padding: 4px 4px 4px 12px;
  background: var(--bg); border: 1px solid var(--border); border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.08);
  direction: rtl; font-size: 13px; max-width: calc(100vw - 32px);
}
.pill span { padding-inline: 8px 4px; }
.spin { display: inline-block; width: 12px; height: 12px; border: 2px solid var(--border); border-top-color: var(--text-2); border-radius: 50%; animation: s .8s linear infinite; vertical-align: -2px; margin-inline-end: 6px; }
@keyframes s { to { transform: rotate(360deg); } }
`;

/** The WebPod mark: a window with right-aligned lines. */
const POD_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5" width="17" height="14" rx="3" fill="currentColor"/><rect x="8" y="10" width="9.5" height="1.8" rx=".9" fill="var(--primary)"/><rect x="11" y="13.6" width="6.5" height="1.8" rx=".9" fill="var(--primary)"/></svg>';

let host: HTMLElement | null = null;
let root: HTMLElement | null = null;

export function uiRoot(): HTMLElement {
  if (root && host?.isConnected) return root;
  loadFont();
  host = document.createElement('webpod-ui');
  host.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = CSS;
  root = document.createElement('div');
  root.className = 'root';
  shadow.append(style, root);
  document.documentElement.append(host);
  return root;
}

export const isOwnUi = (target: EventTarget | null) => target instanceof Node && !!host && (target === host || host.contains(target));

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function podIcon(): HTMLElement {
  const span = el('span');
  span.style.color = 'var(--on-primary)';
  span.append(document.importNode(new DOMParser().parseFromString(POD_SVG, 'image/svg+xml').documentElement, true));
  return span;
}
