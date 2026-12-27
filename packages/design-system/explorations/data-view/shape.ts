import { describe } from './query';
import type { Clause, Field, Row, Sort } from './query';

/** A stretch of the axis: the rows in it, and where it starts and ends, from 0 to 1. It is empty when `to` equals `from`. */
export interface Bin { from: number; to: number; x0: number; x1: number }

/** A column, or one value of a column, followed along the order of the rows. */
export interface Lane {
  key: string;
  field: string;
  /** Set when the lane is the share of one value. */
  value?: string;
  /** One for each bin. Missing where the bin has no rows. */
  points: ReadonlyArray<number | undefined>;
  /** The top of its scale. */
  top: number;
  say: (point: number) => string;
  /** Where it is least like the rest. Known only when the lane was chosen for it. */
  drift?: Drift;
}

/** What the axis is divided into: the same number of rows each time, or the same amount of the sorted column. */
export type Across = 'pages' | 'values';

/** A whole result, drawn small, in the order of its rows. */
export interface Shape {
  across: Across;
  /** The name of the column the rows are in order of. */
  by?: string;
  /** False when the order is by a column with no distance between its values. */
  canSpace: boolean;
  bins: readonly Bin[];
  main: { kind: 'bars'; heights: readonly number[] } | { kind: 'blocks'; blocks: ReadonlyArray<{ label: string; x0: number; x1: number }> };
  ticks: ReadonlyArray<{ x: number; label: string }>;
  says: string;
  lanes: readonly Lane[];
  /** What the sorted column holds at a row: `24m 08s`. */
  rowSays: (row: number) => string;
  /** Where a page starts. */
  landmark: (page: number) => string;
  /** The bin that holds a page's first row. */
  binAt: (page: number) => number;
  /** The part of the axis a page covers. */
  extent: (page: number) => [number, number];
  pageAt: (x: number) => number;
}

/** More bars than this are too thin to see or to press. */
const MOST_BINS = 72;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const shortDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const dayAndTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const median = (values: number[]) => {
  const list = [...values].sort((a, b) => a - b);
  const mid = list.length >> 1;
  return list.length % 2 ? list[mid]! : (list[mid - 1]! + list[mid]!) / 2;
};
const percent = (share: number) => `${Math.round(share * 100)}%`;
export const sayOf = (field: Field) => (value: number) => (field.type === 'date' ? shortDay.format(value) : field.format?.(value) ?? String(Math.round(value * 100) / 100));

/** A round step that cuts `span` into at most `most` pieces. */
export function stepFor(span: number, most: number, { type, steps: own = [] }: Pick<Field, 'type' | 'steps'>): number {
  const steps = type === 'date' ? [HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 7 * DAY, 28 * DAY, 91 * DAY, 364 * DAY] : own;
  for (const step of steps) if (span / step <= most) return step;
  const size = 10 ** Math.floor(Math.log10(span / most || 1));
  return [1, 2, 5, 10].map((m) => m * size).find((step) => span / step <= most) ?? size * 10;
}

/** Without a sort the rows arrive newest first. */
export const orderOf = (sort: Sort | undefined, fields: readonly Field[]): Sort | undefined => {
  const date = fields.find((f) => f.type === 'date');
  return sort ?? (date && { field: date.key, dir: 'desc' });
};

export interface Asked {
  size: number;
  sort?: Sort;
  fields: readonly Field[];
  noun?: string;
  across?: Across;
  /** Which lanes to draw: the columns that change most along the order, every value of one column, or none. */
  lanes?: 'auto' | 'none' | (string & {});
}

