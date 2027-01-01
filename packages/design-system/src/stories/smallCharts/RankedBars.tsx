import { useState } from 'react';
import { cn } from '../../lib/recipe';
import { plain } from './measure';

export interface RankedItem { key: string; label: string; value: number; against?: number }

export interface RankedBarsProps {
  label: string;
  items: readonly RankedItem[];
  format?: (value: number) => string;
  /** `value` draws each amount, with a mark at the amount it is measured against. `change` draws only the difference, either side of a line. */
  show?: 'value' | 'change';
  /** What `against` is: `last week`. */
  againstLabel?: string;
  /** Says under the list what the mark is. Leave it out when something beside the list already does. */
  legend?: boolean;
  /** `value` puts the largest first, or the largest change. `given` keeps your order, for ages, sizes and stages. */
  order?: 'value' | 'given';
  /** How many to show before the rest are folded away. */
  most?: number;
  /** Makes each row a switch, so the list is a filter. */
  selected?: ReadonlySet<string>;
  onSelect?: (key: string) => void;
}

/** Named amounts on one baseline, which is the easiest way to compare them. */
export function RankedBars({ label, items, format = plain, show = 'value', againstLabel, legend = true, order = 'value', most = 6, selected, onSelect }: RankedBarsProps) {
  const [all, setAll] = useState(false);
  const change = (i: RankedItem) => i.value - (i.against ?? 0);
  const size = (i: RankedItem) => (show === 'change' ? Math.abs(change(i)) : i.value);
  const sorted = order === 'given' ? items : [...items].sort((a, b) => size(b) - size(a));
  // A row that is switched on stays in sight, however small it is.
  const shown = all ? sorted : sorted.filter((i, at) => at < most || selected?.has(i.key));
  const top = Math.max(...items.map((i) => (show === 'change' ? size(i) : Math.max(i.value, i.against ?? 0))), 0) || 1;
  const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${format(Math.abs(v))}`;
  const row = (i: RankedItem) => {
    const on = selected?.has(i.key);
    const by = change(i);
    return (
      <>
        <span className={cn('truncate text-left', on && 'font-semibold')}>{i.label}</span>
        <span className="text-right whitespace-nowrap tabular-nums @xs:order-last">
          <b className="font-semibold">{show === 'change' ? signed(by) : format(i.value)}</b>
          {againstLabel && i.against !== undefined && show === 'value' && <span className="sr-only">, {againstLabel} {format(i.against)}</span>}
        </span>
        <span aria-hidden="true" className="relative col-span-2 h-2 @xs:col-span-1 @xs:h-3.5">
          {show === 'change'
            ? <><span className={cn('absolute inset-y-0', on ? 'bg-accent-primary' : by < 0 ? 'bg-content-primary/30' : 'bg-content-primary/70')} style={{ left: `${by < 0 ? 50 - (50 * size(i)) / top : 50}%`, width: `${(50 * size(i)) / top}%` }} /><span className="absolute -inset-y-1 left-1/2 w-px bg-edge-strong" /></>
            : <><span className={cn('absolute inset-y-0 left-0', on ? 'bg-accent-primary' : 'bg-edge-default')} style={{ width: `${(100 * i.value) / top}%` }} />{i.against !== undefined && <span className="absolute -inset-y-0.5 w-0.5 -translate-x-1/2 bg-content-primary" style={{ left: `${(100 * i.against) / top}%` }} />}</>}
        </span>
      </>
    );
  };
  const grid = 'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-1 @xs:grid-cols-[minmax(0,8rem)_minmax(0,1fr)_minmax(3.5rem,auto)]';
  return (
    <div dir="ltr" role="group" aria-label={label} className="@container font-sans text-sm">
      <ul>
        {shown.map((i) => (
          <li key={i.key}>
            {onSelect ? <button type="button" aria-pressed={selected?.has(i.key) ?? false} onClick={() => onSelect(i.key)} className={cn(grid, 'cursor-pointer hover:bg-surface-sunken')}>{row(i)}</button> : <div className={grid}>{row(i)}</div>}
          </li>
        ))}
      </ul>
      {(sorted.length > shown.length || all) && sorted.length > most && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-1 cursor-pointer underline decoration-edge-default underline-offset-4 hover:decoration-accent-primary">{all ? 'Show fewer' : `${sorted.length - shown.length} more`}</button>
      )}
      {legend && againstLabel && show === 'value' && <p className="mt-2 flex items-center gap-1.5 text-content-secondary"><span aria-hidden="true" className="h-3.5 w-0.5 bg-content-primary" />{againstLabel}</p>}
    </div>
  );
}
