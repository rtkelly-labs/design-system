import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { recipe } from '../lib/recipe';
import { controlSizeAttribute, GAP_CLASS } from '../lib/composition';
import type { CompositionProps } from './Inline';

/** How a `Stack` places its items across its width. */
export type StackAlign = 'stretch' | 'start' | 'center' | 'end';

export interface StackProps extends HTMLAttributes<HTMLElement>, CompositionProps {
  /** The items, top to bottom: fields, rows, blocks. */
  children?: ReactNode;
  /** Where each item sits across the column. Default `stretch`: a field fills it. */
  align?: StackAlign;
}

const stack = recipe({
  // Never wider than what it is in, in a column that does not stretch it: a table or a strip in it scrolls instead.
  base: 'flex min-w-0 max-w-full flex-col',
  variants: {
    align: {
      stretch: 'items-stretch',
      start: 'items-start',
      center: 'items-center',
      end: 'items-end',
    },
  },
  defaultVariants: { align: 'stretch' },
});

/**
 * A column. The vertical half of the composition layer (ADR 0012): it owns the
 * gap between its items and, when told, the control step of everything in it.
 *
 * ```tsx
 * <Stack controlSize="lg">
 *   <Input label="Email" />
 *   <Input label="Password" type="password" />
 *   <Button variant="primary">Sign in</Button>
 * </Stack>
 * ```
 *
 * The gap is a control step's, like a row's: a stacked form of `md` fields is
 * `md`'s gap apart. Section spacing is the page's business, not this one's.
 * Layout only and a server component, as `Inline` is.
 */
export function Stack(
  {
    ref,
    /** The element rendered. */
    as: Element = 'div',
    controlSize,
    gap,
    align,
    className,
    children,
    ...props
  }: StackProps & RefAttributes<HTMLElement>,
) {
  return (
    <Element
      ref={ref as never}
      data-slot="stack"
      {...controlSizeAttribute(controlSize)}
      {...props}
      className={stack({ align, class: `${GAP_CLASS[gap ?? 'inherit']} ${className ?? ''}` })}
    >
      {children}
    </Element>
  );
}
