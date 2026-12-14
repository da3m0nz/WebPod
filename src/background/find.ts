import { ext } from '@/shared/browser';
import type { TabCommand } from '@/shared/messages';

/** Opens the Persian find bar in a tab; it is injected only when asked. */
export async function openFind(tabId: number): Promise<void> {
  const tab = await ext.tabs.get(tabId);
  if (!/^(https?|file):/.test(tab.url ?? '')) throw new Error('روی این صفحه نمی‌شود جست‌وجو کرد.');
  await ext.scripting.executeScript({ target: { tabId }, files: ['content/find.js'] });
}

/** The «number to words» card beside a selected number; injected only when asked. */
export async function showNumber(tabId: number, frameId: number, text: string): Promise<void> {
  await ext.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: ['content/numbers.js'] });
  await ext.tabs.sendMessage(tabId, { type: 'numbers:show', text } satisfies TabCommand, { frameId });
}
