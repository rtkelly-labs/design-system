/**
 * The chart itself, as data: a component's name and its props. `ChartPreview` draws it and `code.ts` prints it, so the
 * code somebody copies is the chart they were looking at.
 */
import { correlations, usualRange } from '@umbound/design-system';
import { groupBy as group, median, quantile, rollingMean, sum } from './maths.ts';
import type { Arranged } from './questions.ts';
import { fewestFirst, moment } from './read.ts';
import type { Option, Row, Says } from './tree.ts';
import { inSteps, plain, plainAll, shortTimes, write } from './words.ts';
import { DAY } from '../../constants/time.ts';

/** A function, and how it is written in code. */
export type Written<Args extends never[] = never[], Out = unknown> = ((...args: Args) => Out) & { code: string };
const fn = <Args extends never[], Out>(code: string, run: (...args: Args) => Out): Written<Args, Out> => Object.assign(run.bind(null) as (...args: Args) => Out, { code });
export const isWritten = (value: unknown): value is Written => typeof value === 'function' && 'code' in value;

export interface Spec { el: string; props: Readonly<Record<string, unknown>>; children?: readonly (Spec | string)[] }
/** What is worked out from the rows, and how to write that in code: `code` is given the name that the rows have there. */
export interface Made { from: unknown; code: (name: string) => string; uses: string; /** The type of the rows, where the chart does not take them as they are. */ type?: string }
const MADE = new WeakMap<object, Made>();
export const madeFrom = (value: unknown) => (typeof value === 'object' && value !== null ? MADE.get(value) : undefined);
const made = <T extends object>(value: T, how: Made): T => { MADE.set(value, how); return value; };

export const isSpec = (value: unknown): value is Spec => typeof value === 'object' && value !== null && 'el' in value && 'props' in value;
const el = (name: string, props: Spec['props'], ...children: (Spec | string)[]): Spec => ({ el: name, props: Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined)), ...(children.length > 0 ? { children } : {}) });

/** What a person adds: which one it is about, a limit, something that happened, and how it compares with last time. */
export interface Added { pick?: string; limit?: number; change?: string; event?: { time: string; label: string } }
export interface Plan { arranged: Arranged; says: Says; option: Option; on: ReadonlySet<string>; added: Added; /** What is measured, in words: `95th percentile of ms`. */ measure: string }

/** To four figures, or to a whole number where that is more. */
const count = (value: number) => (Math.abs(value) >= 1000 ? Math.round(value) : Number(value.toPrecision(4)));
/** Written out for code: `12%` or `120 ms`. */
const written = (unit: string | undefined) => (unit ? fn(`(value) => \`\${value.toLocaleString('en', Math.abs(value) < 100 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 0 })}${unit === '%' ? '%' : ` ${unit}`}\``, (value: never) => write(value, unit)) : fn("(value) => value.toLocaleString('en')", (value: never) => (value as number).toLocaleString('en')));
/** For the ends of bars that were cut from the readings, where every digit would be noise. The charts write milliseconds themselves. */
const rough = (unit: string | undefined) => (unit === 'ms' ? undefined : unit ? written(unit) : fn("(value) => value.toLocaleString('en', { maximumSignificantDigits: 3 })", (value: never) => (value as number).toLocaleString('en', { maximumSignificantDigits: 3 })));
/** The histogram and the heatmap count requests unless they are told what. */
const readings = () => ({ requestCount: fn('({ written }) => `${written} readings`', ({ written }: { written: string }) => `${written} readings`) });

const groupBy = (rows: readonly Row[], name: string) => group(rows, (row) => String(row[name]));
const small = (children: Spec[]) => el('div', { className: 'grid gap-6 md:grid-cols-2' }, ...children);
const headed = (title: string, chart: Spec) => el('div', {}, el('h4', { className: 'm-0 mb-2 type-label text-content-primary' }, title), chart);

/** What `BoxPlot` draws for a chart of the tree. Without one, boxes. */
const SHAPE_OF: Readonly<Record<string, string>> = { 'A dot for each reading': 'dots', 'A smooth shape for each name': 'violin', 'A row of hills': 'ridge' };
/** The line to pick out when nobody has: the one that goes highest. */
export const loudest = (lines: readonly { id: string; most: number }[]) => lines.reduce((top, line) => (line.most > top.most ? line : top)).id;

