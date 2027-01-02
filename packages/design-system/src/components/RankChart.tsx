'use client';

import { type HTMLAttributes, type KeyboardEvent, type MouseEvent, type RefAttributes, useId, useMemo, useState } from 'react';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { useMeasuredWidth } from '../hooks/useMeasuredWidth';
import { useTextWidth } from '../hooks/useTextWidth';
import { cutName, exact, HALO, widest, withMinus } from '../lib/chartText';
import { gained, neighbour, ranks } from '../lib/ranks';
import { cn, recipe } from '../lib/recipe';
import { directionOf, isolate, Isolated } from '../lib/readout';
import { rankChart as rankChartMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** Width used before (or without) a measurement: jsdom, a server render. */
const FALLBACK_WIDTH = 640;
/** From one place to the next. */
const ROW = 26;
const TOP = 4;
/** Under the places, for the names of the moments. */
const BOTTOM = 24;
/** Between a name and the marks. */
const GAP = 14;
/** The side of a mark, and of one with its place written in it. */
const MARK = 7;
const PLACE = 19;
/** The least from one moment to the next for a name at both ends. Under it, the names are at the last one only. */
const ROOMY = 56;

const rankChart = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1 type-note tabular-nums text-content-primary',
    frame: 'w-full min-w-0',
    chart: 'block max-w-full cursor-default overflow-visible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    readout: 'm-0 min-h-[1.5em] text-content-secondary',
    empty: 'm-0 border border-dashed border-edge-default px-3 py-6 text-center text-content-muted',
  },
});

export interface RankChartRow {
  /** Each row's is its own. */
  name: string;
  /** One for each moment, in the same order. `null` where there is none, and its line stops there. */
  values: readonly (number | null)[];
}

export interface RankChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What is ranked by what, for a screen reader: `Services by errors, each month`. */
  label: string;
  /** The names of the moments, the first one first: `Jan`, `Feb`. Some are left out when they do not fit. */
  moments: readonly string[];
  /** What is ranked, in any order. The places are worked out from the values. */
  rows: readonly RankChartRow[];
  /** Whether the smallest value is in first place, such as for response times. Default false. */
  lowestFirst?: boolean;
  /** The names of the rows to draw in colour. Default: the one that gained the most places. */
  emphasis?: readonly string[];
  /** How a value is written where it is read out. Default: in full. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'rankChart'>;
}

/**
 * Who overtook whom: the place of each name at each of several moments, as a line from place to place. It is for a few
 * moments and up to about fifteen names, when who is ahead matters more than by how much. The values themselves are
 * read out under the chart, and are not drawn.
 *
 * Fifteen colours cannot be told apart, so the lines are grey, and the one that gained the most places is in colour.
 * `emphasis` picks others. Two that are equal keep the order they had, so a line never crosses another without having more.
 *
 * The chart is one tab stop. Left and Right go through the moments of a row, and Up and Down to the place above and below. From
 * a moment that a row has no number at, they go to the last place and the first.
 *
 * To show how much, use `TimeSeriesChart`. For the places at one moment use `BarChart`, longest first.
 *
 * @example
 * ```tsx
 * <RankChart
 *   label="Services by errors, each month"
 *   moments={['Jan', 'Feb', 'Mar']}
 *   rows={[
 *     { name: 'checkout', values: [12, 30, 48] },
 *     { name: 'search', values: [40, 22, 9] },
 *   ]}
 * />
 * ```
 */
