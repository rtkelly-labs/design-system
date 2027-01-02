import type { ReactNode } from 'react';
import { cn } from '../../lib/recipe';
import { percent, plain } from './measure';

export type ShareTone = 'accent' | 'danger' | 'warning' | 'neutral';
export interface Part { key: string; label: string; value: number; tone?: ShareTone }

export interface ShareBarProps {
  /** What the whole is. */
  label: string;
  /** One bar, or a bar for each row. The parts of every row are in the same order. */
  rows: ReadonlyArray<{ key: string; label?: ReactNode; parts: readonly Part[] }>;
  /** `tall` prints each name on its part where it fits. `thin` has no words on it, for a table or a card. */
  size?: 'thin' | 'tall';
  /** `share` makes every row full width. `amount` makes a row as long as its total, so rows can be compared too. */
  width?: 'share' | 'amount';
  /** Lines the rows up on the middle of this part, for answers that run from one opposite to the other. Every part is drawn, since adding some up would move them to another side. */
  centre?: string;
  /** Names each part and gives its number. Leave it out only where the words are already beside the bar. */
  legend?: boolean;
  /** The most parts to draw. The rest become one part, called Other. */
  most?: number;
  format?: (value: number) => string;
}

/** Shades of one ink, strong to faint, in the order of the parts. Names tell parts apart, and the shade only helps. */
const SHADES = ['bg-content-primary text-content-inverse', 'bg-content-primary/70 text-content-inverse', 'bg-content-primary/30 text-content-primary', 'bg-content-primary/15 text-content-primary', 'bg-content-primary/8 text-content-primary'];
const TONES: Record<ShareTone, string> = {
  accent: 'bg-accent-primary text-content-inverse', danger: 'bg-status-ground-danger text-status-ink-danger',
  warning: 'bg-status-ground-warning text-status-ink-warning', neutral: 'bg-content-primary/15 text-content-primary',
};
const sum = (parts: readonly Part[]) => parts.reduce((total, p) => total + p.value, 0);

/** Keeps the largest parts in their own order, and adds up the others. */
export function fold(parts: readonly Part[], most: number, keep = new Set([...parts].sort((a, b) => b.value - a.value).slice(0, most - 1).map((p) => p.key))): Part[] {
  if (parts.length <= most) return [...parts];
  const rest = parts.filter((p) => !keep.has(p.key));
  return [...parts.filter((p) => keep.has(p.key)), { key: 'other', label: 'Other', value: sum(rest), tone: 'neutral' }];
}

/** How a whole divides into a few named parts. */
export function ShareBar({ label, rows, size = 'tall', width = 'share', centre, legend = true, most: asked = 5, format = plain }: ShareBarProps) {
  const most = centre === undefined ? asked : Infinity;
  // The same parts are kept in every row, by their total over all of them.
  const totals = new Map<string, number>();
  for (const r of rows) for (const p of r.parts) totals.set(p.key, (totals.get(p.key) ?? 0) + p.value);
  const keep = new Set([...totals].sort((a, b) => b[1] - a[1]).slice(0, most - 1).map(([key]) => key));
  const shown = rows.map((r) => ({ ...r, total: sum(r.parts), parts: fold(r.parts, most, keep) }));
  const longest = Math.max(...shown.map((r) => r.total), 1);
  const names = shown[0]?.parts ?? [];
  const many = rows.length > 1;
  // How far each row reaches either side of the middle of the centre part, as a share of the row.
  const lead = (r: (typeof shown)[number]) => { const i = r.parts.findIndex((p) => p.key === centre); return i < 0 ? 0 : (sum(r.parts.slice(0, i)) + r.parts[i]!.value / 2) / (r.total || 1); };
  const [left, right] = centre ? [Math.max(...shown.map(lead)), Math.max(...shown.map((r) => 1 - lead(r)))] : [0, 1];
  const look = (p: Part, i: number) => (p.tone ? TONES[p.tone] : SHADES[Math.min(i, SHADES.length - 1)]);
  return (
    <figure dir="ltr" aria-label={label} className="@container font-sans text-sm">
      <div className={cn('grid items-center gap-x-4', size === 'tall' ? 'gap-y-2' : 'gap-y-1.5', many ? 'grid-cols-[minmax(5rem,auto)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]')}>
        {shown.map((r) => {
          const span = centre ? 1 / (left + right) : width === 'amount' ? r.total / longest : 1;
          return (
            <div key={r.key} className="contents">
              {many && <span>{r.label}</span>}
              <span role="img" aria-label={r.parts.map((p) => `${p.label} ${percent(p.value / (r.total || 1))}`).join(', ')} className={cn('flex gap-0.5', size === 'tall' ? 'h-8' : 'h-2')} style={{ width: `${span * 100}%`, marginLeft: centre ? `${((left - lead(r)) / (left + right)) * 100}%` : undefined }}>
                {r.parts.map((p, i) => p.value > 0 && (
                  <span key={p.key} className={cn('min-w-0.5 overflow-hidden', look(p, i))} style={{ flex: `${p.value} 1 0` }}>
                    {/* A name that does not fit wraps under the edge and is not seen. The legend has it. */}
                    {size === 'tall' && <span className="flex h-8 flex-wrap leading-8"><span className="h-8 w-px" /><span className="px-2 whitespace-nowrap"><b className="font-semibold">{percent(p.value / r.total)}</b> {!many && p.label}</span></span>}
                  </span>
                ))}
              </span>
            </div>
          );
        })}
      </div>
      {legend && (
        <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">
          {names.map((p, i) => (
            <li key={p.key} className="flex items-center gap-1.5 whitespace-nowrap">
              <span aria-hidden="true" className={cn('size-3 border border-edge-default', look(p, i))} />
              {p.label}{!many && <b className="font-semibold tabular-nums">{format(p.value)}</b>}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
