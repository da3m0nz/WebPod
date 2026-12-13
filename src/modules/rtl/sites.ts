import sites from './sites.json';

/** AI chat sites WebPod fixes out of the box. Key → hostnames (apex and subdomains match). */
export const SITES: Readonly<Record<string, readonly string[]>> = sites;

export function siteKeyFor(hostname: string): string | null {
  for (const [key, hosts] of Object.entries(SITES)) {
    if (hosts.some((h) => hostname === h || hostname.endsWith('.' + h))) return key;
  }
  return null;
}

/** "https://www.example.com/a/b" → "https://www.example.com/*" (null for non-web URLs). */
export function patternFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return `${u.protocol}//${u.hostname}/*`;
  } catch {
    return null;
  }
}

export function urlMatchesPatterns(url: string, patterns: readonly string[]): boolean {
  const own = patternFromUrl(url);
  return own !== null && patterns.includes(own);
}