export function shapeOf(rows: readonly Row[], { size, sort, fields, noun = 'rows', across, lanes = 'none' }: Asked): Shape {
  const order = orderOf(sort, fields);
  const by = fields.find((f) => f.key === order?.field);
  const measured = by?.type === 'number' || by?.type === 'date';
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const at = (i: number) => Number(rows[clamp(i, 0, total - 1)]?.[by!.key]);
  const canSpace = measured && total > 1 && at(0) !== at(total - 1);
  const spaced = canSpace && (across ?? (by.type === 'date' ? 'values' : 'pages')) === 'values';
  const say = by && sayOf(by);
  const rowSays = (index: number) => {
    const row = rows[index];
    if (!row || !by || !say) return '';
    return measured ? say(Number(row[by.key])) : labelOf(by, String(row[by.key]));
  };

  let bins: Bin[];
  let main: Shape['main'];
  let ticks: Shape['ticks'];
  let says: string;
  let extent: Shape['extent'];
  let pageAt: Shape['pageAt'];

  if (spaced) {
    const down = at(0) > at(total - 1);
    const least = Math.min(at(0), at(total - 1));
    const most = Math.max(at(0), at(total - 1));
    const step = stepFor(most - least, by.type === 'date' ? 40 : 48, by);
    const start = Math.floor(least / step) * step;
    const count = Math.floor((most - start) / step) + 1;
    const end = start + count * step;
    const x = (value: number) => (down ? end - value : value - start) / (end - start);
    let i = 0;
    bins = Array.from({ length: count }, (_, b) => {
      const from = i;
      while (i < total && Math.min(count - 1, Math.floor(down ? (end - at(i)) / step : (at(i) - start) / step)) <= b) i++;
      return { from, to: i, x0: b / count, x1: (b + 1) / count };
    });
    main = { kind: 'bars', heights: bins.map((b) => b.to - b.from) };
    const each = Math.ceil(count / 6);
    // A number is marked where it falls, between two bars. A date names the bar to its right, which when the newest come first ends at the mark.
    const named = (b: number) => (by.type === 'date' ? (down ? end - (b + 1) * step : start + b * step) : down ? end - b * step : start + b * step);
    const name = by.type === 'date' && step < DAY ? (v: number) => dayAndTime.format(v) : say!;
    ticks = bins.map((b, i) => ({ x: b.x0, label: name(named(i)) })).filter((t, i) => i % each === 0 && t.x <= 0.94);
    const unit = by.type !== 'date' ? `a ${say!(step)} step of ${by.label.toLowerCase()}` : step === DAY ? 'a day' : step < DAY ? `${step / HOUR} hour${step === HOUR ? '' : 's'}` : `${step / DAY} days`;
    says = `Each bar is ${unit}, as tall as its number of ${noun}`;
    extent = (page) => [x(at((page - 1) * size)), x(at(page * size - 1))];
    // Several pages can share one bar, so the pointer finds the row at its place within it.
    pageAt = (p) => {
      const bin = bins[clamp(Math.floor(p * count), 0, count - 1)]!;
      const row = bin.from + Math.floor((bin.to - bin.from) * clamp(p * count - Math.floor(p * count), 0, 0.999));
      return clamp(Math.floor(row / size) + 1, 1, pages);
    };
  } else {
    // A whole number of pages to a bar. The last bar is narrower when they do not divide.
    const each = Math.ceil(pages / MOST_BINS);
    bins = Array.from({ length: Math.ceil(pages / each) }, (_, b) => {
      const next = Math.min(pages, (b + 1) * each);
      return { from: b * each * size, to: Math.min(total, next * size), x0: (b * each) / pages, x1: next / pages };
    });
    const unit = each > 1 ? `${each} pages` : 'a page';
    extent = (page) => [(page - 1) / pages, page / pages];
    pageAt = (p) => clamp(Math.floor(p * pages) + 1, 1, pages);
    if (by && !measured) {
      main = { kind: 'blocks', blocks: blocksOf(rows, by, pages * size) };
      ticks = [];
      says = `Each block is a ${by.label.toLowerCase()}, as wide as its pages`;
    } else {
      const number = by?.type === 'number';
      main = { kind: 'bars', heights: bins.map((b) => (number ? Math.max(...rows.slice(b.from, b.to).map((r) => Number(r[by.key]))) : 1)) };
      ticks = by && say && pages > 1 ? [0, 0.25, 0.5, 0.75].map((x) => ({ x, label: say(at(Math.floor(x * pages) * size)) })).filter((t, i, all) => t.label !== all[i - 1]?.label) : [];
      says = number ? `Each bar is ${unit}, as tall as its highest ${by.label.toLowerCase()}` : `Each bar is ${unit}`;
    }
  }

  return {
    by: by?.label, across: spaced ? 'values' : 'pages', canSpace, bins, main, ticks, says, rowSays, extent, pageAt,
    landmark: (page) => { const row = rows[(page - 1) * size]; return row && by?.type === 'date' ? dayAndTime.format(Number(row[by.key])) : rowSays((page - 1) * size); },
    binAt: (page) => Math.max(0, bins.findIndex((b) => (page - 1) * size >= b.from && (page - 1) * size < b.to)),
    lanes: lanes === 'none' ? [] : lanesOf(rows, bins, fields.filter((f) => f.key !== by?.key), lanes),
  };
}

