import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { recipe } from '../lib/recipe';
import { controlSizeAttribute, GAP_CLASS } from '../lib/composition';
import type { CompositionGap } from '../lib/composition';
import type { ControlSize } from '../theme/media';

export type { CompositionGap } from '../lib/composition';

/**
 * What an `Inline` lines its items up on.
 *
 * - `center` — box centres: the control centre line (ADR 0011). Controls, and
 *   the badges, tags and toggles beside them. The default.
 * - `baseline` — first text baselines: a badge or tag inside running text,
 *   where the words, not the boxes, are what line up.
 * - `field` — a stacked form row. Tops aligned, and an item with no field label
 *   (a submit button) dropped by one label line, so it sits level with the
 *   controls; helper or error text under one field never moves the others.
 *   The drop is one label line, so labels must stay on one line: a label that
 *   wraps moves its own control down and the row loses its centre line. Keep
 *   them short, or give the row room.
 * - `start`, `end`, `stretch` — box edges, for what is not a control.
 */
export type InlineAlign = 'center' | 'baseline' | 'field' | 'start' | 'end' | 'stretch';

/** How an `Inline` distributes its items along the line. */
export type InlineJustify = 'start' | 'center' | 'end' | 'between';

/** The elements a composition primitive may render as. */
export type CompositionElement = 'div' | 'section' | 'header' | 'footer' | 'nav' | 'ul' | 'ol' | 'li' | 'p' | 'span';

/** Shared by `Inline`, `Stack` and `Toolbar`. */
export interface CompositionProps {
  /**
   * The control step for everything inside: every `Button`, `Input`, `Select`,
   * `TimeRangePicker`, `FilterBar` and `Pagination` given no `size` takes it,
   * down to the nearest container that declares another (ADR 0012). Unset, the
   * container declares nothing and its controls take its parent's step — `md`
   * outside any. A touch surface declares `lg`.
   */
  controlSize?: ControlSize;
  /**
   * The space between items: the gap of a control step (`xs` 4px, `sm` 8px,
   * `md` 12px, `lg` 16px on the web). Unset, the gap of the step the container
   * is at, so a row of `sm` controls is `sm`'s gap apart. `none` for items
   * that touch.
   */
  gap?: CompositionGap;
  /** The element rendered. Default `div`. */
  as?: CompositionElement;
}

export interface InlineProps extends HTMLAttributes<HTMLElement>, CompositionProps {
  /** The items on the line: controls, marks, words. None is told a size. */
  children?: ReactNode;
  /** What the items line up on. Default `center`, the control centre line. */
  align?: InlineAlign;
  /** How the items are distributed along the line. Default `start`. */
  justify?: InlineJustify;
  /**
   * Whether the items wrap onto further lines when the row runs out of width.
   * Default `true`: on a phone a row wraps, and each line keeps its alignment.
   */
  wrap?: boolean;
}

const inline = recipe({
  base: 'flex min-w-0',
  variants: {
    align: {
      center: 'items-center',
      baseline: 'items-baseline',
      // Spelled out for Tailwind: `FIELD_LABEL_OFFSET`, a field's label line.
      field: 'items-start [&>:not(:has([data-slot=field-label]))]:mt-[calc(var(--ds-role-label-size,0.8125rem)*var(--ds-role-label-leading,1.4)+0.375rem)]',
      start: 'items-start',
      end: 'items-end',
      stretch: 'items-stretch',
    },
    justify: {
      start: 'justify-start',
      center: 'justify-center',
      end: 'justify-end',
      between: 'justify-between',
    },
    wrap: {
      true: 'flex-wrap',
      false: 'flex-nowrap',
    },
  },
  defaultVariants: { align: 'center', justify: 'start', wrap: true },
});

/**
 * A row. The container owns the composition — the control step, the gap and
 * the line its items share — so the components in it stay context-free
 * (ADR 0012).
 *
 * Declare the step once and every control in the row agrees, without being
 * told:
 *
 * ```tsx
 * <Inline controlSize="sm">
 *   <Input aria-label="Filter" placeholder="id or title" />
 *   <Select aria-label="Assignee" options={people} />
 *   <Button variant="primary">Add</Button>
 *   <Button square aria-label="Settings"><NerdIcon name="settings" aria-hidden /></Button>
 * </Inline>
 * ```
 *
 * A control's own `size` is an override. Layout only: no frame, no ground, no
 * shadow and no weight, so it never says how loud what it holds is. A server
 * component — it reads no context.
 */
export const Inline = forwardRef<HTMLElement, InlineProps>(function Inline(
  { as: Element = 'div', controlSize, gap, align, justify, wrap, className, children, ...props },
  ref,
) {
  return (
    <Element
      ref={ref as never}
      data-slot="inline"
      {...controlSizeAttribute(controlSize)}
      {...props}
      className={inline({ align, justify, wrap, class: `${GAP_CLASS[gap ?? 'inherit']} ${className ?? ''}` })}
    >
      {children}
    </Element>
  );
});
