/**
 * What these components say by themselves, in English (ADR 0024). One export for each component, named as the
 * component is, so a bundler keeps only the ones that are drawn.
 */
import { TYPE_ROLES } from '../../theme/type';
import type { TypeRole } from '../../theme/type';
import { number, plural } from '../plural';

export const activityGrid = {
  /** The name of the grid. */
  label: 'Activity grid',
  /** The low end of the legend. */
  less: 'Less',
  /** The high end of the legend. */
  more: 'More',
  /** In place of the grid, when the dates span more than it can draw. */
  tooLarge: 'Date range is too large to display.',
  /** In place of the grid, when no date is valid. */
  empty: 'No activity dates to display.',
  /** The name of the drawing, and what is read out when there is no grid. */
  summary: ({ total, dates }: { total: number; dates: number }) => `${number(total)} contributions across ${dates} dates`,
  /** Read out before the grid: the total and the first and last date. */
  summaryWithRange: ({ total, dates, from, to }: { total: number; dates: number; from: string; to: string }) => `${number(total)} contributions across ${dates} dates, from ${from} to ${to}.`,
  /** The tooltip of one day. */
  day: ({ date, count }: { date: string; count: number }) => `${date}: ${count} contributions`,
  /** Over the column a month starts in. `index` is 0 for January. */
  month: ({ index }: { index: number }) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][index] ?? '',
  /** Beside a row. `day` is 0 for Sunday. */
  weekday: ({ day }: { day: number }) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day] ?? '',
};

export const beforeAfter = {
  /** The name of the list, when the author gives none. */
  label: 'Before and after',
  /** The name of one row. */
  row: ({ label, from, to }: { label: string; from: string; to: string }) => `${label} from ${from} to ${to}`,
  /** Read out after the list, when it has no rows. */
  empty: 'Empty comparison.',
  /** Read out after the list: how many rows. */
  summary: ({ count }: { count: number }) => `${count} before and after ${plural(count, 'comparison', 'comparisons')}.`,
};

export const changeSummary = {
  /** The name of the list, when the author gives none. */
  label: 'Change summary',
  /** In the tally: how many rows moved one way. `word` is the message for that verdict, and `verdict` says which it is. */
  tally: ({ count, word }: { count: number; word: string; verdict: 'worse' | 'better' | 'noise' }) => `${count} ${word}`,
  /** A row that moved against what is preferred: in the tally, and at the start of the row's name. */
  worse: 'worse',
  /** A row that moved the preferred way: in the tally, and at the start of the row's name. */
  better: 'better',
  /** A row that moved too little to count: in the tally, and at the start of the row's name. */
  withinNoise: 'within noise',
  /** At the start of a row's name: an addition, where no direction is preferred. */
  added: 'add',
  /** At the start of a row's name: a removal, where no direction is preferred. */
  removed: 'remove',
  /** At the start of a row's name: no change. */
  unchanged: 'keep',
  /** At the start of the name of the row under the rule. */
  total: 'total',
  /** The name of one row: what happened, its label and value, and its relative change when it has one. */
  row: ({ verdict, line, change }: { verdict: string; line: string; change?: string }) => `${verdict}: ${line}${change === undefined ? '' : ` (${change})`}`,
  /** Read out after the list, when there is nothing in it. */
  empty: 'Empty diff.',
  /** Read out after the list: how many rows, and the total when there is one. */
  summary: ({ count, total }: { count: number; total?: string }) => `${count} changed ${plural(count, 'row', 'rows')}${total === undefined ? '' : `, total ${total}`}.`,
};

export const commitGraph = {
  /** The name of the list, when the author gives none. */
  label: 'Commits',
  /** In place of an empty list, when the author gives no words. */
  empty: 'No commits to show.',
  /** Read out under a commit whose parent is not in the list. */
  noParent: 'No parent shown.',
  /** Read out under a commit whose one parent is not the next row. */
  follows: ({ ids }: { ids: readonly string[] }) => `Follows ${ids.join(' and ')}.`,
  /** Read out under a merge commit. */
  merges: ({ ids }: { ids: readonly string[] }) => `Merges ${ids.join(' and ')}.`,
};

export const decision = {
  /** The mark on the recommended option. */
  recommended: 'Recommended',
  /** Before an option's cost. */
  cost: 'cost:',
  /** Read out after the options, when there are none. */
  empty: 'No options.',
  /** Read out after the options: how many, and which is recommended. */
  summary: ({ count, recommended }: { count: number; recommended?: string }) => `${count} ${plural(count, 'option', 'options')}${recommended === undefined ? '' : `, recommended: ${recommended}`}.`,
};

export const figureFrame = {
  /** The name of a figure with no title. */
  label: 'Document figure',
};

