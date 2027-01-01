import type { HTMLAttributes, RefAttributes } from 'react';
import type { CodeSymbol } from '../../lib/code';
import { recipe } from '../../lib/recipe';
import { SymbolDetails } from '../../lib/SymbolDetails';
import type { Labels } from '../../messages/messages';

const symbolCard = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1 border border-edge-default strong:border-2 strong:border-edge-strong bg-surface-base p-3 text-content-primary',
    name: 'm-0 type-code type-strong wrap-anywhere',
  },
});

export interface SymbolCardProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The class, function or type to describe. Only its name and kind are needed. */
  symbol: CodeSymbol;
  /** Words to use instead of its own in the details, for this one alone (ADR 0024). */
  labels?: Labels<'symbolDetails'>;
}

/**
 * What a name in code is: its kind, how it is declared, what it is for, where it is, and how much
 * uses it.
 *
 * It answers "what is this?" without opening the file. Put it beside a drawing or a list, for what
 * is selected there. Where the name itself appears in text or code, `SymbolPopover` opens the same
 * details from it. It needs no client script.
 *
 * @example
 * ```tsx
 * <SymbolCard symbol={{ name: 'total', kind: 'function', path: 'src/cart.ts', line: 12, uses: { count: 9, files: 3 } }} />
 * ```
 */
export function SymbolCard({ ref, symbol, className, labels, ...props }: SymbolCardProps & RefAttributes<HTMLElement>) {
  const styles = symbolCard();
  return (
    <section ref={ref} data-slot="symbol-card" aria-label={symbol.name} {...props} className={styles.root({ className })}>
      <p className={styles.name()}>{symbol.name}</p>
      <SymbolDetails symbol={symbol} labels={labels} />
    </section>
  );
}
