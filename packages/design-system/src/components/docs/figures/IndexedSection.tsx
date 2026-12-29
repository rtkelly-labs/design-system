import type { ReactNode } from 'react';
import * as React from 'react';
import { cn } from '../../../lib/recipe';
import type { Weight } from '../../../lib/theme';
import type { FigureForm } from './FigureFrame';

export interface IndexedSectionProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Short reference drawn before the title, such as `A`, `B2`, or `01`. */
  index: ReactNode;
  /** Section heading. */
  title: ReactNode;
  /** Heading level for `title`, so the section sits correctly in the page outline. */
  headingLevel?: 2 | 3 | 4;
  /** Controls drawn at the right of the header, such as a comment button. */
  actions?: ReactNode;
  /**
   * `box` draws a box; `line` draws only the reference, the title and one line under them. Left
   * out, a section is a box unless its parent is already framed (`data-framed`), as a `DrawingSheet` is.
   */
  form?: FigureForm;
  /**
   * `quiet` is a thin box with the reference and the title inside it. `strong` is a 2px box with the title in a bar and a solid reference, raised when it is in another frame, and it keeps its
   * box there. Left out, the section follows the nearest `data-weight`, so a strong `DrawingSheet`
   * has strong sections.
   */
  weight?: Weight;
  /** Section content. */
  children?: ReactNode;
  /** Additional classes for the root. */
  className?: string;
}

const EDGE = 'border-edge-default strong:border-edge-strong';
// Quiet, the title is the first line inside the box, as in a `FigureFrame`. Strong, it has a bar of its own.
const BAR = `strong:border-b-2 ${EDGE}`;
const SECTION = {
  box: {
    root: `border strong:border-2 ${EDGE} bg-surface-base strong:in-data-framed:bg-surface-raised`,
    header: `quiet:px-5 quiet:pt-5 ${BAR}`,
    title: 'strong:py-2',
    body: 'p-5 quiet:pt-3',
  },
  line: { root: '', header: `border-b ${BAR}`, title: 'py-2', body: 'py-4' },
  /** A box that a framed parent turns into a line, unless it is strong. */
  auto: {
    root: `border strong:border-2 ${EDGE} bg-surface-base quiet:in-data-framed:border-0 quiet:in-data-framed:bg-transparent strong:in-data-framed:bg-surface-raised`,
    header: `quiet:px-5 quiet:pt-5 quiet:in-data-framed:border-b quiet:in-data-framed:px-0 quiet:in-data-framed:pt-0 ${BAR}`,
    title: 'strong:py-2 quiet:in-data-framed:py-2',
    body: 'p-5 quiet:pt-3 quiet:in-data-framed:px-0 quiet:in-data-framed:py-4',
  },
} as const;

/**
 * A section with a reference to point at: the reference, a heading, an optional actions slot and a
 * body. Works on its own, inside an article, or within a `DrawingSheet`.
 */
export const IndexedSection = React.forwardRef<HTMLElement, IndexedSectionProps>(function IndexedSection(
  { index, title, headingLevel = 3, actions, form, weight, children, className, ...rest },
  ref,
) {
  const look = SECTION[form ?? 'auto'];
  const headingId = React.useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      {...rest}
      data-slot="indexed-section"
      data-weight={weight}
      className={cn('flex min-w-0 flex-col', look.root, className)}
    >
      <header data-slot="indexed-section-header" className={cn('flex items-stretch', look.header)}>
        <span
          data-slot="indexed-section-index"
          className="flex items-center pr-3 font-sans text-lg font-bold text-content-primary strong:min-w-12 strong:justify-center strong:bg-content-primary strong:px-3 strong:text-content-inverse"
        >
          {index}
        </span>
        <Heading
          id={headingId}
          data-slot="indexed-section-title"
          className={cn('m-0 flex flex-1 items-center font-sans text-lg font-bold tracking-tight text-content-primary strong:px-4', look.title)}
        >
          {title}
        </Heading>
        {actions != null ? (
          <div data-slot="indexed-section-actions" className="flex items-center gap-2 pl-3 strong:pr-3">
            {actions}
          </div>
        ) : null}
      </header>
      <div data-slot="indexed-section-body" data-framed={form === 'line' ? undefined : ''} className={cn('min-w-0', look.body)}>
        {children}
      </div>
    </section>
  );
});
