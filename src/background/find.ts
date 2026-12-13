import { ext } from '@/shared/browser';

/** Opens the Persian find bar in a tab; it is injected only when asked. */
export async function openFind(tabId: number): Promise<void> {
  const tab = await ext.tabs.get(tabId);
  if (!/^(https?|file):/.test(tab.url ?? '')) throw new Error('روی این صفحه نمی‌شود جست‌وجو کرد.');
  await ext.scripting.executeScript({ target: { tabId }, files: ['content/find.js'] });
}
