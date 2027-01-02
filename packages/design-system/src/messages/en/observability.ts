/**
 * What these components say by themselves, in English (ADR 0024). One export for each component, named as the
 * component is, so a bundler keeps only the ones that are drawn.
 */
import { nounForm, type Noun, type ShortCount } from '../noun';
import { number, plural, short } from '../plural';

const POINT: Noun = ['point', 'points'];

/** A count as it is, with no grouping, and its noun: `1 item`, `1204 items`. */
const plain = (count: number, one: string, other: string): string => `${count} ${plural(count, one, other)}`;

type AlertStateName = 'firing' | 'pending' | 'acknowledged' | 'silenced' | 'resolved';

const ALERT_STATE: Record<AlertStateName, string> = { firing: 'firing', pending: 'pending', acknowledged: 'acknowledged', silenced: 'silenced', resolved: 'resolved' };

export const alertList = {
  /** The header's title. */
  heading: 'Alerts',
  /** The name of the list of alerts. */
  label: 'Alerts',
  /** In place of the list, when there is no alert at all. */
  empty: 'No alerts firing.',
  /** In place of the list, when the filter leaves none. */
  noMatches: 'No alerts match this filter.',
  /** The name of the group of filter buttons in the header. */
  filter: 'Filter by state',
  /** A state, on its filter button. */
  state: ({ state }: { state: AlertStateName }): string => ALERT_STATE[state],
  /** The name of a row's sparkline. */
  trend: ({ name }: { name: string }) => `${name} trend`,
  /** At the end of a row: how long the alert has been in its state. `elapsed` is written already: `12m`. */
  duration: ({ state, elapsed }: { state: AlertStateName; elapsed: string }) => (state === 'resolved' ? `resolved ${elapsed} ago` : `${ALERT_STATE[state]} for ${elapsed}`),
};

export const barChart = {
  /** Drawn in the middle of a chart with no data. */
  empty: 'No data',
  /** The name of a chart with no data. */
  emptyLabel: 'Empty chart',
  /** The name of the chart. */
  label: ({ categories }: { categories: number }) => `Bar chart with ${categories} categories`,
};

export const dependencyCircle = {
  /** The name of the drawing. */
  title: 'Dependency circle',
  /** In place of the drawing, when there is nothing in the graph. */
  empty: 'No dependencies to draw.',
  /** The description's first sentence: how much is drawn. */
  summaryCounts: ({ items, groups, links }: { items: number; groups: number; links: number }) =>
    `${plain(items, 'item', 'items')}${groups ? ` in ${plain(groups, 'group', 'groups')}` : ''}, ${plain(links, 'link', 'links')}.`,
  /** The description's second sentence: the pairs that use each other. */
  summaryMutual: ({ pairs }: { pairs: readonly (readonly [string, string])[] }) => `Use each other: ${pairs.map(([one, other]) => `${one} and ${other}`).join(', ')}.`,
  /** The description's second sentence, when no pair does. */
  summaryNoMutual: 'No two items use each other.',
  /** What a screen reader hears for an item on the rim. `group` is the name of the group it is in, if any. */
  item: ({ name, group, uses, usedBy }: { name: string; group: string | undefined; uses: number; usedBy: number }) =>
    [name, ...(group === undefined ? [] : [`in ${group}`]), `uses ${uses}`, `used by ${usedBy}`].join(', '),
  /** What a screen reader hears for a group's heading on the rim. */
  group: ({ name, size, uses, usedBy }: { name: string; size: number; uses: number; usedBy: number }) => `${name}, group of ${size}, uses ${uses}, used by ${usedBy}`,
  /** The name of the list under the drawing that says what each mark means. */
  key: 'Key',
  /** In the key: a plain line. Says how to see its direction until something is selected. */
  keyUses: ({ selected }: { selected: boolean }): string => (selected ? 'Uses' : 'Uses. Select a name to see which way'),
  /** In the key: a line in the accent colour. */
  keySelected: 'To or from the selection',
  /** In the key: a line in the danger colour. */
  keyMutual: 'Use each other',
  /** In the key: a dashed line. */
  keyInferred: 'Not confirmed',
  /** In the key: a thick arc on the rim. */
  keyGroup: 'One group',
  /** The name of the panel about the selection. */
  details: ({ name }: { name: string }) => `${name} details`,
  /** In the panel, under a group's name: how many items it has. */
  groupOf: ({ size }: { size: number }) => `Group of ${size}`,
  /** In the panel, under an item's name: the group it is in. */
  inGroup: ({ group }: { group: string }) => `In ${group}`,
  /** In the panel: the heading over what the selection uses. */
  uses: 'Uses',
  /** In the panel: the heading over what uses the selection. */
  usedBy: 'Used by',
  /** In the panel: under a heading with nothing to list. */
  nothing: 'Nothing.',
  /** In the panel: under a heading with nothing to list, for a group. */
  nothingOutside: 'Nothing outside the group.',
  /** In the panel, beside a neighbour: how many links there are when more than one, and whether none is confirmed. */
  neighbour: ({ links, inferred }: { links: number; inferred: boolean }) => [...(links > 1 ? [plain(links, 'link', 'links')] : []), ...(inferred ? ['inferred'] : [])].join(', '),
  /** In the panel: the button that asks for the lines behind a link. */
  lines: 'Lines',
  /** The name of that button. */
  linesLabel: ({ from, to }: { from: string; to: string }) => `Lines where ${from} uses ${to}`,
  /** In the panel: the button that selects nothing. */
  clear: 'Clear selection',
};

