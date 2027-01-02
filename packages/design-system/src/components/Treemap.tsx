'use client';

import { type HTMLAttributes, type RefAttributes, useMemo } from 'react';
import { stepAlong, useChartCursor } from '../hooks/useChartCursor';
import { CHART_TEXT, chartFrame, useChartRoom } from '../hooks/useChartZoom';
import { useTextWidth } from '../hooks/useTextWidth';
import { ChartEmpty, ChartFigure } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { breakNames, cutName, inFull, LINE, percent, SPACE, type TextWidth, valueNumbers } from '../lib/chartText';
import { Isolated } from '../lib/readout';
import { cn, recipe } from '../lib/recipe';
import { SHADE_FILLS, shadeOf, shadeStarts } from '../lib/shades';
import { besideOf, type Box, squarify } from '../lib/treemap';
import { treemap as treemapMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

const [LOWEST, HIGHEST] = [260, 440];
/** Over the boxes of a group, for its name. */
const HEAD = 20;
/** Smaller than this, in square pixels, and a box can be neither seen nor pointed at. */
const LEAST = 120;

const treemap = recipe({ extend: chartParts });

export interface TreemapItem {
  /** Each is its own, within its group. */
  label: string;
  /** One of zero or less has no box. */
  value: number;
  /** What it is a part of. The boxes of a group are together, under its name. */
  group?: string;
}

export interface TreemapProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What the boxes are parts of, for a screen reader: `Cloud bill for May, by service`. */
  label: string;
  /** In any order. The largest is drawn first. */
  items: readonly TreemapItem[];
  /** How a number is written. Default: as `12.8k` in a box, and in full where it is read out. */
  formatValue?: (value: number) => string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'treemap'>;
}

interface Tile extends Box {
  key: string;
  name: string;
  group?: string;
  value: number;
}
interface Group extends Box {
  name: string;
  /** Whether there is room for its name. */
  headed: boolean;
}

const total = (items: readonly { value: number }[]) => items.reduce((sum, { value }) => sum + value, 0);

/** Two may have the same name in the same group, and each is still gone to and read out. */
function withOwnKeys(tiles: readonly Tile[]): Tile[] {
  const seen = new Map<string, number>();
  return tiles.map((tile) => {
    const before = seen.get(tile.key) ?? 0;
    seen.set(tile.key, before + 1);
    return { ...tile, key: `${tile.key} ${before}` };
  });
}

/** The boxes of a space, with the ones too small to draw as one. */
function tilesOf(items: readonly TreemapItem[], space: Box, others: (values: { count: number }) => string, group?: string): Tile[] {
  const each = (space.width * space.height) / total(items);
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const small = sorted.filter(({ value }) => value * each < LEAST);
  const rest = small.length > 1 ? [...sorted.slice(0, sorted.length - small.length), { label: others({ count: small.length }), value: total(small), many: true }] : sorted;
  const drawn = [...rest].sort((a, b) => b.value - a.value);
  const boxes = squarify(drawn.map(({ value }) => value), space);
  return drawn.map((item, i) => {
    const many = 'many' in item;
    const of = many ? group : item.group;
    return { ...boxes[i]!, key: JSON.stringify([of ?? null, many, many ? '' : item.label]), name: item.label, group: of, value: item.value };
  });
}

/** What is written in a box: its name on one line or two, or cut, and its value under that where there is room. */
function wordsIn(measure: TextWidth, name: string, value: string, { width, height }: Box): { lines: readonly string[]; value?: string } {
  const room = width - SPACE;
  if (height < LINE + 4 || room < 24) return { lines: [] };
  const broken = breakNames(measure, [name], width)?.[0];
  const lines = broken && broken.length * LINE + 4 <= height ? broken : [cutName(measure, name, room)];
  // A number says nothing without its name.
  if (lines[0] === '…') return { lines: [] };
  return { lines, value: (lines.length + 1) * LINE + 6 <= height && measure(value) <= room ? value : undefined };
}

/**
 * The parts of a whole when there are too many for bars, such as what each service costs: a box for each, as large as
 * its share. It shows at a glance that three of them are half of the bill. Areas are only roughly comparable, so the
 * number is in a box wherever it fits, and under the chart for the one that is pointed at. The larger ones are also
 * stronger, to find the next largest in another group.
 *
 * Ones too small to see are one box together. The chart is one tab stop. The arrow keys go to the box beside, Home and
 * End to the largest and the smallest, and Page Up and Page Down through them by size.
 *
 * For up to about twenty names use `BarChart`, which is compared more exactly.
 *
 * @example
 * ```tsx
 * <Treemap
 *   label="Cloud bill for May, by service"
 *   formatValue={(value) => `£${value}`}
 *   items={[
 *     { label: 'Postgres', value: 4200, group: 'Data' },
 *     { label: 'Warehouse', value: 2900, group: 'Data' },
 *     { label: 'Web servers', value: 3100, group: 'Compute' },
 *   ]}
 * />
 * ```
 */
