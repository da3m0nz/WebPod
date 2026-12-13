/** One handle for the WebExtension API across Chromium (`chrome`) and Firefox (`browser`). */
export const ext: typeof chrome =
  (globalThis as { browser?: typeof chrome }).browser ?? globalThis.chrome;

/** Fire-and-forget message: a sleeping or missing receiver is not an error. */
export function notify(message: unknown): void {
  try {
    const result = ext.runtime.sendMessage(message) as Promise<unknown> | undefined;
    result?.catch?.(() => {});
  } catch {
    /* extension context invalidated (e.g. after an update) */
  }
}

/** Absolute URL of a packaged file. */
export const assetUrl = (path: string) => ext.runtime.getURL(path);
