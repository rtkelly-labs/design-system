import type * as React from 'react';
import { cn } from '../../../lib/recipe';
import { childItems, defineFigureItem } from './FigureFrame';
import { decision as decisionMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export interface DecisionOption {
  /** The option, as a short heading. */
  title: string;
  /** What it costs, in a line. */
  cost?: string;
  /** Marks the recommended option. */
  picked?: boolean;
  /** One or two sentences on what the option does. */
  children?: React.ReactNode;
}

/** MDX-only option, for example `<Option title="5.5:1" picked cost="…">…</Option>`. */
export const Option = defineFigureItem<DecisionOption>('Option');

export interface DecisionProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The question being decided. Also the accessible name. */
  question: string;
  /** One line on why it matters, under the question. */
  context?: string;
  /** Data form. If omitted, the component reads `<Option>` children. */
  options?: readonly DecisionOption[];
  /** The recommendation, under the options. */
  recommendation?: React.ReactNode;
  /** `<Option>` items. */
  children?: React.ReactNode;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'decision'>;
  /** Additional classes for the frame. */
  className?: string;
}

/** A decision laid out as options with costs, with the recommended one marked. */
export function Decision(
  { ref, question, context, options: optionsProp, recommendation, children, className, labels, ...rest }: DecisionProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(decisionMessages, labels);
  const options = optionsProp ?? childItems(children, Option);
  const picked = options.find((o) => o.picked);
  return (
    <div data-slot="decision" ref={ref} role="group" aria-label={question} {...rest} className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem] border-[3px] border-intent-warning bg-surface-raised strong:shadow-hard-md', className)}>
      <div className="border-b-2 border-intent-warning px-4 py-3">
        <p className="m-0 type-heading-4 text-content-primary">{question}</p>
        {context && <p className="m-0 mt-1 type-note text-content-muted">{context}</p>}
      </div>
      <div className="grid @xl:grid-cols-2">
        {options.map((o, i) => (
          <div key={`${o.title}-${i}`} data-slot="decision-option" className={cn('flex flex-col gap-2 border-b border-edge-subtle px-4 py-3 @xl:odd:border-e', o.picked && 'bg-surface-sunken')}>
            <p className="m-0 flex items-baseline justify-between gap-2 type-heading-4 text-content-primary">
              <span>{o.title}</span>
              {o.picked && <span className="border-2 border-intent-success px-1 type-status text-intent-success">{messages.recommended}</span>}
            </p>
            {o.children && <div className="type-data text-content-secondary [&_p]:m-0">{o.children}</div>}
            {o.cost && <p className="m-0 type-note text-content-muted">{`${messages.cost} `}<span>{o.cost}</span></p>}
          </div>
        ))}
      </div>
      <span className="sr-only">{options.length === 0 ? messages.empty : messages.summary({ count: options.length, recommended: picked ? picked.title : undefined })}</span>
      {recommendation && <div className="px-4 py-3 type-data text-content-primary [&_p]:m-0">{recommendation}</div>}
    </div>
  );
}
