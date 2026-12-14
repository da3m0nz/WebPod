import { ext } from '@/shared/browser';
import type { CaptureMode, TabCommand } from '@/shared/messages';
import { serve } from '@/shared/rpc';
import { toBase64 } from '@/shared/custom-fonts';
import { FONTS, type FontName } from '@/shared/fonts';
import { rtlStore, type RtlSettings } from '@/shared/settings';
import { ALL_SITES, allMatches } from '@/modules/rtl/sites';
import { capture } from './capture';
import { exportChat } from './chat';
import { openFind, showNumber } from './find';
import { ask, summarize } from './assist';
import { addressEnglish, checkOnline, rewrite } from './write';
import { checkForUpdate, setupUpdates } from './update';
import { insertPrompt } from './prompt';
import { pickPart, type PickMode } from './pick';
import { refreshUsage, saveSnapshot, setupUsage } from './usage';
import { dictionary, translate, translateImage } from './translate';

/**
 * Service worker. It wakes only for install, menus, shortcuts and messages;
 * page features live in content scripts.
 */

// ── RTL fix on user-added sites, or on every site ───────────────────────────

const CUSTOM_SCRIPT_ID = 'rtl-custom-sites';
const ALL_SCRIPT_ID = 'rtl-all-sites';


/**
 * The built-in sites get content/rtl.js from the manifest. Other sites get it
 * from a registered script: every site (minus the built-in ones) when
 * "everywhere" is on and allowed, else the user's own sites.
 */
async function syncRtlScripts(s: RtlSettings): Promise<void> {
  const ids = [CUSTOM_SCRIPT_ID, ALL_SCRIPT_ID];
  const existing = await ext.scripting.getRegisteredContentScripts({ ids });
  if (existing.length) await ext.scripting.unregisterContentScripts({ ids: existing.map((x) => x.id) });
  const base = { js: ['content/rtl.js'], runAt: 'document_start' as const };
  if (s.everywhere && (await ext.permissions.contains({ origins: [ALL_SITES] }))) {
    await ext.scripting.registerContentScripts([{ ...base, id: ALL_SCRIPT_ID, matches: [ALL_SITES], excludeMatches: allMatches() }]);
    return;
  }
  const granted: string[] = [];
  for (const p of s.customSites) if (await ext.permissions.contains({ origins: [p] })) granted.push(p);
  if (granted.length) await ext.scripting.registerContentScripts([{ ...base, id: CUSTOM_SCRIPT_ID, matches: granted }]);
}

let rtlSync = Promise.resolve();
const resyncRtl = (s?: RtlSettings) => {
  // One at a time: overlapping runs would register the same id twice.
  rtlSync = rtlSync.then(async () => syncRtlScripts(s ?? (await rtlStore.load()))).catch(console.warn);
};
rtlStore.watch((s) => resyncRtl(s));
ext.permissions.onRemoved.addListener(() => resyncRtl());
ext.permissions.onAdded.addListener(() => resyncRtl());

// ── toolbar icon: grey on a tab where the RTL fix is off ───────────────────

const iconSet = (prefix: string) => Object.fromEntries([16, 32, 48, 128].map((n) => [n, `icons/${prefix}${n}.png`]));
const ICON_ON = iconSet('');
const ICON_OFF = iconSet('off-');

function paintTab(tabId: number, active: boolean) {
  void ext.action.setIcon({ tabId, path: active ? ICON_ON : ICON_OFF }).catch(() => {});
  void ext.action.setBadgeText({ tabId, text: active ? '•' : '' }).catch(() => {});
}

// A new page starts from the normal icon; the page's RTL script reports its own state.
ext.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading' && info.url) {
    void ext.action.setIcon({ tabId, path: ICON_ON }).catch(() => {});
    void ext.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  }
});

// ── bundled font bytes for content scripts ──────────────────────────────────

const fontBytes = new Map<string, Promise<{ b64: string; weight: string }[]>>();

function bundledFont(font: string) {
  if (!Object.hasOwn(FONTS, font)) return Promise.reject(new Error('unknown font'));
  let p = fontBytes.get(font);
  if (!p) {
    p = Promise.all(
      FONTS[font as FontName].files.map(async (f) => {
        const res = await fetch(ext.runtime.getURL(`fonts/${f.file}`));
        if (!res.ok) throw new Error(`font ${f.file}: ${res.status}`);
        return { b64: toBase64(await res.arrayBuffer()), weight: f.weight };
      }),
    );
    p.catch(() => fontBytes.delete(font));
    fontBytes.set(font, p);
  }
  return p;
}

