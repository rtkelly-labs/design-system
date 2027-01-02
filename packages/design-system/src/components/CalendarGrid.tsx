'use client';

import { type RefAttributes, useMemo } from 'react';
import { DAY } from '../constants/time';
import { formatDateTime } from '../lib/format';
import { cn } from '../lib/recipe';
import { type DayValue, weeksOf } from '../lib/weeks';
import { HeatGrid, type HeatGridProps } from './HeatGrid';
import { useLocale } from './LocaleProvider';

export type CalendarGridDay = DayValue;

export interface CalendarGridProps extends Omit<HeatGridProps, 'columns' | 'columnsFollow' | 'rows' | 'onCellSelect'> {
  /** In any order. A day that is not here has no data, which is not the same as zero. Of more than two years, the last two are drawn. */
  days: readonly CalendarGridDay[];
  /** The day at the top: Monday (1) or Sunday (0). Default 1. */
  weekStartsOn?: 0 | 1;
  /** Called with the day that a click, Enter or Space selects, as `2026-05-14`. */
  onDaySelect?: (date: string) => void;
}

/**
 * A number for each day, as weeks across and the days of the week down, so that what comes back every week is a row:
 * nobody deploys on a Sunday, and Monday has the most tickets. It is a `HeatGrid` of days, and it is read, pointed at
 * and gone through in the same way. Up and Down go through a week, and Left and Right to the same day of another one.
 *
 * To see whether a number goes up or down over the months use `TimeSeriesChart`, which shows it far better.
 *
 * @example
 * ```tsx
 * <CalendarGrid
 *   label="Deploys each day"
 *   days={[
 *     { date: '2026-05-11', value: 4 },
 *     { date: '2026-05-12', value: 9 },
 *   ]}
 * />
 * ```
 */
export function CalendarGrid({ ref, days, weekStartsOn = 1, onDaySelect, labels, className, ...props }: CalendarGridProps & RefAttributes<HTMLDivElement>) {
  const locale = useLocale();
  const { columns, rows, dayAt } = useMemo(() => {
    const { weeks, rows: values } = weeksOf(days, weekStartsOn);
    const nameOf = (year?: 'numeric') => weeks.map((week) => formatDateTime(week, locale, { day: 'numeric', month: 'short', year, timeZone: 'UTC' }));
    // No two weeks in two years start on the same day of the same month, but in some calendars a year is 55 weeks.
    const named = new Set(nameOf()).size === weeks.length ? nameOf() : nameOf('numeric');
    const weekdays = values.map((_, row) => formatDateTime(weeks[0]! + row * DAY, locale, { weekday: 'short', timeZone: 'UTC' }));
    return {
      columns: named,
      rows: values.map((row, i) => ({ name: weekdays[i]!, values: row })),
      dayAt: (row: string, column: string) => weeks[named.indexOf(column)]! + weekdays.indexOf(row) * DAY,
    };
  }, [days, weekStartsOn, locale]);

  return (
    <HeatGrid
      ref={ref}
      data-slot="calendar-grid"
      {...props}
      className={cn('max-w-4xl', className)}
      columns={columns}
      columnsFollow
      rows={rows}
      onCellSelect={onDaySelect && (({ row, column }) => onDaySelect(new Date(dayAt(row, column)).toISOString().slice(0, 10)))}
      labels={{
        // The day itself, and not the day its week starts on.
        cell: ({ row, column, value }) => `${formatDateTime(dayAt(row, column), locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}: ${value}`,
        ...labels,
      }}
    />
  );
}
