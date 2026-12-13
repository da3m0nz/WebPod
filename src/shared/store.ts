import { ext } from './browser';

/**
 * Typed, per-module settings in extension storage. Each module owns one key,
 * so a change only wakes that module's listeners. Everything read back is
 * passed through `normalize`, so stored data can never be invalid.
 */
export interface Store<T> {
  readonly key: string;
  readonly defaults: Readonly<T>;
  normalize(raw: unknown): T;
  load(): Promise<T>;
  save(patch: Partial<T>): Promise<T>;
  watch(listener: (value: T) => void): void;
}

export function defineStore<T extends object>(key: string, normalize: (raw: Partial<Record<keyof T, unknown>>) => T): Store<T> {
  const norm = (raw: unknown) => normalize(raw && typeof raw === 'object' ? (raw as Partial<Record<keyof T, unknown>>) : {});
  const store: Store<T> = {
    key,
    defaults: Object.freeze(norm(null)),
    normalize: norm,
    async load() {
      try {
        return norm((await ext.storage.local.get(key))[key]);
      } catch {
        return norm(null);
      }
    },
    async save(patch) {
      const next = norm({ ...(await store.load()), ...patch });
      await ext.storage.local.set({ [key]: next });
      return next;
    },
    watch(listener) {
      ext.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[key]) listener(norm(changes[key].newValue));
      });
    },
  };
  return store;
}

// Small coercion helpers for normalize functions.
export const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
export const num = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = Number(v);
  return v != null && v !== '' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
export const str = <S extends string>(v: unknown, allowed: readonly S[], fallback: S): S =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as S) : fallback;
export const text = (v: unknown, fallback = '', max = 2000): string =>
  typeof v === 'string' ? v.slice(0, max) : fallback;
export const strings = (v: unknown, max = 500): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s.length < 300))].slice(0, max) : [];
