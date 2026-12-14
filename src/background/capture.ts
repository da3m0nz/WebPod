import { ext } from '@/shared/browser';
import { saveCapture } from '@/shared/idb';
import type { CaptureMode } from '@/shared/messages';
import { captureStore } from '@/shared/settings';

/**
 * Screenshots. The tab gets a helper script only when a capture starts
 * (activeTab), so pages pay nothing for this feature otherwise.
 */

type PageHelper = {
  measure(): { width: number; height: number; viewport: number; dpr: number };
  scrollTo(y: number): Promise<number>;
  hideFixed(): void;
  restore(): void;
};
type Win = Window & { __webpodPickRegion(): Promise<{ x: number; y: number; width: number; height: number; viewportWidth: number } | null>; __webpodPage: PageHelper };

/** Chrome allows two captureVisibleTab calls per second. */
const CAPTURE_GAP_MS = 550;
/** Canvas height limit in device pixels. */
const MAX_HEIGHT = 30_000;

let lastCapture = 0;
async function grab(windowId: number): Promise<ImageBitmap> {
  const wait = lastCapture + CAPTURE_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCapture = Date.now();
  const dataUrl = await ext.tabs.captureVisibleTab(windowId, { format: 'png' });
  return createImageBitmap(await (await fetch(dataUrl)).blob());
}

async function run<T>(tabId: number, fn: (...args: never[]) => T | Promise<T>, args: unknown[] = []): Promise<T> {
  const [res] = await ext.scripting.executeScript({ target: { tabId }, func: fn as () => T, args: args as [] });
  return res?.result as T;
}

async function inject(tabId: number) {
  await ext.scripting.executeScript({ target: { tabId }, files: ['content/capture.js'] });
}

async function captureRegion(tab: chrome.tabs.Tab): Promise<Blob | null> {
  await inject(tab.id!);
  const rect = await run(tab.id!, () => (window as unknown as Win).__webpodPickRegion());
  if (!rect) return null;
  const shot = await grab(tab.windowId);
  const scale = shot.width / rect.viewportWidth; // image pixels per CSS pixel
  const canvas = new OffscreenCanvas(Math.round(rect.width * scale), Math.round(rect.height * scale));
  canvas.getContext('2d')!.drawImage(shot, -Math.round(rect.x * scale), -Math.round(rect.y * scale));
  return canvas.convertToBlob({ type: 'image/png' });
}

async function captureVisible(tab: chrome.tabs.Tab): Promise<Blob> {
  const shot = await grab(tab.windowId);
  const canvas = new OffscreenCanvas(shot.width, shot.height);
  canvas.getContext('2d')!.drawImage(shot, 0, 0);
  return canvas.convertToBlob({ type: 'image/png' });
}

async function captureFullPage(tab: chrome.tabs.Tab): Promise<Blob> {
  const tabId = tab.id!;
  await inject(tabId);
  const m = await run(tabId, () => (window as unknown as Win).__webpodPage.measure());
  const cssHeight = Math.min(m.height, Math.floor(MAX_HEIGHT / m.dpr));
  let canvas: OffscreenCanvas | null = null;
  try {
    let y = 0;
    for (let i = 0; y < cssHeight; i++) {
      const target = Math.min(y, Math.max(0, cssHeight - m.viewport));
      const actual = await run(tabId, (to: number) => (window as unknown as Win).__webpodPage.scrollTo(to), [target]);
      if (i === 1) await run(tabId, () => (window as unknown as Win).__webpodPage.hideFixed());
      const shot = await grab(tab.windowId);
      canvas ??= new OffscreenCanvas(shot.width, Math.round(cssHeight * (shot.width / m.width)));
      const scale = shot.width / m.width;
      canvas.getContext('2d')!.drawImage(shot, 0, Math.round(actual * scale));
      if (actual + m.viewport >= cssHeight) break;
      y = actual + m.viewport;
    }
  } finally {
    await run(tabId, () => (window as unknown as Win).__webpodPage.restore()).catch(() => {});
  }
  return canvas!.convertToBlob({ type: 'image/png' });
}

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');

export async function capture(mode: CaptureMode, tabId?: number): Promise<void> {
  const tab = tabId !== undefined ? await ext.tabs.get(tabId) : (await ext.tabs.query({ active: true, currentWindow: true }))[0];
  if (!tab?.id) throw new Error('زبانه‌ای برای گرفتن تصویر پیدا نشد.');
  if (!/^(https?|file):/.test(tab.url ?? 'https:')) throw new Error('از صفحه‌های داخلی مرورگر نمی‌شود تصویر گرفت.');

  // A delay lets the user open a menu or hover first; the toolbar badge counts down.
  const { delay } = await captureStore.load();
  if (delay && mode !== 'region') {
    for (let s = delay; s > 0; s--) {
      await ext.action.setBadgeText({ tabId: tab.id, text: String(s) });
      await new Promise((r) => setTimeout(r, 1000));
    }
    await ext.action.setBadgeText({ tabId: tab.id, text: '' });
  }

  const blob = mode === 'region' ? await captureRegion(tab) : mode === 'visible' ? await captureVisible(tab) : await captureFullPage(tab);
  if (!blob) return;

  const settings = await captureStore.load();
  const title = tab.title ?? 'screenshot';
  if (!settings.openEditor) {
    const reader = new FileReader();
    const dataUrl = await new Promise<string>((r) => {
      reader.onload = () => r(reader.result as string);
      reader.readAsDataURL(blob);
    });
    await ext.downloads.download({ url: dataUrl, filename: `webpod-${stamp()}.png` });
    return;
  }
  const id = crypto.randomUUID();
  await saveCapture({ id, blob, title, url: tab.url ?? '', createdAt: Date.now() });
  await ext.tabs.create({ url: ext.runtime.getURL(`ui/editor/index.html#${id}`), index: tab.index + 1 });
}
