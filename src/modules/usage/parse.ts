/**
 * AI usage meter: service list and parsers. The web services' usage
 * endpoints are not public APIs; every parser reads defensively and returns
 * only what it understood.
 */

export const SERVICES = {
  claude: { label: 'Claude', note: 'Claude و Claude Code', url: 'https://claude.ai/settings/usage', kind: 'web' },
  chatgpt: { label: 'ChatGPT', note: 'Codex و ChatGPT', url: 'https://chatgpt.com/codex/settings/usage', kind: 'web' },
  grok: { label: 'Grok', note: 'grok.com', url: 'https://grok.com/', kind: 'web' },
  cursor: { label: 'Cursor', note: 'درخواست‌ها و اعتبار ماهانه', url: 'https://cursor.com/dashboard', kind: 'web' },
  deepseek: { label: 'DeepSeek', note: 'موجودی API', url: 'https://platform.deepseek.com/usage', kind: 'key' },
  openrouter: { label: 'OpenRouter', note: 'اعتبار API', url: 'https://openrouter.ai/settings/credits', kind: 'key' },
} as const;

export type ServiceId = keyof typeof SERVICES;
export const SERVICE_IDS = Object.keys(SERVICES) as ServiceId[];

/** Services WebPod cannot read, and why (shown in the settings). */
export const UNSUPPORTED: { label: string; why: string }[] = [
  { label: 'Gemini', why: 'گوگل سقف و میزان مصرف را در وب منتشر نمی‌کند.' },
  { label: 'Antigravity و Gemini CLI', why: 'برنامه‌ی دسکتاپ هستند و افزونه به آن‌ها دسترسی ندارد.' },
  { label: 'Grok در X', why: 'X عدد مصرف را به صفحه نمی‌دهد.' },
  { label: 'GitHub Copilot', why: 'میزان مصرف فقط در صفحه‌ی صورت‌حساب GitHub دیده می‌شود.' },
];

export interface UsageWindow {
  label: string;
  /** Percent used, 0–100. */
  used?: number;
  /** Time the window resets, in ms. */
  resetsAt?: number;
  /** A short line under the bar, e.g. «۱۲ از ۵۰ پیام». */
  detail?: string;
}

export interface UsageSnapshot {
  service: ServiceId;
  plan?: string;
  windows: UsageWindow[];
  /** When it was read, in ms. */
  at: number;
  error?: string;
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : undefined);
const numOf = (v: unknown): number | undefined => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};
const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n * 10) / 10));
const fa = (n: number) => n.toLocaleString('fa-IR', { maximumFractionDigits: 2 });

/** A date given as ISO text, seconds or milliseconds. */
export function timeOf(v: unknown): number | undefined {
  if (typeof v === 'string' && v && !/^\d+(\.\d+)?$/.test(v)) {
    const t = Date.parse(v);
    return Number.isNaN(t) ? undefined : t;
  }
  const n = numOf(v);
  if (n === undefined || n <= 0) return undefined;
  return n < 1e12 ? n * 1000 : n;
}

// ── Claude: /api/organizations/{id}/usage ───────────────────────────────────

const CLAUDE_WINDOWS: [string, string][] = [
  ['five_hour', 'پنج ساعت'],
  ['seven_day', 'هفتگی'],
  ['seven_day_opus', 'هفتگی Opus'],
  ['seven_day_sonnet', 'هفتگی Sonnet'],
  ['seven_day_oauth_apps', 'هفتگی Claude Code'],
];

export function parseClaude(raw: unknown, plan?: string): Omit<UsageSnapshot, 'at'> {
  const r = obj(raw) ?? {};
  const windows: UsageWindow[] = [];
  for (const [key, label] of CLAUDE_WINDOWS) {
    const w = obj(r[key]);
    const used = numOf(w?.utilization);
    if (!w || used === undefined) continue;
    windows.push({ label, used: clamp(used <= 1 && !Number.isInteger(used) ? used * 100 : used), resetsAt: timeOf(w.resets_at) });
  }
  const extra = obj(r.extra_usage);
  if (extra?.is_enabled) {
    const used = numOf(extra.used_credits);
    const limit = numOf(extra.monthly_limit);
    if (used !== undefined && limit) {
      windows.push({ label: 'اعتبار اضافه', used: clamp((used / limit) * 100), detail: `${fa(used / 100)} از ${fa(limit / 100)} دلار` });
    }
  }
  return { service: 'claude', plan, windows };
}