// ── menus ───────────────────────────────────────────────────────────────────

const MENUS: chrome.contextMenus.CreateProperties[] = [
  { id: 'translate-selection', title: 'ترجمه‌ی «%s»', contexts: [chrome.contextMenus.ContextType.SELECTION] },
  { id: 'translate-page', title: 'ترجمه‌ی این صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'capture-region', title: 'اسکرین‌شات از یک ناحیه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'capture-page', title: 'اسکرین‌شات از تمام صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'translate-field', title: 'ترجمه‌ی نوشته‌ی این کادر', contexts: [chrome.contextMenus.ContextType.EDITABLE] },
  { id: 'pick-translate', title: 'ترجمه‌ی یک بخش از صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'pick-rtl', title: 'راست‌چین کردن یک بخش از صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'summarize', title: 'خلاصه و پرسش از این صفحه', contexts: [chrome.contextMenus.ContextType.PAGE] },
  { id: 'find', title: 'جست‌وجوی فارسی در صفحه', contexts: [chrome.contextMenus.ContextType.PAGE, chrome.contextMenus.ContextType.SELECTION] },
  { id: 'numbers', title: 'عدد به حروف و تبدیل رقم', contexts: [chrome.contextMenus.ContextType.SELECTION] },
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
  resyncRtl();
}

ext.runtime.onInstalled.addListener((details) => {
  void onInstallOrStart();
  if (details.reason === 'install') void ext.tabs.create({ url: ext.runtime.getURL('ui/welcome/index.html') });
});
ext.runtime.onStartup.addListener(() => void onInstallOrStart());

const sendTab = (tabId: number, cmd: TabCommand) => ext.tabs.sendMessage(tabId, cmd).catch(() => {});

function runCapture(mode: CaptureMode, tabId?: number) {
  capture(mode, tabId).catch((err: unknown) => console.warn('capture failed', err));
}

/**
 * Opens the side panel (Firefox: the sidebar) on the page assistant and asks it
 * for a summary. Must run straight from the click or shortcut.
 */
function openAssist(windowId?: number) {
  const g = globalThis as { browser?: { sidebarAction?: { open(): Promise<void> } } };
  if (g.browser?.sidebarAction) void g.browser.sidebarAction.open().catch(() => {});
  else if (windowId !== undefined) void ext.sidePanel?.open({ windowId }).catch(() => {});
  void ext.storage.session.set({ assistRequest: { action: 'summary', at: Date.now() } });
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
  else if (info.menuItemId === 'summarize') openAssist(tab.windowId);
  else if (info.menuItemId === 'find') void openFind(tab.id).catch(() => {});
  else if (info.menuItemId === 'numbers') void showNumber(tab.id, info.frameId ?? 0, info.selectionText ?? '').catch((err: unknown) => console.warn('numbers failed', err));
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
  } else if (command === 'summarize-page') {
    openAssist(tab?.windowId);
  } else if (command === 'find-persian' && tab?.id) {
    void openFind(tab.id).catch(() => {});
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
  find: (req) => openFind(req.tabId),
  'prompt:insert': (req) => insertPrompt(req.tabId, req.text),
  'update:check': async () => ({ info: await checkForUpdate() }),
  'assist:summary': (req) => summarize(req.tabId, req.length),
  'assist:ask': (req) => ask(req.tabId, req.question, req.history),
  'write:check': async (req) => ({ issues: await checkOnline(req.text) }),
  'write:rewrite': (req) => rewrite(req.text, req.tone),
  'address:english': (req) => addressEnglish(req.text, req.draft),
  'options:open': (req) => {
    void ext.tabs.create({ url: ext.runtime.getURL(`ui/options/index.html${req.section ? `#${req.section}` : ''}`) });
  },
  'image:translate': (req) => translateImage(req.dataUrl, req.target),
  'rtl:state': (req, sender) => {
    if (sender.tab?.id !== undefined && sender.frameId === 0) paintTab(sender.tab.id, req.active);
  },
  'font:bytes': async (req) => ({ faces: await bundledFont(req.font) }),
});

void ext.action.setBadgeBackgroundColor({ color: '#70ACFF' });
// Dark text on the light blue badge (Chrome 110+, Firefox 63+).
void ext.action.setBadgeTextColor?.({ color: '#0A2540' })?.catch?.(() => {});
setupUsage();
setupUpdates();
