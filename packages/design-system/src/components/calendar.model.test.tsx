import { fireEvent, render } from '@testing-library/react';
import * as fc from 'fast-check';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { addDays, addMonths, clampDate, isCalendarDate, monthWeeks, startOfWeek } from '../lib/calendarDate';
import { Calendar } from './calendar';
import type { WeekDay } from './calendar';

/**
 * The calendar and the sums under it, against a calendar that only counts.
 *
 * `calendarDate.ts` does its sums with `Date`. The model here has none: a day is its number since
 * 1 January of year 1, which was a Monday, and a date is found by counting off years and months.
 * A mistake about leap years, short months, or the first and last year would have to be made twice,
 * in two ways, to agree.
 */

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 30);
const TIMEOUT = Math.max(10_000, NUM_RUNS * 250);

const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
const lengthOf = (year: number, month: number) => (month === 2 ? (isLeap(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31);
const text = (year: number, month: number, day: number) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const read = (day: string) => day.split('-').map(Number) as [number, number, number];

function toNumber(day: string): number {
  const [year, month, date] = read(day);
  const before = year - 1;
  let days = before * 365 + Math.floor(before / 4) - Math.floor(before / 100) + Math.floor(before / 400);
  for (let at = 1; at < month; at += 1) days += lengthOf(year, at);
  return days + date - 1;
}
const LAST = toNumber('9999-12-31');

function toDay(number: number): string {
  let year = Math.max(1, Math.floor(number / 366));
  while (toNumber(text(year + 1, 1, 1)) <= number) year += 1;
  let month = 1;
  while (month < 12 && toNumber(text(year, month + 1, 1)) <= number) month += 1;
  return text(year, month, number - toNumber(text(year, month, 1)) + 1);
}

/** 0 is Sunday. */
const weekday = (number: number) => (number + 1) % 7;
const within = (number: number, low: number, high: number) => Math.min(Math.max(number, low), high);

/** Days near where a sum goes wrong as often as days anywhere: both ends of time, leap days, the ends of months and years. */
const near = (day: string) => fc.integer({ min: -40, max: 40 }).map((by) => toDay(within(toNumber(day) + by, 0, LAST)));
const anyDay = fc.oneof(
  near('0001-01-01'), near('9999-12-31'), near('2024-02-29'), near('1900-02-28'), near('2000-02-29'), near('2026-03-29'), near('2026-12-31'), near('0099-12-31'),
  fc.integer({ min: 0, max: LAST }).map(toDay),
);
const anyWeekDay = fc.integer({ min: 0, max: 6 }) as fc.Arbitrary<WeekDay>;

describe('days, against counting', () => {
  const holds = <T extends [unknown, ...unknown[]]>(property: fc.Property<T>) => fc.assert(property, { numRuns: NUM_RUNS * 20 });

  it('knows which dates there are', async () => {
    await holds(fc.property(fc.integer({ min: 1, max: 9999 }), fc.nat(13), fc.nat(32), (year, month, day) => {
      expect(isCalendarDate(text(year, month, day))).toBe(month >= 1 && month <= 12 && day >= 1 && day <= lengthOf(year, month));
    }));
  });

  it('adds days', async () => {
    await holds(fc.property(anyDay, fc.integer({ min: -800, max: 800 }), (day, count) => {
      const to = toNumber(day) + count;
      fc.pre(to >= 0 && to <= LAST);
      expect(addDays(day, count)).toBe(toDay(to));
    }));
  }, TIMEOUT);

  it('adds months, to the same date or the last there is', async () => {
    await holds(fc.property(anyDay, fc.integer({ min: -30, max: 30 }), (day, count) => {
      const [year, month, date] = read(day);
      const months = (year - 1) * 12 + month - 1 + count;
      fc.pre(months >= 0 && months < 9999 * 12);
      const [toYear, toMonth] = [Math.floor(months / 12) + 1, (months % 12) + 1];
      expect(addMonths(day, count)).toBe(text(toYear, toMonth, Math.min(date, lengthOf(toYear, toMonth))));
    }));
  }, TIMEOUT);

  it('draws a month in whole weeks, each day once', async () => {
    await holds(fc.property(near('2026-03-01'), anyDay, anyWeekDay, fc.boolean(), (recent, any, start, isRecent) => {
      const day = isRecent ? recent : any;
      fc.pre(!day.startsWith('0001-01') && !day.startsWith('9999-12'));
      expect(startOfWeek(day, start)).toBe(toDay(toNumber(day) - ((weekday(toNumber(day)) - start + 7) % 7)));
      const [year, month] = read(day);
      const weeks = monthWeeks(day, start);
      const numbers = weeks.flat().map(toNumber);
      expect(numbers).toEqual(numbers.map((_, index) => numbers[0]! + index));
      expect(weeks.every((week) => week.length === 7 && weekday(toNumber(week[0]!)) === start)).toBe(true);
      expect(weeks[0]).toContain(text(year, month, 1));
      expect(weeks.at(-1)).toContain(text(year, month, lengthOf(year, month)));
    }));
  }, TIMEOUT);

  it('stops at the nearest end when a step goes past the first or last day there is', async () => {
    await holds(fc.property(anyDay, fc.integer({ min: -800, max: 800 }), (day, count) => {
      expect(clampDate(addDays(day, count))).toBe(toDay(within(toNumber(day) + count, 0, LAST)));
    }));
  }, TIMEOUT);
});

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

type Step =
  | { do: 'key'; key: string; shift: boolean }
  | { do: 'press' | 'point at'; at: number }
  | { do: 'turn'; to: 'Previous month' | 'Next month' };

const steps = fc.array(
  fc.oneof(
    { weight: 6, arbitrary: fc.record({ do: fc.constant('key' as const), key: fc.constantFrom('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'), shift: fc.boolean() }) },
    { weight: 2, arbitrary: fc.record({ do: fc.constantFrom('press' as const, 'point at' as const), at: fc.nat(41) }) },
    { weight: 2, arbitrary: fc.record({ do: fc.constant('turn' as const), to: fc.constantFrom('Previous month' as const, 'Next month' as const) }) },
  ),
  { minLength: 1, maxLength: 20 },
);

const setup = fc.record({
  today: anyDay,
  chosen: fc.option(anyDay, { nil: '' }),
  limits: fc.option(fc.tuple(fc.integer({ min: -60, max: 60 }), fc.integer({ min: 0, max: 90 })), { nil: undefined }),
  hasMin: fc.boolean(),
  hasMax: fc.boolean(),
  start: anyWeekDay,
  /** A day of the week that cannot be chosen. 7 is none. */
  closed: fc.nat(7),
});

/** The same date in another month. Past the ends of time it stops at them. */
function byMonths(day: number, count: number): number {
  const [year, month, date] = read(toDay(day));
  const months = (year - 1) * 12 + month - 1 + count;
  if (months < 0) return 0;
  if (months >= 9999 * 12) return LAST;
  const [toYear, toMonth] = [Math.floor(months / 12) + 1, (months % 12) + 1];
  return toNumber(text(toYear, toMonth, Math.min(date, lengthOf(toYear, toMonth))));
}

describe('Calendar model', () => {
  it('is always on one day that can be reached, and chooses only one that is allowed', async () => {
    await fc.assert(
      fc.property(setup, steps, ({ today, chosen, limits, hasMin, hasMax, start, closed }, sequence) => {
        const middle = toNumber(chosen || today);
        const low = limits && hasMin ? within(middle + limits[0], 0, LAST) : 0;
        const high = limits && hasMax ? within(middle + limits[0] + limits[1], low, LAST) : LAST;
        const allowed = (day: number) => day >= low && day <= high && weekday(day) !== closed;
        const picked: string[] = [];

        function Harness() {
          const [value, setValue] = useState(chosen);
          return (
            <Calendar
              value={value}
              today={today}
              min={limits && hasMin ? toDay(low) : undefined}
              max={limits && hasMax ? toDay(high) : undefined}
              isDateDisabled={(day) => weekday(toNumber(day)) === closed}
              weekStartsOn={start}
              locale="en-GB"
              onChoose={(day) => { picked.push(day); setValue(day); }}
            />
          );
        }
        const { container, unmount } = render(<Harness />);
        const days = () => [...container.querySelectorAll<HTMLButtonElement>('[data-slot="date-picker-day"]')];
        const stops = () => days().filter((day) => day.tabIndex === 0);

        const model = { cursor: within(middle, low, high), value: chosen, picked: [] as string[] };
        try {
          for (const step of [null, ...sequence]) {
            if (step?.do === 'key') {
              const { cursor } = model;
              const back = (weekday(cursor) - start + 7) % 7;
              const to = {
                ArrowLeft: () => cursor - 1,
                ArrowRight: () => cursor + 1,
                ArrowUp: () => cursor - 7,
                ArrowDown: () => cursor + 7,
                Home: () => cursor - back,
                End: () => cursor - back + 6,
                PageUp: () => byMonths(cursor, step.shift ? -12 : -1),
                PageDown: () => byMonths(cursor, step.shift ? 12 : 1),
              }[step.key]!();
              model.cursor = within(to, low, high);
              stops()[0]!.focus();
              fireEvent.keyDown(stops()[0]!, { key: step.key, shiftKey: step.shift });
              expect(document.activeElement, 'the keys keep focus on the day they reach').toBe(stops()[0]);
            } else if (step?.do === 'turn') {
              const to = within(byMonths(model.cursor, step.to === 'Next month' ? 1 : -1), low, high);
              const button = container.querySelector<HTMLButtonElement>(`[aria-label="${step.to}"]`)!;
              const same = toDay(to).slice(0, 7) === toDay(model.cursor).slice(0, 7);
              expect(button.getAttribute('aria-disabled') === 'true', `${step.to} from ${toDay(model.cursor)}`).toBe(same);
              if (!same) model.cursor = to;
              fireEvent.click(button);
            } else if (step) {
              const at = days()[step.at];
              if (!at) continue;
              const first = toNumber(`${toDay(model.cursor).slice(0, 7)}-01`);
              const day = first - ((weekday(first) - start + 7) % 7) + step.at;
              if (step.do === 'point at') fireEvent.mouseEnter(at);
              else {
                fireEvent.click(at);
                model.cursor = within(day, low, high);
                if (allowed(day)) {
                  model.value = toDay(day);
                  model.picked.push(model.value);
                }
              }
            }

            const [year, month, date] = read(toDay(model.cursor));
            expect(container.querySelector('[data-slot="date-picker-month"]')?.textContent).toMatch(new RegExp(`^${MONTHS[month - 1]} 0*${year}$`));
            expect(stops().map((day) => day.textContent)).toEqual([String(date)]);
            expect(stops()[0]!.getAttribute('aria-label')).toContain(`${date} ${MONTHS[month - 1]} `);
            expect(stops()[0]!.getAttribute('aria-disabled')).toBe(allowed(model.cursor) ? null : 'true');
            expect(picked).toEqual(model.picked);
            const selected = days().filter((day) => day.closest('td')!.getAttribute('aria-selected') === 'true');
            expect(selected.length, 'at most one day is chosen').toBeLessThanOrEqual(1);
            if (model.value.slice(0, 7) === toDay(model.cursor).slice(0, 7)) expect(selected.map((day) => day.textContent)).toEqual([String(read(model.value)[2])]);
          }
        } finally {
          unmount();
        }
      }),
      { numRuns: NUM_RUNS, verbose: true },
    );
  }, TIMEOUT);
});
