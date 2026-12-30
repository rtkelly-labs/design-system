'use client';

import { forwardRef, useId, useLayoutEffect, useRef, useState } from 'react';
import type { InputHTMLAttributes, KeyboardEvent, RefObject } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { mergeProps } from '@base-ui/react/merge-props';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { useControllableState } from '../hooks/useControllableState';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '../icons';
import { addDays, addMonths, clampDate, dayOfMonth, formatDate, isCalendarDate, monthWeeks, startOfWeek, todayHere } from '../lib/calendarDate';
import { recipe } from '../lib/recipe';
import { Button } from './Button';
import { usePopupRef } from './dialogPopupRef';
import { FieldFrame, accentStyle } from './fieldFrame';
import { fieldGroup } from './fieldGroup';
import { floatingSurface } from './floatingSurface';
import { fieldControl } from './Input';
import { GLYPH } from './optionList';
import { usePortalThemeAttribute } from './portalTheme';
import { usePortalType } from './portalType';
import type { FieldProps } from './fieldFrame';
import type { LineFieldProps } from './Input';

const calendar = recipe({
  extend: floatingSurface,
  slots: {
    popup: 'p-3',
    header: 'mb-2 flex items-center justify-between gap-2',
    month: 'type-label text-content-primary',
    grid: 'border-collapse',
    weekday: 'size-9 p-0 text-center type-note font-normal text-content-muted [@media(any-pointer:coarse)]:size-11',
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
      + '[@media(any-pointer:coarse)]:size-11',
  },
  variants: {
    outside: { true: { day: 'text-content-muted' } },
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

interface CalendarOptions {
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
  /** The language of the calendar's months and days. The reader's own when left out. */
  locale?: string;
  /** The day marked as today, as `YYYY-MM-DD`. The reader's own by default; set it to render the same way twice. */
  today?: string;
}

export interface DatePickerProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'size' | 'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step'>,
    FieldProps,
    LineFieldProps,
    CalendarOptions {
  /** The day, as `YYYY-MM-DD`, or `''` for none. Supplying it makes the field controlled; pair it with `onValueChange`. */
  value?: string;
  /** The day at first, for an uncontrolled field. */
  defaultValue?: string;
  /** Called with the new day as `YYYY-MM-DD`, or `''` while what is typed is not a whole date. */
  onValueChange?: (value: string) => void;
  /** Whether the calendar is open. Leave unset and the field manages it. */
  open?: boolean;
  /** Open on first render, uncontrolled, for a story or a walkthrough. */
  defaultOpen?: boolean;
  /** Called with the next open state of the calendar, whatever caused the change. */
  onOpenChange?: (open: boolean) => void;
}

interface CalendarProps extends CalendarOptions {
  value: string;
  today: string;
  onChoose: (day: string) => void;
}

/** One month, and the day the keyboard is on. Mounted each time the calendar opens, so it always opens at the value. */
function Calendar({ value, min, max, isDateDisabled, weekStartsOn = 1, locale, today, onChoose }: CalendarProps) {
  const [cursor, setCursor] = useState(() => clampDate(value || today, min, max));
  const grid = useRef<HTMLTableElement>(null);
  const moved = useRef(false);
  const monthId = useId();
  const styles = calendar();
  const weeks = monthWeeks(cursor, weekStartsOn);
  const month = cursor.slice(0, 7);

  const cannot = (day: string) => day !== clampDate(day, min, max) || Boolean(isDateDisabled?.(day));

  // The day moved to can be in a month that was not drawn until now.
  useLayoutEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }, [cursor]);

  const moveTo = (day: string) => {
    if (day === cursor) return;
    moved.current = true;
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
    moveTo(clampDate(next, min, max));
  };

  /** A month's button: the same date there. Off once no day of that month can be chosen. */
  const turn = (count: -1 | 1) => {
    const day = clampDate(addMonths(cursor, count), min, max);
    return { disabled: day.slice(0, 7) === month, onClick: () => setCursor(day) };
  };

  return (
    <>
      <div data-slot="date-picker-header" className={styles.header()}>
        <Button variant="bare" size="sm" square aria-label="Previous month" {...turn(-1)}>
          <ChevronLeftIcon size="sm" />
        </Button>
        <span id={monthId} aria-live="polite" data-slot="date-picker-month" className={styles.month()}>
          {formatDate(cursor, { month: 'long', year: 'numeric' }, locale)}
        </span>
        <Button variant="bare" size="sm" square aria-label="Next month" {...turn(1)}>
          <ChevronRightIcon size="sm" />
        </Button>
      </div>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the ARIA practices' date grid is a table, which keeps its row and column semantics */}
      <table ref={grid} role="grid" aria-labelledby={monthId} data-slot="date-picker-grid" className={styles.grid()}>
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
                <td key={day} role="gridcell" aria-selected={day === value} className={styles.cell()}>
                  <button
                    type="button"
                    tabIndex={day === cursor ? 0 : -1}
                    aria-label={formatDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, locale)}
                    aria-current={day === today ? 'date' : undefined}
                    // Not `disabled`: the arrows still land on it, so the reader learns that it is taken.
                    aria-disabled={cannot(day) || undefined}
                    data-slot="date-picker-day"
                    className={styles.day({ chosen: day === value, outside: !day.startsWith(month) })}
                    onKeyDown={onKeyDown}
                    onClick={() => {
                      // A press puts focus on a day that is taken, so the arrows go on from it.
                      if (cannot(day)) moveTo(clampDate(day, min, max));
                      else onChoose(day);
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
    </>
  );
}

/**
 * A day, typed or picked from a calendar.
 *
 * The field is the browser's own date input, so typing, the order of day and
 * month, and the checks on submit are the ones the reader has everywhere else,
 * and a phone gives its own picker. The calendar behind the button is this
 * system's, painted by the Level. For a day people know by heart, a birthday,
 * typing is the quick way; for one they choose by weekday, the calendar is.
 *
 * Days go in and out as `YYYY-MM-DD` text, never as a `Date`, which has a time
 * and a zone that a day does not. For a span of time ending now use
 * `TimeRangePicker`.
 *
 * In the calendar the arrows move by day and week, Page Up and Page Down by
 * month, with Shift by year, Home and End to the ends of the week, and Enter
 * chooses. Alt with the down arrow opens it from the field.
 *
 * ```tsx
 * <DatePicker label="Starts on" name="start" min="2026-01-01" helperText="The first day of cover" />
 * ```
 */
export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  {
    label,
    error,
    helperText,
    /** Semantic accent for the focus border and the chosen day. */
    accent = 'primary',
    /** Merged onto the control itself, not the label-and-error group. */
    className,
    style,
    size,
    labelPlacement = 'above',
    value: valueProp,
    defaultValue = '',
    onValueChange,
    min,
    max,
    isDateDisabled,
    weekStartsOn,
    locale,
    today,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    disabled,
    readOnly,
    ...props
  },
  ref,
) {
  const [value, setValue] = useControllableState(valueProp, defaultValue, onValueChange);
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange);
  const locked = Boolean(disabled || readOnly);
  const portalTheme = usePortalThemeAttribute();
  const { trigger, root, sync } = usePortalType();
  const [input, attach] = usePopupRef(ref);
  const popup = useRef<HTMLDivElement>(null);
  const step = size ?? 'inherit';
  const field = fieldGroup({ holds: 1 });
  const styles = calendar();

  return (
    <FieldFrame label={label} error={error} helperText={helperText} disabled={disabled} labelPlacement={labelPlacement}>
      <BasePopover.Root
        open={open && !locked}
        // Locking the field takes the calendar away, and unlocking it does not bring it back.
        onOpenChangeComplete={(now) => {
          if (!now && open) setOpen(false);
        }}
        onOpenChange={(next) => {
          if (next) sync();
          setOpen(next);
        }}
      >
        <div ref={trigger as RefObject<HTMLDivElement | null>} data-slot="date-picker" className={field.group()}>
          <BaseField.Control
            ref={attach}
            type="date"
            data-slot="date-picker-input"
            min={min}
            max={max}
            disabled={disabled}
            readOnly={readOnly}
            value={value}
            onValueChange={setValue}
            style={accentStyle(accent, style)}
            // One calendar, not two: the browser's own is hidden here and refused below, but for a finger.
            className={fieldControl({ invalid: Boolean(error), size: step }).control({
              class: [field.input(), 'tabular-nums [&::-webkit-calendar-picker-indicator]:hidden', className],
            })}
            {...mergeProps<'input'>(
              {
                // A phone opens its own picker on a tap, and it is the better one there.
                onClick: (event) => {
                  if ((event.nativeEvent as PointerEvent).pointerType !== 'touch') event.preventDefault();
                },
                onKeyDown: (event) => {
                  const opens = event.altKey && event.key === 'ArrowDown';
                  if (opens || event.key === ' ' || event.key === 'F4') event.preventDefault();
                  if (opens && !locked) setOpen(true);
                },
              },
              props,
            )}
          />
          <div className={field.buttons()}>
            <BasePopover.Trigger data-slot="date-picker-trigger" aria-label="Choose a date" disabled={locked} className={field.button()}>
              <CalendarIcon className={GLYPH[step]} />
            </BasePopover.Trigger>
          </div>
        </div>
        <BasePopover.Portal>
          <BasePopover.Positioner
            ref={root}
            {...portalTheme}
            // The input, not the group: a caller can make it narrower.
            anchor={input}
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className={styles.positioner()}
          >
            <BasePopover.Popup
              ref={popup}
              aria-label="Choose a date"
              data-slot="date-picker-popup"
              style={accentStyle(accent)}
              className={styles.popup()}
              initialFocus={() => popup.current?.querySelector<HTMLElement>('[data-slot="date-picker-grid"] [tabindex="0"]')}
            >
              <Calendar
                value={isCalendarDate(value) ? value : ''}
                min={min}
                max={max}
                isDateDisabled={isDateDisabled}
                weekStartsOn={weekStartsOn}
                locale={locale}
                today={today ?? todayHere()}
                onChoose={(day) => {
                  setValue(day);
                  setOpen(false);
                }}
              />
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    </FieldFrame>
  );
});