/** The organization to read: the last active one, else the first that can chat. */
export function pickClaudeOrg(raw: unknown, lastActive?: string): { id: string; plan?: string } | undefined {
  if (!Array.isArray(raw)) return undefined;
  const orgs = raw.map(obj).filter((o): o is Json => !!o && typeof o.uuid === 'string');
  const caps = (o: Json) => (Array.isArray(o.capabilities) ? (o.capabilities as unknown[]).map(String) : []);
  const org = orgs.find((o) => o.uuid === lastActive) ?? orgs.find((o) => caps(o).includes('chat')) ?? orgs[0];
  if (!org) return undefined;
  const c = caps(org);
  const plan = c.includes('claude_max') ? 'Max' : c.includes('claude_pro') ? 'Pro' : c.includes('raven') ? 'Team' : undefined;
  return { id: org.uuid as string, plan };
}

// ── ChatGPT and Codex: /backend-api/wham/usage ──────────────────────────────

function windowLabel(seconds: number | undefined, fallback: string): string {
  if (!seconds) return fallback;
  const h = seconds / 3600;
  if (h <= 6) return `${fa(Math.round(h))} ساعت`;
  if (h <= 24 * 8) return 'هفتگی';
  return 'ماهانه';
}

export function parseCodex(raw: unknown, now = Date.now()): Omit<UsageSnapshot, 'at'> {
  const r = obj(raw) ?? {};
  const windows: UsageWindow[] = [];
  const read = (limits: Json | undefined, suffix: string) => {
    for (const key of ['primary_window', 'secondary_window']) {
      const w = obj(limits?.[key]);
      const used = numOf(w?.used_percent);
      if (!w || used === undefined) continue;
      const after = numOf(w.reset_after_seconds);
      windows.push({
        label: `${windowLabel(numOf(w.limit_window_seconds), key === 'primary_window' ? 'کوتاه‌مدت' : 'هفتگی')} ${suffix}`,
        used: clamp(used),
        resetsAt: timeOf(w.reset_at) ?? (after !== undefined ? now + after * 1000 : undefined),
      });
    }
  };
  read(obj(r.rate_limit), 'Codex');
  read(obj(r.code_review_rate_limit), 'بازبینی کد');
  const credits = obj(r.credits);
  const balance = numOf(credits?.balance);
  if (credits?.has_credits && balance !== undefined) windows.push({ label: 'اعتبار', detail: `${fa(balance)} اعتبار باقی‌مانده` });
  const plan = typeof r.plan_type === 'string' ? r.plan_type.replace(/^\w/, (c) => c.toUpperCase()) : undefined;
  return { service: 'chatgpt', plan, windows };
}

// ── Grok: POST /rest/rate-limits ────────────────────────────────────────────

export function parseGrok(raw: unknown, label: string, now = Date.now()): UsageWindow | undefined {
  const r = obj(raw);
  const total = numOf(r?.totalQueries);
  const left = numOf(r?.remainingQueries);
  if (!r || total === undefined || left === undefined || total <= 0) return undefined;
  const wait = numOf(r.waitTimeSeconds);
  const size = numOf(r.windowSizeSeconds);
  return {
    label: size ? `${label}، ${windowLabel(size, '')}` : label,
    used: clamp(((total - left) / total) * 100),
    resetsAt: wait ? now + wait * 1000 : undefined,
    detail: `${fa(left)} از ${fa(total)} درخواست باقی است`,
  };
}

// ── Cursor: /api/usage-summary, or the older /api/usage ─────────────────────

export function parseCursor(raw: unknown): Omit<UsageSnapshot, 'at'> {
  const r = obj(raw) ?? {};
  const windows: UsageWindow[] = [];
  const resetsAt = timeOf(r.billingCycleEnd);
  const plan = obj(obj(r.individualUsage)?.plan);
  const used = numOf(plan?.used);
  const limit = numOf(plan?.limit);
  if (used !== undefined && limit) {
    windows.push({ label: 'اعتبار ماهانه', used: clamp((used / limit) * 100), resetsAt, detail: `${fa(used / 100)} از ${fa(limit / 100)} دلار` });
  }
  const onDemand = obj(obj(r.individualUsage)?.onDemand);
  const odUsed = numOf(onDemand?.used);
  if (onDemand?.enabled && odUsed) {
    const odLimit = numOf(onDemand.limit);
    windows.push({
      label: 'مصرف اضافه',
      used: odLimit ? clamp((odUsed / odLimit) * 100) : undefined,
      resetsAt,
      detail: `${fa(odUsed / 100)} دلار`,
    });
  }
  // Older shape: { "gpt-4": { numRequests, maxRequestUsage }, startOfMonth }
  const legacy = obj(r['gpt-4']);
  const n = numOf(legacy?.numRequests);
  const max = numOf(legacy?.maxRequestUsage);
  if (!windows.length && n !== undefined) {
    const start = timeOf(r.startOfMonth);
    const reset = start ? new Date(start) : undefined;
    reset?.setMonth(reset.getMonth() + 1);
    windows.push({
      label: 'درخواست‌های سریع',
      used: max ? clamp((n / max) * 100) : undefined,
      resetsAt: reset?.getTime(),
      detail: max ? `${fa(n)} از ${fa(max)} درخواست` : `${fa(n)} درخواست`,
    });
  }
  const membership = typeof r.membershipType === 'string' ? r.membershipType : undefined;
  return { service: 'cursor', plan: membership?.replace(/^\w/, (c) => c.toUpperCase()), windows };
}

