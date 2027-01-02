/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/graph-uptime/graph-uptime.tsx
 * The local port removes motion and graph variables in favour of deterministic
 * rendering and the design system's semantic token classes.
 */

import type * as React from 'react';
import { FigureBody, FigureTick, FigureTrack, resolveGlyphs, words, type Glyphs, type FigurePalette } from './FigureFrame';
import { cn } from '../../../lib/recipe';
import { uptimeStrip as uptimeStripMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export type UptimeStatus = 'ok' | 'degraded' | 'down' | 'empty';

export interface UptimeStripProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name; the enclosing FigureFrame owns the caption. */
  label?: string;
  /** `['ok', 'down']` or `'ok ok down'`; accepted values are ok, degraded, down, and empty. */
  days: UptimeStatus[] | string;
  /** Optional label for the first status mark. */
  from?: string;
  /** Optional label for the last status mark. */
  to?: string;
  /** Number of status marks per row. */
  columns?: number;
  /** Glyph set name or custom glyph sequence, for `ok` and `degraded`. `down` is always a cross. */
  glyphs?: Glyphs;
  /** Accent palette used for `ok` and `degraded`. `down` is always `intent.danger`. */
  palette?: FigurePalette;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'uptimeStrip'>;
  /** Additional classes for this strip. */
  className?: string;
}

function statusClass(palette: FigurePalette | undefined, status: UptimeStatus): string {
  if (status === 'ok') return 'text-accent-primary';
  if (status === 'degraded') return palette === 'multi' ? 'text-accent-secondary' : 'text-content-secondary';
  // The reason to read the strip, so it is a filled cell and the one mark in an intent colour.
  if (status === 'down') return 'bg-intent-danger text-content-inverse type-strong';
  return 'text-content-muted';
}

/** Renders compact service health marks with a text summary for assistive technology. */
export function UptimeStrip({ ref, label, days: daysProp, from, to, columns = 30, glyphs, palette, className, labels, ...rest }: UptimeStripProps & React.RefAttributes<HTMLDivElement>) {
  const messages = withLabels(uptimeStripMessages, labels);
  const days = words<UptimeStatus>(daysProp);
  const known = days.filter((day) => day !== 'empty');
  const ok = known.filter((day) => day === 'ok').length;
  const down = known.filter((day) => day === 'down').length;
  const percent = known.length === 0 ? 0 : Math.round((ok / known.length) * 100);
  const cols = Math.max(1, columns);
  const set = resolveGlyphs(glyphs);
  const last = set.length - 1;
  const mark: Record<UptimeStatus, string> = {
    ok: set[last] ?? '█',
    degraded: set[Math.max(0, Math.min(2, last - 1))] ?? '▒',
    down: '✕',
    empty: '-',
  };
  const rows: UptimeStatus[][] = [];
  for (let index = 0; index < days.length; index += cols) rows.push(days.slice(index, index + cols));

  return (
      <FigureBody data-slot="uptime-strip" ref={ref} {...rest} className={cn('flex flex-col items-start gap-4', className)}>
        <div className="flex w-fit max-w-full flex-col gap-4 overflow-x-auto" role="region" tabIndex={0} aria-label={messages.chart({ label: label ?? messages.label })}>
          <div aria-hidden="true" className="flex select-none flex-col gap-1">
            {rows.map((row, rowIndex) => (
              <div key={rowIndex}>
                <FigureTrack className="w-auto justify-start gap-0.5">
                  {row.map((day, index) => <FigureTick className={cn('flex-none', statusClass(palette, day))} key={`${rowIndex}-${index}`}>{mark[day]}</FigureTick>)}
                </FigureTrack>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="tabular-nums text-accent-primary">{percent}%</p>
            {from || to ? <p className="flex gap-3 text-content-muted">{from ? <span>{from}</span> : null}{to ? <span>{to}</span> : null}</p> : null}
          </div>
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-content-muted">
          <span><span className="text-accent-primary">{mark.ok}</span>{` ${messages.up}`}</span>
          <span><span className={statusClass(palette, 'degraded')}>{mark.degraded}</span>{` ${messages.slow}`}</span>
          <span><span className={statusClass(palette, 'down')}>{mark.down}</span>{` ${messages.down}`}</span>
          {known.length < days.length ? <span>{mark.empty}{` ${messages.noData}`}</span> : null}
        </p>
        <span className="sr-only">{messages.summary({ percent, days: known.length, down, from, to })}</span>
      </FigureBody>
  );
}
