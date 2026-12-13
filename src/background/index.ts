import { ext } from '@/shared/browser';
import type { CaptureMode, TabCommand } from '@/shared/messages';
import { serve } from '@/shared/rpc';
import { rtlStore } from '@/shared/settings';
import { capture } from './capture';
import { exportChat } from './chat';
import { pickPart, type PickMode } from './pick';
import { refreshUsage, saveSnapshot, setupUsage } from './usage';
import { dictionary, translate, translateImage } from './translate';

/**
 * Service worker. It wakes only for install, menus, shortcuts and messages;
 * page features live in content scripts.
 */

// ── RTL fix on user-added sites ─────────────────────────────────────────────

const CUSTOM_SCRIPT_ID = 'rtl-custom-sites';

async function syncCustomSites(patterns: string[]): Promise<void> {
  const granted: string[] = [];
  for (const p of patterns) if (await ext.permissions.contains({ origins: [p] })) granted.push(p);
  const existing = await ext.scripting.getRegisteredContentScripts({ ids: [CUSTOM_SCRIPT_ID] });
  if (existing.length) await ext.scripting.unregisterContentScripts({ ids: [CUSTOM_SCRIPT_ID] });
  if (granted.length) {
    await ext.scripting.registerContentScripts([{ id: CUSTOM_SCRIPT_ID, matches: granted, js: ['content/rtl.js'], runAt: 'document_idle' }]);
  }
}

rtlStore.watch((s) => void syncCustomSites(s.customSites).catch(console.warn));

// ── menus ───────────────────────────────────────────────────────────────────

const MENUS: chrome.contextMenus.CreateProperties[] = [
  { id: 'translate-selection', title: 'ترجمه‌ی «%s»', contexts: [chrome.contextMenus.ContextType.SELECTION] },
  { id: 'translate-page', title: 'ترجمه‌ی این صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'capture-region', title: 'اسکرین‌شات از یک ناحیه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'capture-page', title: 'اسکرین‌شات از تمام صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'translate-field', title: 'ترجمه‌ی نوشته‌ی این کادر', contexts: [chrome.contextMenus.ContextType.EDITABLE] },
  { id: 'pick-translate', title: 'ترجمه‌ی یک بخش از صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'pick-rtl', title: 'راست‌چین کردن یک بخش از صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'fixer-tidy', title: 'مرتب کردن نوشته‌ی فارسی', contexts: [chrome.contextMenus.ContextType.EDITABLE] },
  { id: 'fixer-layout', title: 'تبدیل حروف (sghl ← سلام)', contexts: [chrome.contextMenus.ContextType.EDITABLE] },
];

function createMenus() {
  ext.contextMenus.removeAll(() => {
    for (const m of MENUS) ext.contextMenus.create({ ...m, documentUrlPatterns: ['http://*/*', 'https://*/*', 'file:///*'] });
  });
}

async function onInstallOrStart() {
  createMenus();
  await syncCustomSites((await rtlStore.load()).customSites).catch(console.warn);
}

ext.runtime.onInstalled.addListener((details) => {
  void onInstallOrStart();
  if (details.reason === 'install') void ext.runtime.openOptionsPage();
});
ext.runtime.onStartup.addListener(() => void onInstallOrStart());

const sendTab = (tabId: number, cmd: TabCommand) => ext.tabs.sendMessage(tabId, cmd).catch(() => {});

function runCapture(mode: CaptureMode, tabId?: number) {
  capture(mode, tabId).catch((err: unknown) => console.warn('capture failed', err));
}

function runPick(tabId: number, mode: PickMode) {
  pickPart(tabId, mode).catch((err: unknown) => console.warn('pick failed', err));
}

ext.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  if (info.menuItemId === 'translate-selection') void sendTab(tab.id, { type: 'translate:selection' });
  else if (info.menuItemId === 'translate-page') void sendTab(tab.id, { type: 'translate:page' });
  else if (info.menuItemId === 'capture-region') runCapture('region', tab.id);
  else if (info.menuItemId === 'capture-page') runCapture('page', tab.id);
  else if (info.menuItemId === 'translate-field') void sendTab(tab.id, { type: 'translate:field' });
  else if (info.menuItemId === 'pick-translate') runPick(tab.id, 'translate');
  else if (info.menuItemId === 'pick-rtl') runPick(tab.id, 'rtl');
  else if (info.menuItemId === 'fixer-tidy') void sendTab(tab.id, { type: 'fixer:run', mode: 'tidy' });
  else if (info.menuItemId === 'fixer-layout') void sendTab(tab.id, { type: 'fixer:run', mode: 'layout' });
});

// ── shortcuts ───────────────────────────────────────────────────────────────

ext.commands.onCommand.addListener(async (command, tab) => {
  if (command === 'toggle-rtl') {
    const s = await rtlStore.load();
    await rtlStore.save({ enabled: !s.enabled });
  } else if (command === 'capture-region') {
    runCapture('region', tab?.id);
  } else if (command === 'translate-page' && tab?.id) {
    void sendTab(tab.id, { type: 'translate:page' });
  } else if (command === 'translate-field' && tab?.id) {
    void sendTab(tab.id, { type: 'translate:field' });
  } else if (command === 'pick-rtl' && tab?.id) {
    runPick(tab.id, 'rtl');
  } else if (command === 'fix-text' && tab?.id) {
    void sendTab(tab.id, { type: 'fixer:run', mode: 'tidy' });
  }
});

// ── messages ────────────────────────────────────────────────────────────────

serve({
  translate: (req) => translate(req),
  dictionary: async (req) => ({ entries: await dictionary(req.word, req.source, req.target) }),
  capture: (req) => {
    // Reply at once: the popup closes while the user picks a region.
    runCapture(req.mode, req.tabId);
  },
  'usage:report': (req) => saveSnapshot(req.snapshot),
  'usage:refresh': () => refreshUsage(),
  'chat:export': (req) => exportChat(req.tabId, req.format),
  pick: (req) => {
    // Reply at once: the popup closes while the user picks.
    runPick(req.tabId, req.mode);
  },
  'image:translate': (req) => translateImage(req.dataUrl, req.target),
  'rtl:state': (req, sender) => {
    if (sender.tab?.id !== undefined) void ext.action.setBadgeText({ tabId: sender.tab.id, text: req.active ? '•' : '' });
  },
});

void ext.action.setBadgeBackgroundColor({ color: '#B65432' });
setupUsage();
