'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithoutRef, KeyboardEvent, RefAttributes } from 'react';
import { OFF_BUTTON } from '../constants/drawing';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons';
import { addDays, addMonths, clampDate, dayOfMonth, formatDate, monthWeeks, startOfWeek } from '../lib/calendarDate';
import { focusFromKey } from '../lib/focusFromKey';
import { recipe } from '../lib/recipe';
import { Button } from './Button';
import { floatingSurface } from './floatingSurface';
import { useLocale, useMessages } from './LocaleProvider';
import { calendar as calendarMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

// The calendar behind `DatePicker`, `DateTimePicker` and `DateRangePicker`. Not exported from the
// package, for the reason `floatingSurface.ts` gives.
export const calendar = recipe({
  extend: floatingSurface,
  slots: {
    root: 'flex flex-col',
    popup: 'p-3',
    header: 'mb-2 flex items-center justify-between gap-2',
    month: 'type-label text-content-primary',
    grid: 'border-collapse',
    weekday: 'size-9 p-0 text-center type-note type-normal text-content-muted touch-targets:size-11',
    cell: 'p-0',
    /*
     * Chosen is the accent fill, today a line under the number, and a day of
     * another month muted ink. Three devices, so all three can be true of one
     * day. The chosen fill is a pair `check:contrast` audits as `select.*`.
     */
    day:
      'flex size-9 cursor-pointer items-center justify-center border border-transparent bg-transparent p-0 type-data tabular-nums text-content-primary '
      + '[--ds-focus-offset:-2px] hover:border-edge-default aria-[current=date]:underline aria-[current=date]:underline-offset-4 '
      + 'aria-disabled:cursor-not-allowed aria-disabled:text-content-muted aria-disabled:line-through aria-disabled:hover:border-transparent '
      + 'touch-targets:size-11',
  },
  variants: {
    outside: { true: { day: 'text-content-muted' } },
    // Between the two ends of a range: a line that runs from one to the other, which high contrast and forced colours keep.
    within: {
      true: {
        day:
          'border-0 border-b-3 border-b-[var(--field-accent)] pt-[3px] hover:border-b-[var(--field-accent)] '
          + 'aria-disabled:hover:border-b-[var(--field-accent)] forced-colors:border-b-[Highlight]',
      },
    },
    chosen: {
      true: {
        day:
          'bg-[var(--field-accent)] type-strong text-content-inverse [--ds-focus-color:var(--ds-text-primary)] '
          + 'forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]',
      },
    },
  },
});

/** `Date#getDay`'s numbering: `0` is Sunday, `1` is Monday. */
export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface CalendarOptions {
  /** The first day that can be chosen, as `YYYY-MM-DD`. */
  min?: string;
  /** The last day that can be chosen, as `YYYY-MM-DD`. */
  max?: string;
  /**
   * Days in between that cannot be chosen: weekends, days already taken. The
   * calendar strikes them through. Typing can still give one, so check it and
   * set `error`, as for any other value.
   */
  isDateDisabled?: (date: string) => boolean;
  /** The day a week starts on. Monday by default. */
  weekStartsOn?: WeekDay;
  /** The language of the calendar's months and days. The `LocaleProvider`'s when left out, or the reader's own. */
  locale?: string;
  /** The day marked as today, as `YYYY-MM-DD`. The reader's own by default; set it to render the same way twice. */
  today?: string;
}

interface CalendarProps extends CalendarOptions, Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** The chosen day, or both ends of the chosen days. `''` where there is none. */
  value: string | readonly [first: string, last: string];
  /** The end of a range that has been pressed, while the other has not. */
  anchor?: string;
  today: string;
  onChoose: (day: string) => void;
  /** Words to use instead of the calendar's own, from the field it is drawn for (ADR 0024). */
  labels?: Labels<'calendar'>;
}

/** The two ends in order, whichever was pressed first. */
export const inOrder = (one: string, other: string): [first: string, last: string] => (other < one ? [other, one] : [one, other]);

