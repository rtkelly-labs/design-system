import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { BoltIcon } from '../icons';
import { cn } from '../lib/recipe';

export interface TLDRProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

/** A short summary at the head of an article. `className`, `style`, `ref` and `div` attributes go to its frame. */
export const TLDR = forwardRef<HTMLDivElement, TLDRProps>(function TLDR(
  { children, className, style, ...props },
  ref,
) {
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
        <span
          style={{
            fontFamily: 'var(--ds-font-display)',
            fontWeight: 800,
            fontSize: '1rem',
            textTransform: 'uppercase',
            color: 'var(--ds-accent-secondary)',
          }}
        >
          TL;DR
        </span>
      </div>
      {/* In an article its paragraphs have margins, which the box's padding is instead of. */}
      <div
        className="[&>:first-child]:mt-0 [&>:last-child]:mb-0"
        style={{
          fontFamily: 'var(--ds-font-body)',
          fontSize: '1rem',
          fontWeight: 500,
          color: 'var(--ds-text-primary)',
          lineHeight: 1.6,
        }}
      >
        {children}
      </div>
    </div>
  );
});
