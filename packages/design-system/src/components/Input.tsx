'use client';

import { forwardRef } from 'react';
import type { ComponentPropsWithRef, InputHTMLAttributes, Ref, TextareaHTMLAttributes } from 'react';
import { recipe } from '../lib/recipe';
import { Field as BaseField } from '@base-ui/react/field';
import { mergeProps } from '@base-ui/react/merge-props';
import { FieldFrame, accentStyle } from './fieldFrame';
import type { FieldProps } from './fieldFrame';
import type { ControlSize } from '../theme/media';

/**
 * Form controls — the reference for how a component in this system is built.
 *
 * Three things to copy from here:
 *
 *   1. **Every colour addresses a role.** `bg-surface-base`,
 *      `text-content-primary`, `border-edge-strong`, `text-intent-danger`. Every
 *      level is styled by the same classes, and a new one would be too.
 *   2. **Styling is a `recipe`, not a template string.** The recipe has one
 *      slot per element, so a consumer can reach any of them, and conflicts
 *      resolve — a caller's `bg-surface-raised` genuinely replaces the base's
 *      `bg-surface-base` rather than racing it in CSS source order.
 *   3. **Runtime values stay out of the class string.** The focus accent comes
 *      from a prop, so it travels as a custom property; a utility cannot be
 *      assembled at build time from a value known only at runtime.
 *
 * The label, message and ARIA wiring are not here: they are `FieldFrame` in
 * `./fieldFrame`, shared with `Checkbox` and `Switch` so that one field
 * implementation serves every control.
 */

/**
 * The control every text-shaped field wears: `Input`, `TextArea`, and both of
 * `Select`'s presentations — the native `<select>` and the listbox trigger.
 *
 * Exported for `./Select` (#164), whose closed trigger has to look like the
 * native control it replaced — one recipe is what makes that true rather than
 * approximately true. `src/index.ts` names this module's exports rather than
 * re-exporting it wholesale, so the recipe, and the `tailwind-variants` type
 * it carries, stays out of the published `.d.ts`.
 */
export const fieldControl = recipe({
  slots: {
    /**
     * No `outline-none` here, deliberately. The focus accent is a *border*
     * swap, and a border swap is invisible under forced-colors — which is why
     * `styles.css` declares a global `:focus-visible` outline. Suppressing the
     * outline from this slot defeats that rule: the utility carries a class and
     * a pseudo-class, so it outranks the bare `:focus-visible` selector and
     * wins on exactly the keyboard focus the rule exists to cover.
     *
     * The `disabled:` half is the treatment `Select`'s listbox trigger already
     * wore: a sunken ground, the subtle edge and muted ink. Without it a
     * disabled `Input` rendered exactly like an editable one — the username
     * in the account-settings proof read as a field you could change (#252).
     */
    control:
      'w-full border strong:border-2 border-[var(--field-edge)] [--field-edge:var(--ds-border-default)] strong:[--field-edge:var(--ds-border-strong)] bg-surface-base type-body text-content-primary transition-colors placeholder:text-content-muted focus:border-[var(--field-accent)] ' +
      'disabled:cursor-not-allowed disabled:border-edge-subtle disabled:bg-surface-sunken disabled:text-content-muted',
  },
  variants: {
    /**
     * Padding differs by control: a textarea is a box, the others are lines.
     * A line takes its height, inset and type from `size`, the control scale
     * (ADR 0011); a box grows with its rows and keeps its own.
     */
    shape: {
      line: { control: 'py-0' },
      box: { control: 'p-4 text-control' },
    },
    /**
     * A step of the control scale. A fixed border-box height, so a field is the
     * height of a `Button` of the same size beside it, whatever its font.
     * Spelled out per step: Tailwind reads the source, not a template.
     */
    size: {
      inherit: {},
      xs: {},
      sm: {},
      md: {},
      lg: {},
    },
    invalid: {
      true: {
        // Focused too, or the accent takes the edge's place while the error is being fixed.
        // The ring joins the edge in the same colour, so a focused error has one red outline.
        control:
          'border-intent-danger focus:border-intent-danger '
          + '[--ds-focus-color:var(--ds-intent-danger)] [--ds-focus-offset:0px]',
      },
    },
    interactive: {
      true: { control: 'cursor-pointer' },
    },
  },
  compoundVariants: [
    // No `size`: the step its nearest container declares (`data-control-size`,
    // ADR 0012), which is `md` outside any container.
    { shape: 'line', size: 'inherit', class: { control: 'h-control px-control text-control' } },
    { shape: 'line', size: 'xs', class: { control: 'h-control-xs px-control-xs text-control-xs' } },
    { shape: 'line', size: 'sm', class: { control: 'h-control-sm px-control-sm text-control-sm' } },
    { shape: 'line', size: 'md', class: { control: 'h-control-md px-control-md text-control-md' } },
    { shape: 'line', size: 'lg', class: { control: 'h-control-lg px-control-lg text-control-lg' } },
  ],
  defaultVariants: {
    shape: 'line',
    size: 'inherit',
    invalid: false,
  },
});

