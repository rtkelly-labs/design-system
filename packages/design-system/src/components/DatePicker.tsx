'use client';

import { forwardRef, useId, useRef } from 'react';
import type { InputHTMLAttributes, RefObject } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { mergeProps } from '@base-ui/react/merge-props';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { useControllableState } from '../hooks/useControllableState';
import { CalendarIcon } from '../icons';
import { isCalendarDate, todayHere } from '../lib/calendarDate';
import { Button } from './Button';
import { Calendar, calendar } from './calendar';
import { DATE_INPUT, dateInputProps, useFocusBack } from './dateInput';
import { usePopupRef } from './dialogPopupRef';
import { FieldFrame, accentStyle } from './fieldFrame';
import { fieldGroup } from './fieldGroup';
import { fieldControl } from './Input';
import { GLYPH } from './optionList';
import { usePortalThemeAttribute } from './portalTheme';
import { usePortalType } from './portalType';
import type { CalendarOptions } from './calendar';
import type { FieldProps } from './fieldFrame';
import type { LineFieldProps } from './Input';
import { useLocale, useMessages } from './LocaleProvider';
import { datePicker as datePickerMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

export type { WeekDay } from './calendar';

interface DateFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'size' | 'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step'>,
    FieldProps,
    LineFieldProps,
    CalendarOptions {
  /** Called with the new value, or `''` while what is typed is not whole. */
  onValueChange?: (value: string) => void;
  /** Whether the calendar is open. Leave unset and the field manages it. */
  open?: boolean;
  /** Open on first render, uncontrolled, for a story or a walkthrough. */
  defaultOpen?: boolean;
  /** Called with the next open state of the calendar, whatever caused the change. */
  onOpenChange?: (open: boolean) => void;
  /** Words to use instead of this component's own, and its calendar's, for this one alone (ADR 0024). */
  labels?: Labels<'datePicker'> & Labels<'calendar'>;
}

export interface DatePickerProps extends DateFieldProps {
  /** The day, as `YYYY-MM-DD`, or `''` for none. Supplying it makes the field controlled; pair it with `onValueChange`. */
  value?: string;
  /** The day at first, for an uncontrolled field. */
  defaultValue?: string;
}

export interface DateTimePickerProps extends DateFieldProps {
  /** The day and time, as `YYYY-MM-DDTHH:mm`, or `''` for none. Supplying it makes the field controlled; pair it with `onValueChange`. */
  value?: string;
  /** The day and time at first, for an uncontrolled field. */
  defaultValue?: string;
  /** The time a day gets when it is picked before any time is given, as `HH:mm`. */
  defaultTime?: string;
}

/** What `DatePicker` and `DateTimePicker` share, which is all but whether there is a time. */
const DateField = forwardRef<HTMLInputElement, DateFieldProps & { slot: string; value?: string; defaultValue?: string; defaultTime?: string }>(function DateField(
  {
    slot,
    // Its presence is what makes this a field with a time.
    defaultTime,
    label,
    error,
    helperText,
    accent = 'primary',
    className,
    style,
    size,
    labelPlacement = 'above',
    value: valueProp,
    defaultValue = '',
    onValueChange,
    min: minProp,
    max: maxProp,
    isDateDisabled,
    weekStartsOn,
    locale: givenLocale,
    today,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    disabled,
    readOnly,
    labels,
    ...props
  },
  ref,
) {
  const messages = useMessages('datePicker', datePickerMessages, labels);
  const provided = useLocale();
  const locale = givenLocale ?? provided;
  const [value, setValue] = useControllableState(valueProp, defaultValue, onValueChange);
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange);
  const locked = Boolean(disabled || readOnly);
  const portalTheme = usePortalThemeAttribute();
  const { trigger, root, sync } = usePortalType();
  const [input, attach] = usePopupRef(ref);
  const popup = useRef<HTMLDivElement>(null);
  useFocusBack(open && !locked, trigger, popup);
  const step = size ?? 'inherit';
  const field = fieldGroup({ holds: 1 });
  const styles = calendar();
  const timeId = useId();
  const withTime = defaultTime !== undefined;
  // A limit with no time is all of its day. The browser ignores one on a field with a time.
  const min = withTime && minProp && !minProp.includes('T') ? `${minProp}T00:00` : minProp;
  const max = withTime && maxProp && !maxProp.includes('T') ? `${maxProp}T23:59` : maxProp;
  const [day = '', time = ''] = value.split('T');
  const chosen = isCalendarDate(day) ? day : '';
  const calendarLabel = withTime ? messages.chooseDateTime : messages.chooseDate;
  // A day pressed on the first or last one allowed can have a time outside them.
  const setBoth = (nextDay: string, nextTime: string) => {
    const next = `${nextDay}T${nextTime}`;
    setValue(min && next < min ? min : max && next > max ? max : next);
  };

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
        <div ref={trigger as RefObject<HTMLDivElement | null>} data-slot={slot} className={field.group()}>
          <BaseField.Control
            ref={attach}
            type={withTime ? 'datetime-local' : 'date'}
            data-slot="date-picker-input"
            min={min}
            max={max}
            disabled={disabled}
            readOnly={readOnly}
            value={value}
            onValueChange={setValue}
            style={accentStyle(accent, style)}
            className={fieldControl({ invalid: Boolean(error), size: step }).control({
              class: [field.input(), DATE_INPUT, className],
            })}
            {...mergeProps<'input'>(
              dateInputProps(() => {
                if (!locked) setOpen(true);
              }),
              props,
            )}
          />
          <div className={field.buttons()}>
            <BasePopover.Trigger data-slot="date-picker-trigger" aria-label={calendarLabel} disabled={locked} className={field.button()}>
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
              aria-label={calendarLabel}
              data-slot="date-picker-popup"
              style={accentStyle(accent)}
              className={styles.popup()}
              initialFocus={() => popup.current?.querySelector<HTMLElement>('[data-slot="date-picker-grid"] [tabindex="0"]')}
            >
              <Calendar
                value={chosen}
                min={min?.split('T')[0]}
                max={max?.split('T')[0]}
                isDateDisabled={isDateDisabled}
                weekStartsOn={weekStartsOn}
                locale={locale}
                today={today ?? todayHere()}
                labels={labels}
                onChoose={(next) => {
                  if (withTime) {
                    setBoth(next, time || defaultTime);
                    return;
                  }
                  setValue(next);
                  setOpen(false);
                }}
              />
              {withTime && (
                <div data-slot="date-picker-time" className="mt-3 flex items-center gap-2 border-t border-edge-subtle pt-3">
                  <label htmlFor={timeId} className="flex min-w-0 flex-1 items-center gap-2 type-label text-content-secondary">
                    {messages.time}
                    <input
                      id={timeId}
                      type="time"
                      aria-label={messages.time}
                      value={time}
                      // There is no time of no day.
                      disabled={!chosen}
                      onChange={(event) => {
                        if (event.target.value) setBoth(chosen, event.target.value);
                      }}
                      className={fieldControl({ size: 'sm' }).control({ class: 'w-auto min-w-0 flex-1 tabular-nums' })}
                    />
                  </label>
                  <Button size="sm" onClick={() => setOpen(false)}>{messages.done}</Button>
                </div>
              )}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    </FieldFrame>
  );
});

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
 * and a zone that a day does not. For a time as well use `DateTimePicker`, for
 * two days `DateRangePicker`, and for a span of time ending now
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
export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(props, ref) {
  return <DateField ref={ref} slot="date-picker" {...props} />;
});

/**
 * A day and a time, typed or picked.
 *
 * `DatePicker` with a time in the same field: when a deploy starts, when an
 * embargo lifts. The calendar stays open once a day is picked, with the time
 * under it. `min` and `max` can have a time too, and a pick outside them is moved
 * to the nearest one allowed. Without a time, all of that day is allowed.
 *
 * It goes in and out as `YYYY-MM-DDTHH:mm` text, a wall-clock time with no zone.
 * Say in `helperText` whose clock it is, and add the zone when you store it.
 *
 * ```tsx
 * <DateTimePicker label="Goes live" name="live" helperText="London time" />
 * ```
 */
export const DateTimePicker = forwardRef<HTMLInputElement, DateTimePickerProps>(function DateTimePicker({ defaultTime = '09:00', ...props }, ref) {
  return <DateField ref={ref} slot="date-time-picker" defaultTime={defaultTime} {...props} />;
});