export const freshnessIndicator = {
  /** An age under a second. Given to `updated` and `stale`, as `age` is. */
  justNow: 'just now',
  /** An age in its largest whole unit. */
  age: ({ count, unit }: { count: number; unit: 'second' | 'minute' | 'hour' | 'day' }) => `${count}${unit.charAt(0)} ago`,
  /** The data is as new as it should be. */
  updated: ({ age }: { age: string }) => `Updated ${age}`,
  /** It is older than it should be. Best no longer than `updated`, so that the line does not wrap as it goes stale. */
  stale: ({ age }: { age: string }) => `Stale · ${age}`,
  /** Refreshing is suspended. */
  paused: 'Paused',
};

export const gauge = {
  /** The name of the meter. */
  label: 'Progress',
};

type IncidentEventKindName = 'detected' | 'alert' | 'acknowledged' | 'update' | 'deploy' | 'mitigated' | 'resolved';

const INCIDENT_KIND: Record<IncidentEventKindName, string> = {
  detected: 'Detected',
  alert: 'Alert',
  acknowledged: 'Acknowledged',
  update: 'Update',
  deploy: 'Deploy',
  mitigated: 'Mitigated',
  resolved: 'Resolved',
};

export const incidentTimeline = {
  /** The name of the list of events. */
  label: 'Incident timeline',
  /** The badge beside the title, for an incident that is over. */
  badgeResolved: 'Resolved',
  /** The badge beside the title, for one that is not. `duration` is written already: `42m`. */
  badgeOngoing: ({ duration }: { duration: string | null }) => (duration === null ? 'Ongoing' : `Ongoing · ${duration}`),
  /** In the summary: the term of the first cell. */
  status: 'Status',
  /** In the summary: the status of an incident that is over. */
  statusResolved: 'resolved',
  /** In the summary: the status of one that is not. */
  statusOngoing: ({ duration }: { duration: string | null }) => (duration === null ? 'ongoing' : `ongoing · ${duration}`),
  /** In the summary: the term for the time until someone acknowledged it. */
  toAcknowledge: 'To acknowledge',
  /** In the summary: the term for the time until it was mitigated. */
  toMitigate: 'To mitigate',
  /** In the summary: the term for the time until it was resolved. */
  toResolve: 'To resolve',
  /** In the summary: the term for how long it lasted, or has lasted. */
  duration: 'Duration',
  /** In place of the list, when there is no event. */
  empty: 'No events yet.',
  /** Read out before the time between two events, which is drawn as `+4m`. */
  gap: 'Gap',
  /** Over an event's title: what kind of event it is. */
  kind: ({ kind }: { kind: IncidentEventKindName }): string => INCIDENT_KIND[kind],
};

