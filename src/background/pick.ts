import { ext } from '@/shared/browser';
import { pickStore } from '@/shared/settings';

/**
 * Picking a part of a page: the picker is injected only when asked (activeTab
 * from the menu, shortcut or popup). A part picked for right-to-left is saved
 * for the site; a part picked for translation is translated once.
 */

export type PickMode = 'rtl' | 'translate';
type Win = Window & { __webpodPick(mode: PickMode): Promise<string | null> };

export async function pickPart(tabId: number, mode: PickMode): Promise<void> {
  const tab = await ext.tabs.get(tabId);
  if (!/^(https?|file):/.test(tab.url ?? '')) throw new Error('روی این صفحه نمی‌شود بخشی را انتخاب کرد.');
  await ext.scripting.executeScript({ target: { tabId }, files: ['content/pick.js'] });
  const [res] = await ext.scripting.executeScript({
    target: { tabId },
    func: (m: PickMode) => (window as unknown as Win).__webpodPick(m),
    args: [mode],
  });
  const selector = res?.result as string | null | undefined;
  if (!selector) return;
  if (mode === 'translate') {
    await ext.tabs.sendMessage(tabId, { type: 'translate:element' }).catch(() => {});
    return;
  }
  const host = new URL(tab.url!).hostname;
  const s = await pickStore.load();
  const list = s.sites[host] ?? [];
  if (!list.includes(selector)) await pickStore.save({ sites: { ...s.sites, [host]: [...list, selector] } });
}
