import { EVENTS, LUNAR, LUNAR_START, SOLAR, SOLAR_START, type EventRow } from './calendar-data';
import { calendarWasm as rs } from './wasm/calendar';

/**
 * Jalali, Gregorian and Iran's official lunar (Hijri) calendar, with the
 * events and holidays of the official Iranian calendar. A port of RoozPod's
 * engine (src/core.cpp, by the same owner, GPL-3.0-or-later): days are Julian
 * day numbers, month starts come from the official tables, and lunar months
 * past the published ones are counted with the tabular rule and marked as
 * computed.
 *
 * The engine runs in Rust (rust/calendar, compiled to WebAssembly), with
 * events indexed by month; the TypeScript below is the same engine, used when
 * WebAssembly is not available and checked against Rust by tests/wasm.test.ts.
 */

export const Cal = { Jalali: 0, Gregorian: 1, Hijri: 2 } as const;
export type Cal = (typeof Cal)[keyof typeof Cal];

export interface Ymd {
  y: number;
  m: number;
  d: number;
}

export const MONTHS = [
  ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
  ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'],
  ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'],
] as const;
export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
/** Saturday first, as in Iran. */
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;
export const CAL_NAMES = ['شمسی', 'میلادی', 'قمری'] as const;
/** Event groups, in RoozPod's order (0, personal events, is not used here). */
export const GROUPS = ['', 'رسمی ایران', 'ایران باستان', 'بین‌المللی', 'مذهبی', 'اصناف و مشاغل'] as const;

const ORIGIN = [1304, 0, 1264];

/** Each month's first day, from the tables (one entry more than the months). */
function starts(first: number, lengths: string): Int32Array {
  const out = new Int32Array(lengths.length + 1);
  out[0] = first;
  for (let i = 0; i < lengths.length; i++) out[i + 1] = out[i]! + 29 + Number(lengths[i]);
  return out;
}
const SOLAR_DAYS = starts(SOLAR_START, SOLAR);
const LUNAR_DAYS = starts(LUNAR_START, LUNAR);

/** Julian day number of a Gregorian date. */
export function gregorianDay(t: Ymd): number {
  const a = Math.floor((14 - t.m) / 12);
  const y = t.y + 4800 - a;
  const m = t.m + 12 * a - 3;
  return t.d + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

/** The first day of a Jalali or Hijri month, or 0 outside the tables. */
function boundary(cal: Cal, y: number, m: number): number {
  const index = (y - ORIGIN[cal]!) * 12 + m - 1;
  const table = cal === Cal.Jalali ? SOLAR_DAYS : LUNAR_DAYS;
  if (index >= 0 && index < table.length) return table[index]!;
  if (cal !== Cal.Hijri || index < 0) return 0;
  // Past the table: tabular lunar months.
  let result = table[table.length - 1]!;
  for (let i = table.length - 1; i < index; i++) {
    const year = 1264 + Math.floor(i / 12);
    const month = (i % 12) + 1;
    result += 29 + (month % 2 || (month === 12 && (11 * year + 14) % 30 < 11) ? 1 : 0);
  }
  return result;
}

/** The first and last day the calendar covers (Jalali 1304 to about 1498). */
export const FIRST_DAY = SOLAR_DAYS[0]!;
export const LAST_DAY = SOLAR_DAYS[SOLAR_DAYS.length - 1]! - 1;

/** A day in a calendar, or null outside the covered years. */
export function fromDay(cal: Cal, j: number): Ymd | null {
  if (rs && cal !== Cal.Gregorian) {
    const p = rs.cal_from_day(cal, j);
    return p ? { y: Math.floor(p / 10000), m: Math.floor(p / 100) % 100, d: p % 100 } : null;
  }
  return fromDayTs(cal, j);
}

function fromDayTs(cal: Cal, j: number): Ymd | null {
  if (cal === Cal.Gregorian) {
    const a = j + 32044;
    const b = Math.floor((4 * a + 3) / 146097);
    const c = a - Math.floor((146097 * b) / 4);
    const d = Math.floor((4 * c + 3) / 1461);
    const e = c - Math.floor((1461 * d) / 4);
    const m = Math.floor((5 * e + 2) / 153);
    return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 };
  }
  if (j < FIRST_DAY || j > LAST_DAY) return null;
  let low = 0;
  let high = cal === Cal.Jalali ? SOLAR_DAYS.length - 1 : 12 * (1600 - 1264);
  const origin = ORIGIN[cal]!;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (boundary(cal, origin + Math.floor(mid / 12), (mid % 12) + 1) <= j) low = mid;
    else high = mid;
  }
  const y = origin + Math.floor(low / 12);
  const m = (low % 12) + 1;
  return { y, m, d: j - boundary(cal, y, m) + 1 };
}