export const latencyHeatmap = {
  /** How many requests. */
  requestCount: (requests: ShortCount) => short(requests, 'request', 'requests'),
  /** The name of the chart, when it has no title. */
  label: 'Latency heatmap',
  /** In place of the chart, when there is no sample. */
  empty: 'No samples.',
  /** The name of one cell. `cell` is its times, latencies and requests, as the readout writes them. */
  cell: ({ cell }: { cell: string }) => `${cell} UTC`,
  /** The description's first sentence. `requests` and `range` are written already: `1.2k requests`, `10:00–11:00`. */
  summaryTotal: ({ requests, range }: { requests: string; range: string }) => `${requests} between ${range} UTC.`,
  /** The description's sentence about the cell with the most requests. */
  summaryBusiest: ({ cell }: { cell: string }) => `Busiest cell: ${cell}.`,
  /** The description's sentence about the 99th percentile. */
  summaryP99: ({ latency }: { latency: string }) => `Overall p99 ${latency}.`,
  /** At the end of a percentile's line. */
  percentile: ({ percentile }: { percentile: number }) => `p${percentile}`,
  /** Under the chart, when no cell is pointed at. `p99` is left out when there is none. */
  readout: ({ requests, p99, zoomable }: { requests: string; p99: string | null; zoomable: boolean }) =>
    `${requests}${p99 === null ? '' : ` · p99 ${p99}`}${zoomable ? ' · drag to zoom' : ''}`,
  /** At the end of the legend: the most requests in one cell. */
  perCell: ({ count }: { count: string }) => `${count} per cell`,
};

export const latencyHistogram = {
  /** How many requests. */
  requestCount: (requests: ShortCount) => short(requests, 'request', 'requests'),
  /** The name of the chart, when it has no title. */
  label: 'Latency distribution',
  /** In place of the chart, when there is no sample. */
  empty: 'No samples.',
  /** A percentile and its latency, beside its line and in the readout. */
  marker: ({ percentile, latency }: { percentile: number; latency: string }) => `p${percentile} ${latency}`,
  /** Beside the objective's line, when it is given no label. */
  slo: ({ latency }: { latency: string }) => `SLO ${latency}`,
  /** The description's first sentence. `requests` is written already: `1.2k requests`. */
  summaryTotal: ({ requests }: { requests: string }) => `${requests}.`,
  /** The description's sentence of percentiles, each written by `marker`. */
  summaryMarkers: ({ markers }: { markers: readonly string[] }) => `${markers.join(', ')}.`,
  /** The description's sentence about the share past the objective. */
  summaryOverSlo: ({ share, objective }: { share: string; objective: string }) => `${share} over the ${objective} objective.`,
  /** Under the chart, when no bar is pointed at. `overSlo` is the share past the objective, if there is one. */
  readout: ({ requests, markers, overSlo }: { requests: string; markers: readonly string[]; overSlo: string | null }) =>
    [requests, ...markers, ...(overSlo === null ? [] : [`${overSlo} over SLO`])].join(' · '),
};

export const heatGrid = {
  /** In place of the grid, when it has no number. */
  empty: 'No data to show.',
  /** One cell, read out and written under the grid. `value` is written already, or by `missing`. */
  cell: ({ row, column, value }: { row: string; column: string; value: string }) => `${row}, ${column}: ${value}`,
  /** In place of a value there is none of. */
  missing: 'no data',
  /** Under the grid, when no cell is pointed at. `cell` is written by `cell`. */
  highest: ({ cell }: { cell: string }) => `Highest: ${cell}`,
  /** The grid's description. `highest` is written by `highest`. */
  summary: ({ rows, columns, highest }: { rows: number; columns: number; highest: string }) =>
    `${number(rows)} ${plural(rows, 'row', 'rows')} by ${number(columns)} ${plural(columns, 'column', 'columns')}. ${highest}.`,
  /** The same, where the shades go both ways from zero. */
  furthest: ({ cell }: { cell: string }) => `Furthest from zero: ${cell}`,
  /** What one shade is for, in the key. Both ends are written already. */
  range: ({ from, to }: { from: string; to: string }) => `${from} to ${to}`,
  /** What the strongest shade is for, in the key. */
  over: ({ from }: { from: string }) => `${from} and over`,
  /** What the other colour is for, in the key, where the shades go both ways from zero. */
  under: 'Below zero',
};