// ── DeepSeek: GET /user/balance (official) ──────────────────────────────────

export function parseDeepSeek(raw: unknown): Omit<UsageSnapshot, 'at'> {
  const r = obj(raw) ?? {};
  const infos = Array.isArray(r.balance_infos) ? r.balance_infos.map(obj).filter((x): x is Json => !!x) : [];
  const windows: UsageWindow[] = infos.map((b) => ({
    label: `موجودی ${String(b.currency ?? '')}`.trim(),
    detail: `${fa(numOf(b.total_balance) ?? 0)} ${b.currency === 'CNY' ? 'یوان' : 'دلار'}` +
      (numOf(b.granted_balance) ? ` (${fa(numOf(b.granted_balance)!)} هدیه)` : ''),
  }));
  if (r.is_available === false) windows.push({ label: 'وضعیت', detail: 'موجودی برای درخواست کافی نیست', used: 100 });
  return { service: 'deepseek', windows };
}

// ── OpenRouter: GET /api/v1/credits, or /api/v1/key ─────────────────────────

export function parseOpenRouter(raw: unknown): Omit<UsageSnapshot, 'at'> {
  const d = obj(obj(raw)?.data) ?? {};
  const windows: UsageWindow[] = [];
  const total = numOf(d.total_credits);
  const usage = numOf(d.total_usage ?? d.usage);
  if (total !== undefined && usage !== undefined) {
    windows.push({
      label: 'اعتبار',
      used: total > 0 ? clamp((usage / total) * 100) : undefined,
      detail: `${fa(Math.max(0, total - usage))} دلار باقی از ${fa(total)}`,
    });
  } else if (usage !== undefined) {
    const limit = numOf(d.limit);
    windows.push({
      label: 'کلید API',
      used: limit ? clamp((usage / limit) * 100) : undefined,
      detail: limit ? `${fa(usage)} از ${fa(limit)} دلار` : `${fa(usage)} دلار مصرف`,
    });
  }
  return { service: 'openrouter', windows };
}

// ── shared helpers for the UI and notifications ─────────────────────────────

/** The fullest window, for the badge and the summary line. */
export const peak = (s: UsageSnapshot | undefined): number | undefined =>
  s?.windows.reduce<number | undefined>((m, w) => (w.used === undefined ? m : Math.max(m ?? 0, w.used)), undefined);

/** «۲ ساعت و ۱۵ دقیقه» until a time. */
export function until(ms: number, now = Date.now()): string {
  const min = Math.max(0, Math.round((ms - now) / 60000));
  if (min < 1) return 'کمتر از یک دقیقه';
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d) return h ? `${fa(d)} روز و ${fa(h)} ساعت` : `${fa(d)} روز`;
  if (h) return m ? `${fa(h)} ساعت و ${fa(m)} دقیقه` : `${fa(h)} ساعت`;
  return `${fa(m)} دقیقه`;
}

const HM = new Intl.DateTimeFormat('fa-IR', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
const WEEKDAY = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
const DAY_MONTH = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long' });

/** The clock time of a moment on this computer: «امروز ساعت ۲۱:۳۰», «فردا ساعت ۹:۰۵», «شنبه ساعت ۲۱:۳۰», «۲۵ آذر ساعت ۲۱:۳۰». */
export function clock(ms: number, now = Date.now()): string {
  const at = new Date(ms);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(at) - day(new Date(now))) / 86_400_000);
  const time = `ساعت ${HM.format(at)}`;
  if (days <= 0) return `امروز ${time}`;
  if (days === 1) return `فردا ${time}`;
  if (days < 7) return `${WEEKDAY.format(at)} ${time}`;
  return `${DAY_MONTH.format(at)} ${time}`;
}

/** «ریست: ۳ ساعت و ۲۳ دقیقه دیگر · امروز ساعت ۲۱:۳۰». */
export const resetText = (ms: number, now = Date.now()): string =>
  `ریست: ${until(ms, now)} دیگر · ${clock(ms, now)}`;

/** «۵ دقیقه پیش». */
export function ago(ms: number, now = Date.now()): string {
  const min = Math.round((now - ms) / 60000);
  if (min < 1) return 'همین حالا';
  if (min < 60) return `${fa(min)} دقیقه پیش`;
  const h = Math.round(min / 60);
  if (h < 24) return `${fa(h)} ساعت پیش`;
  return `${fa(Math.round(h / 24))} روز پیش`;
}
