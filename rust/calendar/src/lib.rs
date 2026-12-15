//! Jalali, Gregorian and Iran's official lunar (Hijri) calendar with the
//! events and holidays of the official Iranian calendar, compiled to
//! WebAssembly. A port of RoozPod's engine (src/core.cpp, by the same owner,
//! GPL-3.0-or-later), and the same rules as `src/shared/calendar.ts`, which is
//! kept as the fallback. Days are Julian day numbers.
//!
//! Month starts are worked out once into tables; events are indexed by the
//! month (and calendar) they fall in, so a day checks a handful of events
//! instead of all of them.

mod data;

use data::{EVENTS, LUNAR, LUNAR_START, SOLAR, SOLAR_START};
use std::sync::OnceLock;

pub const JALALI: u32 = 0;
pub const GREGORIAN: u32 = 1;
pub const HIJRI: u32 = 2;
const ORIGIN: [i32; 3] = [1304, 0, 1264];
/// Lunar months are counted up to here (the TypeScript searches the same range).
const LUNAR_LAST_YEAR: i32 = 1600;

struct Tables {
    solar: Vec<i32>,
    /// Official lunar month starts, then tabular ones up to `LUNAR_LAST_YEAR`.
    lunar: Vec<i32>,
    /// The different offsets events have (days between the date and the event).
    offsets: Vec<i32>,
    /// Events by calendar and month: `by_month[cal][m - 1]` (rules 5 and 6 are in `special`).
    by_month: [[Vec<u16>; 12]; 3],
    special: Vec<u16>,
    /// The first day of Jalali 1406: lunar dates from there on are computed.
    computed_from: i32,
}

fn starts(first: i32, lengths: &[u8]) -> Vec<i32> {
    let mut out = Vec::with_capacity(lengths.len() + 1);
    out.push(first);
    for &l in lengths {
        let last = *out.last().unwrap();
        out.push(last + 29 + (l - b'0') as i32);
    }
    out
}

fn tables() -> &'static Tables {
    static T: OnceLock<Tables> = OnceLock::new();
    T.get_or_init(|| {
        let solar = starts(SOLAR_START, SOLAR);
        let mut lunar = starts(LUNAR_START, LUNAR);
        // Past the table: tabular lunar months (odd months 30 days, Dhu al-Hijjah 30 in leap years).
        let total = ((LUNAR_LAST_YEAR - ORIGIN[2]) * 12 + 1) as usize;
        let mut i = lunar.len() - 1;
        while lunar.len() < total {
            let year = 1264 + (i / 12) as i32;
            let month = (i % 12) as i32 + 1;
            let long = month % 2 == 1 || (month == 12 && (11 * year + 14) % 30 < 11);
            let last = *lunar.last().unwrap();
            lunar.push(last + 29 + long as i32);
            i += 1;
        }
        let mut by_month: [[Vec<u16>; 12]; 3] = Default::default();
        let mut special = Vec::new();
        for (i, e) in EVENTS.iter().enumerate() {
            let (cal, rule, month) = (e[0] as usize, e[2], e[4]);
            if rule == 5 || rule == 6 || !(1..=12).contains(&month) || cal > 2 {
                special.push(i as u16);
            } else {
                by_month[cal][month as usize - 1].push(i as u16);
            }
        }
        let computed_from = solar[((1406 - ORIGIN[0]) * 12) as usize];
        let mut offsets: Vec<i32> = EVENTS.iter().map(|e| e[8] as i32).collect();
        offsets.sort_unstable();
        offsets.dedup();
        Tables { solar, lunar, offsets, by_month, special, computed_from }
    })
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Ymd {
    pub y: i32,
    pub m: i32,
    pub d: i32,
}

pub fn gregorian_day(y: i32, m: i32, d: i32) -> i32 {
    let a = (14 - m).div_euclid(12);
    let y = y + 4800 - a;
    let m = m + 12 * a - 3;
    d + (153 * m + 2).div_euclid(5) + 365 * y + y.div_euclid(4) - y.div_euclid(100) + y.div_euclid(400) - 32045
}

/// The first day of a Jalali or Hijri month, or 0 outside the tables.
fn boundary(cal: u32, y: i32, m: i32) -> i32 {
    let t = tables();
    let index = (y - ORIGIN[cal as usize]) * 12 + m - 1;
    let table = if cal == JALALI { &t.solar } else { &t.lunar };
    if index < 0 {
        return 0;
    }
    table.get(index as usize).copied().unwrap_or(0)
}

