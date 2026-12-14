import sites from './sites.json';

export type SiteGroup = 'ai' | 'dev' | 'cms' | 'social' | 'chat' | 'work';

export interface Site {
  label: string;
  group: SiteGroup;
  /** Extension match patterns. */
  matches: readonly string[];
  /** Extra block selectors for this site's own message and post containers. */
  blocks?: string;
}

/** Sites WebPod fixes out of the box. */
export const SITES = sites as Readonly<Record<string, Site>>;

export const GROUPS: Readonly<Record<SiteGroup, string>> = {
  ai: 'هوش مصنوعی',
  dev: 'برنامه‌نویسی',
  cms: 'نوشتن و خواندن',
  social: 'شبکه‌های اجتماعی',
  chat: 'پیام‌رسان و ایمیل',
  work: 'جستجو و کار',
};

/** Match pattern ("*://*.example.com/path/*") → RegExp over a full URL. */
export function patternToRegExp(pattern: string): RegExp {
  const m = /^(\*|https?|file):\/\/([^/]*)(\/.*)$/.exec(pattern);
  if (!m) return /$^/;
  const [, scheme, host, path] = m as unknown as [string, string, string, string];
  const esc = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  const sch = scheme === '*' ? 'https?' : esc(scheme);
  const hst = host === '*' ? '[^/]*' : host.startsWith('*.') ? `(?:[^/]*\\.)?${esc(host.slice(2))}` : esc(host);
  const pth = esc(path).replace(/\*/g, '.*');
  return new RegExp(`^${sch}://${hst}(?::\\d+)?${pth}$`);
}

const compiled = Object.entries(SITES).map(([key, s]) => [key, s.matches.map(patternToRegExp)] as const);

export function siteKeyFor(url: string): string | null {
  for (const [key, res] of compiled) if (res.some((re) => re.test(url))) return key;
  return null;
}

/** Every built-in site's match patterns, for the manifest. */
export const allMatches = (): string[] => Object.values(SITES).flatMap((s) => s.matches);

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

/** Host permission for "every site" mode. */
export const ALL_SITES = '*://*/*';
