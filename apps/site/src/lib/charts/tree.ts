/**
 * Which chart to use, as data: what the rows hold, then what the chart should say, then how many there are. It ends in
 * a shortlist and not one answer, with what can be drawn on top.
 *
 * What a chart can say is the Financial Times' Visual Vocabulary: nine relationships.
 */
import { DAY } from '../../constants/time.ts';

export type Row = Readonly<Record<string, string | number | null>>;
export type Kind = 'number' | 'name' | 'time' | 'place';
export interface Field { name: string; kind: Kind; /** How many different values it has. */ distinct: number }

/** What is counted in the rows a question picked. */
export interface Facts {
  rows: number;
  fields: readonly Field[];
  shape: Shape;
  /** Different values of the first name, or things linked. */
  names: number;
  /** Lines over time, or the fewer of two names. */
  groups: number;
  /** The more of two names. */
  most: number;
  /** Different moments. */
  moments: number;
  /** Different days that they are in. */
  days: number;
  /** Measures in each row. */
  numbers: number;
  /** After how many milliseconds one line over time repeats, where there is enough of it to say what is usual. */
  cycle?: number;
  /** The lowest number there is. */
  least: number;
}

export type Shape = 'figure' | 'names' | 'pairs' | 'measures' | 'grid' | 'repeats' | 'numbers' | 'time' | 'readings' | 'events' | 'links' | 'places';
export const SHAPES: Record<Shape, string> = {
  figure: 'One figure',
  names: 'One number for each name',
  pairs: 'Two numbers to compare for each name',
  measures: 'Three or more kinds of number in each row',
  grid: 'One number for each pair of names',
  repeats: 'Several numbers for each name',
  numbers: 'Numbers with no names',
  time: 'One number for each moment',
  readings: 'Several numbers for each moment',
  events: 'Things that happened, with no number',
  links: 'Links from one thing to another',
  places: 'Numbers for places',
};
/** The kinds of data somebody starts from, and how the rows of each can be laid out. */
export const KINDS: readonly { name: string; shapes: readonly Shape[] }[] = [
  { name: 'Numbers', shapes: ['figure', 'numbers'] },
  { name: 'Names and numbers', shapes: ['names', 'grid', 'repeats'] },
  { name: 'Several kinds of number', shapes: ['pairs', 'measures'] },
  { name: 'Time', shapes: ['time', 'readings', 'events'] },
  { name: 'Links', shapes: ['links'] },
  { name: 'Places', shapes: ['places'] },
];

export type Says = 'magnitude' | 'ranking' | 'deviation' | 'part' | 'distribution' | 'correlation' | 'change' | 'flow' | 'spatial';
export const SAYS: Record<Says, { /** The Visual Vocabulary's own name. */ ft: string; ask: string }> = {
  magnitude: { ft: 'Magnitude', ask: 'How big each one is' },
  ranking: { ft: 'Ranking', ask: 'Who is first and who is last' },
  deviation: { ft: 'Deviation', ask: 'How far from a target, from zero or from each other' },
  part: { ft: 'Part-to-whole', ask: 'What share each one has' },
  distribution: { ft: 'Distribution', ask: 'What is usual and what is rare' },
  correlation: { ft: 'Correlation', ask: 'Whether two things go together' },
  change: { ft: 'Change over time', ask: 'How it has changed' },
  flow: { ft: 'Flow', ask: 'What goes where' },
  spatial: { ft: 'Spatial', ask: 'Where it is' },
};

/** One chart on a shortlist. `chart` is the component that draws it. Without one, nothing here draws it yet. */
export interface Option { name: string; chart?: string; good: string; catch: string; /** Leaves it out where it would not suit these rows. */ only?: (facts: Facts) => boolean }
/** The shortlist for up to `upTo` of something, the usual choice first. */
export interface Branch { upTo: number; options: readonly Option[] }
export interface Leaf { /** What is counted to pick a branch. */ count: 'names' | 'groups' | 'moments' | 'rows' | 'numbers'; branches: readonly Branch[] }