export const boxPlot = {
  /** In place of the chart, when there is no number. */
  empty: 'No data to show.',
  /** Under the chart, when no row is pointed at: how to read a box. `far` is when there are dots, `past` when some are too far out to draw, and `few` when a row has every number as a dot and no box. */
  how: ({ far, past, few = false }: { far: boolean; past: boolean; few?: boolean }) =>
    `The line is the median${far && !few ? ', the box holds half of them, and a dot is one far out.' : ' and the box holds half of them.'}${few ? (far ? ' A dot is one far out or, where there is no box, each of them.' : ' Where there is no box, a dot is each of them.') : ''}${past ? ' Any past an edge are counted at the end of the row.' : ''}`,
  /** The same, when there are too few in every row for a box. */
  howFew: 'A dot is one of them, and the line is the median.',
  /** The same, for a violin, which is wide where many of them are, and for a ridge, which is high there. */
  howShape: ({ how }: { how: 'wide' | 'high' }) => `The line is the median. The shape is ${how === 'wide' ? 'wide' : 'high'} where many of them are.`,
  /** One row, read out and written under the chart. The numbers are written already. `far` is how many are far out. */
  row: ({ name, median, q1, q3, far, count }: { name: string; median: string; q1: string; q3: string; far: number; count: number | undefined }) =>
    `${name}: median ${median}. Half are from ${q1} to ${q3}.${far === 0 ? '' : ` ${number(far)}${count === undefined ? '' : ` of ${number(count)}`} ${plural(far, 'is', 'are')} far out.`}`,
  /** A row that has too few numbers for a box, with all of them. */
  few: ({ name, median, values }: { name: string; median: string; values: string }) => `${name}: median ${median}, of ${values}.`,
  /** A row with no number. */
  none: ({ name }: { name: string }) => `${name}: no data`,
  /** At the end of a row, for the ones too large to draw. `most` is the largest of them, written already. */
  past: ({ count, most }: { count: number; most: string }) => `+${number(count)}, to ${most}`,
  /** The same, for the ones too small. `least` is the smallest of them. */
  pastLow: ({ count, least }: { count: number; least: string }) => `+${number(count)}, down to ${least}`,
  /** The chart's description. */
  summary: ({ rows }: { rows: number }) => `${number(rows)} ${plural(rows, 'row', 'rows')}.`,
};

export const dumbbellChart = {
  /** In place of the chart, when there is no number. */
  empty: 'No data to show.',
  /** One row, read out and written under the chart. The numbers are written already, and `by` has its sign. */
  row: ({ name, fromLabel, from, toLabel, to, by }: { name: string; fromLabel: string; from: string; toLabel: string; to: string; by: string }) => `${name}: ${fromLabel} ${from}, ${toLabel} ${to} (${by})`,
  /** A row that has only one of the two. */
  half: ({ name, label, value }: { name: string; label: string; value: string }) => `${name}: ${label} ${value}, and no other`,
  /** A row that has neither. */
  none: ({ name }: { name: string }) => `${name}: no data`,
  /** Under the chart, when no row is pointed at. `row` is the one that changed the most, as `row` writes it. */
  most: ({ row }: { row: string }) => `Changed the most: ${row}`,
  /** The same, when none has changed. */
  still: 'None changed.',
  /** The same, when it cannot be said: no row has both. */
  unknown: 'No row has both numbers.',
  /** The chart's description. `finding` is written by `most`, or is `still` or `unknown`. */
  summary: ({ rows, finding }: { rows: number; finding: string }) => `${number(rows)} ${plural(rows, 'row', 'rows')}. ${finding}`,
};

/** It draws the same rows as `DumbbellChart`, in another way. */
export const slopeChart = { ...dumbbellChart };

export const waterfallChart = {
  /** In place of the chart, when there is no step. */
  empty: 'No data to show.',
  /** One step, read out and written under the chart. The numbers are written already, and `by` has its sign. */
  step: ({ name, by, total }: { name: string; by: string; total: string }) => `${name}: ${by}, which makes ${total}`,
  /** A step that is the total so far. */
  total: ({ name, total }: { name: string; total: string }) => `${name}: ${total}`,
  /** Under the chart, when no step is pointed at: the one that moved the total the most. */
  most: ({ name, by }: { name: string; by: string }) => `Moved it the most: ${name}, ${by}`,
  /** The same, when nothing moved it. */
  still: 'Nothing changed.',
  /** What each fill is for, in the key. */
  more: 'More',
  less: 'Less',
  totals: 'Total',
  /** The chart's description. `finding` is written by `most`, or is `still`. */
  summary: ({ steps, finding }: { steps: number; finding: string }) => `${number(steps)} ${plural(steps, 'step', 'steps')}. ${finding}`,
};

