import { ext } from '@/shared/browser';
import { uiStore } from '@/shared/settings';
import { compareVersions, RELEASES, UPDATE_KEY, type UpdateInfo } from '@/shared/update';

/**
 * Copies from a store update themselves. A copy installed by hand (loaded
 * unpacked, or a zip from GitHub) asks GitHub for the latest release once a
 * day and, when there is a newer one, shows a notice once and a line in the
 * popup. Only the public release list is read; nothing is sent.
 */

const ALARM = 'update-check';
const API = 'https://api.github.com/repos/da3m0nz/WebPod/releases/latest';
const NOTICE = 'webpod-update';

async function handInstalled(): Promise<boolean> {
  try {
    const self = await ext.management.getSelf();
    return self.installType !== 'normal';
  } catch {
    return false;
  }
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (!(await uiStore.load()).checkUpdates || !(await handInstalled())) return null;
  let latest: { tag_name?: string; html_url?: string; draft?: boolean; prerelease?: boolean };
  try {
    const res = await fetch(API, { credentials: 'omit', headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    latest = await res.json();
  } catch {
    return null;
  }
  const version = latest.tag_name?.replace(/^v/, '') ?? '';
  const current = ext.runtime.getManifest().version;
  if (!version || latest.draft || latest.prerelease || compareVersions(version, current) <= 0) {
    await ext.storage.local.remove(UPDATE_KEY);
    return null;
  }
  const old = (await ext.storage.local.get(UPDATE_KEY))[UPDATE_KEY] as UpdateInfo | undefined;
  if (old?.version === version) return old;
  const info: UpdateInfo = { version, url: latest.html_url?.startsWith('https://github.com/') ? latest.html_url : RELEASES };
  await ext.storage.local.set({ [UPDATE_KEY]: info });
  const fa = version.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]).replace(/\./g, '٫');
  ext.notifications.create(NOTICE, {
    type: 'basic',
    iconUrl: ext.runtime.getURL('icons/128.png'),
    title: `نسخه‌ی ${fa} وب‌پاد آمده است`,
    message: 'برای دیدن تازه‌ها و دریافت، اینجا را بزنید.',
    priority: 0,
  });
  return info;
}

export function setupUpdates(): void {
  void ext.alarms.get(ALARM).then((a) => {
    if (!a) void ext.alarms.create(ALARM, { periodInMinutes: 24 * 60, delayInMinutes: 1 });
  });
  ext.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM) void checkForUpdate();
  });
  ext.notifications.onClicked.addListener(async (id) => {
    if (id !== NOTICE) return;
    const info = (await ext.storage.local.get(UPDATE_KEY))[UPDATE_KEY] as UpdateInfo | undefined;
    void ext.tabs.create({ url: info?.url ?? RELEASES });
    ext.notifications.clear(NOTICE);
  });
}
