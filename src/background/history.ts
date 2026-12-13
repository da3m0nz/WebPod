import { ext } from '@/shared/browser';

/** Translation history: kept only in this browser, newest first. */

export const HISTORY_KEY = 'translateHistory';
const LIMIT = 300;

export interface HistoryEntry {
  at: number;
  source: string;
  target: string;
  text: string;
  result: string;
}

let queue = Promise.resolve();

export function remember(entry: HistoryEntry): void {
  if (!entry.text.trim() || entry.text.length > 5000) return;
  // Serialize writes so quick translations don't overwrite each other.
  queue = queue.then(async () => {
    const list = ((await ext.storage.local.get(HISTORY_KEY))[HISTORY_KEY] as HistoryEntry[] | undefined) ?? [];
    const rest = list.filter((e) => !(e.text === entry.text && e.target === entry.target));
    await ext.storage.local.set({ [HISTORY_KEY]: [entry, ...rest].slice(0, LIMIT) });
  }).catch(() => {});
}