/** More bars than this stand too close to read. */
const ROOM_FOR_BARS = 24;
/** More charts, or lines of position, than this are more than anybody compares, and a file can have thousands. */
const ROOM_FOR_NAMES = 30;
/** A year of days fits, and a browser draws this many cells at once. */
const ROOM_FOR_CELLS = 2000;
const TABLE: Option = { name: 'Table', chart: 'DataTable', good: 'Exact values, any number of rows', catch: 'No shape to see at a glance' };
const BARS: Option = { name: 'Bars', chart: 'BarChart', good: 'Lengths are easy to compare', catch: 'Needs to start at zero' };
const TOP: Option = { name: 'Bars for the top ten', chart: 'BarChart', good: 'Shows who matters', catch: 'The rest must be said in words' };
const LINE: Option = { name: 'Line', chart: 'TimeSeriesChart', good: 'Shows the direction and the turns', catch: 'Single values are harder to read' };
const SMALL: Option = { name: 'A small chart for each', chart: 'TimeSeriesChart', good: 'Every line is clear', catch: 'Needs room, and one shared scale', only: (f) => f.groups <= ROOM_FOR_NAMES };
const ONE_LINE: Option = { name: 'One line picked out', chart: 'TimeSeriesChart', good: 'Tells one story, the rest as background', catch: 'You must choose the one' };
const HISTOGRAM: Option = { name: 'Histogram', chart: 'LatencyHistogram', good: 'Shows the common and the rare', catch: 'Hides which one is which' };
const POINTS: Option = { name: 'Points', chart: 'ScatterChart', good: 'Shows each one, and the odd ones out', catch: 'Only a few can be named' };
const ONE_BAR: Option = { name: 'One stacked bar', chart: 'BarChart', good: 'Shows they make a whole', catch: 'Middle parts are hard to compare', only: (f) => f.names <= 4 };
const SIDE: Option = { name: 'Bars side by side', chart: 'BarChart', good: 'Compares inside each group', catch: 'Gets crowded fast', only: (f) => f.rows <= ROOM_FOR_BARS };
const GRID: Option = { name: 'Grid of shaded cells', chart: 'HeatGrid', good: 'Holds many of both, and shows where the high ones are', catch: 'Shades are only roughly comparable', only: (f) => f.groups * f.most <= ROOM_FOR_CELLS };
const SQUARES: Option = { name: 'Squares where points pile up', chart: 'ScatterChart', good: 'Shows where most of them are, and the odd ones out', catch: 'Needs a key for how many' };
const POSITIONS: Option = { name: 'Lines of position', chart: 'RankChart', good: 'Shows who overtook whom', catch: 'Hides by how much', only: (f) => f.moments <= 24 && f.groups <= ROOM_FOR_NAMES };
const WATERFALL: Option = { name: 'Steps to a total', chart: 'WaterfallChart', good: 'Shows what they all come to', catch: 'One step is hard to compare with another', only: (f) => f.least < 0 };
const FUNNEL: Option = { name: 'Funnel', chart: 'FunnelChart', good: 'Shows how many are left, and where they go', catch: 'Every step has to be a part of the one before' };
const BOXES: Option = { name: 'Boxes by size', chart: 'Treemap', good: 'Holds many parts, and groups of them', catch: 'Close sizes look the same', only: (f) => f.least >= 0 && f.rows <= 60 };
const BANDS: Option = { name: 'Bands by size', chart: 'SankeyChart', good: 'Shows how much goes each way', catch: 'Leaves out what goes back', only: (f) => f.least > 0 && f.names <= 30 };
const ENDS: Option = { name: 'Two points joined', chart: 'DumbbellChart', good: 'Shows the gap, and both ends of it', catch: 'Needs a shared scale' };
const SLOPES: Option = { name: 'Lines from one side to the other', chart: 'SlopeChart', good: 'Shows which rose, which fell and which crossed', catch: 'Crowded past about twelve' };
/** Each name has to be at both moments. */
const TWO_MOMENTS: Option = { ...SLOPES, catch: 'Says nothing of what came between', only: (f) => f.moments === 2 && f.groups <= 12 && f.rows === (f.names === 0 ? 2 : f.groups * 2) };
const CALENDAR: Option = { name: 'Calendar', chart: 'CalendarGrid', good: 'Shows weekends, holidays and odd days', catch: 'Shades are only roughly comparable', only: (f) => f.cycle !== undefined && f.cycle > DAY && f.moments >= 28 && f.days === f.moments };
const DOTS: Option = { name: 'A dot for each reading', chart: 'BoxPlot', good: 'Shows every one, and hides nothing', catch: 'Busy when there are many', only: (f) => f.rows <= 400 };
/** A curve through a few readings is mostly made up. */
const enough = (f: Facts) => f.rows / f.names >= 30;
const VIOLINS: Option = { name: 'A smooth shape for each name', chart: 'BoxPlot', good: 'Shows two humps that a box hides', catch: 'Looks surer than it is', only: (f) => enough(f) && f.names < 5 };
const RIDGES: Option = { name: 'A row of hills', chart: 'BoxPlot', good: 'Shows how the shape moves from name to name', catch: 'Heights cannot be read', only: (f) => enough(f) && f.names >= 5 };
const PAIRS: Option = { name: 'Grid of every pair', chart: 'HeatGrid', good: 'Shows which go together, and which are opposites', catch: 'Going together is not a cause', only: (f) => f.rows >= 10 };
const BUBBLES: Option = { name: 'Points of different sizes', chart: 'ScatterChart', good: 'Shows three numbers for each at once', catch: 'Sizes are only roughly comparable', only: (f) => f.least >= 0 && f.rows <= 200 };
const missing = (name: string, good: string, catchy: string): Option => ({ name, good, catch: catchy });
const all = (...options: Option[]): Leaf => ({ count: 'rows', branches: [{ upTo: Infinity, options }] });
const by = (count: Leaf['count'], ...branches: readonly [number, readonly Option[]][]): Leaf => ({ count, branches: branches.map(([upTo, options]) => ({ upTo, options })) });

