import { UI_STACK, useUiFont } from '@/shared/ui-font';
export {};

/**
 * Injected on demand into the tab being captured (never at page load).
 * Exposes two helpers on window for the background to call.
 */

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Let the user drag a rectangle. Resolves with viewport coordinates, or null on Escape. */
function pickRegion(): Promise<(Rect & { viewportWidth: number }) | null> {
  return new Promise((resolve) => {
    useUiFont();
    const host = document.createElement('webpod-capture');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
    const shadow = host.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `<style>
      .layer{position:fixed;inset:0;cursor:crosshair;background:rgba(0,0,0,.35)}
      .box{position:fixed;pointer-events:none;border:1.5px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.35);background:transparent;display:none}
      .hint{position:fixed;pointer-events:none;top:16px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:8px;background:#1f1e1c;color:#f2f1ec;
        font:13px/1.6 ${UI_STACK};direction:rtl}
    </style><div class="layer"></div><div class="box"></div><div class="hint">برای انتخاب ناحیه بکشید · Esc برای لغو</div>`;
    const layer = shadow.querySelector<HTMLElement>('.layer')!;
    const box = shadow.querySelector<HTMLElement>('.box')!;
    const hint = shadow.querySelector<HTMLElement>('.hint')!;
    let start: { x: number; y: number } | null = null;
    let rect: Rect = { x: 0, y: 0, width: 0, height: 0 };

    const finish = async (result: Rect | null) => {
      removeEventListener('keydown', onKey, true);
      host.remove();
      await frame(); // make sure the overlay is gone from the next capture
      resolve(result && result.width > 4 && result.height > 4 ? { ...result, viewportWidth: innerWidth } : null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void finish(null);
      }
    };
    addEventListener('keydown', onKey, true);
    layer.addEventListener('mousedown', (e) => {
      start = { x: e.clientX, y: e.clientY };
      layer.style.background = 'transparent';
      hint.style.display = 'none';
      box.style.display = 'block';
    });
    layer.addEventListener('mousemove', (e) => {
      if (!start) return;
      rect = {
        x: Math.min(start.x, e.clientX),
        y: Math.min(start.y, e.clientY),
        width: Math.abs(e.clientX - start.x),
        height: Math.abs(e.clientY - start.y),
      };
      Object.assign(box.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    });
    layer.addEventListener('mouseup', () => void finish(start ? rect : null));
    document.documentElement.append(host);
  });
}

/** Helpers for stitching a full-page capture by scrolling the window. */
const hidden: { el: HTMLElement; value: string }[] = [];
let scrollOrigin = { x: 0, y: 0 };
let behavior = '';

const page = {
  measure() {
    scrollOrigin = { x: scrollX, y: scrollY };
    behavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    const el = document.scrollingElement ?? document.documentElement;
    return { width: innerWidth, height: el.scrollHeight, viewport: innerHeight, dpr: devicePixelRatio };
  },
  async scrollTo(y: number) {
    scrollTo(0, y);
    await frame();
    await sleep(80); // lazy images and scroll-linked effects
    return scrollY;
  },
  /** After the first frame, fixed and sticky bars would repeat in every slice: hide them. */
  hideFixed() {
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const pos = getComputedStyle(el).position;
      if (pos === 'fixed' || pos === 'sticky') {
        hidden.push({ el, value: el.style.getPropertyValue('visibility') });
        el.style.setProperty('visibility', 'hidden', 'important');
      }
    }
  },
  restore() {
    for (const { el, value } of hidden.splice(0)) {
      if (value) el.style.setProperty('visibility', value);
      else el.style.removeProperty('visibility');
    }
    scrollTo(scrollOrigin.x, scrollOrigin.y);
    document.documentElement.style.scrollBehavior = behavior;
  },
};

Object.assign(window, { __webpodPickRegion: pickRegion, __webpodPage: page });