/** The day of a date, or 0 when the date does not exist or is outside the covered years. */
export function toDay(cal: Cal, t: Ymd): number {
  if (!Number.isInteger(t.y) || !Number.isInteger(t.m) || !Number.isInteger(t.d) || t.m < 1 || t.m > 12 || t.d < 1 || t.d > 31) return 0;
  if (rs) return rs.cal_to_day(cal, t.y, t.m, t.d);
  return toDayTs(cal, t);
}

function toDayTs(cal: Cal, t: Ymd): number {
  const j = cal === Cal.Gregorian ? gregorianDay(t) : boundary(cal, t.y, t.m) + t.d - 1;
  if (j < FIRST_DAY || j > LAST_DAY) return 0;
  const r = fromDayTs(cal, j);
  return r && r.y === t.y && r.m === t.m && r.d === t.d ? j : 0;
}

export const today = (now = new Date()): number => gregorianDay({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });
/** 0 Saturday … 6 Friday. */
export const weekday = (j: number): number => (j + 2) % 7;
export const monthLength = (cal: Cal, y: number, m: number): number => {
  if (rs) return rs.cal_month_length(cal, y, m);
  if (cal === Cal.Gregorian) return new Date(Date.UTC(y, m, 0)).getUTCDate();
  const next = m === 12 ? boundary(cal, y + 1, 1) : boundary(cal, y, m + 1);
  return next ? next - boundary(cal, y, m) : 0;
};
/** Lunar dates from Jalali 1406 on are computed, not yet announced. */
export const lunarComputed = (j: number): boolean => j >= boundary(Cal.Jalali, 1406, 1);

// ── events ─────────────────────────────────────────────────────────────────

function matches(e: EventRow, j: number): boolean {
  const [cal, , rule, ey, em, ed, nth, wday, offset] = e as unknown as [Cal, ...number[]];
  const base = j - offset;
  const d = fromDayTs(cal, base);
  if (!d) return false;
  if (rule === 5) return base === gregorianDay({ y: d.y, m: em, d: ed }) + nth - 1;
  if (rule === 6) {
    // Western Easter (anonymous Gregorian computus).
    const y = fromDayTs(Cal.Gregorian, base)!.y;
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), ee = b % 4, f = Math.floor((b + 8) / 25), gg = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - dd - gg + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * ee + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return base === gregorianDay({ y, m: Math.floor((h + l - 7 * m + 114) / 31), d: ((h + l - 7 * m + 114) % 31) + 1 });
  }
  if (d.m !== em) return false;
  const wd = weekday(base);
  switch (rule) {
    case 0: return d.d === ed;
    case 1: return d.y === ey && d.d === ed;
    case 2: return fromDayTs(cal, base + 1)?.m !== d.m;
    case 3: return wd === wday && Math.floor((d.d - 1) / 7) + 1 === nth;
    default: return wd === wday && fromDayTs(cal, base + 7)?.m !== d.m;
  }
}

export interface DayEvent {
  title: string;
  group: number;
  holiday: boolean;
  /** A lunar holiday in a year not yet announced. */
  computed: boolean;
}

/** Indexes into EVENTS of the day's events in the chosen groups, primary twins removed (TypeScript engine). */
function dayEventIndexesTs(j: number, groups: readonly number[]): number[] {
  const on = new Set(groups);
  const hits = new Set<number>();
  EVENTS.forEach((e, i) => {
    if (on.has(e[1]) && matches(e, j)) hits.add(i);
  });
  return [...hits].filter((i) => !(EVENTS[i]![10] >= 0 && hits.has(EVENTS[i]![10])));
}

