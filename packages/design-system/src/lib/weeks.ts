/** Days as the weeks they are in. Pure, and in UTC, so a day is the same one everywhere. */
import { DAY } from '../constants/time';

export interface DayValue {
  /** As `2026-05-14`. */
  date: string;
  value: number;
}

const dayOf = (date: string) => {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : Number.NaN;
  // `2026-02-31` is read as a day in March.
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(date) ? time / DAY : undefined;
};

/** The most there is room for. */
const MOST_WEEKS = 106;

/**
 * Each week from the first day to the last, by the day it starts on, and seven rows of values: `null` for a day with
 * none. Days that are given twice are added up. Of more than two years, the last two.
 */
export function weeksOf(days: readonly DayValue[], startsOn: 0 | 1): { weeks: number[]; rows: (number | null)[][] } {
  const values = new Map<number, number>();
  for (const { date, value } of days) {
    const day = dayOf(date);
    if (day !== undefined && Number.isFinite(value)) values.set(day, (values.get(day) ?? 0) + value);
  }
  if (values.size === 0) return { weeks: [], rows: [] };
  const [first, last] = [...values.keys()].reduce(([low, high], day) => [Math.min(low, day), Math.max(high, day)], [Infinity, -Infinity] as [number, number]);
  // The first day there is, 1 January 1970, was a Thursday.
  const startOf = (day: number) => day - ((((day + 4 - startsOn) % 7) + 7) % 7);
  const count = Math.min(MOST_WEEKS, (startOf(last) - startOf(first)) / 7 + 1);
  const weeks = Array.from({ length: count }, (_, i) => startOf(last) - 7 * (count - 1 - i));
  return { weeks: weeks.map((day) => day * DAY), rows: Array.from({ length: 7 }, (_, row) => weeks.map((week) => values.get(week + row) ?? null)) };
}
