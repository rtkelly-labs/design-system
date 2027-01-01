import type { ReactNode } from 'react';
import * as React from 'react';
import { cn } from '../../lib/recipe';
import { keyedDiff as keyedDiffMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';

/** What happened to a record between baseline and candidate, matched by its stable key. */
export type KeyedChange = 'added' | 'removed' | 'changed' | 'renamed' | 'unchanged';

export interface KeyedDiffRow {
  /** A stable React key for the row. Give one when rows can reorder or be inserted and `cells` hold state; the index is used otherwise. */
  id?: string | number;
  /** The record's stable identity — a method id, a package name, a cluster key. */
  identity: ReactNode;
  /** What happened to the record. */
  change: KeyedChange;
  /** One cell per entry in `columns`, typically `DeltaValue`s. */
  cells?: readonly ReactNode[];
}

export interface KeyedDiffProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Says what the records are and what they are keyed by. Rendered as the table caption. */
  caption: ReactNode;
  /** Heading for the identity column. */
  identityLabel?: string;
  /** Headings for the measured columns after the identity. */
  columns?: readonly string[];
  /** One row per record, in reading order. Sort by change or by identity before passing them in. */
  rows: readonly KeyedDiffRow[];
  /** Printed when there are no rows. */
  emptyText?: ReactNode;
  /** Replaces the change words, for a translated page. */
  changeLabels?: Partial<Record<KeyedChange, string>>;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'keyedDiff'>;
  /** Additional classes for the root. */
  className?: string;
}

const LOOK: Record<KeyedChange, { glyph: string; tone: string }> = {
  added: { glyph: '+', tone: 'text-delta-added' },
  removed: { glyph: '−', tone: 'text-delta-removed' },
  changed: { glyph: 'Δ', tone: 'text-content-secondary' },
  renamed: { glyph: '→', tone: 'text-delta-moved' },
  unchanged: { glyph: '=', tone: 'text-content-muted' },
};

/**
 * Records compared by stable identity rather than by line: one row per record, a change word,
 * and the measured fields beside it.
 *
 * The form a keyed-collection comparison reports. A method whose signature changed is one
 * `changed` row here where a line diff shows a removal and an addition, and reordering a keyed
 * collection is no change at all.
 */
export function KeyedDiff(
  { ref, caption, identityLabel, columns = [], rows, emptyText, changeLabels, className, labels, ...rest }: KeyedDiffProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(keyedDiffMessages, labels);
  const words: Record<KeyedChange, string> = { added: messages.added, removed: messages.removed, changed: messages.changed, renamed: messages.renamed, unchanged: messages.unchanged, ...changeLabels };
  const head = 'border-b border-edge-default px-3 py-2 text-left type-label text-content-muted whitespace-nowrap';
  const cell = 'border-b border-edge-subtle px-3 py-2 align-top';
  const captionId = React.useId();
  return (
    // A wide table scrolls sideways; the region takes focus so the keyboard can scroll it too. `relative`, or the
    // words only a screen reader gets are placed by the page, and make the page as wide as the table.
    <div ref={ref} data-slot="keyed-diff" role="region" tabIndex={0} aria-labelledby={captionId} {...rest} className={cn('relative overflow-x-auto border-t-2 border-edge-strong', className)}>
      <table className="w-full border-collapse type-data [&_tbody_tr:last-child>*]:border-b-0">
        <caption id={captionId} className="px-3 py-2.5 text-left type-label text-content-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={head}>{messages.change}</th>
            <th scope="col" className={head}>{identityLabel ?? messages.identity}</th>
            {columns.map((column) => (
              <th key={column} scope="col" className={cn(head, 'text-right')}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={2 + columns.length} className={cn(cell, 'text-content-muted')}>{emptyText === undefined ? messages.empty : emptyText}</td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const look = LOOK[row.change];
              return (
                <tr key={row.id ?? index} data-change={row.change}>
                  <td className={cn(cell, 'whitespace-nowrap type-status', look.tone)}>
                    <span aria-hidden="true" className="pr-1.5">{look.glyph}</span>
                    {words[row.change]}
                  </td>
                  <th scope="row" className={cn(cell, 'text-left type-code text-content-primary [overflow-wrap:anywhere]', row.change === 'removed' && 'line-through')}>
                    {row.identity}
                  </th>
                  {columns.map((column, c) => (
                    <td key={column} className={cn(cell, 'text-right tabular-nums')}>{row.cells?.[c]}</td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
