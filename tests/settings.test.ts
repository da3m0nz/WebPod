import { describe, expect, it } from 'vitest';
import { fontStore, rtlStore, translateStore } from '@/shared/settings';

describe('settings normalize', () => {
  it('fills defaults and rejects invalid values', () => {
    const r = rtlStore.normalize({ fontSize: 999, font: 'Comic Sans', digits: 'xx', measure: 10 });
    expect(r.fontSize).toBe(24);
    expect(r.font).toBe('Vazirmatn');
    expect(r.digits).toBe('off');
    expect(r.measure).toBe(40);
    expect(fontStore.normalize(null).enabled).toBe(true);
    expect(translateStore.normalize({ provider: 'nope' }).provider).toBe('google');
    expect(translateStore.normalize({}).target).toBe('fa');
  });
});