export function specOf({ arranged, says, option, on, added, measure: about }: Plan): Spec {
  const { rows, facts, unit } = arranged;
  const of = (...kinds: string[]) => facts.fields.filter((field) => kinds.includes(field.kind)).map((field) => field.name);
  const time = of('time')[0]!;
  const names = of('name', 'place');
  const numbers = of('number');
  const measure = numbers[0]!;
  const number = (row: Row, name = measure) => Number(row[name]);
  const values = measure ? rows.map((row) => number(row)) : [];
  const limit = on.has('limit') ? added.limit : undefined;
  const inOrder = (list: readonly Row[]) => [...list].sort((a, b) => moment(a[time]) - moment(b[time]));

  if (option.chart === 'DataTable' && option.name.includes('small line')) {
    const lines = groupBy(rows, names[0]!).map(([name, list]) => { const line = inOrder(list).map((row) => number(row)); return { name, line, latest: line.at(-1)! }; }).sort((a, b) => b.latest - a.latest);
    return el('DataTable', { caption: about, data: lines, pageSize: 10, columns: [{ header: names[0], accessor: 'name' }, { header: 'Change', accessor: fn('(row) => <Sparkline data={row.line} width={160} height={28} />', (row: never) => el('Sparkline', { data: (row as { line: number[] }).line, width: 160, height: 28 })), enableSorting: false }, { header: 'Latest', accessor: 'latest' }] });
  }
  if (option.chart === 'DataTable') {
    const data = says === 'ranking' ? [...rows].sort((a, b) => number(b) - number(a)) : time ? inOrder(rows) : rows;
    return el('DataTable', { caption: about, data: data.map((row) => Object.fromEntries(facts.fields.map((field) => [field.name, typeof row[field.name] === 'number' ? count(number(row, field.name)) : field.kind === 'time' ? String(row[field.name]).replace('T', ' ') : row[field.name]!]))), pageSize: 6, columns: facts.fields.map((field) => ({ header: field.name, accessor: field.name })) });
  }

  const format = unit ? written(unit) : undefined;
  const emphasis = on.has('pick') && added.pick ? [added.pick] : undefined;
  if (option.chart === 'DumbbellChart' || option.chart === 'SlopeChart') {
    const [from, to] = numbers;
    const ends = time ? [...new Set(inOrder(rows).map((row) => String(row[time])))] : [];
    const lists = time && names[0] ? groupBy(inOrder(rows), names[0]).map(([label, list]) => ({ label, from: number(list[0]!), to: number(list.at(-1)!) }))
      : time ? numbers.map((label) => { const [first, last] = inOrder(rows); return { label, from: number(first!, label), to: number(last!, label) }; })
        : rows.map((row) => ({ label: String(row[names[0]!]), from: number(row, from), to: number(row, to) }));
    const [fromLabel, toLabel] = time ? shortTimes(ends) : [plain(from!), plain(to!)];
    return el(option.chart, { label: about, rows: lists.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)), fromLabel, toLabel, emphasis: option.chart === 'SlopeChart' ? emphasis : undefined, formatValue: format });
  }
  // One of them is already called that where there is a total in the file.
  if (option.chart === 'WaterfallChart') return el('WaterfallChart', { label: about, steps: [...rows.map((row) => ({ label: String(row[names[0]!]), change: number(row) })), { label: rows.some((row) => row[names[0]!] === 'Total') ? 'All together' : 'Total', total: true }], formatValue: format });
  // Fewer get to each step, so the most are at the first.
  if (option.chart === 'FunnelChart') return el('FunnelChart', { label: about, steps: rows.map((row) => ({ label: String(row[names[0]!]), value: number(row) })).sort((a, b) => b.value - a.value), formatValue: format });
  if (option.chart === 'Treemap') {
    const [group, label] = facts.shape === 'grid' ? fewestFirst(facts) : [undefined, names[0]!];
    return el('Treemap', { label: about, items: rows.map((row) => ({ label: String(row[label]), value: number(row), group: group && String(row[group]) })), formatValue: format });
  }
  if (option.chart === 'SankeyChart') return el('SankeyChart', { label: about, flows: rows.map((row) => ({ from: String(row[names[0]!]), to: String(row[names[1]!]), value: number(row) })), emphasis, formatValue: format });
  if (option.chart === 'CalendarGrid') return el('CalendarGrid', { label: about, days: inOrder(rows).map((row) => ({ date: String(row[time]).slice(0, 10), value: number(row) })), formatValue: format });
  if (facts.shape === 'measures' && option.chart === 'HeatGrid') {
    const called = plainAll(numbers);
    const measures = numbers.map((name, i) => ({ name: called[i]!, values: rows.map((row) => number(row, name)) }));
    return el('HeatGrid', { label: `How far ${about} go together`, columns: measures.map(({ name }) => name), rows: made(correlations(measures), { from: measures, uses: 'correlations', type: 'Measured[]', code: (name) => `correlations(${name})` }), scale: 'diverging' });
  }

  if (option.chart === 'TimeSeriesChart' || option.chart === 'Sparkline') {
    const line = (id: string, list: readonly Row[], name = measure) => ({ id, label: id, points: inOrder(list).map((row) => [moment(row[time]), number(row, name)] as const) });
    const series = names[0] ? groupBy(rows, names[0]).map(([name, list]) => line(name, list)) : numbers.map((name) => line(name, rows, name));
    if (option.chart === 'Sparkline') {
      const points = series[0]!.points.map((point) => point[1]);
      return el('div', { className: 'flex items-center gap-6' }, el('span', { className: 'type-stat' }, write(points.at(-1)!, unit)), el('Sparkline', { data: points, baseline: limit, marker: true, width: 180, height: 40 }));
    }
    const trend = on.has('trend') ? [{ id: 'Trend', label: 'Trend', points: rollingMean(series[0]!.points) }] : [];
    const all = [...series.flatMap((one) => one.points.map((point) => point[1])), ...(limit === undefined ? [] : [limit])];
    const [least, most] = [Math.min(...all), Math.max(...all)];
    const shared = {
      unit,
      annotations: on.has('events') && added.event ? [{ time: moment(added.event.time), label: added.event.label }] : undefined,
      thresholds: limit === undefined ? undefined : [{ value: limit, label: 'Limit', intent: 'warning' }],
    };
    if (option.name.startsWith('A small chart')) {
      const low = Math.min(0, least);
      const scale = [low, most + ((most - low) * 0.05 || 1)];
      return small(series.map((one) => headed(one.label, el('TimeSeriesChart', { title: one.label, showTitle: false, series: [one], legend: 'none', height: 170, density: 'compact', yDomain: scale, ...shared }))));
    }
    const picked = option.name.startsWith('One line') || trend.length > 0;
    const stacked = option.name.startsWith('Stacked');
    const lines = [...trend, ...series];
    const { cycle } = facts;
    const usual = on.has('band') && cycle !== undefined;
    return el('TimeSeriesChart', {
      title: about, showTitle: false, height: 320, legend: lines.length > 1 || usual ? 'top' : 'none',
      series: usual ? made(lines.map((one, i) => (i < trend.length ? one : { ...one, usual: usualRange(one.points, { every: cycle }) })), {
        from: lines, uses: 'usualRange', code: (name) => `${name}.map(${trend.length > 0 ? '(line, i) => (i === 0 ? line : ' : '(line) => ('}{ ...line, usual: usualRange(line.points${cycle === DAY ? '' : `, { every: ${cycle / DAY} * 86_400_000 }`}) }))`,
      }) : lines,
      variant: stacked ? 'stacked' : undefined, colorStrategy: picked ? 'emphasis' : undefined, emphasisSeriesId: picked ? (trend.length > 0 ? 'Trend' : series.find((one) => one.id === added.pick)?.id ?? loudest(series.map((one) => ({ id: one.id, most: Math.max(...one.points.map((point) => point[1])) })))) : undefined,
      // A line may start above zero, and does where its changes would be too small to see.
      yDomain: !stacked && least > most * 0.6 ? 'data' : undefined, ...shared,
    });
  }

  if (option.chart === 'RankChart') {
    const moments = [...new Set(inOrder(rows).map((row) => String(row[time])))];
    const lines = groupBy(rows, names[0]!).map(([name, list]) => { const at = new Map(list.map((row) => [String(row[time]), number(row)])); return { name, values: moments.map((each) => at.get(each) ?? null) }; });
    return el('RankChart', { label: about, moments: shortTimes(moments), rows: lines, emphasis, formatValue: format });
  }
  if (option.chart === 'BoxPlot') {
    const lists = (names[0] ? groupBy(rows, names[0]) : [[plain(measure), rows] as const]).map(([label, list]) => ({ label, values: list.map((row) => number(row)) }));
    return el('BoxPlot', { label: about, rows: lists.sort((a, b) => median(b.values) - median(a.values)), shape: SHAPE_OF[option.name], formatValue: format });
  }
  if (option.chart === 'HeatGrid' || option.name === 'Bars side by side' || option.name === 'Stacked bars') {
    // The fewer are the colours, or the columns. Names with an order of their own keep it, and the rest go from the most.
    const [few, many] = fewestFirst(facts);
    const order = (by: string) => { const all = groupBy(rows, by).map(([name, list]) => ({ name, size: sum(list.map((row) => number(row))) })); return inSteps(all.map((one) => one.name)) ?? all.sort((a, b) => b.size - a.size).map((one) => one.name); };
    const at = new Map(rows.map((row) => [JSON.stringify([String(row[many]), String(row[few])]), number(row)]));
    const value = (row: string, column: string) => at.get(JSON.stringify([row, column]));
    if (option.chart === 'HeatGrid') {
      // Steps of the same size would put nearly every cell in the palest shade when a few are far above the rest.
      const [low, high] = [Math.min(...values), Math.max(...values)];
      const uneven = quantile(values, 0.75) < low + (high - low) / 4;
      // Days and hours are read across.
      const [down, across] = inSteps(order(many)) && !inSteps(order(few)) ? [few, many] : [many, few];
      const cell = (row: string, column: string) => (down === many ? value(row, column) : value(column, row)) ?? null;
      const columns = order(across);
      return el('HeatGrid', { label: about, columns, rows: order(down).map((name) => ({ name, values: columns.map((column) => cell(name, column)) })), scale: uneven ? 'quantile' : undefined, formatValue: format });
    }
    const series = order(few);
    const data = order(many).flatMap((label) => series.flatMap((name) => { const size = value(label, name); return size === undefined ? [] : [{ label, series: name, value: count(size) }]; }));
    return el('BarChart', { data, responsive: true, height: 300, stacked: option.name === 'Stacked bars' || undefined, colorStrategy: inSteps(series) ? 'ordered' : undefined, seriesOrder: series, formatValue: written(unit), ariaLabel: about });
  }
  if (option.name === 'One stacked bar') {
    const total = sum(values) || 1;
    const sizes = new Map(rows.map((row) => [String(row[names[0]!]), count((number(row) / total) * 100)]));
    const steps = inSteps([...sizes.keys()]);
    const series = steps ?? [...sizes.keys()].sort((a, b) => sizes.get(b)! - sizes.get(a)!);
    return el('BarChart', { data: series.map((name) => ({ label: 'All', series: name, value: sizes.get(name)! })), responsive: true, orientation: 'horizontal', height: 130, stacked: true, colorStrategy: on.has('pick') ? 'emphasis' : steps ? 'ordered' : undefined, emphasisSeries: on.has('pick') ? added.pick ?? series[0] : undefined, formatValue: written('%'), ariaLabel: about });
  }

  if (option.chart === 'BarChart') {
    const bars = (list: readonly Row[], by: string) => list.map((row) => ({ label: String(row[by]), value: count(number(row)) }));
    const accent = (data: readonly { label: string; value: number }[]) => (on.has('pick') ? data.map((bar) => ({ ...bar, accent: bar.label === (added.pick ?? data[0]?.label) ? 'primary' : 'quiet' })) : data);
    if (facts.shape === 'grid') {
      const [group, by] = fewestFirst(facts);
      return small(groupBy(rows, group).map(([title, list]) => headed(title, el('BarChart', { data: accent(bars(list, by)), responsive: true, height: 190, valueDomain: [Math.min(0, ...values), Math.max(...values, 0) || 1], formatValue: written(unit), ariaLabel: `${about}, ${title}` }))));
    }
    let data = bars(time ? inOrder(rows) : rows, names[0] ?? time);
    const notes: string[] = [];
    const steps = time ? undefined : inSteps(data.map((bar) => bar.label));
    if (steps && says !== 'ranking' && data.length <= 20) data.sort((a, b) => steps.indexOf(a.label) - steps.indexOf(b.label));
    else if (!time) data.sort((a, b) => b.value - a.value);
    const total = sum(values);
    const share = says === 'part' && total > 0;
    if (share) data = data.map((bar) => ({ ...bar, value: count((bar.value / total) * 100) }));
    if (says === 'deviation' && !time && values.every((value) => value >= 0)) {
      const average = total / values.length;
      data = data.map((bar) => ({ ...bar, value: count(bar.value - average) }));
      notes.push(`Each bar is the difference from the average, ${write(average, unit)}.`);
    }
    if (data.length > 20) {
      // The one a person picks out is there too, wherever it comes.
      const shown = data.filter((bar, i) => i < 10 || (on.has('pick') && bar.label === added.pick));
      const rest = data.filter((bar) => !shown.includes(bar));
      notes.push(share ? `The other ${rest.length} have ${write(sum(rest.map((bar) => bar.value)), '%')} between them.` : `${rest.length} more are not shown.`);
      data = shown;
    }
    const chart = el('BarChart', { data: accent(data), responsive: true, orientation: !time && data.length > 5 ? 'horizontal' : undefined, height: !time && data.length > 5 ? Math.max(200, data.length * 34) : 300, target: limit === undefined ? undefined : { value: limit, label: 'Target' }, formatValue: written(share ? '%' : unit), ariaLabel: about });
    return notes.length > 0 ? el('div', {}, chart, el('p', { className: 'm-0 mt-2 type-note text-content-secondary' }, notes.join(' '))) : chart;
  }

  if (option.chart === 'ScatterChart') {
    const [across, up, large] = numbers as [string, string, string?];
    const sized = large !== undefined;
    const points = rows.map((row, i) => ({ id: names[0] ? String(row[names[0]]) : `Row ${i + 1}`, x: number(row, across), y: number(row, up), ...(sized ? { size: number(row, large) } : {}) }));
    const top = [...points].sort((a, b) => b.x * b.y - a.x * a.y).map((point) => point.id);
    return el('ScatterChart', { points: [...new Map(points.map((point) => [point.id, point])).values()], xLabel: across, yLabel: up, sizeLabel: large, height: 320, trend: on.has('trend') || undefined, grouped: option.name.startsWith('Squares') || undefined, named: on.has('pick') ? [...new Set([...(added.pick ? [added.pick] : []), ...top])].slice(0, 3) : undefined });
  }
  if (option.chart === 'LatencyHistogram') {
    // Each step is ten times the last where the slowest are far from the rest, so that both can be seen.
    const wide = values.every((value) => value > 0) && Math.max(...values) > Math.min(...values) * 100;
    const draw = (list: readonly number[], title: string) => el('LatencyHistogram', { title, samples: list, scale: wide ? 'log' : 'linear', height: 260, formatValue: rough(unit), markers: on.has('marks') ? 'lines' : 'none', slo: limit === undefined ? undefined : { value: limit, label: `Limit ${write(limit, unit)}` }, labels: readings() });
    return facts.shape === 'repeats' ? small(groupBy(rows, names[0]!).map(([name, list]) => draw(list.map((row) => number(row)), name))) : draw(values, about);
  }
  if (option.chart === 'LatencyHeatmap') return el('LatencyHeatmap', { title: about, points: inOrder(rows).map((row) => ({ time: moment(row[time]), value: number(row) })), columns: Math.min(facts.moments, 40), rows: 10, formatValue: rough(unit), percentileOverlay: on.has('marks') ? [50, 95] : undefined, height: 280, labels: readings() });
  if (option.chart === 'ServiceMap' || option.chart === 'DependencyCircle') {
    const [from, to] = names as [string, string];
    const ids = [...new Set(rows.flatMap((row) => [String(row[from]), String(row[to])]))];
    if (option.chart === 'DependencyCircle') return el('DependencyCircle', { graph: { nodes: ids.map((id) => ({ id })), edges: rows.map((row) => ({ from: String(row[from]), to: String(row[to]) })) } });
    const links = rows.map((row) => ({ from: String(row[from]), to: String(row[to]), calls: number(row), errors: 0, avgDuration: 0 }));
    return el('ServiceMap', { title: about, height: 320, graph: { nodes: ids.map((id) => ({ id, requests: sum(links.filter((link) => link.to === id).map((link) => link.calls)), errors: 0, avgDuration: 0 })), edges: links } });
  }
  if (option.chart === 'IncidentTimeline') return el('IncidentTimeline', { events: inOrder(rows).map((row, i) => ({ id: String(i + 1), time: moment(row[time]), kind: 'update', title: String(row[names[0] ?? ''] ?? 'Something happened') })) });
  const target = numbers[1] ? Number(rows[0]![numbers[1]]) : undefined;
  const value = values[0]!;
  if (option.chart === 'BulletChart') return el('div', { className: 'flex flex-wrap items-center gap-4' }, el('span', { className: 'type-label' }, `${measure} ${write(value, unit)}`), el('BulletChart', { value, target: target ?? value, bands: [0.6, 0.85, 1.1].map((part) => count(part * Math.max(value, target ?? 0))), width: 280, height: 32 }));
  if (option.chart === 'Gauge') return el('p', { className: 'm-0' }, `${measure}: `, el('Gauge', { value, target, min: Math.min(0, value, target ?? 0) || undefined, max: Math.max(100, value, target ?? 0), showValue: true }));
  return el('StatCard', { title: measure, value: write(value, unit), subtitle: target === undefined ? undefined : `${numbers[1]} ${write(target, unit)}`, change: on.has('change') && added.change ? added.change : says === 'deviation' && target !== undefined ? `${write(value - target, unit)} from ${numbers[1]}` : undefined, changeType: 'neutral' });
}