/** What each shape can say, and the charts that say it. The first is what people usually want. */
export const TREE: Record<Shape, Partial<Record<Says, Leaf>>> = {
  figure: {
    magnitude: all({ name: 'Figure', chart: 'StatCard', good: 'Read in a second', catch: 'Says nothing about good or bad' }),
    deviation: all(
      { name: 'Bullet', chart: 'BulletChart', good: 'The value, its target and the ranges', catch: 'Has to be learned once' },
      { name: 'Meter', chart: 'Gauge', good: 'Fits inside a line of text', catch: 'Rough' },
      { name: 'Figure', chart: 'StatCard', good: 'Says the gap as a number', catch: 'No picture of how far' },
    ),
  },
  names: {
    ranking: by('names', [20, [{ ...BARS, name: 'Bars, longest first' }, TABLE]], [Infinity, [TOP, TABLE]]),
    deviation: by('names', [20, [{ ...BARS, name: 'Bars either side of zero', catch: 'Take the target away first' }, WATERFALL, TABLE]], [Infinity, [TABLE, TOP]]),
    part: by('names', [6, [{ ...BARS, name: 'Bars of shares' }, ONE_BAR, missing('Ring', 'Everybody knows it', 'Close shares look the same')]], [Infinity, [{ ...TOP, name: 'Bars for the biggest shares' }, BOXES, TABLE]]),
    flow: by('names', [12, [FUNNEL, { ...BARS, name: 'Bars, longest first' }, TABLE]], [Infinity, [TABLE]]),
    distribution: by('rows', [10, [TABLE]], [Infinity, [HISTOGRAM, TABLE]]),
    correlation: by('rows', [200, [POINTS, TABLE]], [Infinity, [SQUARES, POINTS]]),
  },
  pairs: {
    deviation: by('names', [12, [ENDS, SLOPES, TABLE]], [30, [ENDS, TABLE]], [Infinity, [TABLE]]),
  },
  measures: {
    correlation: by('numbers', [3, [BUBBLES, PAIRS, TABLE]], [Infinity, [PAIRS, TABLE]]),
  },
  grid: {
    magnitude: by('groups', [4, [SIDE, GRID, { ...BARS, name: 'Bars for each group', only: (f) => f.most <= ROOM_FOR_BARS }, TABLE]], [Infinity, [GRID, TABLE]]),
    // Five parts cannot all be told apart.
    part: by('groups', [4, [{ ...BARS, name: 'Stacked bars', good: 'Totals and parts together', catch: 'Only the bottom part is easy to compare', only: (f) => f.most <= ROOM_FOR_BARS }, BOXES, TABLE]], [Infinity, [GRID, BOXES, TABLE]]),
  },
  repeats: {
    distribution: by('names', [12, [{ name: 'Box for each name', chart: 'BoxPlot', good: 'Middle, spread and odd ones out', catch: 'Has to be learned once' }, DOTS, VIOLINS, RIDGES, { ...HISTOGRAM, name: 'A histogram for each' }]], [Infinity, [TABLE]]),
  },
  numbers: {
    distribution: by('rows', [10, [TABLE]], [Infinity, [HISTOGRAM, DOTS]]),
    correlation: by('rows', [200, [POINTS]], [Infinity, [SQUARES, POINTS]]),
  },
  time: {
    change: {
      count: 'groups',
      branches: [
        { upTo: 1, options: [LINE, { name: 'Small line beside its number', chart: 'Sparkline', good: 'Fits in a card or a table', catch: 'No scale to read' }, { ...BARS, name: 'Bars for each period', good: 'Good for a few periods', catch: 'Shows each value, not the direction', only: (f) => f.moments <= 12 }, CALENDAR] },
        { upTo: 5, options: [TWO_MOMENTS, LINE, SMALL, TABLE] },
        { upTo: Infinity, options: [TWO_MOMENTS, ONE_LINE, SMALL, TABLE] },
      ],
    },
    deviation: all({ ...LINE, name: 'Line with a limit' }, { ...BARS, name: 'Bars either side of zero', catch: 'Shows each value, not the direction', only: (f) => f.groups === 1 && f.moments <= 20 }),
    part: by('groups', [6, [{ ...LINE, name: 'Stacked areas', good: 'The total and its parts', catch: 'Only the bottom part is easy to follow' }, LINE]], [Infinity, [{ ...ONE_LINE }, TABLE]]),
    ranking: all(POSITIONS, { ...TABLE, name: 'Table with a small line in each row' }),
  },
  readings: {
    distribution: all({ name: 'Heatmap over time', chart: 'LatencyHeatmap', good: 'Shows two groups that an average hides', catch: 'Needs many readings', only: (f) => f.least > 0 }, { ...HISTOGRAM, catch: 'Hides when it happened' }, missing('A dot for each reading over time', 'Shows every one, and the odd ones out', 'Busy when there are many')),
  },
  events: {
    change: all({ name: 'Timeline', chart: 'IncidentTimeline', good: 'The order, and what each was', catch: 'Long when there are many' }),
  },
  links: {
    flow: by('names', [15, [{ name: 'Map of boxes and arrows', chart: 'ServiceMap', good: 'Every link can be followed', catch: 'Tangled past about fifteen' }, BANDS, TABLE]], [100, [{ name: 'Circle', chart: 'DependencyCircle', good: 'Holds many, and shows the tangles', catch: 'Select one to read its links' }, BANDS, TABLE]], [Infinity, [TABLE]]),
  },
  places: { spatial: all(missing('Map', 'Shows where', 'Big places look important'), TABLE), ranking: by('names', [20, [{ ...BARS, name: 'Bars, longest first' }, TABLE]], [Infinity, [TOP, TABLE]]) },
};