pub fn first_day() -> i32 {
    tables().solar[0]
}

pub fn last_day() -> i32 {
    *tables().solar.last().unwrap() - 1
}

fn from_gregorian(j: i32) -> Ymd {
    let a = j + 32044;
    let b = (4 * a + 3).div_euclid(146097);
    let c = a - (146097 * b).div_euclid(4);
    let d = (4 * c + 3).div_euclid(1461);
    let e = c - (1461 * d).div_euclid(4);
    let m = (5 * e + 2).div_euclid(153);
    Ymd { y: 100 * b + d - 4800 + m / 10, m: m + 3 - 12 * (m / 10), d: e - (153 * m + 2).div_euclid(5) + 1 }
}

pub fn from_day(cal: u32, j: i32) -> Option<Ymd> {
    if cal == GREGORIAN {
        return Some(from_gregorian(j));
    }
    if j < first_day() || j > last_day() {
        return None;
    }
    let t = tables();
    let table = if cal == JALALI { &t.solar } else { &t.lunar };
    // The last month that starts on or before j.
    let index = table.partition_point(|&s| s <= j);
    if index == 0 {
        return None;
    }
    let i = (index - 1) as i32;
    Some(Ymd { y: ORIGIN[cal as usize] + i / 12, m: i % 12 + 1, d: j - table[index - 1] + 1 })
}

pub fn to_day(cal: u32, y: i32, m: i32, d: i32) -> i32 {
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) {
        return 0;
    }
    let j = if cal == GREGORIAN { gregorian_day(y, m, d) } else { boundary(cal, y, m) + d - 1 };
    if j < first_day() || j > last_day() {
        return 0;
    }
    match from_day(cal, j) {
        Some(r) if r == (Ymd { y, m, d }) => j,
        _ => 0,
    }
}

pub fn weekday(j: i32) -> i32 {
    (j + 2).rem_euclid(7)
}

pub fn month_length(cal: u32, y: i32, m: i32) -> i32 {
    if cal == GREGORIAN {
        return match m {
            2 if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 => 29,
            2 => 28,
            4 | 6 | 9 | 11 => 30,
            _ => 31,
        };
    }
    let next = if m == 12 { boundary(cal, y + 1, 1) } else { boundary(cal, y, m + 1) };
    if next == 0 {
        return 0;
    }
    next - boundary(cal, y, m)
}

pub fn lunar_computed(j: i32) -> bool {
    j >= tables().computed_from
}

fn easter(y: i32) -> i32 {
    let (a, b, c) = (y % 19, y / 100, y % 100);
    let (dd, ee, f) = (b / 4, b % 4, (b + 8) / 25);
    let gg = (b - f + 1) / 3;
    let h = (19 * a + b - dd - gg + 15) % 30;
    let (i, k) = (c / 4, c % 4);
    let l = (32 + 2 * ee + 2 * i - h - k) % 7;
    let m = (a + 11 * h + 22 * l) / 451;
    gregorian_day(y, (h + l - 7 * m + 114) / 31, (h + l - 7 * m + 114) % 31 + 1)
}

fn matches(e: &[i16; 11], j: i32) -> bool {
    let (cal, rule) = (e[0] as u32, e[2]);
    let (ey, em, ed, nth, wday, offset) = (e[3] as i32, e[4] as i32, e[5] as i32, e[6] as i32, e[7] as i32, e[8] as i32);
    let base = j - offset;
    let Some(d) = from_day(cal, base) else { return false };
    if rule == 5 {
        return base == gregorian_day(d.y, em, ed) + nth - 1;
    }
    if rule == 6 {
        return base == easter(from_gregorian(base).y);
    }
    if d.m != em {
        return false;
    }
    let wd = weekday(base);
    match rule {
        0 => d.d == ed,
        1 => d.y == ey && d.d == ed,
        2 => from_day(cal, base + 1).map(|n| n.m) != Some(d.m),
        3 => wd == wday && (d.d - 1) / 7 + 1 == nth,
        _ => wd == wday && from_day(cal, base + 7).map(|n| n.m) != Some(d.m),
    }
}

