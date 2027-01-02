'use client';

import { memo, type HTMLAttributes, type MouseEvent, type RefAttributes, useMemo } from 'react';
import { type Cell, stepInGrid, useChartCursor } from '../hooks/useChartCursor';
import { useChartRoom } from '../hooks/useChartZoom';
import { useTextWidth } from '../hooks/useTextWidth';
import { ChartEmpty, ChartFigure } from '../lib/ChartFigure';
import { chartParts } from '../lib/chartParts';
import { axisNumbers, breakNames, cutName, exact, SPACE, type TextWidth, valueNumbers, widest, withMinus } from '../lib/chartText';
import { cn, recipe } from '../lib/recipe';
import { ShadeKey } from '../lib/ShadeKey';
import { SHADES, SHADES_UNDER, type ShadeScale, shadeOf, shadeStarts } from '../lib/shades';
import { heatGrid as heatGridMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** The least a column is, for its name to be written down it. Where names can be left out, it is `NARROWEST`. */
const LEAST = 17;
const NARROWEST = 6;
/** The most a name written down a column takes of the height. */
const TURNED = 120;

const heatGrid = recipe({
  extend: chartParts,
  slots: {
    // The page's own colour under the shades, which are measured over it.
    root: 'gap-2 bg-surface-base',
    // The words of a cell for a screen reader are placed in it, so they scroll with it.
    frame: 'relative overflow-x-auto',
    grid: 'table-fixed border-separate border-spacing-px cursor-default focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary',
    column: 'overflow-visible p-0 pb-1 text-center align-bottom type-normal text-content-secondary',
    row: 'h-6 p-0 whitespace-nowrap text-start type-normal text-content-secondary',
    // The fill is what the cell says, so it stays where the reader's system replaces colours.
    cell: 'h-6 overflow-hidden p-0 text-center whitespace-nowrap forced-color-adjust-none',
  },
});

export interface HeatGridRow {
  /** Each row's is its own. */
  name: string;
  /** One for each column, in the same order. `null` where there is none, which is not the same as zero. */
  values: readonly (number | null)[];
}

export interface HeatGridCell {
  row: string;
  column: string;
  value: number | null;
}

export type { ShadeScale };

export interface HeatGridProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** What the numbers are of, for a screen reader: `Errors by service and day`. */
  label: string;
  /** The names across the top. Where they are numbers or times, such as `09:00`, some are left out when they do not fit. */
  columns: readonly string[];
  /** Whether the names across the top follow on from each other, so that some can be left out. Default: whether they are numbers, times or dates in English. */
  columnsFollow?: boolean;
  /** The rows, from the top. Put them in an order that says something: by total, or as the days of a week go. */
  rows: readonly HeatGridRow[];
  /**
   * How the values are shared out between the four shades. `even` (default): each shade covers the same distance, in
   * round numbers. `quantile`: each has about as many cells, for values where a few are far larger than the rest.
   * `diverging`: both ways from zero, with another colour under it, for what goes up and down, such as a change or how
   * two things go together.
   */
  scale?: ShadeScale | 'diverging';
  /** What the shades run between. Default: the values. Set it when two grids are compared. */
  valueDomain?: readonly [min: number, max: number];
  /** How a value is written in its cell, in the key and where it is read out. Default: as `12.8k` in a cell, and in full where it is read out. */
  formatValue?: (value: number) => string;
  /** Called with the cell that a click, Enter or Space selects. */
  onCellSelect?: (cell: HeatGridCell) => void;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'heatGrid'>;
}

interface Layout {
  /** Of the row names and of one cell, in pixels. */
  names: number;
  cell: number;
  /** What is written over each column, `undefined` where a name is left out. */
  heads: (readonly string[] | undefined)[];
  turned: boolean;
  /** How the numbers are written in the cells, `undefined` where there is no room for them. */
  write: ((value: number) => string) | undefined;
}

/** A whole number, time or date, such as `9`, `10:40`, `6am` or `12 Oct 2026`. Not a name that starts with a number, such as `1st attempt`. */
const FOLLOWS = /^\d[\d\s:.,/–-]*(am|pm|h)?$|^\d{1,2} (Jan(uary)?|Feb(ruary)?|Mar(ch)?|Apr(il)?|May|June?|July?|Aug(ust)?|Sep(t|tember)?|Oct(ober)?|Nov(ember)?|Dec(ember)?)( \d{4})?$/i;

