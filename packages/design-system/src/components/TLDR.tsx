import type React from 'react';
import { BoltIcon } from '../icons';

export interface TLDRProps {
  children: React.ReactNode;
}

export const TLDR: React.FC<TLDRProps> = ({ children }) => {
  return (
    <div
      data-slot="tldr"
      // The offset shadow is the strong drawing, behind `strong:` (DESIGN.md §6).
      className="border strong:border-2 strong:shadow-hard-accent-secondary"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        borderColor: 'var(--ds-accent-secondary)',
        backgroundColor: 'var(--ds-surface-base)',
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
};
