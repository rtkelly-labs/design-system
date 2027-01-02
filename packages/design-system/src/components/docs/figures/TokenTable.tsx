import type * as React from 'react';
import { cn } from '../../../lib/recipe';
import { Swatch } from '../../Swatch';
import { tokenTable as tokenTableMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export interface TokenRow {
  /** The token's path, e.g. `text.muted`. */
  token: string;
  /** The value before the change. `null` reads as "did not exist". Omit when nothing changed. */
  before?: string | null;
  /** The value now. */
  after: string;
  /** One entry per `measures` heading, already formatted. */
  values?: readonly string[];
  /** Why this value, in a sentence. */
  note?: string;
}

export interface TokenTableProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name for the table. */
  label?: string;
  /** Headings for the measured columns, e.g. `WCAG`, `APCA Lc`. */
  measures?: readonly string[];
  /** One row per token. */
  rows: readonly TokenRow[];
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'tokenTable'>;
  /** Additional classes for the scroll container. */
  className?: string;
}

const CELL = 'border-b border-edge-subtle px-3 py-2 align-top';
const HEAD = 'border-b-2 border-edge-strong px-3 pb-2 text-start type-label text-content-muted';

function Chip({ value, none }: { value: string | null | undefined; none: string }) {
  if (value === undefined) return null;
  if (value === null) return <span className="type-note text-content-muted">{none}</span>;
  return <Swatch value={value} name={value} size="sm" />;
}

/** Tokens with their values and measurements side by side, so a change is read as numbers, not taste. */
export function TokenTable(
  { ref, label: labelProp, measures = [], rows, className, labels, ...rest }: TokenTableProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(tokenTableMessages, labels);
  const label = labelProp ?? messages.label;
  const hasBefore = rows.some((r) => r.before !== undefined);
  const hasNote = rows.some((r) => r.note);
  // Focusable and named because it scrolls on a narrow screen; `Table` says why.
  return (
    <div data-slot="token-table" ref={ref} role="region" tabIndex={0} aria-label={messages.scrollArea({ label })} {...rest} className={cn('min-w-0 overflow-x-auto', className)}>
      <table aria-label={label} className="w-full min-w-[34rem] border-collapse type-data">
        <thead>
          <tr>
            <th scope="col" className={HEAD}>{messages.token}</th>
            {hasBefore && <th scope="col" className={HEAD}>{messages.before}</th>}
            <th scope="col" className={HEAD}>{hasBefore ? messages.after : messages.value}</th>
            {measures.map((m) => <th key={m} scope="col" className={HEAD}>{m}</th>)}
            {hasNote && <th scope="col" className={HEAD}>{messages.note}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={`${r.token}-${ri}`}>
              <th scope="row" className={cn(CELL, 'text-start type-code type-strong text-content-primary')}>{r.token}</th>
              {hasBefore && <td className={CELL}><Chip value={r.before} none={messages.none} /></td>}
              <td className={CELL}><Chip value={r.after} none={messages.none} /></td>
              {measures.map((m, i) => <td key={m} className={cn(CELL, 'type-note tabular-nums text-content-secondary')}>{r.values?.[i] ?? <><span aria-hidden="true">—</span><span className="sr-only">{messages.notMeasured}</span></>}</td>)}
              {hasNote && <td className={cn(CELL, 'text-content-secondary')}>{r.note}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only">{rows.length === 0 ? messages.empty : messages.summary({ count: rows.length })}</span>
    </div>
  );
}