/// Indexes of the events that fall on day j, in table order, any group.
fn hits(j: i32, out: &mut Vec<u16>) {
    let t = tables();
    out.clear();
    // An event with an offset falls in the month of j - offset, so look at
    // the candidates of those months in each calendar.
    for cal in 0..3u32 {
        let mut seen = [false; 12];
        for &o in &t.offsets {
            if let Some(d) = from_day(cal, j - o) {
                let m = d.m as usize - 1;
                if !seen[m] {
                    seen[m] = true;
                    for &i in &t.by_month[cal as usize][m] {
                        if matches(&EVENTS[i as usize], j) {
                            out.push(i);
                        }
                    }
                }
            }
        }
    }
    for &i in &t.special {
        if matches(&EVENTS[i as usize], j) {
            out.push(i);
        }
    }
    out.sort_unstable();
    out.dedup();
}

/// The day's events in the groups of `mask` (bit g for group g), primary twins removed.
pub fn day_events(j: i32, mask: u32, out: &mut Vec<u16>) {
    let mut all = Vec::new();
    hits(j, &mut all);
    let shown: Vec<u16> = all.into_iter().filter(|&i| mask & (1 << EVENTS[i as usize][1]) != 0).collect();
    out.clear();
    for &i in &shown {
        let primary = EVENTS[i as usize][10];
        if primary >= 0 && shown.contains(&(primary as u16)) {
            continue;
        }
        out.push(i);
    }
}

/// 0 a working day, 1 a holiday (Friday or official), 2 a lunar holiday not yet announced.
pub fn holiday(j: i32) -> u32 {
    let mut h = if weekday(j) == 6 { 1 } else { 0 };
    let mut all = Vec::new();
    hits(j, &mut all);
    for i in all {
        let e = &EVENTS[i as usize];
        if e[9] != 1 {
            continue;
        }
        if e[0] as u32 == HIJRI && lunar_computed(j) {
            if h == 0 {
                h = 2;
            }
        } else {
            h = 1;
        }
    }
    h
}

// ── WebAssembly interface ────────────────────────────────────────────────────

/// A date packed as y * 10000 + m * 100 + d (Gregorian years are positive here), or 0.
#[no_mangle]
pub extern "C" fn cal_from_day(cal: u32, j: i32) -> i32 {
    from_day(cal, j).map_or(0, |d| d.y * 10000 + d.m * 100 + d.d)
}

#[no_mangle]
pub extern "C" fn cal_to_day(cal: u32, y: i32, m: i32, d: i32) -> i32 {
    to_day(cal, y, m, d)
}

#[no_mangle]
pub extern "C" fn cal_month_length(cal: u32, y: i32, m: i32) -> i32 {
    month_length(cal, y, m)
}

#[no_mangle]
pub extern "C" fn cal_holiday(j: i32) -> u32 {
    holiday(j)
}

#[no_mangle]
pub extern "C" fn cal_first_day() -> i32 {
    first_day()
}

#[no_mangle]
pub extern "C" fn cal_last_day() -> i32 {
    last_day()
}

#[no_mangle]
pub extern "C" fn cal_computed_from() -> i32 {
    tables().computed_from
}

static mut EVENT_OUT: [u16; 64] = [0; 64];

/// Writes the day's event indexes to `cal_events_ptr()` and returns how many.
#[no_mangle]
pub extern "C" fn cal_day_events(j: i32, mask: u32) -> u32 {
    let mut out = Vec::new();
    day_events(j, mask, &mut out);
    let n = out.len().min(64);
    // SAFETY: WebAssembly runs this module on one thread.
    unsafe {
        let buf = &mut *std::ptr::addr_of_mut!(EVENT_OUT);
        buf[..n].copy_from_slice(&out[..n]);
    }
    n as u32
}

#[no_mangle]
pub extern "C" fn cal_events_ptr() -> *const u16 {
    std::ptr::addr_of!(EVENT_OUT) as *const u16
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts() {
        let j = to_day(JALALI, 1405, 1, 1);
        assert_eq!(from_day(GREGORIAN, j), Some(Ymd { y: 2026, m: 3, d: 21 }));
        assert_eq!(to_day(GREGORIAN, 2026, 3, 21), j);
        assert_eq!(to_day(JALALI, 1405, 13, 1), 0);
    }

    #[test]
    fn nowruz_is_a_holiday() {
        let j = to_day(JALALI, 1405, 1, 1);
        assert_eq!(holiday(j), 1);
        let mut out = Vec::new();
        day_events(j, 0b111110, &mut out);
        assert!(out.contains(&0));
    }
}