export const fileChangeTree = {
  /** The name of the tree, when the author gives none. */
  label: 'File changes',
  /** The name of the group of view buttons. */
  viewGroup: 'View',
  /** The button that shows the tree before the change. */
  viewBefore: 'Before',
  /** The button that shows the change itself. */
  viewChanges: 'Changes',
  /** The button that shows the tree after the change. */
  viewAfter: 'After',
  /** In the tally: how many files changed one way. `word` is what that change is called, and `change` says which it is. */
  tally: ({ count, word }: { count: number; word: string; change: 'add' | 'modify' | 'rename' | 'remove' }) => `${count} ${word}`,
  /** In the tally and after a file's name: a new file. */
  added: 'added',
  /** In the tally and after a file's name: a changed file. */
  modified: 'modified',
  /** In the tally and after a file's name: a moved file. */
  renamed: 'renamed',
  /** In the tally and after a file's name: a deleted file. */
  removed: 'removed',
};

export const flowDiagram = {
  /** The name of the diagram, when the author gives none. */
  label: 'Flow diagram',
  /** The name of the list of paths. */
  paths: ({ label }: { label: string }) => `${label} paths`,
  /** The name of one path: its nodes in order. */
  path: ({ nodes }: { nodes: readonly string[] }) => nodes.join(' then '),
  /** Read out after the diagram, when it has no paths. */
  empty: 'Empty flow.',
  /** Read out after the diagram: how many paths, and each as `path` names it. */
  summary: ({ count, paths }: { count: number; paths: readonly string[] }) => `Flow with ${count} ${plural(count, 'path', 'paths')}: ${paths.join('; ')}.`,
};

export const ganttChart = {
  /** The name of the chart. */
  label: 'Gantt chart',
  /** In place of the chart, when no item falls in the range. */
  noneInRange: 'No valid schedule in the selected date range.',
  /** In place of the chart, when there are no items. */
  noItems: 'No schedule items to display.',
  /** Read out when the chart is empty. */
  empty: 'Empty schedule.',
  /** Read out before the chart: the first and last date drawn. */
  range: ({ start, end }: { start: string; end: string }) => `Schedule date range: ${start} through ${end}.`,
  /** The name of the list of items. */
  items: 'Scheduled items',
  /** The name of one item. `percent` is how much of it is done, when that is known. */
  item: ({ label, start, end, percent }: { label: string; start: string; end: string; percent?: number }) => `${label}, ${start} through ${end}${percent == null ? '' : `, ${percent}% complete`}`,
};

export const metricStrip = {
  /** The name of the strip, when the author gives none. */
  label: 'Metrics',
  /** Read out after the strip, when it is empty. */
  empty: 'No metrics.',
  /** Read out after the strip: how many metrics. */
  summary: ({ count }: { count: number }) => `${count} ${plural(count, 'metric', 'metrics')}.`,
};

export const steps = {
  /** The name of the procedure, when the author gives none. */
  label: 'Steps',
  /** The name of the list of steps. */
  procedure: ({ label }: { label: string }) => `${label} procedure`,
  /** Read out after a step that is finished. */
  done: 'Done',
  /** Beside the step the reader is on. */
  now: 'Now',
  /** Read out after a step still to come. */
  next: 'Next',
  /** Read out after the list, when it has no steps. */
  empty: 'Empty procedure.',
  /** Read out after the list: how many steps. */
  summary: ({ count }: { count: number }) => `${count} ${plural(count, 'step', 'steps')}.`,
};

export const swatchCompare = {
  /** The name of the table, when the author gives none. */
  label: 'Colour comparison',
  /** The name of the region that scrolls. */
  scrollArea: ({ label }: { label: string }) => `${label} scroll area`,
  /** The heading of the column of row labels, read out. */
  state: 'State',
  /** The heading of the row of verdicts, read out. */
  verdict: 'Verdict',
  /** The name of a cell with no colour in it. */
  missing: ({ row, column }: { row: string; column: string }) => `${row}: no ${column}`,
  /** Read out after the table, when it has no rows or no columns. */
  empty: 'No colours.',
  /** Read out after the table: how many rows and columns. */
  summary: ({ rows, colours }: { rows: number; colours: number }) => `${rows} ${plural(rows, 'row', 'rows')} of ${colours} ${plural(colours, 'colour', 'colours')}.`,
};

export const termGrid = {
  /** The name of the glossary, when the author gives none. */
  label: 'Terms',
  /** Read out after the glossary, when it is empty. */
  empty: 'No terms.',
  /** Read out after the glossary: how many terms. */
  summary: ({ count }: { count: number }) => `${count} ${plural(count, 'term', 'terms')}.`,
};