export const funnelChart = {
  /** In place of the chart, when nobody is at the first step. */
  empty: 'No data to show.',
  /** One step, read out and written under the chart. Everything is written already. */
  step: ({ name, value, ofLast, ofFirst }: { name: string; value: string; ofLast: string; ofFirst: string }) => `${name}: ${value}, which is ${ofLast} of the step before and ${ofFirst} of the first`,
  /** The second step, where the one before is the first, and one after a step that nobody got to. */
  second: ({ name, value, ofFirst }: { name: string; value: string; ofFirst: string }) => `${name}: ${value}, which is ${ofFirst} of the first`,
  first: ({ name, value }: { name: string; value: string }) => `${name}: ${value}`,
  /** At the end of a row. `ofFirst` is how much of the first step is left. */
  end: ({ value, ofFirst }: { value: string; ofFirst: string }) => `${value} · ${ofFirst}`,
  /** Under the chart, when no step is pointed at: between which two the largest share is lost. */
  most: ({ from, to, share }: { from: string; to: string; share: string }) => `Most are lost from ${from} to ${to}: ${share}`,
  /** The same, when none is lost. */
  still: 'None are lost.',
  /** The chart's description. `finding` is written by `most`, or is `still`. */
  summary: ({ steps, finding }: { steps: number; finding: string }) => `${number(steps)} ${plural(steps, 'step', 'steps')}. ${finding}`,
};

export const sankeyChart = {
  /** In place of the chart, when nothing flows. */
  empty: 'No data to show.',
  /** One name, read out and written under the chart. `to` and `from` are lists of `end`, and empty at an end of the chart. */
  node: ({ name, value, from, to }: { name: string; value: string; from: string; to: string }) => `${name}: ${value}.${from ? ` From ${from}.` : ''}${to ? ` To ${to}.` : ''}`,
  /** One of the names something comes from or goes to. */
  end: ({ name, value }: { name: string; value: string }) => `${name} ${value}`,
  /** One flow. `share` is how much of `from` it is, where that has more coming in than going out too. */
  flow: ({ from, to, value, share }: { from: string; to: string; value: string; share: string }) => `${from} to ${to}: ${value}, which is ${share} of ${from}`,
  /** Under the chart, when nothing is pointed at. `flow` is the largest, as `flow` writes it. */
  most: ({ flow }: { flow: string }) => `The largest: ${flow}`,
  /** After that, when some go back to where they came from. There is no place to draw them. */
  loops: ({ count }: { count: number }) => `${number(count)} ${plural(count, 'goes', 'go')} back to an earlier step and ${plural(count, 'is', 'are')} not drawn.`,
  /** The chart's description. `finding` is written by `most`. */
  summary: ({ names, flows, finding }: { names: number; flows: number; finding: string }) => `${number(names)} ${plural(names, 'name', 'names')} and ${number(flows)} ${plural(flows, 'flow', 'flows')}. ${finding}`,
};

export const treemap = {
  /** In place of the chart, when nothing is over zero. */
  empty: 'No data to show.',
  /** One box, read out and written under the chart. `share` is how much of everything it is. */
  box: ({ name, group, value, share }: { name: string; group: string | undefined; value: string; share: string }) => `${name}${group ? `, ${group}` : ''}: ${value}, ${share} of all`,
  /** The name of a box that stands for the ones too small to draw. */
  others: ({ count }: { count: number }) => `${number(count)} others`,
  /** Under the chart, when no box is pointed at. `box` is the largest, as `box` writes it. */
  most: ({ box }: { box: string }) => `The largest: ${box}`,
  /** The chart's description. `finding` is written by `most`. */
  summary: ({ boxes, finding }: { boxes: number; finding: string }) => `${number(boxes)} ${plural(boxes, 'box', 'boxes')}. ${finding}`,
};

