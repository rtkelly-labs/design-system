import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { BoltIcon } from '../icons';
import { cn } from '../lib/recipe';
import { tldr as tldrMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

export interface TLDRProps extends HTMLAttributes<HTMLDivElement> {
  /** The summary: a sentence, or a few short paragraphs. */
  children: ReactNode;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'tldr'>;
}

/** A short summary at the head of an article. `className`, `style`, `ref` and `div` attributes go to its frame. */
export const TLDR = forwardRef<HTMLDivElement, TLDRProps>(function TLDR(
  { children, className, style, labels, ...props },
  ref,
) {
  const messages = withLabels(tldrMessages, labels);
  return (
    <div
      ref={ref}
      {...props}
      data-slot="tldr"
      // The offset shadow is the strong drawing, behind `strong:` (DESIGN.md §6).
      className={cn('my-8 border bg-surface-base p-6 strong:border-2 strong:shadow-hard-accent-secondary', className)}
      style={{
        borderColor: 'var(--ds-accent-secondary)',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <BoltIcon size="md" color="var(--ds-accent-secondary)" />
        <span className="type-heading-4 text-accent-secondary">{messages.title}</span>
      </div>
      {/* In an article its paragraphs have margins, which the box's padding is instead of. */}
      <div
        className="type-body text-content-primary [&>:first-child]:mt-0 [&>:last-child]:mb-0"
      >
        {children}
      </div>
    </div>
  );
});
