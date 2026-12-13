/** A newer WebPod release, for copies installed by hand. */
export interface UpdateInfo {
  version: string;
  url: string;
  /** The user closed the notice for this version. */
  dismissed?: boolean;
}

export const UPDATE_KEY = 'updateInfo';
export const RELEASES = 'https://github.com/da3m0nz/WebPod/releases/latest';

/** Compares dotted versions: positive when `a` is newer than `b`. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}
