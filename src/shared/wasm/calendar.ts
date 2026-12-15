import wasm from './calendar.gen';
import { loadWasm } from './load';

/** The Rust calendar engine (rust/calendar), a port of RoozPod's, with events indexed by month. */
export interface CalendarExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  /** y * 10000 + m * 100 + d, or 0. */
  cal_from_day(cal: number, j: number): number;
  cal_to_day(cal: number, y: number, m: number, d: number): number;
  cal_month_length(cal: number, y: number, m: number): number;
  cal_holiday(j: number): number;
  cal_first_day(): number;
  cal_last_day(): number;
  cal_computed_from(): number;
  /** Writes event indexes (into EVENTS) at cal_events_ptr() and returns how many. */
  cal_day_events(j: number, groupMask: number): number;
  cal_events_ptr(): number;
}

export const calendarWasm: CalendarExports | null = loadWasm<CalendarExports>(wasm);