/** Something drawn on a chart to help it say more. */
export interface Extra { id: string; name: string; why: string; /** Where it comes from: worked out of the rows, or given by a person. */ from: 'rows' | 'you'; /** How it is done today, or nothing. */ how?: string; when?: (facts: Facts, says: Says) => boolean }
const PICK: Extra = { id: 'pick', name: 'One picked out', why: 'Says which one the chart is about', from: 'you', how: 'accent', when: (f) => f.shape !== 'grid' };
export const EXTRAS: Record<string, readonly Extra[]> = {
  TimeSeriesChart: [
    { id: 'trend', name: 'Trend line', why: 'Shows the direction under the noise', from: 'rows', how: 'a second series', when: (f) => f.moments >= 12 && f.groups <= 1 },
    { id: 'events', name: 'Events', why: 'Says what happened when it turned', from: 'you', how: 'annotations' },
    { id: 'limit', name: 'Limit', why: 'Says what is too much', from: 'you', how: 'thresholds' },
    { id: 'band', name: 'Usual range', why: 'Says whether a change is unusual', from: 'rows', how: 'usual', when: (f) => f.cycle !== undefined },
  ],
  BarChart: [PICK, { id: 'limit', name: 'Target line', why: 'Says what was wanted', from: 'you', how: 'target', when: (f, says) => f.shape !== 'grid' && says !== 'part' && says !== 'deviation' }],
  RankChart: [{ ...PICK, how: 'emphasis' }],
  SlopeChart: [{ ...PICK, how: 'emphasis' }],
  SankeyChart: [{ ...PICK, how: 'emphasis' }],
  ScatterChart: [
    { id: 'pick', name: 'A few named', why: 'Names the ones that matter', from: 'you', how: 'named' },
    { id: 'trend', name: 'Trend line', why: 'Shows whether the two go together', from: 'rows', how: 'trend', when: (f) => f.rows >= 12 },
  ],
  LatencyHistogram: [
    { id: 'marks', name: 'Middle and high marks', why: 'Says what is usual', from: 'rows', how: 'markers' },
    { id: 'limit', name: 'Limit', why: 'Shows how many are past it', from: 'you', how: 'slo' },
  ],
  LatencyHeatmap: [{ id: 'marks', name: 'Middle and high lines', why: 'Shows the trend in the spread', from: 'rows', how: 'percentileOverlay' }],
  Sparkline: [{ id: 'limit', name: 'Limit', why: 'Says what it is judged against', from: 'you', how: 'baseline' }],
  StatCard: [{ id: 'change', name: 'Change since last time', why: 'Says better or worse', from: 'you', how: 'change' }],
};

/** The shortlist, and the branch it is on. */
export function shortlist(facts: Facts, says: Says): Branch {
  const leaf = TREE[facts.shape][says];
  if (!leaf) return { upTo: 0, options: [] };
  const { upTo, options } = leaf.branches.find((branch) => facts[leaf.count] <= branch.upTo)!;
  return { upTo, options: options.filter((option) => option.only?.(facts) ?? true) };
}

/** What can be drawn on a chart to say more, for these rows. */
export const extras = (facts: Facts, says: Says, chart: string | undefined): readonly Extra[] => (EXTRAS[chart ?? ''] ?? []).filter((extra) => extra.when?.(facts, says) ?? true);
