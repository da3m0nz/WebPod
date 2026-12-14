import { describe, expect, it } from 'vitest';
import {
  ago, parseClaude, parseCodex, parseCursor, parseDeepSeek, parseGrok, parseOpenRouter, peak, pickClaudeOrg, until, clock, resetText,
} from '@/modules/usage/parse';

const now = Date.UTC(2026, 11, 13, 12);

describe('usage parsers', () => {
  it('reads Claude windows and picks the organization', () => {
    const s = parseClaude({
      five_hour: { utilization: 42, resets_at: '2026-12-13T15:00:00Z' },
      seven_day: { utilization: 81.5, resets_at: '2026-12-18T00:00:00Z' },
      seven_day_opus: null,
    });
    expect(s.windows).toEqual([
      { label: 'پنج ساعت', used: 42, resetsAt: Date.UTC(2026, 11, 13, 15) },
      { label: 'هفتگی', used: 81.5, resetsAt: Date.UTC(2026, 11, 18) },
    ]);
    const orgs = [{ uuid: 'a', capabilities: ['api'] }, { uuid: 'b', capabilities: ['chat', 'claude_max'] }];
    expect(pickClaudeOrg(orgs)).toEqual({ id: 'b', plan: 'Max' });
    expect(pickClaudeOrg(orgs, 'a')?.id).toBe('a');
    expect(pickClaudeOrg({})).toBeUndefined();
  });

  it('reads Codex limits with relative and absolute resets', () => {
    const s = parseCodex({
      plan_type: 'plus',
      rate_limit: {
        primary_window: { used_percent: 12, limit_window_seconds: 18000, reset_after_seconds: 600 },
        secondary_window: { used_percent: 90, limit_window_seconds: 604800, reset_at: 1797000000 },
      },
    }, now);
    expect(s.plan).toBe('Plus');
    expect(s.windows[0]).toEqual({ label: '۵ ساعت Codex', used: 12, resetsAt: now + 600000 });
    expect(s.windows[1]).toMatchObject({ label: 'هفتگی Codex', used: 90, resetsAt: 1797000000000 });
  });

  it('reads Grok, Cursor, DeepSeek and OpenRouter', () => {
    expect(parseGrok({ windowSizeSeconds: 7200, remainingQueries: 5, totalQueries: 20, waitTimeSeconds: 60 }, 'عادی', now))
      .toEqual({ label: 'عادی، ۲ ساعت', used: 75, resetsAt: now + 60000, detail: '۵ از ۲۰ درخواست باقی است' });
    expect(parseGrok({ error: 'x' }, 'عادی')).toBeUndefined();

    const c = parseCursor({ billingCycleEnd: '2026-12-31T00:00:00Z', membershipType: 'pro', individualUsage: { plan: { used: 1000, limit: 2000 } } });
    expect(c.plan).toBe('Pro');
    expect(c.windows[0]).toMatchObject({ used: 50, detail: '۱۰ از ۲۰ دلار' });
    expect(parseCursor({ 'gpt-4': { numRequests: 100, maxRequestUsage: 500 }, startOfMonth: '2026-12-01T00:00:00Z' }).windows[0])
      .toMatchObject({ used: 20, detail: '۱۰۰ از ۵۰۰ درخواست' });

    expect(parseDeepSeek({ is_available: true, balance_infos: [{ currency: 'USD', total_balance: '4.50', granted_balance: '0' }] }).windows)
      .toEqual([{ label: 'موجودی USD', detail: '۴٫۵ دلار' }]);
    expect(parseOpenRouter({ data: { total_credits: 10, total_usage: 2.5 } }).windows[0])
      .toEqual({ label: 'اعتبار', used: 25, detail: '۷٫۵ دلار باقی از ۱۰' });
  });

  it('formats times and finds the fullest window', () => {
    expect(until(now + 135 * 60000, now)).toBe('۲ ساعت و ۱۵ دقیقه');
    expect(until(now + 3 * 86400000, now)).toBe('۳ روز');
    expect(ago(now - 5 * 60000, now)).toBe('۵ دقیقه پیش');
  });

  it('gives the reset as a clock time on this computer', () => {
    const base = new Date(2026, 11, 13, 18, 7).getTime(); // a Sunday
    expect(clock(new Date(2026, 11, 13, 21, 30).getTime(), base)).toBe('امروز ساعت ۲۱:۳۰');
    expect(clock(new Date(2026, 11, 14, 9, 5).getTime(), base)).toBe('فردا ساعت ۹:۰۵');
    expect(clock(new Date(2026, 11, 17, 21, 30).getTime(), base)).toBe('پنجشنبه ساعت ۲۱:۳۰');
    expect(clock(new Date(2026, 11, 25, 8, 0).getTime(), base)).toBe('۴ دی ساعت ۸:۰۰');
    expect(resetText(base + 203 * 60000, base)).toBe('ریست: ۳ ساعت و ۲۳ دقیقه دیگر · امروز ساعت ۲۱:۳۰');
    expect(peak({ service: 'claude', at: 0, windows: [{ label: 'a', used: 10 }, { label: 'b', used: 70 }, { label: 'c' }] })).toBe(70);
  });

  it('ignores junk', () => {
    expect(parseClaude('nope').windows).toEqual([]);
    expect(parseCodex(null).windows).toEqual([]);
    expect(parseCursor([]).windows).toEqual([]);
  });
});
