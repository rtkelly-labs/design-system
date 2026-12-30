import { useMemo } from 'react';
import type { Weight } from '../../src/lib/theme';
import { Strips } from './Strips';
import type { Strip } from './Strips';
import { axisOf, group, inOrder, percent, plain, quantile, sayDay } from './measure';
import type { Scale, Tick } from './measure';

export const DISTRIBUTION_VIEWS = ['bars', 'cumulative', 'rank', 'box'] as const;
/** `bars` counts each step, `cumulative` is the share up to each step, `rank` lays the values out from highest to lowest, and `box` is five numbers on a line. */
export type DistributionView = (typeof DISTRIBUTION_VIEWS)[number];

export interface DistributionProps extends Scale {
  values: readonly number[];
  /** What is being counted: `runs`. */
  noun: string;
  label: string;
  view?: DistributionView;
  /** Another set to measure this one against, as shares, so sets of different sizes can be compared. Bars and cumulative only. */
  against?: { label: string; values: readonly number[] };
  /** Lines to draw across it, such as a target. */
  marks?: ReadonlyArray<{ value: number; label: string }>;
  /** The values between which something is kept. Give `onSelectionChange` as well and it is a range filter. */
  selection?: readonly [number, number] | null;
  onSelectionChange?: (selection: [number, number] | null) => void;
  weight?: Weight;
}

/** How the values of one column are spread. */
export function Distribution({ values, noun, label, view = 'bars', against, marks = [], selection, onSelectionChange, weight = 'quiet', type, scale, steps, most = 40, format }: DistributionProps) {
  const say = format ?? (type === 'date' ? sayDay : plain);
  const axis = useMemo(() => axisOf(against ? [...values, ...against.values] : values, { type, scale, steps, most, format }), [values, against, type, scale, steps, most, format]);
  // Only bars and the running share sit on the axis, so only they can leave a value out.
  const sorted = useMemo(() => inOrder(view === 'bars' || view === 'cumulative' ? values.filter(axis.takes) : values), [values, axis, view]);
  const missing = values.length - sorted.length;
  const left = missing > 0 && <p className="mt-2 text-sm text-content-secondary">{plain(missing)} {noun} at or below zero are left out, because a log scale has no place for them.</p>;
  if (values.length > 0 && sorted.length === 0) return left;
  if (sorted.length === 0) return <p className="text-sm text-content-secondary">No {noun}.</p>;
  if (view === 'box') return <Box sorted={sorted} say={say} label={label} noun={noun} />;

  if (view === 'rank') {
    const count = Math.min(most, sorted.length);
    const cut = (i: number) => Math.round((i * sorted.length) / count);
    const down = [...sorted].reverse();
    const bins = Array.from({ length: count }, (_, i) => ({ x0: i / count, x1: (i + 1) / count, name: cut(i) + 1 === cut(i + 1) ? `Number ${cut(i) + 1}` : `${plain(cut(i) + 1)} to ${plain(cut(i + 1))}` }));
    const ticks: Tick[] = [0, 0.25, 0.5, 0.75].map((x) => ({ x, label: x === 0 ? 'Highest' : `${percent(x)} down` }));
    return <Strips label={label} weight={weight} bins={bins} ticks={ticks} strips={[{ key: 'rank', kind: 'bars', tall: true, label: 'Highest first', values: bins.map((_, i) => down[cut(i)]), say, summary: `median ${say(quantile(sorted, 0.5))}` }]} />;
  }

  const share = (list: readonly number[]) => { const of = list.filter(axis.takes).length || 1; return group(list, (v) => v, axis).map((g) => g.length / of); };
  const run = (list: readonly number[]) => { let sum = 0; return list.map((v) => (sum += v)); };
  const counts = group(sorted, (v) => v, axis).map((g) => g.length);
  const summary = <>median <b className="font-semibold text-content-primary">{say(quantile(sorted, 0.5))}</b></>;
  const strips: Strip[] = view === 'cumulative'
    ? [{ key: 'this', kind: 'line', tall: true, label: against ? label : 'Share so far', values: run(share(sorted)), say: percent, summary, top: 1 }, ...(against ? [{ key: 'other', kind: 'line' as const, tall: true, label: against.label, values: run(share(against.values)), say: percent, top: 1 }] : [])]
    : [against
      ? { key: 'this', kind: 'bars', tall: true, label: <><span className="mr-1.5 inline-block size-2.5 bg-edge-default" />{label}<br /><span className="mr-1.5 mb-1 inline-block h-0.5 w-2.5 bg-content-primary" />{against.label}</>, name: label, values: share(sorted), against: share(against.values), say: percent, summary }
      : { key: 'this', kind: 'bars', tall: true, label: `${noun[0]!.toUpperCase()}${noun.slice(1)}`, values: counts, say: plain, summary }];
  const holding = (value: number) => Math.min(axis.bins.length - 1, Math.floor(axis.place(value) * axis.bins.length + 1e-9));
  const stretch = selection ? { from: holding(selection[0]), to: Math.max(holding(selection[0]), holding(selection[1]) - (selection[1] === axis.bins[holding(selection[1])]!.low ? 1 : 0)) } : null;
  return (
    <>
      <Strips
        label={label} weight={weight} bins={axis.bins} ticks={axis.ticks} strips={strips} marks={marks.filter((m) => axis.takes(m.value)).map((m) => ({ x: axis.place(m.value), label: m.label }))}
        stretch={stretch} onStretch={onSelectionChange && ((next) => onSelectionChange(next && [axis.bins[next.from]!.low, axis.bins[next.to]!.high]))}
      />
      {left}
    </>
  );
}

/** Lowest, middle half, median and highest, each with its number. */
function Box({ sorted, say, label, noun }: { sorted: readonly number[]; say: (value: number) => string; label: string; noun: string }) {
  const five = [0, 0.25, 0.5, 0.75, 1].map((p) => quantile(sorted, p));
  const [low, high] = [five[0]!, five[4]!];
  const at = (value: number) => `${((value - low) / (high - low || 1)) * 100}%`;
  return (
    <figure aria-label={label} className="@container font-sans text-sm">
      <div aria-hidden="true" className="relative h-9">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-edge-default before:absolute before:-top-2 before:left-0 before:h-4.5 before:w-0.5 before:bg-edge-default after:absolute after:-top-2 after:right-0 after:h-4.5 after:w-0.5 after:bg-edge-default" />
        <span className="absolute inset-y-1 bg-edge-default" style={{ left: at(five[1]!), width: `calc(${at(five[3]!)} - ${at(five[1]!)})` }} />
        <span className="absolute inset-y-0 w-1 -translate-x-1/2 bg-content-primary" style={{ left: at(five[2]!) }} />
      </div>
      <dl className="mt-1 grid grid-cols-3 gap-x-4 gap-y-1 @md:grid-cols-5">
        {['Lowest', 'A quarter under', 'Median', 'A quarter over', 'Highest'].map((name, i) => <div key={name}><dt className="text-content-secondary">{name}</dt><dd className="font-semibold tabular-nums">{say(five[i]!)}</dd></div>)}
        <div className="sr-only"><dt>Counted</dt><dd>{sorted.length} {noun}</dd></div>
      </dl>
    </figure>
  );
}
