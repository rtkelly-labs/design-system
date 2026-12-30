import type { ReactNode } from 'react';
import { cn } from '../../src/lib/recipe';
import type { Bin, Middle } from './measure';

type Span = Pick<Bin, 'x0' | 'x1'>;
type Values = ReadonlyArray<number | undefined>;

/** What a plot draws. Every kind sits on the same axis, so they can be stacked. */
export type PlotData =
  /** An amount in each part. Amounts below zero hang from the zero line. `against` is another set, marked across each bar. */
  | { kind: 'bars'; values: Values; against?: Values }
  /** A level that carries on from one part to the next. A missing part breaks it. */
  | { kind: 'line'; values: Values }
  /** The middle half of the values in each part, and the one in the middle. */
  | { kind: 'range'; values: ReadonlyArray<Middle | undefined> }
  /** An amount as a shade. It needs little height, so it suits many rows. */
  | { kind: 'heat'; values: Values }
  /** Things that happened, each at its own place. */
  | { kind: 'events'; marks: ReadonlyArray<{ x: number; label: string; tone?: 'danger' | 'warning' | 'info' }> }
  /** Named stretches. */
  | { kind: 'spans'; spans: ReadonlyArray<Span & { label: string }> };

export const PLOT_KINDS = ['bars', 'line', 'range', 'heat', 'events', 'spans'] as const satisfies ReadonlyArray<PlotData['kind']>;

/** The highest and lowest a plot reaches, with zero always between them. */
export function reach(data: PlotData): [number, number] {
  if (data.kind === 'events' || data.kind === 'spans') return [0, 1];
  const all = data.kind === 'range' ? data.values.flatMap((v) => (v ? [v.low, v.high] : [])) : [...data.values, ...((data.kind === 'bars' && data.against) || [])].filter((v) => v !== undefined);
  return [all.reduce((a, b) => Math.min(a, b), 0), all.reduce((a, b) => Math.max(a, b), 0)];
}

const at = (x: number) => `${x * 100}%`;
/** Five shades of one ink, spelled out so Tailwind finds them. */
const SHADES = ['fill-content-primary/15', 'fill-content-primary/30', 'fill-content-primary/50', 'fill-content-primary/70', 'fill-content-primary'];
const EVENT = { danger: 'bg-intent-danger', warning: 'bg-intent-warning', info: 'bg-intent-info', none: 'bg-content-primary' };

export type PlotProps = PlotData & {
  /** Where each value goes. `events` and `spans` bring their own places. */
  bins?: readonly Span[];
  /** The part in the accent. */
  lit?: number;
  /** The ends of the scale. Left out, the plot fits its own values. */
  domain?: readonly [number, number];
  /** The least a bar above zero is drawn, as a share of the height. */
  floor?: number;
  className?: string;
};

/**
 * One small drawing with no words on it: for a table cell, a header, or a row of `Strips`. It is hidden from
 * assistive technology, so what it says belongs in the text beside it.
 */
export function Plot({ bins = [], lit, domain, floor = 0, className, ...data }: PlotProps) {
  const [low, high] = domain ?? reach(data);
  const size = high - low || 1;
  const y = (value: number) => (high - value) / size;
  const gap = bins.length > 40 ? 0.12 : 0.04;
  const svg = (children: ReactNode) => <svg aria-hidden="true" viewBox="0 0 1 1" preserveAspectRatio="none" className={cn('block size-full overflow-visible', className)}>{children}</svg>;
  const box = (i: number) => { const { x0, x1 } = bins[i]!; const w = x1 - x0; return { x: x0 + (w * gap) / 2, width: w * (1 - gap) }; };
  const ink = (i: number) => (i === lit ? 'fill-accent-primary' : 'fill-edge-default');

  switch (data.kind) {
    case 'bars': return svg(
      <>
        {bins.map((_, i) => {
          const value = data.values[i];
          if (!value) return null;
          const h = value > 0 ? floor + (1 - floor) * (value / size) : -value / size;
          return <rect key={i} {...box(i)} y={value > 0 ? y(0) - h : y(0)} height={h} className={ink(i)} />;
        })}
        {data.against?.map((value, i) => value !== undefined && bins[i] && <line key={i} x1={bins[i].x0} x2={bins[i].x1} y1={y(value)} y2={y(value)} vectorEffect="non-scaling-stroke" className="stroke-content-primary stroke-2" />)}
        {low < 0 && <line x1="0" x2="1" y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" className="stroke-edge-strong stroke-1" />}
      </>,
    );
    case 'line': {
      let pen = 'M';
      const path = bins.map((b, i) => { const v = data.values[i]; if (v === undefined) { pen = 'M'; return ''; } const step = `${pen}${(b.x0 + b.x1) / 2} ${y(v)}`; pen = 'L'; return step; }).join('');
      const value = lit === undefined ? undefined : data.values[lit];
      return (
        <span aria-hidden="true" className={cn('relative block size-full', className)}>
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="block size-full overflow-visible"><path d={path} fill="none" vectorEffect="non-scaling-stroke" className="stroke-content-secondary stroke-2" /></svg>
          {value !== undefined && <span className="absolute size-2.5 -translate-1/2 bg-accent-primary outline-2 outline-surface-base" style={{ left: at((bins[lit!]!.x0 + bins[lit!]!.x1) / 2), top: at(y(value)) }} />}
        </span>
      );
    }
    case 'range': return svg(bins.map((b, i) => {
      const v = data.values[i];
      return v && (
        <g key={i}>
          <rect {...box(i)} y={y(v.high)} height={Math.max(0.02, (v.high - v.low) / size)} className={i === lit ? 'fill-accent-primary/40' : 'fill-edge-default/45'} />
          <line x1={b.x0} x2={b.x1} y1={y(v.mid)} y2={y(v.mid)} vectorEffect="non-scaling-stroke" className={cn('stroke-2', i === lit ? 'stroke-accent-primary' : 'stroke-content-primary')} />
        </g>
      );
    }));
    case 'heat': return svg(bins.map((_, i) => {
      const value = data.values[i];
      return !value || value <= 0 ? null : <rect key={i} {...box(i)} y="0" height="1" className={i === lit ? 'fill-accent-primary' : SHADES[Math.min(4, Math.ceil((value / high) * 5) - 1)]} />;
    }));
    case 'events': return (
      <span aria-hidden="true" className={cn('relative block size-full', className)}>
        {data.marks.map((m) => <span key={m.x + m.label} className={cn('absolute inset-y-0 w-0.5 before:absolute before:top-0 before:-left-1 before:size-2.5 before:bg-inherit', EVENT[m.tone ?? 'none'])} style={{ left: at(m.x) }} />)}
      </span>
    );
    case 'spans': return (
      <span aria-hidden="true" className={cn('relative block size-full', className)}>
        {data.spans.map((s) => (
          <span key={s.label + s.x0} className="absolute inset-y-0 border-r-2 border-surface-base bg-surface-sunken" style={{ left: at(s.x0), width: at(s.x1 - s.x0) }}>
            {/* A name that does not fit wraps under the edge and is not seen, so it is never cut short. */}
            <span className="flex h-6 flex-wrap overflow-hidden text-sm leading-6"><span className="h-6 w-px" /><span className="px-1.5 whitespace-nowrap">{s.label}</span></span>
          </span>
        ))}
      </span>
    );
  }
}
