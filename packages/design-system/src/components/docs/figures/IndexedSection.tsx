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
   * `box` draws a thin box; `line` draws only the reference, the title and one line under them. Left
   * out, a section is a box unless its parent is already framed (`data-framed`), as a `DrawingSheet` is.
   */
  form?: FigureForm;
  /**
   * `strong` is a 2px box with a solid reference, raised when it is in another frame, and it keeps its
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
const TAB = 'strong:min-w-12 strong:justify-center strong:bg-content-primary strong:text-content-inverse';
const SECTION = {
  box: {
    root: `border strong:border-2 ${EDGE} bg-surface-base strong:in-data-framed:bg-surface-raised`,
    index: `border-r strong:border-r-0 ${EDGE} px-3 ${TAB}`,
    title: 'px-4',
    body: 'p-4 sm:p-6',
  },
  line: { root: '', index: `pr-3 strong:px-3 ${TAB}`, title: 'strong:px-4', body: 'py-4' },
  /** A box that a framed parent turns into a line, unless it is strong. */
  auto: {
    root: `border strong:border-2 ${EDGE} bg-surface-base quiet:in-data-framed:border-0 quiet:in-data-framed:bg-transparent strong:in-data-framed:bg-surface-raised`,
    index: `border-r strong:border-r-0 ${EDGE} px-3 quiet:in-data-framed:border-r-0 quiet:in-data-framed:pl-0 ${TAB}`,
    title: 'px-4 quiet:in-data-framed:px-0',
    body: 'p-4 sm:p-6 quiet:in-data-framed:px-0 quiet:in-data-framed:py-4',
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
      <header data-slot="indexed-section-header" className="flex items-stretch border-b strong:border-b-2 border-edge-default strong:border-edge-strong">
        <span
          data-slot="indexed-section-index"
          className={cn('flex items-center font-sans text-lg font-bold text-content-primary', look.index)}
        >
          {index}
        </span>
        <Heading
          id={headingId}
          data-slot="indexed-section-title"
          className={cn('m-0 flex flex-1 items-center py-2 font-sans text-lg font-bold tracking-tight text-content-primary', look.title)}
        >
          {title}
        </Heading>
        {actions != null ? (
          <div data-slot="indexed-section-actions" className="flex items-center gap-2 px-3">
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
