import { DAY } from '../constants/time';

/**
 * Days, as the `YYYY-MM-DD` a native date input holds. A day has no time and no
 * zone, so the sums are done in UTC, where every day is 24 hours long, and a
 * `Date` never leaves this file.
 */


function toTime(year: number, month: number, day: number): number {
  // `Date.UTC` reads the years 0 to 99 as 1900 to 1999, and a year half typed is one of those.
  return new Date(0).setUTCFullYear(year, month, day);
}

function fromTime(time: number): string {
  return new Date(time).toISOString().split('T')[0]!;
}

function parts(day: string): [year: number, month: number, day: number] {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return [year, month - 1, date];
}

const timeOf = (day: string) => toTime(...parts(day));

/** Whether this is a day there is: `2026-02-29` is not. */
export function isCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value === fromTime(timeOf(value));
}

/** The reader's own day, by their clock and zone. */
export function todayHere(now = new Date()): string {
  return fromTime(toTime(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(day: string, count: number): string {
  return fromTime(timeOf(day) + count * DAY);
}

/** The same date in another month, or that month's last day where it is shorter. */
export function addMonths(day: string, count: number): string {
  const [year, month, date] = parts(day);
  const last = new Date(toTime(year, month + count + 1, 0)).getUTCDate();
  return fromTime(toTime(year, month + count, Math.min(date, last)));
}

/** The first day of the week that holds this one. `0` is Sunday. */
export function startOfWeek(day: string, weekStartsOn: number): string {
  return addDays(day, -((new Date(timeOf(day)).getUTCDay() - weekStartsOn + 7) % 7));
}

/** The weeks a month is drawn in, whole, so the first and last hold days of the months beside it. */
export function monthWeeks(day: string, weekStartsOn: number): string[][] {
  const first = `${day.slice(0, 7)}-01`;
  const after = timeOf(addMonths(first, 1));
  const weeks: string[][] = [];
  for (let start = startOfWeek(first, weekStartsOn); timeOf(start) < after; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(start, index)));
  }
  return weeks;
}

/**
 * The first and last days a date field can hold. The calendar draws the days beside them, of year
 * 0 and of year 10000, and a step from one end must not come out at the other.
 */
const FIRST = '0001-01-01';
const LAST = '9999-12-31';

/** The nearest day inside the limits. Days in this form sort as text, between those two. */
export function clampDate(day: string, min?: string, max?: string): string {
  // A year of five digits is written with a sign, which sorts before every digit.
  if (day.startsWith('+')) return clampDate(LAST, min, max);
  if (day < FIRST) return clampDate(FIRST, min, max);
  if (min && day < min) return min;
  if (max && day > max) return max;
  return day;
}

/** Its number in the month. */
export function dayOfMonth(day: string): number {
  return parts(day)[2];
}

export function formatDate(day: string, options: Intl.DateTimeFormatOptions, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(timeOf(day));
}