/** One month, and the day the keyboard is on. Mounted each time the calendar opens, so it always opens at the value. */
export function Calendar(
  { ref, value, anchor = '', min, max, isDateDisabled, weekStartsOn = 1, locale: givenLocale, today, onChoose, className, labels, ...props }: CalendarProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('calendar', calendarMessages, labels);
  const pageLocale = useLocale();
  const locale = givenLocale ?? pageLocale;
  const range = typeof value !== 'string';
  const [cursor, setCursor] = useState(() => clampDate((range ? value[0] || value[1] : value) || today, min, max));
  // The day the pointer or the keyboard was last on, which a half-chosen range is drawn to.
  const [point, setPoint] = useState(cursor);
  const grid = useRef<HTMLTableElement>(null);
  const moved = useRef<'key' | 'press' | null>(null);
  const monthId = useId();
  const styles = calendar();
  const weeks = monthWeeks(cursor, weekStartsOn);
  const month = cursor.slice(0, 7);

  const [first, last] = anchor ? inOrder(anchor, point) : range ? value : [value, value];
  const isEnd = (day: string) => (anchor ? day === anchor : day === first || day === last);
  const isWithin = (day: string) => range && first !== '' && last !== '' && first <= day && day <= last;
  /** A day's name: its date, and in a range which end it is. */
  const dayName = (day: string) => {
    const date = formatDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, locale);
    if (!range || anchor) return date;
    return day === first ? messages.firstDay(date) : day === last ? messages.lastDay(date) : date;
  };

  const cannot = (day: string) => day !== clampDate(day, min, max) || Boolean(isDateDisabled?.(day));

  // The day moved to can be in a month that was not drawn until now.
  useLayoutEffect(() => {
    if (!moved.current) return;
    const day = grid.current?.querySelector<HTMLElement>('[tabindex="0"]');
    if (moved.current === 'key') focusFromKey(day);
    else day?.focus();
    moved.current = null;
  }, [cursor]);

  const moveTo = (day: string, by: 'key' | 'press') => {
    setPoint(day);
    if (day === cursor) return;
    moved.current = by;
    setCursor(day);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, () => string> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      Home: () => startOfWeek(cursor, weekStartsOn),
      End: () => addDays(startOfWeek(cursor, weekStartsOn), 6),
      PageUp: () => addMonths(cursor, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(cursor, event.shiftKey ? 12 : 1),
    };
    const next = steps[event.key]?.();
    if (!next) return;
    event.preventDefault();
    moveTo(clampDate(next, min, max), 'key');
  };

  /**
   * A month's button: the same date there. Off once no day of that month can be chosen, which the press that
   * reached the last month does to its own button. So it says it is off and keeps its focus: `disabled` drops it.
   */
  const turn = (count: -1 | 1) => {
    const day = clampDate(addMonths(cursor, count), min, max);
    const off = day.slice(0, 7) === month;
    return { 'aria-disabled': off || undefined, onClick: off ? undefined : () => setCursor(day), className: OFF_BUTTON };
  };

  return (
    <div ref={ref} data-slot="date-picker-calendar" className={styles.root({ class: className })} {...props}>
      <div data-slot="date-picker-header" className={styles.header()}>
        <Button variant="bare" size="sm" square aria-label={messages.previousMonth} {...turn(-1)}>
          <ChevronLeftIcon size="sm" />
        </Button>
        <span id={monthId} aria-live="polite" data-slot="date-picker-month" className={styles.month()}>
          {formatDate(cursor, { month: 'long', year: 'numeric' }, locale)}
        </span>
        <Button variant="bare" size="sm" square aria-label={messages.nextMonth} {...turn(1)}>
          <ChevronRightIcon size="sm" />
        </Button>
      </div>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the ARIA practices' date grid is a table, which keeps its row and column semantics */}
      <table ref={grid} role="grid" aria-labelledby={monthId} aria-multiselectable={range || undefined} data-slot="date-picker-grid" className={styles.grid()}>
        <thead>
          <tr>
            {weeks[0]!.map((day) => (
              <th key={day} scope="col" abbr={formatDate(day, { weekday: 'long' }, locale)} className={styles.weekday()}>
                {formatDate(day, { weekday: 'short' }, locale)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((day) => (
                <td key={day} role="gridcell" aria-selected={isEnd(day) || isWithin(day)} className={styles.cell()}>
                  <button
                    type="button"
                    tabIndex={day === cursor ? 0 : -1}
                    aria-label={dayName(day)}
                    aria-current={day === today ? 'date' : undefined}
                    // Not `disabled`: the arrows still land on it, so the reader learns that it is taken.
                    aria-disabled={cannot(day) || undefined}
                    data-slot="date-picker-day"
                    className={styles.day({ chosen: isEnd(day), within: isWithin(day) && !isEnd(day), outside: !day.startsWith(month) })}
                    onMouseEnter={() => setPoint(day)}
                    onKeyDown={onKeyDown}
                    onClick={() => {
                      // A press puts focus on a day that is taken, so the arrows go on from it.
                      moveTo(clampDate(day, min, max), 'press');
                      if (!cannot(day)) onChoose(day);
                    }}
                  >
                    {dayOfMonth(day)}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