function dayEventIndexes(j: number, groups: readonly number[]): number[] {
  if (!rs) return dayEventIndexesTs(j, groups);
  const n = rs.cal_day_events(j, groups.reduce((m, g) => m | (1 << g), 0));
  return [...new Uint16Array(rs.memory.buffer, rs.cal_events_ptr(), n)];
}

/** The day's events in the chosen groups. An event whose primary twin is shown is left out. */
export function dayEvents(j: number, groups: readonly number[] = [1, 2, 3, 4, 5]): DayEvent[] {
  return dayEventIndexes(j, groups)
    .map((i) => {
      const e = EVENTS[i]!;
      return { title: e[11], group: e[1], holiday: e[9] === 1, computed: e[0] === Cal.Hijri && lunarComputed(j) };
    })
    .sort((a, b) => Number(b.holiday) - Number(a.holiday));
}

/** 0 a working day, 1 a holiday (Friday or official), 2 a lunar holiday not yet announced. */
export function holiday(j: number): 0 | 1 | 2 {
  return rs ? (rs.cal_holiday(j) as 0 | 1 | 2) : holidayTs(j);
}

function holidayTs(j: number): 0 | 1 | 2 {
  let h: 0 | 1 | 2 = weekday(j) === 6 ? 1 : 0;
  for (const e of EVENTS) {
    if (e[9] !== 1 || !matches(e, j)) continue;
    if (e[0] === Cal.Hijri && lunarComputed(j)) {
      if (!h) h = 2;
    } else h = 1;
  }
  return h;
}

/** The TypeScript engine, for tests that compare it with Rust. */
export const engineTs = { fromDay: fromDayTs, toDay: toDayTs, dayEventIndexes: dayEventIndexesTs, holiday: holidayTs };
/** Whether the Rust engine is running. */
export const usingRust = !!rs;

// ── text ───────────────────────────────────────────────────────────────────

export const faDigits = (n: number | string): string => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);

export function formatDate(cal: Cal, j: number, opts: { weekday?: boolean; latin?: boolean } = {}): string {
  const d = fromDay(cal, j);
  if (!d) return '';
  if (opts.latin && cal === Cal.Gregorian) return `${d.d} ${MONTHS_EN[d.m - 1]} ${d.y}`;
  const text = `${faDigits(d.d)} ${MONTHS[cal][d.m - 1]} ${faDigits(d.y)}`;
  return opts.weekday ? `${WEEKDAYS[weekday(j)]} ${text}` : text;
}

// ── differences and age ────────────────────────────────────────────────────

export interface Span {
  years: number;
  months: number;
  days: number;
  totalDays: number;
}

/** The time from day a to day b (a ≤ b), counted in Jalali months. */
export function span(a: number, b: number): Span | null {
  if (a > b) [a, b] = [b, a];
  const x = fromDay(Cal.Jalali, a);
  const y = fromDay(Cal.Jalali, b);
  if (!x || !y) return null;
  let years = y.y - x.y;
  let months = y.m - x.m;
  let days = y.d - x.d;
  if (days < 0) {
    months--;
    const pm = y.m === 1 ? 12 : y.m - 1;
    const py = y.m === 1 ? y.y - 1 : y.y;
    days += monthLength(Cal.Jalali, py, pm);
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  return { years, months, days, totalDays: b - a };
}

/** Days until the next birthday (Jalali), 0 on the day itself. */
export function untilBirthday(birth: number, now: number): number | null {
  const b = fromDay(Cal.Jalali, birth);
  const t = fromDay(Cal.Jalali, now);
  if (!b || !t) return null;
  for (const y of [t.y, t.y + 1]) {
    // 30 Esfand in a common year falls on 29 Esfand.
    const d = Math.min(b.d, monthLength(Cal.Jalali, y, b.m));
    const j = toDay(Cal.Jalali, { y, m: b.m, d });
    if (j >= now) return j - now;
  }
  return null;
}
