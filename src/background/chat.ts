import { ext } from '@/shared/browser';
import type { ChatFormat } from '@/shared/messages';

/**
 * Chat export: a helper script reads the open conversation (only when asked,
 * through activeTab), then the background saves it as Markdown, as a Word
 * document, or opens the print page for PDF.
 */

type Built = { title: string; markdown: string; html: string; rtl: boolean };
export const PRINT_KEY = 'chatPrint';

const toBase64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

/** A safe file name from the chat title. */
const fileName = (title: string, ext: string) =>
  `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'chat'}.${ext}`;

const download = (data: string, mime: string, filename: string) =>
  ext.downloads.download({ url: `data:${mime};base64,${toBase64(data)}`, filename });

/** Word opens HTML saved as .doc and keeps dir, fonts and tables. */
function wordDocument(c: Built): string {
  const dir = c.rtl ? 'rtl' : 'ltr';
  const align = c.rtl ? 'right' : 'left';
  return `﻿<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="${c.rtl ? 'fa' : 'en'}" dir="${dir}">
<head><meta charset="utf-8"><title>${escapeHtml(c.title)}</title>
<style>
body { font-family: Vazirmatn, Tahoma, Arial, sans-serif; font-size: 12pt; line-height: 1.7; direction: ${dir}; text-align: ${align}; }
h1 { font-size: 18pt; } h3 { font-size: 11pt; color: #9c3f24; margin: 18pt 0 4pt; }
pre, code { font-family: Consolas, "Courier New", monospace; direction: ltr; text-align: left; }
pre { background: #f4f2ef; padding: 8pt; white-space: pre-wrap; }
table { border-collapse: collapse; } td, th { border: 1px solid #ccc; padding: 4pt 6pt; }
.user .body { background: #f6f1ed; padding: 6pt 10pt; }
</style></head>
<body dir="${dir}"><h1>${escapeHtml(c.title)}</h1>
${c.html}
</body></html>`;
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function exportChat(tabId: number, format: ChatFormat): Promise<void> {
  await ext.scripting.executeScript({ target: { tabId }, files: ['content/chat.js'] });
  const [res] = await ext.scripting.executeScript({
    target: { tabId },
    func: () => (window as unknown as { __webpodChat(): Built }).__webpodChat(),
  });
  const chat = res?.result as Built | undefined;
  if (!chat?.markdown.trim()) throw new Error('گفتگویی در این صفحه پیدا نشد.');

  if (format === 'md') {
    await download(chat.markdown, 'text/markdown;charset=utf-8', fileName(chat.title, 'md'));
  } else if (format === 'doc') {
    await download(wordDocument(chat), 'application/msword', fileName(chat.title, 'doc'));
  } else {
    await ext.storage.session.set({ [PRINT_KEY]: chat });
    const tab = await ext.tabs.get(tabId);
    await ext.tabs.create({ url: ext.runtime.getURL('ui/print/index.html'), index: tab.index + 1 });
  }
}
