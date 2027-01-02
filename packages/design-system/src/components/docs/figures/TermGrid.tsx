import type * as React from 'react';
import { cn } from '../../../lib/recipe';
import { childItems, defineFigureItem } from './FigureFrame';
import { termGrid as termGridMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export interface TermItem {
  /** The word being defined. */
  term: string;
  /** A plain-language scale or example, set in mono under the definition. */
  scale?: string;
  /** The definition, in a sentence. */
  children?: React.ReactNode;
}

/** MDX-only glossary entry, for example `<Term term="Chroma" scale="0 = grey">How colourful.</Term>`. */
export const Term = defineFigureItem<TermItem>('Term');

export interface TermGridProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name for the glossary. */
  label?: string;
  /** Data form. If omitted, the component reads `<Term>` children. */
  terms?: readonly TermItem[];
  /** `<Term>` items. */
  children?: React.ReactNode;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'termGrid'>;
  /** Additional classes for the grid. */
  className?: string;
}

/** A glossary of the words a page depends on, each with a plain-language scale. */
export function TermGrid(
  { ref, label, terms: termsProp, children, className, labels, ...rest }: TermGridProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(termGridMessages, labels);
  const terms = termsProp ?? childItems(children, Term);
  return (
    <div data-slot="term-grid" ref={ref} role="group" aria-label={label ?? messages.label} {...rest} className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem]', className)}>
      <dl className="m-0 grid @xl:grid-cols-2">
        {terms.map((t, i) => (
          <div key={`${t.term}-${i}`} className="flex flex-col gap-1 border-b border-edge-subtle p-4 @xl:odd:border-e">
            <dt className="type-heading-4 text-content-primary">{t.term}</dt>
            {t.children && <dd className="m-0 type-data text-content-secondary [&_p]:m-0">{t.children}</dd>}
            {t.scale && <dd className="m-0 type-note text-content-muted">{t.scale}</dd>}
          </div>
        ))}
      </dl>
      <span className="sr-only">{terms.length === 0 ? messages.empty : messages.summary({ count: terms.length })}</span>
    </div>
  );
}
