'use client';

import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { Slider as BaseSlider } from '@base-ui/react/slider';
import { recipe } from '../lib/recipe';
import { rangeSlider as rangeSliderMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';
import { FieldFrame, accentStyle } from './fieldFrame';
import type { FieldProps } from './fieldFrame';
import { useMessages } from './LocaleProvider';

// The well and fill are `Progress`'s, so a level you set and a level you read
// are one drawing; the square thumb is what says this one can be moved. The
// control is a step of the control scale high, which is the touch target.
const slider = recipe({
  slots: {
    root: 'flex w-full items-center gap-3',
    // The padding is half a thumb, so at either end the thumb stays in the field. Base UI can hold it inside
    // the track instead, but then draws no thumb and no fill until its script has measured, or never in a report.
    control: 'flex h-control min-w-0 flex-1 cursor-pointer touch-none items-center px-2.5 select-none data-[disabled]:cursor-not-allowed',
    track:
      'relative h-3 w-full border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-sunken '
      + 'data-[invalid]:border-intent-danger data-[disabled]:border-edge-subtle',
    // Base UI writes `height: inherit` inline, which is the track's height with its edge, not inside it.
    fill:
      'h-full! bg-[var(--field-accent)] data-[disabled]:bg-content-muted '
      + 'forced-colors:bg-[Highlight] forced-colors:data-[disabled]:bg-[GrayText]',
    // The focused element is a hidden input inside the thumb, so the thumb draws its ring.
    thumb:
      'large-targets:after:absolute large-targets:after:top-1/2 large-targets:after:left-1/2 large-targets:after:size-11 large-targets:after:-translate-1/2 '
      + 'size-5 border-2 border-edge-strong bg-surface-base has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 '
      + 'has-[:focus-visible]:outline-[var(--ds-focus-color,var(--ds-accent-primary))] data-[disabled]:border-edge-subtle '
      + 'forced-colors:bg-[ButtonText]',
    value: 'type-label shrink-0 text-right tabular-nums text-content-primary',
  },
});

interface SliderSharedProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children' | 'defaultValue' | 'onChange'>,
    FieldProps {
  /** The lowest value. `0` by default. */
  min?: number;
  /** The highest value. `100` by default. */
  max?: number;
  /** The distance between two values it can stop at. `1` by default. */
  step?: number;
  /** What Page Up, Page Down and Shift with an arrow move by. `10` by default. */
  largeStep?: number;
  /** How the value is written, and read out: `{ style: 'percent' }`, `{ style: 'unit', unit: 'gigabyte' }`. */
  format?: Intl.NumberFormatOptions;
  /** The locale numbers are written in. The reader's own when left out. */
  locale?: string;
  /** Leave out the written value, where it is already shown beside the slider. */
  hideValue?: boolean;
  /** The name the value is submitted under. A range submits one entry for each end. */
  name?: string;
  /** The `id` of a `<form>` elsewhere in the page that the value belongs to. */
  form?: string;
  /** Ignores user interaction, and greys the label and control with it. */
  disabled?: boolean;
}

export interface SliderProps extends SliderSharedProps {
  /** The value. Supplying it makes the slider controlled; pair it with `onValueChange`. */
  value?: number;
  /** The value at first, for an uncontrolled slider. `min` when left out. */
  defaultValue?: number;
  /** Called with the new value on every step of a drag. */
  onValueChange?: (value: number) => void;
  /** Called once a drag or key press has ended. Use it for work too slow to do on every step. */
  onValueCommit?: (value: number) => void;
}

/** The lower and the upper end, in that order. */
export type SliderRange = readonly [low: number, high: number];

export interface RangeSliderProps extends SliderSharedProps {
  /** Both ends. Supplying it makes the slider controlled; pair it with `onValueChange`. */
  value?: SliderRange;
  /** Both ends at first, for an uncontrolled slider. `min` and `max` when left out. */
  defaultValue?: SliderRange;
  /** Called with both ends on every step of a drag. */
  onValueChange?: (value: SliderRange) => void;
  /** Called with both ends once a drag or key press has ended. */
  onValueCommit?: (value: SliderRange) => void;
  /** What each end is called, read out with its value. `Minimum` and `Maximum` by default. */
  thumbLabels?: readonly [low: string, high: string];
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'rangeSlider'>;
}

type Values = number | readonly number[];

interface SliderFrameProps extends SliderSharedProps {
  value?: Values;
  defaultValue?: Values;
  onValueChange?: (value: Values) => void;
  onValueCommit?: (value: Values) => void;
  thumbs: (thumbClass: string) => ReactNode;
}

/** What `Slider` and `RangeSlider` share, which is all but how many thumbs there are. */
function SliderFrame(
  {
    ref,
    label,
    error,
    helperText,
    accent = 'primary',
    className,
    style,
    hideValue = false,
    disabled,
    onValueChange,
    onValueCommit,
    thumbs,
    'aria-label': ariaLabel,
    ...props
  }: SliderFrameProps & RefAttributes<HTMLDivElement>,
) {
  const styles = slider();
  return (
    <FieldFrame label={label} error={error} helperText={helperText} disabled={disabled} nativeLabel={false}>
      <BaseSlider.Root
        ref={ref}
        aria-label={ariaLabel}
        disabled={disabled}
        // The value only: Base UI's second argument would publish its own type.
        onValueChange={onValueChange ? (next) => onValueChange(next) : undefined}
        onValueCommitted={onValueCommit ? (next) => onValueCommit(next) : undefined}
        style={accentStyle(accent, style)}
        className={styles.root({ class: className })}
        {...props}
      >
        <BaseSlider.Control data-slot="slider-control" className={styles.control()}>
          <BaseSlider.Track data-slot="slider-track" className={styles.track()}>
            <BaseSlider.Indicator data-slot="slider-fill" className={styles.fill()} />
            {thumbs(styles.thumb())}
          </BaseSlider.Track>
        </BaseSlider.Control>
        {hideValue ? null : <BaseSlider.Value data-slot="slider-value" className={styles.value()} />}
      </BaseSlider.Root>
    </FieldFrame>
  );
}

/**
 * A number set by feel, between two ends.
 *
 * For a value where near enough is good enough and the effect shows as it
 * moves: a volume, an opacity, a density. When the exact number matters use
 * `Input` with `type="number"`, and for a few named steps `SegmentedControl`.
 *
 * The same field as `Input`: `label`, `helperText` and `error` are wired to
 * the thumb. The arrows move it by `step`, Page Up and Page Down by
 * `largeStep`, and Home and End to the ends. Built on Base UI's slider, whose
 * thumb is a native range input, so it submits with a form under `name`.
 *
 * ```tsx
 * <Slider label="Sample rate" name="rate" defaultValue={25} format={{ style: 'unit', unit: 'percent' }} />
 * ```
 */
export function Slider({ ref, min = 0, defaultValue = min, onValueChange, onValueCommit, ...props }: SliderProps & RefAttributes<HTMLDivElement>) {
  return (
    <SliderFrame
      ref={ref}
      data-slot="slider"
      min={min}
      defaultValue={defaultValue}
      onValueChange={onValueChange as SliderFrameProps['onValueChange']}
      onValueCommit={onValueCommit as SliderFrameProps['onValueCommit']}
      thumbs={(thumbClass) => <BaseSlider.Thumb data-slot="slider-thumb" aria-label={props['aria-label']} className={thumbClass} />}
      {...props}
    />
  );
}

/**
 * Two ends of a range on one track: a price from and to, a window of hours.
 *
 * `Slider` with a second thumb. Neither passes the other, and each is named by
 * `thumbLabels`, because the field's label names the pair.
 *
 * ```tsx
 * <RangeSlider label="Latency shown" defaultValue={[20, 400]} max={1000} format={{ style: 'unit', unit: 'millisecond' }} />
 * ```
 */
export function RangeSlider(
  { ref, min = 0, max = 100, defaultValue = [min, max], thumbLabels, labels, onValueChange, onValueCommit, ...props }: RangeSliderProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('rangeSlider', rangeSliderMessages, labels);
  return (
    <SliderFrame
      ref={ref}
      data-slot="range-slider"
      min={min}
      max={max}
      defaultValue={defaultValue}
      onValueChange={onValueChange as SliderFrameProps['onValueChange']}
      onValueCommit={onValueCommit as SliderFrameProps['onValueCommit']}
      thumbs={(thumbClass) =>
        (thumbLabels ?? [messages.minimum, messages.maximum]).map((name, index) => (
          <BaseSlider.Thumb key={index} index={index} aria-label={name} data-slot="slider-thumb" className={thumbClass} />
        ))
      }
      {...props}
    />
  );
}