/** Pages with nothing known about them but their number. */
export const plainShape = (pages: number): Shape => {
  const none = Array.from({ length: pages }, () => ({}));
  return { ...shapeOf(none, { size: 1, fields: [] }), says: '' };
};

const labelOf = (field: Field, value: string) => field.choices?.find((c) => c.value === value)?.label ?? value;

/** Runs of one value. Text with too many values is cut at its first letter, as a dictionary is. */
function blocksOf(rows: readonly Row[], field: Field, slots: number) {
  const cut = (name: (row: Row) => string) => {
    const blocks: Array<{ label: string; x0: number; x1: number }> = [];
    rows.forEach((row, i) => {
      const label = name(row);
      const last = blocks.at(-1);
      if (last?.label === label) last.x1 = (i + 1) / slots;
      else blocks.push({ label, x0: i / slots, x1: (i + 1) / slots });
    });
    return blocks;
  };
  const whole = cut((row) => labelOf(field, String(row[field.key])));
  return whole.length > 16 ? cut((row) => String(row[field.key]).charAt(0).toUpperCase()) : whole;
}

/* ----------------------------------------------------------- what changes */

/** Ranks from 1, with ties sharing their mean. */
function ranks(values: number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(values.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j < order.length && order[j]![0] === order[i]![0]) j++;
    for (let k = i; k < j; k++) out[order[k]![1]] = (i + 1 + j) / 2;
    i = j;
  }
  return out;
}

/** The stretch of rows that is least like the rest, and by how many standard deviations. */
export interface Drift { z: number; from: number; to: number }

/** Tries every window of up to 24 equal parts, so it finds a short burst as well as a long drift. Shares are 1 and 0, and numbers are compared by rank. */
export function drift(hits: readonly number[], kind: 'share' | 'number'): Drift {
  const total = hits.length;
  const groups = Math.min(24, Math.floor(total / 10));
  const best: Drift = { z: 0, from: 0, to: total };
  if (groups < 3) return best;
  const list = kind === 'number' ? ranks([...hits]) : hits;
  const sums = [0];
  for (const value of list) sums.push(sums.at(-1)! + value);
  const mean = sums[total]! / total;
  // A handful of hits always sits in some window. Ten is the fewest that can be said to gather.
  if (kind === 'share' && Math.min(sums[total]!, total - sums[total]!) < 10) return best;
  const spread = kind === 'number' ? (total * (total + 1)) / 12 : mean * (1 - mean);
  if (spread <= 0) return best;
  const cut = (g: number) => Math.floor((g * total) / groups);
  for (let a = 0; a < groups; a++) {
    for (let b = a + 1; b <= groups; b++) {
      const [from, to] = [cut(a), cut(b)];
      if (to - from > total / 2) break;
      const z = Math.abs((sums[to]! - sums[from]!) / (to - from) - mean) / Math.sqrt(spread * (1 / (to - from) - 1 / total));
      if (z > best.z) Object.assign(best, { z, from, to });
    }
  }
  return best;
}
/** Set high, because every window of every value of every column is tried. */
const NOTABLE = 4.5;