export const rankChart = {
  /** In place of the chart, when there is no number. */
  empty: 'No data to show.',
  /** One row at one moment, read out and written under the chart. `value` is written already. */
  point: ({ name, moment, place, value }: { name: string; moment: string; place: number; value: string }) => `${name}, ${moment}: place ${number(place)}, with ${value}`,
  /** A row that has no number at a moment. */
  none: ({ name, moment }: { name: string; moment: string }) => `${name}, ${moment}: no data`,
  /** Under the chart, when nothing is pointed at: the row that gained the most places. */
  climbed: ({ name, from, to }: { name: string; from: number; to: number }) => `Up the most: ${name}, from ${number(from)} to ${number(to)}`,
  /** The same, for the row the author picked. */
  moved: ({ name, from, to }: { name: string; from: number; to: number }) => (from === to ? `${name}: ${number(to)} at both ends` : `${name}: from ${number(from)} to ${number(to)}`),
  /** The same, when none has gained any. */
  still: 'None moved up.',
  /** The chart's description. `finding` is written by `climbed` or `moved`, or is `still`. */
  summary: ({ rows, moments, finding }: { rows: number; moments: number; finding: string }) =>
    `${number(rows)} ${plural(rows, 'row', 'rows')} at ${number(moments)} ${plural(moments, 'moment', 'moments')}. ${finding}`,
};

export const scatterChart = {
  /** The name of the chart: what is measured up, by what is measured across. */
  title: ({ yLabel, xLabel }: { yLabel: string; xLabel: string }) => `${yLabel} by ${xLabel}`,
  /** In place of the chart, when there is no point. `noun` is the author's word for one. */
  empty: ({ noun }: { noun?: Noun }) => `No ${nounForm(noun ?? POINT, 0, 'en')} to draw.`,
  /** How many points there are, under the chart and in its description. `noun` is the author's word for one. */
  count: ({ count, noun }: { count: number; noun?: Noun }) => `${number(count)} ${nounForm(noun ?? POINT, count, 'en')}`,
  /** One point, read out and written under the chart. The values are written already. */
  point: ({ name, xLabel, x, yLabel, y }: { name: string; xLabel: string; x: string; yLabel: string; y: string }) => `${name}. ${xLabel}: ${x}. ${yLabel}: ${y}`,
  /** A square that stands for several points. `count` is written by `count`, and the ends of its sides are written already. */
  square: ({ count, xLabel, x, yLabel, y }: { count: string; xLabel: string; x: readonly [from: string, to: string]; yLabel: string; y: readonly [from: string, to: string] }) =>
    `${count}. ${xLabel}: ${x[0]} to ${x[1]}. ${yLabel}: ${y[0]} to ${y[1]}`,
  /** One with a size, after what `point` writes. */
  sized: ({ point, sizeLabel, size }: { point: string; sizeLabel: string; size: string }) => `${point}. ${sizeLabel}: ${size}`,
  /** What the size of a square is, in the key, when the author does not say. */
  size: 'Size',
  /** How many points one shade is for, in the key. */
  range: ({ from, to }: { from: string; to: string }) => `${from} to ${to}`,
  /** How many the strongest shade is for, in the key. */
  over: ({ from }: { from: string }) => `${from} and over`,
  /** Which way the trend goes, under the chart and in its description. `none` is for points with no clear direction. */
  trend: ({ xLabel, yLabel, way }: { xLabel: string; yLabel: string; way: 'up' | 'down' | 'none' }) =>
    way === 'none' ? `No clear trend between ${xLabel} and ${yLabel}` : `Trend: higher ${xLabel}, ${way === 'up' ? 'higher' : 'lower'} ${yLabel}`,
  /** The chart's description. `count` is written by `count`, `selected` by `point`, and `trend` by `trend`. */
  summary: ({ count, xLabel, yLabel, selected, trend }: { count: string; xLabel: string; yLabel: string; selected: string | undefined; trend?: string }) =>
    `${count}. ${xLabel} across, ${yLabel} up.${trend === undefined ? '' : ` ${trend}.`}${selected === undefined ? '' : ` Selected: ${selected}`}`,
};

type ServiceKindName = 'service' | 'database' | 'queue' | 'external';

const SERVICE_KIND_SHORT: Record<ServiceKindName, string> = { service: 'svc', database: 'db', queue: 'queue', external: 'ext' };
const SERVICE_KIND: Record<ServiceKindName, string> = { service: 'service', database: 'database', queue: 'queue', external: 'external service' };

