'use client';

import { memo, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type RefAttributes, useId, useMemo, useState } from 'react';
import { useChartZoom } from '../hooks/useChartZoom';
import { useMeasuredWidth } from '../hooks/useMeasuredWidth';
import { useTextWidth } from '../hooks/useTextWidth';
import { axisNumbers, breakNames, cutName, exact, type TextWidth, valueNumbers, widest, withMinus } from '../lib/chartText';
import { cn, recipe } from '../lib/recipe';
import { SHADES, type ShadeScale, shadeOf, shadeStarts } from '../lib/shades';
import { inlineKey } from '../lib/direction';
import { heatGrid as heatGridMessages } from '../messages/en/observability';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';

/** Width used before (or without) a measurement: jsdom, a server render. */
const FALLBACK_WIDTH = 640;
/** The least a column is, for its name to be written down it. Where names can be left out, it is `NARROWEST`. */
const LEAST = 17;
const NARROWEST = 6;
/** The most a name written down a column takes of the height. */
const TURNED = 120;
/** Between a row's name and its cells. */
const GAP = 8;

const heatGrid = recipe({
  slots: {
    // The page's own colour under the shades, which are measured over it.
    root: 'flex min-w-0 flex-col gap-2 bg-surface-base type-note tabular-nums text-content-primary',
    // The words of a cell for a screen reader are placed in it, so they scroll with it.
    frame: 'relative min-w-0 overflow-x-auto',
    grid: 'table-fixed border-separate border-spacing-px cursor-default focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary',
    column: 'overflow-visible p-0 pb-1 text-center align-bottom type-normal text-content-secondary',
    row: 'h-6 p-0 whitespace-nowrap text-start type-normal text-content-secondary',
    // The fill is what the cell says, so it stays where the reader's system replaces colours.
    cell: 'h-6 overflow-hidden p-0 text-center whitespace-nowrap forced-color-adjust-none',
    footer: 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1',
    readout: 'm-0 min-h-[1.5em] text-content-secondary',
    key: 'm-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-content-secondary',
    swatch: 'me-1.5 inline-block size-3 align-[-0.125em]',
    empty: 'm-0 border border-dashed border-edge-default px-3 py-6 text-center text-content-muted',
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
  /** The rows, from the top. Put them in an order that says something: by total, or as the days of a week go. */
  rows: readonly HeatGridRow[];
  /**
   * How the values are shared out between the four shades. `even` (default): each shade covers the same distance, in
   * round numbers. `quantile`: each has about as many cells, for values where a few are far larger than the rest.
   */
  scale?: ShadeScale;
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
function layOut(measure: TextWidth, width: number, rows: readonly string[], columns: readonly string[], values: readonly number[], ways: readonly ((value: number) => string)[]): Layout {
  const names = Math.min(widest(measure, rows) + GAP, width * 0.35);
  // Numbers and times follow on from each other, so a reader can tell what one that is left out would say.
  const follow = columns.every((column) => FOLLOWS.test(column));
  const cell = Math.max(follow ? NARROWEST : LEAST, (width - names - columns.length - 2) / columns.length);
  const write = ways.find((way) => widest(measure, values.map(way)) + 6 <= cell);
  const lines = breakNames(measure, columns, cell);
  if (lines) return { names, cell, heads: lines, turned: false, write };
  if (follow) {
    const every = Math.ceil((widest(measure, columns) + GAP) / (cell + 1));
    return { names, cell, heads: columns.map((column, i) => (i % every === 0 ? [column] : undefined)), turned: false, write };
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
export function HeatGrid({ ref, label, columns, rows, scale = 'even', valueDomain, formatValue, onCellSelect, labels, className, ...props }: HeatGridProps & RefAttributes<HTMLDivElement>) {
  const id = useId();
  const messages = useMessages('heatGrid', heatGridMessages, labels);
  const locale = useLocale();
  const measure = useTextWidth();
  const zoom = useChartZoom();
  const [frameRef, measured] = useMeasuredWidth(FALLBACK_WIDTH);
  const width = measured / zoom;
  const styles = heatGrid();
  const [active, setActive] = useState<readonly [row: number, column: number]>();
  const [hover, setHover] = useState<readonly [row: number, column: number]>();
  const [focused, setFocused] = useState(false);

  const values = useMemo(() => rows.flatMap((row) => row.values.slice(0, columns.length)).filter((value): value is number => value !== null && Number.isFinite(value)), [rows, columns]);
  const [low, high] = [valueDomain?.[0], valueDomain?.[1]];
  const starts = useMemo(() => shadeStarts(values, scale, low === undefined || high === undefined ? undefined : [low, high]), [values, scale, low, high]);
  const layout = useMemo(
    () => layOut(measure, width, rows.map((row) => row.name), columns, values, formatValue ? [(value) => withMinus(formatValue(value))] : valueNumbers(values, locale)),
    [measure, width, rows, columns, values, formatValue, locale],
  );
  const describe = useMemo(() => {
    const full = formatValue ?? ((value: number) => exact(value, locale));
    return (row: HeatGridRow, column: number) => {
      const value = row.values[column];
      return messages.cell(row.name, columns[column]!, value === null || value === undefined || !Number.isFinite(value) ? messages.missing : withMinus(full(value)));
    };
  }, [columns, formatValue, locale, messages]);

  if (values.length === 0) {
    return (
      <div ref={ref} data-slot="heat-grid" data-empty="" {...props} className={styles.root({ className })}>
        <p className={styles.empty()}>{messages.empty}</p>
      </div>
    );
  }

  const least = layout.names + columns.length * (layout.cell + 1) + 2;
  const most = values.reduce((a, b) => Math.max(a, b));
  const top = rows.findIndex((row) => row.values.slice(0, columns.length).includes(most));
  const highest = [top, rows[top]!.values.indexOf(most)] as const;
  const at = active && rows[active[0]] && active[1] < columns.length ? active : highest;
  const shown = hover && rows[hover[0]] && hover[1] < columns.length ? hover : focused ? at : undefined;
  const named = messages.highest(describe(rows[top]!, highest[1]));
  const writeStart = formatValue ?? (scale === 'even' ? axisNumbers(starts, locale) : valueNumbers(starts, locale)[0]!);
  const keyed = starts.map((start) => withMinus(writeStart(start)));

  const cellAt = (event: MouseEvent): readonly [number, number] | undefined => {
    const cell = (event.target as Element).closest<HTMLTableCellElement>('[role=gridcell]');
    return cell ? [(cell.parentElement as HTMLTableRowElement).rowIndex - 1, cell.cellIndex - 1] : undefined;
  };
  const select = ([row, column]: readonly [number, number]) => onCellSelect?.({ row: rows[row]!.name, column: columns[column]!, value: rows[row]!.values[column] ?? null });
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const [row, column] = at;
    const go = (toRow: number, toColumn: number) => {
      setHover(undefined);
      const next = [Math.max(0, Math.min(rows.length - 1, toRow)), Math.max(0, Math.min(columns.length - 1, toColumn))] as const;
      setActive(next);
      // The grid scrolls where it is wider than its room.
      document.getElementById(`${id}-${next[0]}-${next[1]}`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    };
    switch (inlineKey(event)) {
      case 'ArrowRight': go(row, column + 1); break;
      case 'ArrowLeft': go(row, column - 1); break;
      case 'ArrowDown': go(row + 1, column); break;
      case 'ArrowUp': go(row - 1, column); break;
      case 'Home': go(row, 0); break;
      case 'End': go(row, columns.length - 1); break;
      case 'PageUp': go(0, column); break;
      case 'PageDown': go(rows.length - 1, column); break;
      case 'Enter':
      case ' ': select(at); break;
      default: return;
    }
    event.preventDefault();
  };

  return (
    <div ref={ref} data-slot="heat-grid" {...props} className={styles.root({ className })}>
      <p id={`${id}-summary`} className="sr-only">{messages.summary(rows.length, columns.length, named)}</p>
      <div ref={frameRef} className={styles.frame()}>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- a table keeps its row and column semantics, as the date picker's does */}
        <table role="grid"
          tabIndex={0}
          aria-label={label}
          aria-describedby={`${id}-summary`}
          aria-activedescendant={focused ? `${id}-${at[0]}-${at[1]}` : undefined}
          // Wider than its room only when its cells are as narrow as they can be. A page that is not measured, such as a print, has all of it.
          width={least > width + 1 ? least * zoom : '100%'}
          className={styles.grid({ class: onCellSelect && 'cursor-pointer' })}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onMouseOver={(event) => setHover(cellAt(event))}
          onMouseLeave={() => setHover(undefined)}
          onClick={(event) => {
            const cell = cellAt(event);
            if (!cell) return;
            setActive(cell);
            select(cell);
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
              <Row key={i} id={`${id}-${i}`} row={row} columns={columns.length} starts={starts} name={cutName(measure, row.name, layout.names - GAP)} write={layout.write} describe={describe} active={shown?.[0] === i ? shown[1] : undefined} />
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.footer()}>
        <p aria-hidden="true" data-part="readout" className={styles.readout()}>{shown ? describe(rows[shown[0]]!, shown[1]) : named}</p>
        <ul aria-hidden="true" data-part="key" className={styles.key()}>
          {starts.map((start, i) => (
            <li key={start}>
              <span className={styles.swatch({ class: SHADES[shadeOf(start, starts)] })} />
              {i + 1 < starts.length ? messages.range(keyed[i]!, keyed[i + 1]!) : messages.over(keyed[i]!)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Kept while the pointer moves, because there can be thousands of cells: only the row it is in, or was in, is drawn again. */
const Row = memo(function Row({ id, row, name, columns, starts, write, describe, active }: {
  id: string;
  row: HeatGridRow;
  /** Its name, cut to its room. */
  name: string;
  columns: number;
  starts: readonly number[];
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
        const shade = value === null || value === undefined || !Number.isFinite(value) ? undefined : SHADES[shadeOf(value, starts)];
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
            <span className="sr-only">{describe(row, i)}</span>
          </td>
        );
      })}
    </tr>
  );
});