export function Treemap({ ref, label, items, formatValue, labels, className, ...props }: TreemapProps & RefAttributes<HTMLDivElement>) {
  const cursor = useChartCursor<string, Tile>();
  const { id } = cursor;
  const messages = useMessages('treemap', treemapMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const { ref: frameRef, width, zoom } = useChartRoom();
  const styles = treemap();

  const height = Math.round(Math.max(LOWEST, Math.min(HIGHEST, width * 0.55)));
  const { tiles, groups } = useMemo(() => {
    const some = items.filter(({ value }) => value > 0 && Number.isFinite(value));
    const space = { x: 0, y: 0, width, height };
    const names = [...new Set(some.map(({ group }) => group))];
    if (names.length < 2) return { tiles: some.length > 0 ? withOwnKeys(tilesOf(some, space, messages.others, names[0])) : [], groups: [] };
    const all = names.map((name) => ({ name, of: some.filter(({ group }) => group === name) }));
    // Groups too small to draw share a space, as the boxes of a group do.
    const isSmall = ({ of }: typeof all[number]) => (total(of) / total(some)) * width * height < LEAST;
    const small = all.filter(isSmall);
    const parts = (small.length > 1 ? [...all.filter((part) => !isSmall(part)), { name: undefined, of: small.flatMap(({ of }) => of) }] : all).sort((a, b) => total(b.of) - total(a.of));
    const boxes = squarify(parts.map(({ of }) => total(of)), space);
    const headed = parts.map(({ name }, i): Group => ({ ...boxes[i]!, name: name ?? '', headed: Boolean(name) && boxes[i]!.height >= 2.5 * HEAD && boxes[i]!.width >= 40 }));
    return {
      groups: headed,
      tiles: withOwnKeys(headed.flatMap((box, i) => tilesOf(parts[i]!.of, box.headed ? { ...box, y: box.y + HEAD, height: box.height - HEAD } : box, messages.others, parts[i]!.name)).sort((a, b) => b.value - a.value)),
    };
  }, [items, width, height, messages]);

  if (tiles.length === 0) {
    return <ChartEmpty ref={ref} data-slot="treemap" {...props} dir="ltr" className={styles.root({ className })} styles={styles}>{messages.empty}</ChartEmpty>;
  }

  const write = inFull(locale, formatValue);
  const values = tiles.map(({ value }) => value);
  // Not the shortest there is, which keeps two beside each other apart and would say 2k of both 1,800 and 1,500.
  const ways = valueNumbers(values, locale);
  const short = formatValue ? write : ways.at(-2) ?? ways[0]!;
  const starts = shadeStarts(values, 'even', [0, values[0]!]);
  const describe = ({ name, group, value }: Tile) => messages.box({ name, group, value: write(value), share: percent(value, total(tiles), locale) });
  const finding = messages.most({ box: describe(tiles[0]!) });

  const { shown, grid } = cursor.among({
    find: (key) => tiles.find((tile) => tile.key === key),
    rest: tiles[0]!.key,
    idOf: (tile) => `${id}-${tiles.indexOf(tile)}`,
    go: (key, from) => {
      const at = tiles.indexOf(from);
      const to = besideOf(key, tiles, at) ?? stepAlong({ PageUp: 'ArrowUp', PageDown: 'ArrowDown', Home: 'Home', End: 'End' }[key] ?? '', at, tiles.length - 1, 'y');
      return to === undefined ? undefined : tiles[to]!.key;
    },
  });

  return (
    <ChartFigure
      ref={ref}
      data-slot="treemap"
      {...props}
      dir="ltr"
      className={styles.root({ className })}
      chartId={id}
      styles={styles}
      frameRef={frameRef}
      summary={messages.summary({ boxes: tiles.length, finding })}
      readout={<Isolated text={shown ? describe(shown) : finding} names={[(shown ?? tiles[0]!).name, (shown ?? tiles[0]!).group ?? '']} />}
    >
      <svg role="grid" {...grid} aria-label={label} {...chartFrame(zoom, width, height)} className={styles.chart({ class: CHART_TEXT })}>
        {groups.map(({ name, headed, x, y, width: wide }) => (headed
          ? <text key={name} aria-hidden="true" x={x + 1} y={y + HEAD / 2} dominantBaseline="central" className="fill-content-secondary">{cutName(measure, name, wide - SPACE)}</text> : null))}
        <g role="row">
          {tiles.map((tile, i) => {
            const shade = shadeOf(tile.value, starts);
            const words = wordsIn(measure, tile.name, short(tile.value), tile);
            const over = tile === shown;
            return (
              <g key={tile.key} onMouseEnter={() => cursor.point(tile.key)} className={cn(shade === SHADE_FILLS.length - 1 ? 'fill-content-inverse' : 'fill-content-primary')}>
                <rect id={`${id}-${i}`} data-part="box" role="gridcell" aria-label={describe(tile)} x={Math.min(tile.x + 1, width - 1)} y={Math.min(tile.y + 1, height - 1)} width={Math.max(1, tile.width - 2)} height={Math.max(1, tile.height - 2)} strokeWidth={2} className={cn(SHADE_FILLS[shade], over && 'stroke-content-primary')} />
                <text aria-hidden="true" x={tile.x + 6} y={tile.y + 4 + LINE / 2} dominantBaseline="central" pointerEvents="none">
                  {words.lines.map((line, at) => <tspan key={at} x={tile.x + 6} dy={at > 0 ? LINE : 0}>{line}</tspan>)}
                  {words.value ? <tspan x={tile.x + 6} dy={LINE}>{words.value}</tspan> : null}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </ChartFigure>
  );
}
