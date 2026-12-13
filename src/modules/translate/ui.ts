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
  --bg: #ffffff; --bg-2: #f7f8f5; --text: #1b1d1a; --text-2: #5f635c; --border: #e3e5df; --hover: #eef0eb;
  --accent: #b65432; --accent-strong: #8a3a20; --accent-soft: #fbebe3; --on-accent: #ffffff;
  font: 400 14px/1.7 "${FONT_FAMILY}", Tahoma, system-ui, sans-serif; color: var(--text);
}
@media (prefers-color-scheme: dark) {
  .root {
    --bg: #1a1d1a; --bg-2: #212521; --text: #eef0ec; --text-2: #a5aaa2; --border: #2e332e; --hover: #282c28;
    --accent: #ef8f68; --accent-strong: #fbcdb7; --accent-soft: rgb(239 143 104 / .14); --on-accent: #1f0b04;
  }
}
.icon {
  position: absolute; width: 32px; height: 32px; border: 0; border-radius: 10px; padding: 0; cursor: pointer;
  background: var(--accent); color: var(--on-accent); display: grid; place-items: center;
  box-shadow: 0 2px 8px rgb(20 60 40 / .25); transition: transform .12s;
}
.icon:hover { transform: scale(1.06); }
.icon svg { width: 18px; height: 18px; }
.bubble {
  position: absolute; width: min(380px, calc(100vw - 24px)); background: var(--bg); border: 1px solid var(--border);
  border-radius: 16px; box-shadow: 0 12px 36px rgb(0 0 0 / .16), 0 2px 6px rgb(0 0 0 / .06); direction: rtl; overflow: hidden;
}
.head {
  display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 14px; font-size: 12.5px; font-weight: 500;
  color: var(--accent-strong); background: var(--accent-soft); border-bottom: 1px solid var(--border);
}
.head span { flex: 1; }
.body { padding: 12px 16px 14px; max-height: 320px; overflow: auto; font-size: 15px; line-height: 1.9; white-space: pre-wrap; unicode-bidi: plaintext; }
.muted { color: var(--text-2); }
.dict { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: var(--bg-2); font-size: 13px; color: var(--text-2); white-space: normal; }
.dict b { color: var(--text); font-weight: 600; }
.actions { display: flex; gap: 4px; padding: 0 10px 10px; }
button.ghost {
  height: 30px; padding: 0 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); color: var(--text-2);
  font: inherit; font-size: 12.5px; cursor: pointer;
}
button.ghost:hover { background: var(--hover); color: var(--text); }
.pill {
  position: fixed; bottom: 20px; left: 20px; display: flex; align-items: center; gap: 6px; padding: 6px 6px 6px 14px;
  background: var(--bg); border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 12px 36px rgb(0 0 0 / .16);
  direction: rtl; font-size: 13px; max-width: calc(100vw - 40px);
}
.pill span { padding-inline: 8px 4px; }
.spin { display: inline-block; width: 13px; height: 13px; border: 2px solid var(--accent-soft); border-top-color: var(--accent); border-radius: 50%; animation: s .8s linear infinite; vertical-align: -2px; margin-inline-end: 6px; }
@keyframes s { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } .icon { transition: none; } }
`;

/** The WebPod mark: a window with right-aligned lines. */
const POD_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5" width="17" height="14" rx="3" fill="currentColor"/><rect x="8" y="10" width="9.5" height="1.8" rx=".9" fill="var(--accent)"/><rect x="11" y="13.6" width="6.5" height="1.8" rx=".9" fill="var(--accent)"/></svg>';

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
  span.style.color = 'var(--on-accent)';
  span.append(document.importNode(new DOMParser().parseFromString(POD_SVG, 'image/svg+xml').documentElement, true));
  return span;
}