function lanesOf(rows: readonly Row[], bins: readonly Bin[], fields: readonly Field[], which: string): Lane[] {
  const along = (value: (part: readonly Row[]) => number) => bins.map((b) => (b.to > b.from ? value(rows.slice(b.from, b.to)) : undefined));
  const topOf = (points: Lane['points']) => Math.max(0, ...points.map((p) => p ?? 0));
  const share = (field: Field, value: string): Lane => {
    const points = along((part) => part.filter((r) => r[field.key] === value).length / part.length);
    return { key: `${field.key}:${value}`, field: field.label, value: labelOf(field, value), points, top: topOf(points), say: percent };
  };
  if (which !== 'auto') {
    const field = fields.find((f) => f.key === which);
    if (!field?.choices) return [];
    const lanes = field.choices.filter((c) => rows.some((r) => r[field.key] === c.value)).map((c) => share(field, c.value));
    // Values of one column are compared with each other, so they share a scale.
    const top = Math.max(0, ...lanes.map((l) => l.top));
    return lanes.map((lane) => ({ ...lane, top }));
  }
  const found: Array<{ by: Drift; field: string; lane: () => Lane }> = [];
  for (const field of fields) {
    if (field.type === 'number') {
      const lane = () => { const points = along((part) => median(part.map((r) => Number(r[field.key])))); return { key: field.key, field: field.label, points, top: topOf(points), say: sayOf(field) }; };
      found.push({ by: drift(rows.map((r) => Number(r[field.key])), 'number'), field: field.key, lane });
    }
    for (const { value } of field.choices ?? []) found.push({ by: drift(rows.map((r) => (r[field.key] === value ? 1 : 0)), 'share'), field: field.key, lane: () => share(field, value) });
  }
  const seen: Record<string, number> = {};
  return found.filter((f) => f.by.z > NOTABLE).sort((a, b) => b.by.z - a.by.z)
    // The values of one column rise and fall together, so two of them are enough.
    .filter((f) => (seen[f.field] = (seen[f.field] ?? 0) + 1) <= 2).slice(0, 4).map((f) => ({ ...f.lane(), drift: f.by }));
}

export interface Difference {
  key: string;
  label: string;
  here: string;
  elsewhere: string;
  /** Keeps only the rows with this value. */
  clause?: Clause;
}

/** What rows `from` up to `to` have more of than the rest do. */
export function differences(rows: readonly Row[], from: number, to: number, fields: readonly Field[], sorted?: string): Difference[] {
  const here = rows.slice(from, to);
  const rest = [...rows.slice(0, from), ...rows.slice(to)];
  if (here.length < 10 || rest.length < 10) return [];
  const found: Array<Difference & { z: number }> = [];
  for (const field of fields) {
    if (field.key === sorted) continue;
    if (field.type === 'number') {
      const rank = ranks([...here, ...rest].map((r) => Number(r[field.key])));
      const sum = rank.slice(0, here.length).reduce((a, b) => a + b, 0);
      const z = (sum - (here.length * (rows.length + 1)) / 2) / Math.sqrt((here.length * rest.length * (rows.length + 1)) / 12);
      const say = sayOf(field);
      found.push({ key: field.key, label: `${field.label}, median`, here: say(median(here.map((r) => Number(r[field.key])))), elsewhere: say(median(rest.map((r) => Number(r[field.key])))), z: Math.abs(z) });
    }
    for (const { value } of field.choices ?? []) {
      const share = (part: readonly Row[]) => part.filter((r) => r[field.key] === value).length / part.length;
      const [a, b, all] = [share(here), share(rest), share(rows)];
      const z = all > 0 && all < 1 ? (a - b) / Math.sqrt(all * (1 - all) * (1 / here.length + 1 / rest.length)) : 0;
      const clause: Clause = { field: field.key, op: 'is', values: [value] };
      const said = describe(clause, [field]);
      // Sure is not the same as worth saying: a share has to move by a twentieth.
      if (a - b < 0.05) continue;
      found.push({ key: `${field.key}:${value}`, label: `${said.field} ${said.value}`, here: percent(a), elsewhere: percent(b), clause, z });
    }
  }
  return found.filter((f) => f.z > 3).sort((a, b) => b.z - a.z).slice(0, 4).map(({ z: _, ...difference }) => difference);
}

/** The search that keeps a stretch of rows, by what the sorted column holds there. */
export function clausesFor(rows: readonly Row[], from: number, to: number, field: Field): Clause[] {
  const part = rows.slice(from, to).map((r) => r[field.key]!);
  if (part.length === 0 || field.type === 'text') return [];
  if (field.type === 'choice') return [{ field: field.key, op: 'is', values: [...new Set(part.map(String))] }];
  const low = Math.min(...part.map(Number));
  const high = Math.max(...part.map(Number));
  const text = (value: number) => (field.type === 'date' ? new Date(value).toISOString().slice(0, 10) : String(value));
  return [{ field: field.key, op: 'gte', values: [text(low)] }, { field: field.key, op: 'lte', values: [text(high)] }];
}