export const serviceMap = {
  /** The name of the map. */
  title: 'Service map',
  /** In place of the map, when there is no service. */
  empty: 'No services to map.',
  /** The description's first sentence. */
  summaryCounts: ({ services, connections }: { services: ShortCount; connections: ShortCount }) => `${short(services, 'service', 'services')}, ${short(connections, 'connection', 'connections')}.`,
  /** The description's second sentence: the services over the error threshold. `threshold` is written already: `5%`. */
  summaryFlagged: ({ flagged, threshold, names }: { flagged: ShortCount; threshold: string; names: readonly string[] }) =>
    `${short(flagged, 'service', 'services')} over the ${threshold} error threshold: ${names.join(', ')}.`,
  /** The description's second sentence, when none is. */
  summaryNoneFlagged: ({ threshold }: { threshold: string }) => `None over the ${threshold} error threshold.`,
  /** In the corner of a box: what kind of thing it is, short enough to fit. */
  kindShort: ({ kind }: { kind: ServiceKindName }): string => SERVICE_KIND_SHORT[kind],
  /** In the panel and read out: what kind of thing it is, in full. */
  kind: ({ kind }: { kind: ServiceKindName }): string => SERVICE_KIND[kind],
  /** In a box: its requests. */
  requestCountShort: ({ written }: ShortCount) => `${written} req`,
  /** In a box: its error rate. `rate` is written already: `2%`. */
  errorsShort: ({ rate }: { rate: string }) => `${rate} err`,
  /** In a box: its latency. `p95` is left out when it is not known. */
  latency: ({ average, p95 }: { average: string; p95: string | undefined }) => `avg ${average}${p95 === undefined ? '' : ` · p95 ${p95}`}`,
  /** On an arrow, and beside a neighbour in the panel. */
  edge: ({ calls, rate }: { calls: ShortCount; rate: string }) => `${short(calls, 'call', 'calls')} · ${rate} err`,
  /**
   * What a screen reader hears for one box: what it shows, in its order, then what it does not. `kindShort` and `kind`
   * are written by the messages of those names, and the box says `kind` only where it had to shorten it.
   */
  node: (node: {
    name: string;
    kindShort: string;
    kind: string;
    requests: ShortCount;
    errors: ShortCount;
    errorRate: string;
    average: string;
    p95: string | undefined;
    overThreshold: boolean;
    calledBy: ShortCount;
    calls: ShortCount;
  }) =>
    [
      node.name,
      node.kindShort,
      `${node.requests.written} req`,
      `${node.errorRate} err`,
      `avg ${node.average}`,
      ...(node.p95 === undefined ? [] : [`p95 ${node.p95}`]),
      ...(node.overThreshold ? ['over the error threshold'] : []),
      ...(node.kind === node.kindShort ? [] : [node.kind]),
      `${short(node.errors, 'error', 'errors')} in ${short(node.requests, 'request', 'requests')}`,
      `called by ${short(node.calledBy, 'service', 'services')}`,
      `calls ${short(node.calls, 'service', 'services')}`,
    ].join(', '),
  /** The name of the panel about the selected service. */
  details: ({ name }: { name: string }) => `${name} details`,
  /** In the panel: the term for how many requests it took. */
  requests: 'Requests',
  /** In the panel: the term for how many of them failed. */
  errors: 'Errors',
  /** In the panel: the term for the share that failed. */
  errorRate: 'Error rate',
  /** In the panel: the term for its mean latency. */
  averageLatency: 'Avg latency',
  /** In the panel: the term for its 95th percentile latency. */
  p95Latency: 'p95 latency',
  /** In the panel: the heading over the services that call this one. */
  inbound: 'Inbound',
  /** In the panel: under that heading, when none does. */
  noInbound: 'Nothing calls this service.',
  /** In the panel: the heading over the services this one calls. */
  outbound: 'Outbound',
  /** In the panel: under that heading, when it calls none. */
  noOutbound: 'Calls no other service.',
  /** In the panel: the button that selects nothing. */
  clear: 'Clear selection',
};

export const sparkline = {
  /** The name of a chart with no data. */
  empty: 'Empty sparkline',
  /** The name of the chart, when the author gives none. */
  trend: ({ first, last, baseline }: { first: number; last: number; baseline: number | undefined }) => `Trend from ${first} to ${last}${baseline === undefined ? '' : `, baseline ${baseline}`}`,
};

