import { describe, expect, it } from 'vitest';
import { buildCss } from '@/modules/rtl/styles';
import { rtlStore } from '@/shared/settings';

describe('readability styles', () => {
  it('leave headings at the site size and weight', () => {
    document.body.innerHTML = '<h1 data-wp="rtl">عنوان</h1><p data-wp="rtl">متن</p>';
    const css = buildCss({ ...rtlStore.normalize({}), fontEnabled: false, fontWeight: 500 }, 'github');
    const sized = css.split('\n').filter((r) => r.includes('--wp-size') || r.includes('--wp-weight'));
    expect(sized).toHaveLength(2);
    for (const rule of sized) {
      const sel = rule.slice(0, rule.indexOf('{'));
      expect(document.querySelector('p')!.matches(sel)).toBe(true);
      expect(document.querySelector('h1')!.matches(sel)).toBe(false);
    }
  });
});
