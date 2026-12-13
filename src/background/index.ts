import { ext } from '@/shared/browser';
import type { Message } from '@/shared/messages';
import { loadRtl, onRtlChange, saveRtl } from '@/shared/settings';

/**
 * Service worker. Kept tiny: it wakes only for install, commands, messages and
 * settings changes. Feature logic lives in the content scripts.
 */

const CUSTOM_SCRIPT_ID = 'rtl-custom-sites';

/** Inject the RTL module into the sites the user added (needs their host permission). */
async function syncCustomSites(patterns: string[]): Promise<void> {
  const granted = [];
  for (const p of patterns) {
    if (await ext.permissions.contains({ origins: [p] })) granted.push(p);
  }
  const existing = await ext.scripting.getRegisteredContentScripts({ ids: [CUSTOM_SCRIPT_ID] });
  if (existing.length) await ext.scripting.unregisterContentScripts({ ids: [CUSTOM_SCRIPT_ID] });
  if (!granted.length) return;
  await ext.scripting.registerContentScripts([
    { id: CUSTOM_SCRIPT_ID, matches: granted, js: ['content/rtl.js'], runAt: 'document_idle', allFrames: false },
  ]);
}

async function boot(): Promise<void> {
  const s = await loadRtl();
  await syncCustomSites(s.customSites).catch(console.warn);
}

ext.runtime.onInstalled.addListener(() => void boot());
ext.runtime.onStartup.addListener(() => void boot());
onRtlChange((s) => void syncCustomSites(s.customSites).catch(console.warn));

ext.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-rtl') {
    const s = await loadRtl();
    await saveRtl({ enabled: !s.enabled });
  }
});

/** Badge shows where the RTL fix is working. */
ext.runtime.onMessage.addListener((msg: Message, sender) => {
  if (msg?.type === 'rtl:state' && sender.tab?.id !== undefined) {
    void ext.action.setBadgeText({ tabId: sender.tab.id, text: msg.active ? '•' : '' });
  }
});

void ext.action.setBadgeBackgroundColor({ color: '#4f7cff' });
