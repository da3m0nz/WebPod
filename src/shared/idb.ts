/** Screenshots are too large for extension storage; keep them in IndexedDB (shared by all extension pages and the worker). */

export interface Capture {
  id: string;
  blob: Blob;
  title: string;
  url: string;
  createdAt: number;
}

const DB = 'webpod';
const STORE = 'captures';
const KEEP = 10;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export async function saveCapture(capture: Capture): Promise<void> {
  await tx('readwrite', (s) => s.put(capture));
  // Keep only the most recent captures.
  const all = await tx<Capture[]>('readonly', (s) => s.getAll());
  const old = all.sort((a, b) => b.createdAt - a.createdAt).slice(KEEP);
  for (const c of old) await tx('readwrite', (s) => s.delete(c.id));
}

export const getCapture = (id: string) => tx<Capture | undefined>('readonly', (s) => s.get(id));
