import { ext } from '@/shared/browser';
import type { TabCommand } from '@/shared/messages';
import { call } from '@/shared/rpc';
import { usageStore } from '@/shared/settings';
import {
  parseClaude, parseCodex, parseCursor, parseGrok, pickClaudeOrg, type ServiceId, type UsageSnapshot, type UsageWindow,
} from './parse';

/**
 * Usage meter, page side. Runs only on the AI sites it can read and asks the
 * site's own endpoints with the user's session, the same requests the site's
 * usage page makes. Nothing leaves the browser: numbers go to the extension's
 * storage through the background.
 */

const EVERY_MS = 5 * 60_000;

// Firefox: content-script fetch runs as the extension; `content.fetch` runs as the page.
const pageFetch: typeof fetch = (globalThis as { content?: { fetch: typeof fetch } }).content?.fetch ?? fetch.bind(globalThis);

async function getJson(path: string, init: RequestInit = {}): Promise<unknown> {
  const res = await pageFetch(path, { credentials: 'include', ...init, headers: { accept: 'application/json', ...init.headers } });
  if (res.status === 401 || res.status === 403) throw new Error('وارد حساب نشده‌اید.');
  if (!res.ok) throw new Error(`پاسخ ${res.status} از سایت`);
  return res.json();
}

const cookie = (name: string) => document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];

type Reading = Omit<UsageSnapshot, 'at'>;

const READERS: Record<string, { service: ServiceId; read: () => Promise<Reading> }> = {
  'claude.ai': {
    service: 'claude',
    async read() {
      const org = pickClaudeOrg(await getJson('/api/organizations'), cookie('lastActiveOrg'));
      if (!org) throw new Error('سازمانی پیدا نشد.');
      return parseClaude(await getJson(`/api/organizations/${org.id}/usage`), org.plan);
    },
  },
  'chatgpt.com': {
    service: 'chatgpt',
    async read() {
      const session = (await getJson('/api/auth/session')) as { accessToken?: string; account?: { id?: string } };
      if (!session?.accessToken) throw new Error('وارد حساب نشده‌اید.');
      const headers: Record<string, string> = { authorization: `Bearer ${session.accessToken}` };
      if (session.account?.id) headers['chatgpt-account-id'] = session.account.id;
      return parseCodex(await getJson('/backend-api/wham/usage', { headers }));
    },
  },
  'grok.com': {
    service: 'grok',
    async read() {
      const kinds: [string, string][] = [['DEFAULT', 'عادی'], ['REASONING', 'استدلال'], ['DEEPSEARCH', 'جستجوی عمیق']];
      const windows: UsageWindow[] = [];
      for (const [requestKind, label] of kinds) {
        const raw = await getJson('/rest/rate-limits', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ requestKind, modelName: 'grok-3' }),
        }).catch(() => null);
        const w = parseGrok(raw, label);
        if (w) windows.push(w);
      }
      if (!windows.length) throw new Error('سایت عدد مصرف را برنگرداند.');
      return { service: 'grok', windows };
    },
  },
  'cursor.com': {
    service: 'cursor',
    async read() {
      const summary = parseCursor(await getJson('/api/usage-summary').catch(() => null));
      if (summary.windows.length) return summary;
      const me = (await getJson('/api/auth/me')) as { sub?: string };
      if (!me?.sub) throw new Error('وارد حساب نشده‌اید.');
      return parseCursor(await getJson(`/api/usage?user=${encodeURIComponent(me.sub)}`));
    },
  },
};

const reader = READERS[location.hostname.replace(/^www\./, '')];

let last = 0;
let running = false;

async function refresh(force = false): Promise<void> {
  if (!reader || running || (!force && Date.now() - last < EVERY_MS / 2)) return;
  const settings = await usageStore.load();
  if (!settings.enabled || settings.services[reader.service] === false) return;
  running = true;
  last = Date.now();
  let snapshot: UsageSnapshot;
  try {
    snapshot = { ...(await reader.read()), at: Date.now() };
  } catch (err) {
    snapshot = { service: reader.service, windows: [], at: Date.now(), error: err instanceof Error ? err.message : String(err) };
  } finally {
    running = false;
  }
  await call('usage:report', { snapshot }).catch(() => {});
}

if (reader) {
  setTimeout(() => void refresh(true), 4000);
  setInterval(() => document.visibilityState === 'visible' && void refresh(), EVERY_MS);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void refresh());
  ext.runtime.onMessage.addListener((msg: TabCommand) => {
    if (msg?.type === 'usage:refresh') void refresh(true);
  });
}
