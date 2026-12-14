import { describe, expect, it } from 'vitest';
import { backupName, makeBackup, readBackup, SETTINGS_KEYS } from '@/shared/backup';
import { compareVersions } from '@/shared/update';
import settingsSource from '@/shared/settings.ts?raw';

const all = {
  rtl: { enabled: true, sites: {} },
  translate: { provider: 'gemini', geminiKey: 'AIza-secret', target: 'fa' },
  usage: { enabled: true, deepseekKey: 'sk-1' },
  translateHistory: [{ text: 'hi', result: 'سلام' }],
  customFonts: [{ id: 'custom:abc' }],
  'customFont:abc': 'AAAA',
  usageData: { claude: {} },
};

describe('backup', () => {
  it('lists every settings store', () => {
    const keys = [...settingsSource.matchAll(/defineStore<\w+>\('(\w+)'/g)].map((m) => m[1]).sort();
    expect([...SETTINGS_KEYS].sort()).toEqual(keys);
  });

  it('leaves out API keys unless asked, and caches always', () => {
    const b = makeBackup(all, { secrets: false, version: '0.3.0', now: new Date('2026-12-13T10:00:00Z') });
    expect(b.data.usageData).toBeUndefined();
    expect(b.data.translate).toEqual({ provider: 'gemini', target: 'fa' });
    expect(b.data['customFont:abc']).toBe('AAAA');
    expect(makeBackup(all, { secrets: true, version: '0.3.0' }).data.translate).toEqual(all.translate);
    expect(backupName(new Date('2026-12-13T10:00:00Z'))).toBe('webpod-backup-2026-12-13.json');
  });

  it('restores, keeps entered keys and refuses other files', () => {
    const file = JSON.parse(JSON.stringify(makeBackup(all, { secrets: false, version: '0.3.0' })));
    delete file.data['customFont:abc'];
    file.data.customFonts = [];
    const current = { ...all, translate: { geminiKey: 'AIza-new' }, 'customFont:old': 'BB' };
    const { set, remove } = readBackup(file, current);
    expect(set.translate).toEqual({ provider: 'gemini', target: 'fa', geminiKey: 'AIza-new' });
    expect(remove.sort()).toEqual(['customFont:abc', 'customFont:old']);
    expect(set.usageData).toBeUndefined();
    expect(() => readBackup({ hello: 1 }, {})).toThrow('پشتیبان وب‌پاد نیست');
    expect(() => readBackup({ ...file, format: 2 }, {})).toThrow('تازه‌تری');
  });

  it('compares versions', () => {
    expect(compareVersions('0.4.0', '0.3.9')).toBeGreaterThan(0);
    expect(compareVersions('v0.3.0', '0.3.0')).toBe(0);
    expect(compareVersions('0.3.0', '0.10.0')).toBeLessThan(0);
  });
});
