'use client';

import { forwardRef, useId } from 'react';
import type { HTMLAttributes } from 'react';
import { Radio as BaseRadio } from '@base-ui/react/radio';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import { recipe } from '../lib/recipe';
import { shapeClass } from '../lib/shape';

const control = recipe({
  slots: {
    root: 'flex items-center gap-3 text-content-secondary',
    label: 'type-label text-control-sm',
    // The frame is the control's height, its border inside it, so it stands level with a button of its row's step (ADR 0011).
    // `min-`, because a finger gets a taller choice than any step.
    choices: 'flex min-h-control border-2 border-edge-strong',
    choice:
      'flex cursor-pointer items-center px-control type-body text-control text-content-primary touch-targets:min-h-11 large-targets:min-w-11 large-targets:justify-center '
      + 'not-data-checked:hover:bg-surface-raised data-checked:bg-accent-primary data-checked:text-content-inverse '
      // Forced colours drop every fill that is not a system colour, and the fill is the only mark.
      + 'forced-colors:data-checked:bg-[Highlight] forced-colors:data-checked:text-[HighlightText]',
    // The browser also paints a page-coloured plate behind text there, which would hide the chosen word.
    word: 'forced-colors:in-data-checked:forced-color-adjust-none',
  },
  variants: { hideLabel: { true: { label: 'sr-only' } } },
});

export interface SegmentedControlChoice {
  /** What `onValueChange` is called with. Unique within the control. */
  value: string;
  /** One word where it can be. */
  label: string;
}

export interface SegmentedControlProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children' | 'onChange'> {
  /** What is being chosen: "Format". The accessible name of the set. */
  label: string;
  /** Keep the label for assistive technology only, where the choices say it themselves. */
  hideLabel?: boolean;
  /** Two to five choices, all of them visible. For more, use `Select`. */
  choices: readonly SegmentedControlChoice[];
  /** The current choice. */
  value: string;
  /** Called with the new choice, which takes effect at once. */
  onValueChange: (value: string) => void;
  /** Merged into the row's classes. */
  className?: string;
}

/**
 * One of a few ways to look at the same thing, in one frame: a format, a unit,
 * a density. It is a radio group, so the arrow keys move between the choices.
 *
 * It is a solid mark, and the eye goes to it, so put it beside what it
 * changes. Its size is the row's, like a button's (`Inline`, `Toolbar`), or `md` in
 * no row. Three or more choices also say which one is current better than two
 * do. For showing one panel of several use `Tabs`, and for on and off `Switch`.
 */
export const SegmentedControl = forwardRef<HTMLDivElement, SegmentedControlProps>(function SegmentedControl(
  { label, hideLabel = false, choices, value, onValueChange, className, ...props },
  ref,
) {
  const id = useId();
  const styles = control({ hideLabel });
  return (
    <div ref={ref} data-slot="segmented-control" className={styles.root({ class: className })} {...props}>
      <span id={id} data-shape={hideLabel ? undefined : 'label'} className={styles.label({ class: !hideLabel && shapeClass('label') })}>{label}</span>
      <BaseRadioGroup
        aria-labelledby={id}
        value={value}
        onValueChange={(next) => onValueChange(String(next))}
        data-slot="segmented-control-choices"
        className={styles.choices()}
      >
        {choices.map((choice) => (
          <BaseRadio.Root key={choice.value} value={choice.value} className={styles.choice()}>
            <span data-shape="label" className={styles.word({ class: shapeClass('label') })}>{choice.label}</span>
          </BaseRadio.Root>
        ))}
      </BaseRadioGroup>
    </div>
  );
});
