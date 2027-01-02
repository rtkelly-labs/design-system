/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/graph-slope/graph-slope.tsx
 * The local port removes motion and graph variables while preserving the
 * before/after data API and Markdown-friendly child syntax.
 */

import type { ReactNode } from 'react';
import type * as React from 'react';
import {
  childItems,
  defineFigureItem,
  FigureBody,
  itemText,
  listItems,
  numberOf,
  splitLabel,
  textOf,
  type FigurePalette,
} from './FigureFrame';
import { formatNumber } from '../../../lib/format';
import { cn } from '../../../lib/recipe';
import { beforeAfter as beforeAfterMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export interface SlopeItem {
  /** Falls back to the child text for `<Slope from={160} to={142}>read</Slope>`. */
  label?: string;
  from: number | string;
  to: number | string;
}

export interface BeforeAfterProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name; the enclosing FigureFrame owns the caption. */
  label?: string;
  /** Header for the before-value column. */
  fromLabel: string;
  /** Header for the after-value column. */
  toLabel: string;
  /** Data form. If omitted, the component reads Markdown or `<Slope>` children. */
  items?: SlopeItem[];
  /** Markdown list or `<Slope>` content used to derive items. */
  children?: ReactNode;
  /** Accent palette used for directional change. */
  palette?: FigurePalette;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'beforeAfter'>;
  /** The locale numbers and dates are written for. English when left out, so a server and a browser write the same. */
  locale?: string;
  /** Additional classes for this comparison. */
  className?: string;
}

/** MDX-only slope item, for example `<Slope from={8200} to={12400}>docs</Slope>`. */
export const Slope = defineFigureItem<SlopeItem>('Slope');

type SlopeRow = { label: string; from: number; to: number; fromDisplay: string; toDisplay: string };

function format(value: number, locale?: string): string {
  return formatNumber(value, locale, { maximumFractionDigits: Number.isInteger(value) ? 0 : 1 });
}

function displayOf(value: number | string, locale?: string): string {
  return typeof value === 'number' ? format(value, locale) : value.trim();
}

function itemsOf(children: ReactNode): SlopeItem[] {
  const listed = listItems(children).map((item) => {
    const { label, rest } = splitLabel(itemText(item));
    const [from = '', to = ''] = rest.split(/\s*(?:→|->|—>|=>)\s*/);
    return { label, from, to };
  });
  if (listed.length > 0) return listed;
  return childItems(children, Slope).map((entry) => ({ ...entry, label: entry.label ?? textOf(entry.children) }));
}

/** Renders paired values with directional change and an accessible row label. */
export function BeforeAfter({ ref, label, fromLabel, toLabel, items: itemsProp, children, palette, className, labels, locale, ...rest }: BeforeAfterProps & React.RefAttributes<HTMLDivElement>) {
  const messages = withLabels(beforeAfterMessages, labels);
  const items: SlopeRow[] = (itemsProp ?? itemsOf(children)).map((entry) => ({
    label: entry.label ?? '',
    from: numberOf(entry.from),
    to: numberOf(entry.to),
    fromDisplay: displayOf(entry.from, locale),
    toDisplay: displayOf(entry.to, locale),
  }));

  return (
      <FigureBody data-slot="before-after" ref={ref} {...rest} className={cn('flex flex-col', className)}>
        {/* One grid for every row: the values take what they need and the name has the rest. */}
        <div className="grid grid-cols-[minmax(0,1fr)_fit-content(30%)_auto_fit-content(30%)] gap-x-3 gap-y-2">
          <div className="col-span-full mb-1 grid grid-cols-subgrid items-end">
            <span />
            <span className="text-end text-content-muted">{fromLabel}</span>
            <span />
            <span className="text-end text-content-muted">{toLabel}</span>
          </div>
          <ul className="col-span-full grid grid-cols-subgrid gap-y-2" aria-label={label ?? messages.label}>
            {items.map((row, index) => {
              const up = row.to > row.from;
              const down = row.to < row.from;
              const tone = up ? 'text-accent-primary' : down ? palette === 'multi' ? 'text-accent-secondary' : 'text-content-secondary' : 'text-content-primary';
              return (
                <li className="col-span-full grid grid-cols-subgrid items-baseline" key={`${row.label}-${index}`} aria-label={messages.row({ label: row.label, from: row.fromDisplay, to: row.toDisplay })}>
                  <span className="text-content-primary wrap-anywhere">{row.label}</span>
                  <span className="text-end tabular-nums text-content-muted"><bdi>{row.fromDisplay}</bdi></span>
                  <span aria-hidden="true" className={cn('select-none text-center rtl:-scale-x-100', tone)}>{up || down ? '→' : '–'}</span>
                  <span className={cn('text-end tabular-nums', tone)}><bdi>{row.toDisplay}</bdi></span>
                </li>
              );
            })}
          </ul>
        </div>
        <span className="sr-only">{items.length === 0 ? messages.empty : messages.summary({ count: items.length })}</span>
      </FigureBody>
  );
}