/** Props a single-line field adds for sitting in a row of other controls. */
export interface LineFieldProps {
  /**
   * The step of the control scale — an override. Left unset, the field takes
   * the step its nearest container declares (`controlSize` on `Inline`,
   * `Stack` or `Toolbar`, or `data-control-size` on any element; ADR 0012),
   * and `md` (40px) outside any container. A `Button` does the same, so a
   * field and a button on one line agree without either being told.
   */
  size?: ControlSize;
  /**
   * Where the visible label sits. `above` for a stacked form; `beside` for a
   * toolbar or filter row, where the label sits on the control's centre line
   * and the field is no taller than the control.
   */
  labelPlacement?: 'above' | 'beside';
}

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'size'>,
    FieldProps,
    LineFieldProps {}

/**
 * A single-line text field, with its label, helper text and error as one unit.
 *
 * `Input`, `TextArea` and `Select` share one contract — `label`, `error`,
 * `helperText`, `accent` — and one recipe. The first two share a page; `Select`
 * has its own, for the list it opens. Pick by the shape of the answer, not by
 * styling: one line, several, or one of a fixed set.
 *
 * The field owns its own labelling. Supplying `label` associates it with a
 * generated `id` when the caller gives none, and `error` does three things at
 * once — the message, `aria-invalid`, and the danger border — so an invalid
 * field cannot end up looking wrong while announcing nothing.
 *
 * The message joins the control's `aria-describedby` and is read when the
 * field takes focus. It is not a live region. Pair a form with `ErrorSummary`,
 * which is what announces a failed submit.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    helperText,
    /**
     * Semantic accent for the focus border, as on every control here. Declared
     * on `FieldProps` in `./fieldFrame`, and named again at the default so the
     * generated props table has a description rather than a blank cell.
     */
    accent = 'primary',
    /** Merged onto the control itself, not the label-and-error group. */
    className = '',
    size,
    labelPlacement = 'above',
    id,
    style,
    ...props
  },
  ref,
) {
  const styles = fieldControl({ invalid: Boolean(error), size: size ?? 'inherit' });

  return (
    <FieldFrame label={label} error={error} helperText={helperText} labelPlacement={labelPlacement}>
      <BaseField.Control
        ref={ref}
        id={id}
        data-slot="field-control"
        style={accentStyle(accent, style)}
        // `class` is the recipe's override slot: it merges in rather than being
        // appended after, so a caller's utility actually wins.
        className={styles.control({ class: className })}
        {...props}
      />
    </FieldFrame>
  );
});

Input.displayName = 'Input';

export interface TextAreaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'>,
    FieldProps {}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  {
    label,
    error,
    helperText,
    /**
     * Semantic accent for the focus border, as on every control here. Declared
     * on `FieldProps` in `./fieldFrame`, and named again at the default so the
     * generated props table has a description rather than a blank cell.
     */
    accent = 'primary',
    /** Merged onto the control itself, not the label-and-error group. */
    className = '',
    id,
    style,
    ...props
  },
  ref,
) {
  const styles = fieldControl({ shape: 'box', invalid: Boolean(error) });

  // `id` goes to `Field.Control`, not onto the element `render` returns. Set
  // there, it overwrote the id the label's `for` points at — with the
  // caller's, or with `undefined` when none was given — so a click on the
  // words focused nothing. The name survived only through `aria-labelledby`.
  return (
    <FieldFrame label={label} error={error} helperText={helperText}>
      {/*
        The function form of `render`, not the element form, because
        `Field.Control` is typed to `HTMLInputElement`, and a textarea's own
        props spread through it are a type error. The two sets are merged, not
        spread one over the other: a caller's `onChange` or `onBlur` used to
        replace the field's own, which then never saw the control as dirty,
        filled or touched. The ref goes to `Field.Control`, which merges it, and
        so does the value, which it compares with the first one to know dirty.
      */}
      <BaseField.Control
        ref={ref}
        id={id}
        value={props.value}
        defaultValue={props.defaultValue}
        data-slot="field-control"
        render={(controlProps) => (
          <textarea
            {...mergeProps<'textarea'>(controlProps as ComponentPropsWithRef<'textarea'>, props)}
            ref={controlProps.ref as Ref<HTMLTextAreaElement>}
            style={accentStyle(accent, style)}
            className={styles.control({ class: className })}
          />
        )}
      />
    </FieldFrame>
  );
});

TextArea.displayName = 'TextArea';
