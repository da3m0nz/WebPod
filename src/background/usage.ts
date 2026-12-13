import { ext } from '@/shared/browser';
import { usageStore } from '@/shared/settings';
import { parseDeepSeek, parseOpenRouter, SERVICES, until, type ServiceId, type UsageSnapshot } from '@/modules/usage/parse';

/**
 * Usage meter, background side: keeps the latest numbers per service,
 * reads the API-key services, and sends the near-limit and reset notices.
 */

export const DATA_KEY = 'usageData';
const SENT_KEY = 'usageNotified';
const POLL = 'usage-poll';
const RESET = 'usage-reset|';

type Data = Partial<Record<ServiceId, UsageSnapshot>>;

export async function loadUsage(): Promise<Data> {
  return ((await ext.storage.local.get(DATA_KEY))[DATA_KEY] as Data | undefined) ?? {};
}

const fa = (n: number) => Math.round(n).toLocaleString('fa-IR');

function notice(id: string, title: string, message: string) {
  if (!ext.notifications) return;
  ext.notifications.create(id, { type: 'basic', iconUrl: ext.runtime.getURL('icons/128.png'), title, message, priority: 1 });
}

export async function saveSnapshot(snap: UsageSnapshot): Promise<void> {
  const data = await loadUsage();
  const prev = data[snap.service];
  // A failed read keeps the last good numbers and shows the error with them.
  data[snap.service] = snap.error && prev?.windows.length ? { ...prev, error: snap.error, at: prev.at } : snap;
  await ext.storage.local.set({ [DATA_KEY]: data });
  if (!snap.error) await checkLimits(snap);
}

async function checkLimits(snap: UsageSnapshot): Promise<void> {
  const s = await usageStore.load();
  if (!s.notify) return;
  const sent = ((await ext.storage.local.get(SENT_KEY))[SENT_KEY] as Record<string, number> | undefined) ?? {};
  const now = Date.now();
  for (const key of Object.keys(sent)) if (sent[key]! < now) delete sent[key];
  const name = SERVICES[snap.service].label;
  for (const w of snap.windows) {
    if (w.used === undefined || w.used < s.threshold) continue;
    // Once per window period: the key carries the reset time.
    const key = `${snap.service}|${w.label}|${w.resetsAt ?? 'none'}`;
    if (sent[key]) continue;
    sent[key] = w.resetsAt ?? now + 86_400_000;
    const reset = w.resetsAt ? ` · پر می‌شود تا ${until(w.resetsAt, now)} دیگر` : '';
    notice(`usage|${key}`, `مصرف ${name} به ${fa(w.used)}٪ رسید`, `${w.label}${reset}`);
    if (s.notifyReset && w.resetsAt && w.resetsAt > now) {
      ext.alarms.create(`${RESET}${snap.service}|${w.label}`, { when: w.resetsAt + 30_000 });
    }
  }
  await ext.storage.local.set({ [SENT_KEY]: sent });
}

async function readKeyService(service: 'deepseek' | 'openrouter', key: string): Promise<void> {
  const url = service === 'deepseek' ? 'https://api.deepseek.com/user/balance' : 'https://openrouter.ai/api/v1/credits';
  let snap: UsageSnapshot;
  try {
    const res = await fetch(url, { headers: { authorization: `Bearer ${key}`, accept: 'application/json' } });
    if (res.status === 401) throw new Error('کلید API پذیرفته نشد.');
    if (!res.ok) throw new Error(`پاسخ ${res.status} از سرویس`);
    let parsed = service === 'deepseek' ? parseDeepSeek(await res.json()) : parseOpenRouter(await res.json());
    if (service === 'openrouter' && !parsed.windows.length) {
      const alt = await fetch('https://openrouter.ai/api/v1/key', { headers: { authorization: `Bearer ${key}` } });
      if (alt.ok) parsed = parseOpenRouter(await alt.json());
    }
    snap = { ...parsed, at: Date.now() };
  } catch (err) {
    const msg = err instanceof TypeError ? 'دسترسی به سرویس داده نشده است.' : err instanceof Error ? err.message : String(err);
    snap = { service, windows: [], at: Date.now(), error: msg };
  }
  await saveSnapshot(snap);
}

/** Fresh numbers from every place that has them. */
export async function refreshUsage(): Promise<void> {
  const s = await usageStore.load();
  if (!s.enabled) return;
  for (const tab of await ext.tabs.query({})) {
    if (tab.id !== undefined && !tab.discarded) ext.tabs.sendMessage(tab.id, { type: 'usage:refresh' }).catch(() => {});
  }
  const jobs: Promise<void>[] = [];
  if (s.deepseekKey && s.services.deepseek !== false) jobs.push(readKeyService('deepseek', s.deepseekKey));
  if (s.openrouterKey && s.services.openrouter !== false) jobs.push(readKeyService('openrouter', s.openrouterKey));
  await Promise.all(jobs);
}

export function setupUsage(): void {
  ext.alarms.create(POLL, { periodInMinutes: 15 });
  ext.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === POLL) {
      await refreshUsage();
    } else if (alarm.name.startsWith(RESET)) {
      const [service, label] = alarm.name.slice(RESET.length).split('|') as [ServiceId, string];
      const s = await usageStore.load();
      if (s.notify && s.notifyReset && SERVICES[service]) {
        notice(alarm.name, `سهمیه‌ی ${SERVICES[service].label} دوباره پر شد`, label);
      }
    }
  });
  ext.notifications?.onClicked.addListener((id) => {
    const service = id.split('|')[1] as ServiceId | undefined;
    if (service && SERVICES[service]) void ext.tabs.create({ url: SERVICES[service].url });
    ext.notifications.clear(id);
  });
  // Forget numbers of services the user turned off or whose key was removed.
  usageStore.watch(async (s) => {
    const data = await loadUsage();
    let changed = false;
    for (const id of Object.keys(data) as ServiceId[]) {
      const gone = s.services[id] === false || (id === 'deepseek' && !s.deepseekKey) || (id === 'openrouter' && !s.openrouterKey);
      if (gone) {
        delete data[id];
        changed = true;
      }
    }
    if (changed) await ext.storage.local.set({ [DATA_KEY]: data });
  });
}