export function RankChart({ ref, label, moments, rows, lowestFirst = false, emphasis, formatValue, labels, className, ...props }: RankChartProps & RefAttributes<HTMLDivElement>) {
  const id = useId();
  const messages = useMessages('rankChart', rankChartMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const zoom = useChartZoom();
  const [frameRef, measured] = useMeasuredWidth(FALLBACK_WIDTH);
  const width = Math.floor(measured / zoom);
  const styles = rankChart();
  // By name, because the rows can come in another order.
  const [active, setActive] = useState<readonly [name: string, moment: number]>();
  const [hover, setHover] = useState<readonly [name: string, moment: number]>();
  const [focused, setFocused] = useState(false);

  const places = useMemo(() => ranks(rows.map((row) => row.values), moments.length, lowestFirst), [rows, moments.length, lowestFirst]);
  const deepest = places.flat().reduce<number>((most, place) => Math.max(most, place ?? 0), 0);

  if (deepest === 0) {
    return (
      <div ref={ref} data-slot="rank-chart" data-empty="" {...props} dir="ltr" className={styles.root({ className })}>
        <p dir="auto" className={styles.empty()}>{messages.empty}</p>
      </div>
    );
  }

  const last = moments.length - 1;
  const names = rows.map((row) => row.name);
  const wide = widest(measure, names, true);
  const numbers = widest(measure, [String(deepest)]);
  // Names at both ends where there is room, or else at the last moment, where a reader looks for who is ahead now.
  const both = width - 2 * (wide + GAP) - numbers - GAP >= ROOMY * Math.max(1, last);
  const room = Math.min(wide, width * 0.4);
  // The name of a moment is centred on it, so at an edge it needs half of itself past it.
  const half = Math.min(widest(measure, moments) / 2, width / 4);
  const left = Math.max(half, (both ? wide + GAP : 0) + numbers + GAP);
  const innerWidth = Math.max(10, width - left - Math.max(half, room + GAP + 3));
  const innerHeight = deepest * ROW;
  const x = (moment: number) => (last === 0 ? innerWidth : (moment / last) * innerWidth);
  const y = (place: number) => (place - 0.5) * ROW;
  // Every other moment, or every third, counted from the last, until their names are clear of each other.
  const every = Math.max(1, Math.ceil((widest(measure, moments) + 10) / (innerWidth / Math.max(1, last))));

  const most = places.map(gained).reduce((best, gain, i, all) => (gain > all[best]! ? i : best), 0);
  const climbed = gained(places[most]!) > 0 ? most : undefined;
  const coloured = (row: number) => (emphasis ? emphasis.includes(names[row]!) : row === climbed);

  const ends = (row: number) => {
    const known = [...places[row]!.entries()].filter(([, place]) => place !== null);
    return known.length === 0 ? undefined : { first: known[0]! as [number, number], last: known[known.length - 1]! as [number, number] };
  };
  const describe = ([row, moment]: readonly [number, number], held = (name: string) => name) => {
    const name = held(names[row]!);
    const place = places[row]![moment];
    if (place === null || place === undefined) return messages.none({ name, moment: moments[moment]! });
    const value = rows[row]!.values[moment]!;
    return messages.point({ name, moment: moments[moment]!, place, value: withMinus(formatValue ? formatValue(value) : exact(value, locale)) });
  };
  // The first one picked that has a number. With none, it is the one that went up the most, as when nobody picked.
  const picked = emphasis?.map((name) => names.indexOf(name)).find((row) => row >= 0 && ends(row));
  const subject = picked ?? climbed ?? -1;
  const moved = subject < 0 ? undefined : ends(subject);
  const resting = (held = (name: string) => name) => (moved ? messages[picked === undefined ? 'climbed' : 'moved']({ name: held(names[subject]!), from: moved.first[1], to: moved.last[1] }) : messages.still);

  const leader = places.findIndex((row) => row[last] === 1);
  const start = [subject < 0 ? Math.max(0, leader) : subject, last] as const;
  const spot = (held: typeof active): readonly [number, number] | undefined => (held && held[1] <= last && names.includes(held[0]) ? [names.indexOf(held[0]), held[1]] : undefined);
  const at = spot(active) ?? start;
  const pointed = spot(hover);
  const shown = pointed ?? (focused ? at : undefined);

  const under = (event: MouseEvent<SVGSVGElement>): typeof hover => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = box.width > 0 ? width / box.width : 1;
    const moment = Math.round((((event.clientX - box.left) * ratio - left) / innerWidth) * last);
    const clamped = Math.max(0, Math.min(last, Number.isFinite(moment) ? moment : last));
    const place = Math.floor(((event.clientY - box.top) * ratio - TOP) / ROW) + 1;
    const row = places.findIndex((each) => each[clamped] === place);
    return row < 0 ? undefined : [names[row]!, clamped];
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const [row, moment] = at;
    const go = (toRow: number, toMoment: number) => {
      setHover(undefined);
      setActive([names[toRow]!, Math.max(0, Math.min(last, toMoment))]);
    };
    const step = (by: number) => {
      const place = places[row]![moment];
      const taken = places.map((each) => each[moment]).filter((each) => typeof each === 'number');
      // A row with none here is between the last place and the first.
      const to = typeof place === 'number' ? place + by : by > 0 ? 1 : taken.length;
      const next = places.findIndex((each) => each[moment] === to);
      go(next < 0 ? row : next, moment);
    };
    switch (event.key) {
      case 'ArrowRight': go(row, moment + 1); break;
      case 'ArrowLeft': go(row, moment - 1); break;
      case 'ArrowDown': step(1); break;
      case 'ArrowUp': step(-1); break;
      case 'Home': go(row, 0); break;
      case 'End': go(row, last); break;
      default: return;
    }
    event.preventDefault();
  };

  /** A row's name as it fits beside a mark: up to the next mark at the same place, and half of that when one is named there too. */
  const nameBeside = (row: number, moment: number, by: 1 | -1) => {
    const next = neighbour(places, row, moment, by);
    // To the left there is always the number of the place.
    let free = by > 0 ? room : moment === 0 ? wide : x(moment) - 6;
    if (next) {
      const named = by > 0 ? both && ends(next.row)!.first[0] === next.moment : ends(next.row)!.last[0] === next.moment;
      free = Math.min(free, (Math.abs(x(next.moment) - x(moment)) - 2 * GAP - 10) / (named ? 2 : 1));
    }
    const text = cutName(measure, names[row]!, free, coloured(row));
    return text === '…' ? undefined : text;
  };

  /** From place to place, lifted where there is none. */
  const pathOf = (row: number) => places[row]!.map((place, moment) => (place === null ? '' : `${moment > 0 && places[row]![moment - 1] !== null ? 'L' : 'M'}${x(moment)} ${y(place)}`)).join('');
  // Painted last, so no grey line covers one in colour.
  const painted = rows.map((_, i) => i).sort((a, b) => Number(coloured(a)) - Number(coloured(b)));

  return (
    <div ref={ref} data-slot="rank-chart" {...props} dir="ltr" className={styles.root({ className })}>
      <p id={`${id}-summary`} className="sr-only">{messages.summary({ rows: rows.length, moments: moments.length, finding: resting() })}</p>
      <div ref={frameRef} className={styles.frame()}>
        <svg
          role="grid"
          tabIndex={0}
          aria-label={label}
          aria-describedby={`${id}-summary`}
          aria-activedescendant={focused ? `${id}-${at[0]}-${at[1]}` : undefined}
          {...chartFrame(zoom, width, TOP + innerHeight + BOTTOM)}
          className={styles.chart({ class: CHART_TEXT })}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onMouseMove={(event) => setHover(under(event))}
          onMouseLeave={() => setHover(undefined)}
        >
          <g aria-hidden="true" transform={`translate(${left},${TOP})`}>
            {Array.from({ length: deepest }, (_, i) => i + 1).map((place) => (
              // A row in colour has its place in its mark.
              places.some((row, i) => row[0] === place && coloured(i)) ? null : <text key={place} x={-GAP} y={y(place)} textAnchor="end" dominantBaseline="central" className="fill-content-muted">{place}</text>
            ))}
            {moments.map((moment, i) => (
              <g key={moment} transform={`translate(${x(i)},0)`}>
                <line y2={innerHeight} className={shown?.[1] === i ? 'stroke-edge-strong' : 'stroke-edge-subtle'} />
                {(last - i) % every === 0 ? <text y={innerHeight + 17} textAnchor="middle" className={shown?.[1] === i ? 'fill-content-primary' : 'fill-content-muted'}>{moment}</text> : null}
              </g>
            ))}
          </g>
          {painted.map((row) => {
            const strong = coloured(row);
            const here = shown?.[0] === row;
            const line = here ? 'stroke-content-primary' : strong ? 'stroke-accent-primary' : 'stroke-content-muted';
            const fill = here ? 'fill-content-primary' : strong ? 'fill-accent-primary' : 'fill-content-muted';
            const end = ends(row);
            const name = cn('pointer-events-none', HALO, here || strong ? 'fill-content-primary' : 'fill-content-secondary', strong && 'type-strong');
            return (
              <g key={names[row]} role="row" aria-label={names[row]} data-emphasis={strong || undefined} transform={`translate(${left},${TOP})`}>
                <path aria-hidden="true" d={pathOf(row)} fill="none" strokeWidth={strong ? 3 : here ? 2.5 : 1.5} className={line} />
                {places[row]!.map((place, moment) => {
                  const side = strong && place !== null ? PLACE : MARK;
                  return (
                    <g key={moment} id={`${id}-${row}-${moment}`} role="gridcell" aria-label={describe([row, moment])}>
                      {place === null ? null : <rect x={x(moment) - side / 2} y={y(place) - side / 2} width={side} height={side} className={fill} />}
                      {place !== null && strong ? <text aria-hidden="true" x={x(moment)} y={y(place)} textAnchor="middle" dominantBaseline="central" className="type-strong fill-content-inverse">{place}</text> : null}
                    </g>
                  );
                })}
                {end ? <text aria-hidden="true" x={x(end.last[0]) + GAP + (strong ? 3 : 0)} y={y(end.last[1])} dominantBaseline="central" className={name}>{nameBeside(row, end.last[0], 1)}</text> : null}
                {end && both ? <text aria-hidden="true" x={end.first[0] === 0 ? -GAP - numbers - GAP : x(end.first[0]) - GAP} y={y(end.first[1])} textAnchor="end" dominantBaseline="central" className={name}>{nameBeside(row, end.first[0], -1)}</text> : null}
              </g>
            );
          })}
        </svg>
      </div>
      <p dir={directionOf(messages.still)} aria-hidden="true" data-part="readout" className={styles.readout()}><Isolated text={shown ? describe(shown, isolate) : resting(isolate)} /></p>
    </div>
  );
}
