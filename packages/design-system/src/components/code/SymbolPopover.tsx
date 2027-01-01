import type { ButtonHTMLAttributes, RefAttributes } from 'react';
import type { CodeSymbol } from '../../lib/code';
import { recipe } from '../../lib/recipe';
import { SymbolDetails } from '../../lib/SymbolDetails';
import type { Labels } from '../../messages/messages';
import { Popover, type PopoverProps } from '../Popover';

const symbolPopover = recipe({
  base: 'm-0 inline cursor-pointer border-0 bg-transparent p-0 [font:inherit] text-inherit underline decoration-edge-strong underline-offset-4 hover:decoration-accent-primary hover:decoration-2',
});

export interface SymbolPopoverProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'>,
    Pick<PopoverProps, 'side' | 'align' | 'open' | 'defaultOpen' | 'onOpenChange'> {
  /** The class, function or type the name stands for. The name shown is `children`, or the symbol's own. */
  symbol: CodeSymbol;
  /** Words to use instead of its own in the details, for this one alone (ADR 0024). */
  labels?: Labels<'symbolDetails'>;
}

/**
 * A name in text or code that says what it is when pressed. It opens the details `SymbolCard` shows.
 *
 * It takes the font, size and colour of the text around it, and is underlined, so it can stand in
 * a sentence or in a line of `CodeView`. It opens on a press and not on hover, so it works by touch
 * and from the keyboard, and does not open while a reader is only passing over it.
 *
 * To put one in `CodeView`, give it a mark with `tone: 'plain'` and a `render`:
 *
 * @example
 * ```tsx
 * <CodeView
 *   code={source}
 *   marks={[{ line: 3, columns: [9, 14], tone: 'plain', render: (text) => <SymbolPopover symbol={total}>{text}</SymbolPopover> }]}
 * />
 * ```
 */
export function SymbolPopover(
  { ref, symbol, side, align, open, defaultOpen, onOpenChange, children, className, labels, ...props }: SymbolPopoverProps & RefAttributes<HTMLButtonElement>,
) {
  return (
    <Popover
      title={symbol.name}
      side={side}
      align={align}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      trigger={(
        <button ref={ref} type="button" data-slot="symbol-popover" {...props} className={symbolPopover({ className })}>
          {children ?? symbol.name}
        </button>
      )}
    >
      <SymbolDetails symbol={symbol} labels={labels} />
    </Popover>
  );
}
