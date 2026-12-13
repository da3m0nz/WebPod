import { describe, expect, it } from 'vitest';
import { allMatches, patternToRegExp, SITES, siteKeyFor } from '@/modules/rtl/sites';
import { rtlStore } from '@/shared/settings';

describe('built-in sites', () => {
  it('finds the site for a URL', () => {
    expect(siteKeyFor('https://github.com/da3m0nz/WebPod/issues/1')).toBe('github');
    expect(siteKeyFor('https://gist.github.com/x')).toBe('github');
    expect(siteKeyFor('https://blog.example.ir/wp-admin/post.php?post=1')).toBe('wordpress');
    expect(siteKeyFor('https://fa.wikipedia.org/wiki/x')).toBe('wikipedia');
    expect(siteKeyFor('https://chatgpt.com/c/1')).toBe('chatgpt');
    expect(siteKeyFor('https://notgithub.com/')).toBeNull();
    expect(siteKeyFor('https://example.com/blog/wp-admin-guide')).toBeNull();
  });

  it('turns match patterns into strict expressions', () => {
    const re = patternToRegExp('*://*.example.com/*');
    expect(re.test('https://example.com/')).toBe(true);
    expect(re.test('http://a.b.example.com/x')).toBe(true);
    expect(re.test('https://evil-example.com/')).toBe(false);
    expect(re.test('ftp://example.com/')).toBe(false);
  });

  it('gives every site a label, a known group and valid patterns', () => {
    for (const s of Object.values(SITES)) {
      expect(s.label).toBeTruthy();
      expect(['ai', 'dev', 'cms', 'social', 'chat', 'work']).toContain(s.group);
    }
    for (const m of allMatches()) expect(m).toMatch(/^\*:\/\/(\*|\*\.[^/*]+|[^/*]+)\/.*$/);
  });
});

describe('font choice', () => {
  it('keeps uploaded fonts and drops unknown names', () => {
    expect(rtlStore.normalize({ font: 'custom:abc' }).font).toBe('custom:abc');
    expect(rtlStore.normalize({ font: 'Dastkhat' }).font).toBe('Dastkhat');
    expect(rtlStore.normalize({ font: 'Comic Sans' }).font).toBe('Vazirmatn');
  });
});
