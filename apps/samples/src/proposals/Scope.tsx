import type { CSSProperties, ReactNode } from 'react';
import type { ThemeLevel } from '@rtkelly-labs/design-system';

/**
 * A region drawn on a named Level with some of its custom properties replaced.
 *
 * `data-theme` has to sit on the same element as the replacements: the package
 * declares its Tailwind colours (`--color-*`) from the `--ds-*` properties on
 * whichever element carries `data-theme`, so a replacement further down the tree
 * would change the property and not the colour drawn from it.
 */
export function Scope({
  level,
  vars,
  weight,
  className,
  children,
}: {
  level: ThemeLevel;
  vars?: Readonly<Record<string, string>>;
  /** Pins the weight inside, so the page's `?weight=` cannot redraw a comparison that names its own. */
  weight?: 'strong' | 'quiet';
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-theme={level} data-weight={weight} style={vars as CSSProperties} className={`bg-surface-base text-content-primary ${className ?? ''}`}>
      {children}
    </div>
  );
}

export function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b-2 border-edge-subtle py-1 font-mono text-xs">
      <span className="text-content-muted">{label}</span>
      <span>
        <span className="font-bold">{value}</span>
        {note ? <span className="text-content-muted"> {note}</span> : null}
      </span>
    </div>
  );
}

/** A proposal page; once its question is settled it says so, and keeps only what was chosen. */
export function ProposalPage({
  title,
  question,
  status = 'open',
  children,
}: {
  title: string;
  question: ReactNode;
  status?: 'open' | 'decided';
  children: ReactNode;
}) {
  return (
    <main id="main-content" className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-8 pb-16 md:px-6">
      <header>
        <p className="m-0 font-mono text-xs font-bold uppercase tracking-widest text-content-muted">
          {status === 'decided' ? 'Decided · in the package' : 'Proposal · not in the package'}
        </p>
        <h1 className="m-0 mt-1 font-display text-4xl font-extrabold uppercase">{title}</h1>
        <div className="mt-3 max-w-3xl text-content-secondary">{question}</div>
      </header>
      {children}
    </main>
  );
}