export const statusPage = {
  /** `NotFoundPage`: the heading. */
  notFoundTitle: 'Page not found',
  /** `NotFoundPage`: the sentence under the heading. */
  notFoundDescription: 'Nothing lives at this address. It may have moved, or the link that brought you here may be wrong.',
  /** `ServerErrorPage`: the heading. */
  serverErrorTitle: 'Something went wrong',
  /** `ServerErrorPage`: the sentence under the heading. */
  serverErrorDescription: 'The server hit an error it could not recover from. It is not something you did — try again in a moment.',
  /** Both pages: the button that goes to the site's root. */
  home: 'Go home',
};

const MACHINE_STATE: Record<'cruise' | 'braking' | 'halted' | 'spooling' | 'idle' | 'online', string> = {
  cruise: 'Cruise',
  braking: 'Braking',
  halted: 'Halted',
  spooling: 'Spooling',
  idle: 'Idle',
  online: 'Online',
};

export const telemetryGauge = {
  /** In the pill: the machine's state. */
  state: ({ state }: { state: keyof typeof MACHINE_STATE }): string => MACHINE_STATE[state],
};

export const tickerTape = {
  /** The tape's title, and the name of its region. */
  title: 'Latest',
  /** Beside the title, where there are too many items for a square each. */
  position: ({ current, count }: { current: number; count: number }) => `${current} of ${count}`,
  /** The name of the button that stops the tape. */
  pause: 'Pause',
  /** The name of the button that starts it again. */
  play: 'Play',
  /** The name of the button that goes to the next item. */
  next: 'Next item',
};

export const timeSeriesChart = {
  /** The name of the chart, when it has no title. */
  label: 'Time series chart',
  /** The name of the legend's group of buttons. `chart` is the chart's name. */
  series: ({ chart }: { chart: string }) => `${chart} series`,
  /** Drawn in the middle of a chart with no data. */
  empty: 'No data in this range.',
  /** The name of a chart with no data. */
  emptyLabel: ({ chart }: { chart: string }) => `${chart}: no data in this range.`,
  /** Read out when no time is chosen yet. */
  noTime: 'No time selected. Use the arrow keys to step through samples.',
  /** The tooltip's heading. `timestamp` is written already. */
  time: ({ timestamp }: { timestamp: string }) => `${timestamp} UTC`,
  /** In the tooltip and read out: the value of a series with no sample at this time. */
  noValue: 'no data',
  /** Read out for the chosen time: each series and its value. */
  readout: ({ timestamp, rows }: { timestamp: string; rows: readonly (readonly [series: string, value: string])[] }) =>
    `${timestamp} UTC. ${rows.map(([series, value]) => `${series} ${value}`).join(', ')}.`,
  /** In the description: one series. The values are written already, with their unit. */
  summarySeries: ({ series, min, max, latest }: { series: string; min: string; max: string; latest: string }) => `${series}: min ${min}, max ${max}, latest ${latest}.`,
  /** In the key: the band behind a line. */
  usual: 'Usual range',
  /** In the tooltip: what is usual at this time. The ends are written already. */
  usualRange: ({ low, high }: { low: string; high: string }) => `usual ${low} to ${high}`,
  /** Read out for the chosen time: a value beside what is usual then. All are written already. */
  usualValue: ({ value, low, high, where }: { value: string; low: string; high: string; where: 'below' | 'inside' | 'above' }) => `${value}, ${where === 'inside' ? 'in' : where} the usual ${low} to ${high}`,
  /** In the description: how many samples were not usual, of those where it is known. */
  summaryUsual: ({ outside, samples }: { outside: number; samples: number }) => (outside === 0 ? 'Always in its usual range.' : `Outside its usual range at ${number(outside)} of ${number(samples)} samples.`),
  /** In the description: a series with no sample in the range. */
  summaryNoData: ({ series }: { series: string }) => `${series}: no data.`,
  /** In the description, after a series that goes over the danger threshold. */
  summaryBreach: 'Crosses the danger threshold.',
  /** In the description: one threshold. */
  summaryThreshold: ({ intent, name, value }: { intent: 'warning' | 'danger'; name: string; value: string }) => `${intent === 'danger' ? 'Danger' : 'Warning'} threshold ${name} at ${value}.`,
  /** In the description: one annotation. */
  summaryAnnotation: ({ name, timestamp }: { name: string; timestamp: string }) => `${name} at ${timestamp} UTC.`,
};
