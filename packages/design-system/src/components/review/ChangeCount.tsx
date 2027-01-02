import type * as React from 'react';
import { cn } from '../../lib/recipe';
import { changeCount as changeCountMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';
import type { Noun } from '../../messages/noun';

export interface ChangeCountProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Lines or records added. */
  added: number;
  /** Lines or records removed. */
  removed: number;
  /** Lines or records moved or renamed. Printed only when given. */
  moved?: number;
  /**
   * The thing counted, for the spoken form, one and several, or a form for each plural
   * category of your language: `['line', 'lines']` reads
   * "1 line added, 50 lines removed".
   */
  noun?: Noun;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'changeCount'>;
  /** Additional classes for the count. */
  className?: string;
}

/**
 * The size of a change as `+77 −50`, in the `delta` roles.
 *
 * Change, not meaning: the added count is green because it was added, not because adding is
 * good. Screen readers hear the words rather than the signs.
 */
export function ChangeCount(
  { ref, added, removed, moved, noun, className, labels, ...rest }: ChangeCountProps & React.RefAttributes<HTMLSpanElement>,
) {
  const messages = withLabels(changeCountMessages, labels);
  return (
    <span ref={ref} data-slot="change-count" {...rest} className={cn('inline-flex gap-2 whitespace-nowrap type-data', className)}>
      <span dir="ltr" aria-hidden="true" className="text-delta-added">+{added}</span>
      <span dir="ltr" aria-hidden="true" className="text-delta-removed">−{removed}</span>
      {moved != null ? <span dir="ltr" aria-hidden="true" className="text-delta-moved">→{moved}</span> : null}
      <span className="sr-only">{messages.spoken({ added, removed, moved, noun })}</span>
    </span>
  );
}
