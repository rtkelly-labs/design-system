import type * as React from 'react';
import { cn } from '../../../lib/recipe';
import type { ThemeLevel } from '../../../theme/levels';
import { Swatch } from '../../Swatch';
import { swatchCompare as swatchCompareMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export type VerdictTone = 'neutral' | 'success' | 'warning' | 'info';

export interface SwatchColumn {
  /** Column heading, usually a hue or a role. */
  name: string;
  /** Short verdict under the column, e.g. `kept`, `lifted`, `new`. */
  verdict?: string;
  /** How the verdict reads. Defaults to `neutral`. */
  tone?: VerdictTone;
}

export interface SwatchRow {
  /** Row label, e.g. `Today` or `Now`. */
  label: string;
  /** One CSS colour per column, or `null` where no value exists. */
  values: readonly (string | null)[];
}

export interface SwatchCompareProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name for the comparison table. */
  label?: string;
  /** Paint the swatches on this Level's ground. Omit to use the page's. */
  level?: ThemeLevel;
  /** The columns, left to right. */
  columns: readonly SwatchColumn[];
  /** One row per state being compared, top to bottom. */
  rows: readonly SwatchRow[];
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'swatchCompare'>;
  /** Additional classes for the outer frame. */
  className?: string;
}

const VERDICT: Record<VerdictTone, string> = {
  neutral: 'border-edge-default text-content-secondary',
  success: 'border-intent-success text-intent-success',
  warning: 'border-intent-warning text-intent-warning',
  info: 'border-intent-info text-intent-info',
};

/** Rows of colour across named columns, so a reader compares a palette before and after a change. */
export function SwatchCompare(
  { ref, label: labelProp, level, columns, rows, className, labels, ...rest }: SwatchCompareProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(swatchCompareMessages, labels);
  const label = labelProp ?? messages.label;
  // Focusable and named because it scrolls on a narrow screen; `Table` says why.
  return (
    <div data-slot="swatch-compare" ref={ref} role="region" tabIndex={0} aria-label={messages.scrollArea({ label })} {...rest} data-theme={level} className={cn('min-w-0 overflow-x-auto bg-surface-sunken p-3', className)}>
      <table aria-label={label} className="w-full border-collapse type-code">
        <thead>
          <tr>
            <th scope="col" className="sr-only">{messages.state}</th>
            {columns.map((c) => (
              <th key={c.name} scope="col" className="px-1 pb-2 text-center type-strong text-content-muted">
                {c.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={`${row.label}-${ri}`}>
              <th scope="row" className="pe-3 text-start type-strong text-content-muted">{row.label}</th>
              {columns.map((c, i) => {
                const value = row.values[i] ?? null;
                return (
                  <td key={c.name} className="px-1 py-1 align-top">
                    <Swatch value={value} name={value ?? messages.missing({ row: row.label, column: c.name })} layout="stacked" />
                  </td>
                );
              })}
            </tr>
          ))}
          {columns.some((c) => c.verdict) && (
            <tr>
              <th scope="row" className="sr-only">{messages.verdict}</th>
              {columns.map((c) => (
                <td key={c.name} className="px-1 pt-2 text-center">
                  {c.verdict && (
                    <span className={cn('inline-block border-2 px-1 py-0.5 type-status', VERDICT[c.tone ?? 'neutral'])}>{c.verdict}</span>
                  )}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
      <span className="sr-only">{rows.length === 0 || columns.length === 0 ? messages.empty : messages.summary({ rows: rows.length, colours: columns.length })}</span>
    </div>
  );
}