/** What fits: the names over the columns across, then down, and the numbers in the cells or not at all. */
function layOut(measure: TextWidth, width: number, rows: readonly string[], columns: readonly string[], values: readonly number[], ways: readonly ((value: number) => string)[], given?: boolean): Layout {
  const names = Math.min(widest(measure, rows) + SPACE, width * 0.35);
  // Numbers and times follow on from each other, so a reader can tell what one that is left out would say.
  const follow = given ?? columns.every((column) => FOLLOWS.test(column));
  const cell = Math.max(follow ? NARROWEST : LEAST, (width - names - columns.length - 2) / columns.length);
  const write = ways.find((way) => widest(measure, values.map(way)) + 6 <= cell);
  const lines = breakNames(measure, columns, cell);
  if (lines) return { names, cell, heads: lines, turned: false, write };
  if (follow) {
    const every = Math.ceil((widest(measure, columns) + SPACE) / (cell + 1));
    // One starts where its column does, and the last ones may not end inside the grid.
    const fits = (column: string, i: number) => i === 0 || measure(column) <= (columns.length - i) * (cell + 1);
    return { names, cell, heads: columns.map((column, i) => (i % every === 0 && fits(column, i) ? [column] : undefined)), turned: false, write };
  }
  return { names, cell, heads: columns.map((column) => [cutName(measure, column, TURNED)]), turned: true, write };
}

/**
 * Two sets of names and a number for each pair, as a grid of cells: the larger the number, the stronger the fill. It
 * is for finding where the high ones are, such as the service and the day with the most errors, when there are too many
 * of both for bars. Shades are only roughly comparable, so the number is in its cell wherever it fits, and under the
 * grid for the cell that is pointed at.
 *
 * The grid is one tab stop. The arrow keys go through the cells, Home and End to the ends of a row, and Page Up and
 * Page Down to the ends of a column.
 *
 * For up to four series use `BarChart`. For how long requests took over time use `LatencyHeatmap`, which counts them
 * itself. For exact numbers use `DataTable`.
 *
 * @example
 * ```tsx
 * <HeatGrid
 *   label="Errors by service and day"
 *   columns={['Mon', 'Tue', 'Wed']}
 *   rows={[
 *     { name: 'checkout', values: [3, 18, 4] },
 *     { name: 'search', values: [0, 2, null] },
 *   ]}
 * />
 * ```
 */