export const terminalOutput = {
  /** The name of the block, when the author gives none. */
  label: 'Shell',
  /** The name of the region that scrolls. */
  region: ({ label }: { label: string }) => `${label} terminal output`,
  /** Read out after the block: how many lines. */
  summary: ({ count }: { count: number }) => `Terminal output with ${count} ${plural(count, 'line', 'lines')}.`,
};

const EVENT_STATE = { done: 'done', now: 'happening now', next: 'still to come' };

export const timeline = {
  /** The name of the list, when the author gives none. */
  label: 'Timeline',
  /** An event as it is read out, in a list where some are not over. The words around the label are for a screen reader alone. */
  event: ({ label, state }: { label: string; state: 'done' | 'now' | 'next' }) => `${label}, ${EVENT_STATE[state]}`,
  /** Read out after the list, when it has no events. */
  empty: 'Empty timeline.',
  /** Read out after the list: how many events. */
  summary: ({ count }: { count: number }) => `${count} timeline ${plural(count, 'event', 'events')}.`,
};

export const tokenTable = {
  /** The name of the table, when the author gives none. */
  label: 'Tokens',
  /** The name of the region that scrolls. */
  scrollArea: ({ label }: { label: string }) => `${label} scroll area`,
  /** The heading of the column of token names. */
  token: 'Token',
  /** The heading of the column of values before the change. */
  before: 'Before',
  /** The heading of the column of values now, when there is a column before it. */
  after: 'After',
  /** The heading of the column of values, when nothing is compared. */
  value: 'Value',
  /** The heading of the column of notes. */
  note: 'Note',
  /** In a cell before the change, for a token that did not exist. */
  none: 'none',
  /** Read out in a cell with no measurement. */
  notMeasured: 'not measured',
  /** Read out after the table, when it has no rows. */
  empty: 'No tokens.',
  /** Read out after the table: how many tokens. */
  summary: ({ count }: { count: number }) => `${count} ${plural(count, 'token', 'tokens')}.`,
};

export const treeDiagram = {
  /** The name of the tree, when the author gives none. */
  label: 'Tree diagram',
  /** Read out after the tree: how many nodes. */
  summary: ({ count }: { count: number }) => `Tree with ${count} nodes.`,
};

export const typeSpecimen = {
  /** The name of the table, when the author gives none. */
  label: 'Type roles',
  /** The name of the region that scrolls. */
  scrollArea: ({ label }: { label: string }) => `${label} scroll area`,
  /** The heading of the column of role names. */
  role: 'Role',
  /** Under a role's name: what the role is for. */
  use: ({ role }: { role: TypeRole }): string => TYPE_ROLES[role].use,
  /** The heading of the one column, when no sets are compared. */
  sample: 'Sample',
  /** Sample for the `heading-1` role. */
  sampleHeading1: 'Payouts',
  /** Sample for the `heading-2` role. */
  sampleHeading2: 'This month',
  /** Sample for the `heading-3` role. */
  sampleHeading3: 'Waiting on a bank',
  /** Sample for the `heading-4` role. */
  sampleHeading4: 'Bank details',
  /** Sample for the `body` role. */
  sampleBody: 'Each payout is retried twice before it is handed to a person.',
  /** Sample for the `label` role. */
  sampleLabel: 'Paid this month',
  /** Sample for the `note` role. */
  sampleNote: '21 payouts in 4 currencies',
  /** Sample for the `data` role. */
  sampleData: '26 Dec, 912.50',
  /** Sample for the `stat` role. */
  sampleStat: '1,284.07',
  /** Sample for the `code` role. */
  sampleCode: 'po_7f3a',
  /** Sample for the `status` role. */
  sampleStatus: 'Settled',
  /** Sample for the `group` role. */
  sampleGroup: 'Repository',
};

export const uptimeStrip = {
  /** The name of the strip, when the author gives none. */
  label: 'Uptime',
  /** The name of the region that scrolls. */
  chart: ({ label }: { label: string }) => `${label} status chart`,
  /** In the legend, beside the mark for a day with no trouble. */
  up: 'up',
  /** In the legend, beside the mark for a degraded day. */
  slow: 'slow',
  /** In the legend, beside the mark for a day of outage. */
  down: 'down',
  /** In the legend, beside the mark for a day nothing is known about. */
  noData: 'no data',
  /** Read out after the strip. `from` and `to` are the labels of its ends, and `down` is how many days were down. */
  summary: ({ percent, days, down, from, to }: { percent: number; days: number; down: number; from?: string; to?: string }) => `${percent} percent uptime over ${days} days${from && to ? `, ${from} to ${to}` : ''}${down ? `, ${down} down` : ''}.`,
};
