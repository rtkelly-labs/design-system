'use client';

import { useRef, useState } from 'react';
import type { HTMLAttributes, RefAttributes, RefObject } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { useControllableState } from '../hooks/useControllableState';
import { CalendarIcon } from '../icons';
import { isCalendarDate, todayHere } from '../lib/calendarDate';
import { Button } from './Button';
import { Calendar, calendar, inOrder } from './calendar';
import { DATE_INPUT, dateInputProps, useFocusBack } from './dateInput';
import { accentStyle } from './fieldFrame';
import { Fieldset } from './Fieldset';
import { fieldControl } from './Input';
import { GLYPH } from './optionList';
import { usePortalThemeAttribute } from './portalTheme';
import { usePortalType } from './portalType';
import type { CalendarOptions } from './calendar';
import type { FieldProps } from './fieldFrame';
import type { LineFieldProps } from './Input';
import { useLocale, useMessages } from './LocaleProvider';
import { dateRangePicker as dateRangePickerMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

/** The first and the last day, in that order, each as `YYYY-MM-DD` or `''` for none. */
export type DateRange = readonly [first: string, last: string];

const NONE: DateRange = ['', ''];

export interface DateRangePickerProps
  extends Omit<HTMLAttributes<HTMLFieldSetElement>, 'className' | 'children' | 'defaultValue' | 'onChange'>,
    FieldProps,
    Pick<LineFieldProps, 'size'>,
    CalendarOptions {
  /** Both days. Supplying it makes the field controlled; pair it with `onValueChange`. */
  value?: DateRange;
  /** Both days at first, for an uncontrolled field. */
  defaultValue?: DateRange;
  /** Called with both days when either is typed, and once when a range is picked. */
  onValueChange?: (value: DateRange) => void;
  /** What each day is called, read out with it. The `from` and `to` messages when left out. */
  dayLabels?: readonly [first: string, last: string];
  /** The names the two days are submitted under. */
  names?: readonly [first: string, last: string];
  /** Both days have to be given before a form is submitted. */
  required?: boolean;
  /** Greys the field and refuses input. */
  disabled?: boolean;
  /** Shows the days and refuses to change them. */
  readOnly?: boolean;
  /** Open on first render, uncontrolled, for a story or a walkthrough. */
  defaultOpen?: boolean;
  /** Words to use instead of this component's own, and its calendar's, for this one alone (ADR 0024). */
  labels?: Labels<'dateRangePicker'> & Labels<'calendar'>;
}

/**
 * Two days and every day between them: a holiday, a reporting period.
 *
 * Two of the browser's own date fields under one label, and one calendar for
 * both. In the calendar the first press is one end and the second is the other,
 * in either order, and nothing changes until both are pressed. The keyboard is
 * `DatePicker`'s.
 *
 * `isDateDisabled` rules out the ends. A range can still run across a day that
 * is taken, so check for that and set `error` if it matters. For one day use
 * `DatePicker`, and for a span of time that ends now `TimeRangePicker`.
 *
 * ```tsx
 * <DateRangePicker label="Away" names={['from', 'to']} min="2026-01-01" />
 * ```
 */
export function DateRangePicker(
  {
    ref,
    label,
    error,
    helperText,
    /** Semantic accent for the focus border and the chosen days. */
    accent = 'primary',
    style,
    size,
    value: valueProp,
    defaultValue = NONE,
    onValueChange,
    dayLabels,
    names,
    min,
    max,
    isDateDisabled,
    weekStartsOn,
    locale: givenLocale,
    today,
    defaultOpen = false,
    required,
    disabled,
    readOnly,
    labels,
    ...props
  }: DateRangePickerProps & RefAttributes<HTMLFieldSetElement>,
) {
  const messages = useMessages('dateRangePicker', dateRangePickerMessages, labels);
  const provided = useLocale();
  const locale = givenLocale ?? provided;
  const [value, setValue] = useControllableState(valueProp, defaultValue, onValueChange);
  const [open, setOpen] = useState(defaultOpen);
  // The end that has been pressed, until the other is.
  const [anchor, setAnchor] = useState('');
  const locked = Boolean(disabled || readOnly);
  const portalTheme = usePortalThemeAttribute();
  const { trigger, root, sync } = usePortalType();
  const popup = useRef<HTMLDivElement>(null);
  useFocusBack(open && !locked, trigger, popup);
  const styles = calendar();
  const [first, last] = value;
  const whole: DateRange = [isCalendarDate(first) ? first : '', isCalendarDate(last) ? last : ''];

  const onOpenChange = (next: boolean) => {
    if (next) sync();
    setAnchor('');
    setOpen(next);
  };

  const day = (end: 0 | 1) => (
    <input
      type="date"
      data-slot="date-range-picker-input"
      aria-label={dayLabels?.[end] ?? (end === 0 ? messages.from : messages.to)}
      aria-invalid={error ? true : undefined}
      name={names?.[end]}
      // The browser refuses a last day before the first on submit, as it does one outside the limits.
      min={end === 1 && whole[0] ? whole[0] : min}
      max={max}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      value={value[end]}
      onChange={(event) => setValue(end === 0 ? [event.target.value, last] : [first, event.target.value])}
      {...dateInputProps(() => {
        if (!locked) onOpenChange(true);
      })}
      className={fieldControl({ invalid: Boolean(error), size: size ?? 'inherit' }).control({ class: ['w-36 min-w-36 flex-auto', DATE_INPUT] })}
    />
  );

  return (
    <Fieldset ref={ref} legend={label} error={error} helperText={helperText} disabled={disabled} style={accentStyle(accent, style)} {...props}>
      <BasePopover.Root
        open={open && !locked}
        // Locking the field takes the calendar away, and unlocking it does not bring it back.
        onOpenChangeComplete={(now) => {
          if (!now && open) onOpenChange(false);
        }}
        onOpenChange={onOpenChange}
      >
        <div ref={trigger as RefObject<HTMLDivElement | null>} data-slot="date-range-picker" className="-mt-1.5 flex w-full flex-wrap items-center gap-2">
          {day(0)}
          {/* One unit, so a narrow field breaks between the two days. */}
          <div className="flex flex-auto items-center gap-2">
            <span aria-hidden="true" className="type-note text-content-muted">{messages.between}</span>
            {day(1)}
            <BasePopover.Trigger
              disabled={locked}
              render={
                <Button square size={size} aria-label={messages.choose} data-slot="date-range-picker-trigger">
                  <CalendarIcon className={GLYPH[size ?? 'inherit']} />
                </Button>
              }
            />
          </div>
        </div>
        <BasePopover.Portal>
          <BasePopover.Positioner ref={root} {...portalTheme} anchor={trigger} align="start" sideOffset={4} collisionPadding={8} className={styles.positioner()}>
            <BasePopover.Popup
              ref={popup}
              aria-label={messages.choose}
              data-slot="date-range-picker-popup"
              style={accentStyle(accent)}
              className={styles.popup()}
              initialFocus={() => popup.current?.querySelector<HTMLElement>('[data-slot="date-picker-grid"] [tabindex="0"]')}
            >
              <Calendar
                value={whole}
                anchor={anchor}
                min={min}
                max={max}
                isDateDisabled={isDateDisabled}
                weekStartsOn={weekStartsOn}
                locale={locale}
                today={today ?? todayHere()}
                labels={labels}
                onChoose={(pressed) => {
                  if (!anchor) {
                    setAnchor(pressed);
                    return;
                  }
                  setValue(inOrder(anchor, pressed));
                  onOpenChange(false);
                }}
              />
              <p aria-live="polite" data-slot="date-range-picker-hint" className="m-0 mt-2 type-note text-content-secondary">
                {anchor ? messages.hintOther : messages.hintFirst}
              </p>
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    </Fieldset>
  );
}