export function HeatGrid({ ref, label, columns, columnsFollow, rows, scale = 'even', valueDomain, formatValue, onCellSelect, labels, className, ...props }: HeatGridProps & RefAttributes<HTMLDivElement>) {
  const cursor = useChartCursor<Cell>();
  const { id } = cursor;
  const messages = useMessages('heatGrid', heatGridMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const { ref: frameRef, width, zoom } = useChartRoom();
  const styles = heatGrid();

  const values = useMemo(() => rows.flatMap((row) => row.values.slice(0, columns.length)).filter((value): value is number => value !== null && Number.isFinite(value)), [rows, columns]);
  const [low, high] = [valueDomain?.[0], valueDomain?.[1]];
  const bothWays = scale === 'diverging';
  const starts = useMemo(() => {
    const domain = low === undefined || high === undefined ? undefined : [low, high] as const;
    if (scale !== 'diverging') return shadeStarts(values, scale, domain);
    return shadeStarts([0, ...(domain ?? values).map(Math.abs)], 'even');
  }, [values, scale, low, high]);
  const layout = useMemo(
    () => layOut(measure, width, rows.map((row) => row.name), columns, values, formatValue ? [(value) => withMinus(formatValue(value))] : valueNumbers(values, locale), columnsFollow),
    [measure, width, rows, columns, values, formatValue, locale, columnsFollow],
  );
  const describe = useMemo(() => {
    const full = formatValue ?? ((value: number) => exact(value, locale));
    return (row: HeatGridRow, column: number) => {
      const value = row.values[column];
      return messages.cell({ row: row.name, column: columns[column]!, value: value === null || value === undefined || !Number.isFinite(value) ? messages.missing : withMinus(full(value)) });
    };
  }, [columns, formatValue, locale, messages]);

  if (values.length === 0) {
    return <ChartEmpty ref={ref} data-slot="heat-grid" {...props} className={styles.root({ className })} styles={styles}>{messages.empty}</ChartEmpty>;
  }

  const least = layout.names + columns.length * (layout.cell + 1) + 2;
  // Of two that are as far from zero, the one over it.
  const most = values.reduce((a, b) => ((bothWays ? Math.abs(b) - Math.abs(a) || b - a : b - a) > 0 ? b : a));
  const top = rows.findIndex((row) => row.values.slice(0, columns.length).includes(most));
  const highest: Cell = [top, rows[top]!.values.indexOf(most)];
  const named = messages[bothWays ? 'furthest' : 'highest']({ cell: describe(rows[top]!, highest[1]) });
  const writeStart = formatValue ?? (scale !== 'quantile' ? axisNumbers(starts, locale) : valueNumbers(starts, locale)[0]!);

  const cellAt = (event: MouseEvent): Cell | undefined => {
    const cell = (event.target as Element).closest<HTMLTableCellElement>('[role=gridcell]');
    return cell ? [(cell.parentElement as HTMLTableRowElement).rowIndex - 1, cell.cellIndex - 1] : undefined;
  };
  const select = onCellSelect && (([row, column]: Cell) => onCellSelect({ row: rows[row]!.name, column: columns[column]!, value: rows[row]!.values[column] ?? null }));
  const idOf = ([row, column]: Cell) => `${id}-${row}-${column}`;
  const { shown, grid } = cursor.among({
    find: (cell) => (rows[cell[0]] && cell[1] < columns.length ? cell : undefined),
    rest: highest,
    idOf,
    go: (key, from) => {
      const to = stepInGrid(key, from, [rows.length, columns.length]);
      // The grid scrolls where it is wider than its room.
      if (to) document.getElementById(idOf(to))?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      return to;
    },
    select,
  });

  return (
    <ChartFigure
      ref={ref}
      data-slot="heat-grid"
      {...props}
      className={styles.root({ className })}
      chartId={id}
      styles={styles}
      frameRef={frameRef}
      summary={messages.summary({ rows: rows.length, columns: columns.length, highest: named })}
      readout={shown ? describe(rows[shown[0]]!, shown[1]) : named}
      legend={<ShadeKey starts={starts} written={starts.map((start) => withMinus(writeStart(start)))} range={messages.range} over={messages.over} under={bothWays ? messages.under : undefined} />}
    >
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- a table keeps its row and column semantics, as the date picker's does */}
      <table role="grid"
        {...grid}
        onFocus={grid.onFocus}
        onKeyDown={grid.onKeyDown}
        aria-label={label}
        // Wider than its room only when its cells are as narrow as they can be. A page that is not measured, such as a print, has all of it.
        width={least > width + 1 ? least * zoom : '100%'}
        className={styles.grid({ class: onCellSelect && 'cursor-pointer' })}
        onMouseOver={(event) => cursor.point(cellAt(event))}
        onClick={(event) => {
          const cell = cellAt(event);
          if (!cell) return;
          cursor.moveTo(cell);
          select?.(cell);
        }}
      >
        <thead>
          <tr>
            <td aria-hidden="true" width={layout.names * zoom} />
            {columns.map((column, i) => {
              const lines = layout.heads[i];
              return (
                <th key={i} scope="col" aria-label={column} className={styles.column({ class: cn(shown?.[1] === i && 'text-content-primary') })}>
                  <span aria-hidden="true" className={layout.turned ? 'inline-block rotate-180 [writing-mode:vertical-rl]' : 'whitespace-nowrap'}>
                    {lines?.map((line, at) => <span key={at} className="block">{line}</span>)}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <Row key={i} id={`${id}-${i}`} row={row} columns={columns.length} starts={starts} bothWays={bothWays} name={cutName(measure, row.name, layout.names - SPACE)} write={layout.write} describe={describe} active={shown?.[0] === i ? shown[1] : undefined} />
          ))}
        </tbody>
      </table>
    </ChartFigure>
  );
}

/** Kept while the pointer moves, because there can be thousands of cells: only the row it is in, or was in, is drawn again. */
const Row = memo(function Row({ id, row, name, columns, starts, bothWays, write, describe, active }: {
  id: string;
  row: HeatGridRow;
  /** Its name, cut to its room. */
  name: string;
  columns: number;
  starts: readonly number[];
  bothWays: boolean;
  write: Layout['write'];
  describe: (row: HeatGridRow, column: number) => string;
  /** The column of the cell that is pointed at. */
  active: number | undefined;
}) {
  const styles = heatGrid();
  return (
    <tr>
      <th scope="row" aria-label={row.name} className={styles.row({ class: cn(active !== undefined && 'text-content-primary') })}>{name}</th>
      {Array.from({ length: columns }, (_, i) => {
        const value = row.values[i];
        const shade = value === null || value === undefined || !Number.isFinite(value) ? undefined : bothWays && value < 0 ? SHADES_UNDER[shadeOf(-value, starts)] : SHADES[shadeOf(value, starts)];
        return (
          <td
            key={i}
            id={`${id}-${i}`}
            role="gridcell"
            data-active={active === i || undefined}
            className={styles.cell({ class: cn(shade, active === i && 'relative outline-2 outline-content-primary') })}
          >
            {/* Not an `aria-label`, which has to have the words that are seen in it, and `1.2k` is heard as 1,234. */}
            {shade && write ? <span aria-hidden="true">{write(value!)}</span> : null}
            {/* The other colour does not look like one to every reader. */}
            {shade && !write && bothWays && value! < 0 ? <span aria-hidden="true">−</span> : null}
            <span className="sr-only">{describe(row, i)}</span>
          </td>
        );
      })}
    </tr>
  );
});
