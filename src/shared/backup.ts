/**
 * Backup and restore: every setting, the prompts, the translation history and
 * added fonts in one JSON file. API keys go in only when the user asks.
 * Usage snapshots and caches are left out: they refill by themselves.
 */

/** Storage keys of the settings stores (`defineStore` in settings.ts). */
export const SETTINGS_KEYS = ['rtl', 'fonts', 'translate', 'capture', 'ui', 'fixer', 'jalali', 'money', 'prompts', 'usage', 'pick', 'assist', 'write'] as const;
const LISTS = ['translateHistory', 'customFonts'];
const FONT_DATA = 'customFont:';
/** API keys inside the settings, by store. */
export const SECRETS: Record<string, string[]> = {
  translate: ['deeplKey', 'geminiKey', 'openaiKey'],
  usage: ['deepseekKey', 'openrouterKey'],
};

export interface Backup {
  app: 'WebPod';
  format: 1;
  version: string;
  created: string;
  secrets: boolean;
  data: Record<string, unknown>;
}

/** Whether a storage key belongs in a backup. */
export const backedUp = (key: string) => (SETTINGS_KEYS as readonly string[]).includes(key) || LISTS.includes(key) || key.startsWith(FONT_DATA);

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function withoutSecrets(key: string, value: unknown): unknown {
  if (!SECRETS[key] || !isObject(value)) return value;
  const copy = { ...value };
  for (const k of SECRETS[key]) delete copy[k];
  return copy;
}

/** The backup of everything in storage. */
export function makeBackup(all: Record<string, unknown>, opts: { secrets: boolean; version: string; now?: Date }): Backup {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(all)) if (backedUp(k)) data[k] = opts.secrets ? v : withoutSecrets(k, v);
  return { app: 'WebPod', format: 1, version: opts.version, created: (opts.now ?? new Date()).toISOString(), secrets: opts.secrets, data };
}

/**
 * What a backup file puts in storage: values to set, and keys to remove
 * (backed-up data the file does not have). API keys stay as they are when the
 * file has none. Throws a Persian message for a file that is not a backup.
 */
export function readBackup(raw: unknown, current: Record<string, unknown>): { set: Record<string, unknown>; remove: string[] } {
  if (!isObject(raw) || raw.app !== 'WebPod' || !isObject(raw.data)) throw new Error('این پرونده پشتیبان وب‌پاد نیست.');
  if (raw.format !== 1) throw new Error('این پرونده با نسخه‌ی تازه‌تری از وب‌پاد ساخته شده است. اول وب‌پاد را به‌روز کنید.');
  const set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw.data)) {
    if (!backedUp(k)) continue;
    if ((SETTINGS_KEYS as readonly string[]).includes(k) && !isObject(v)) continue;
    if (LISTS.includes(k) && !Array.isArray(v)) continue;
    if (k.startsWith(FONT_DATA) && typeof v !== 'string' && !Array.isArray(v)) continue;
    set[k] = v;
  }
  // Keys not in the file: keep the ones already entered.
  for (const [store, fields] of Object.entries(SECRETS)) {
    const now = current[store];
    if (!isObject(now)) continue;
    const next = isObject(set[store]) ? { ...(set[store] as Record<string, unknown>) } : null;
    if (!next) continue;
    for (const f of fields) if (!next[f] && now[f]) next[f] = now[f];
    set[store] = next;
  }
  const remove = Object.keys(current).filter((k) => backedUp(k) && !(k in set) && !(SETTINGS_KEYS as readonly string[]).includes(k));
  return { set, remove };
}

export const backupName = (now = new Date()) => `webpod-backup-${now.toISOString().slice(0, 10)}.json`;
