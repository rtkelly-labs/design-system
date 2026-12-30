import type { Weight } from '../../src/lib/theme';
import type { Chart } from './DataView';

/** The parts of a table page that can be loud on their own. */
export const PARTS = [
  { key: 'search', label: 'Search' }, { key: 'count', label: 'Count' }, { key: 'table', label: 'Table' },
  { key: 'status', label: 'Status' }, { key: 'sorted', label: 'Sorted column' }, { key: 'pager', label: 'Pager' },
] as const;
export type Part = (typeof PARTS)[number]['key'];
export type Mix = Record<Part, Weight> & { chart: Chart };

const loud = (chart: Chart, ...parts: Part[]): Mix => ({ ...(Object.fromEntries(PARTS.map(({ key }) => [key, parts.includes(key) ? 'strong' : 'quiet'])) as Record<Part, Weight>), chart });

/** A mix for each kind of page. */
export const PAGES: ReadonlyArray<{ key: string; label: string; page: string; why: string; mix: Mix }> = [
  { key: 'quiet', label: 'Quiet', page: 'A table among other things, or one you work in all day', why: 'Nothing. The rest of the page has its own thing to say', mix: loud('none') },
  { key: 'triage', label: 'Triage', page: 'A queue that needs someone', why: 'How many there are, and which ones', mix: loud('none', 'count', 'status') },
  { key: 'explore', label: 'Explore', page: 'A page for asking questions of the data', why: 'The question, the column that answers it, and where you are in it', mix: loud('many', 'search', 'sorted', 'pager') },
  { key: 'report', label: 'Report', page: 'Read once, by someone who did not run it', why: 'The answer, and the evidence for it', mix: loud('one', 'count', 'table', 'sorted') },
  { key: 'loud', label: 'Loud', page: 'A wall screen, read from across the room', why: 'All of it', mix: loud('many', 'search', 'count', 'table', 'status', 'sorted', 'pager') },
];

export const pageOf = (mix: Mix) => PAGES.find((p) => p.mix.chart === mix.chart && PARTS.every(({ key }) => p.mix[key] === mix[key]));

/** The page as it would be written. The view takes the commoner weight, and only the parts that differ say so. */
export function markup(mix: Mix): string {
  const strong = PARTS.filter(({ key }) => mix[key] === 'strong').length;
  const base: Weight = strong > PARTS.length / 2 ? 'strong' : 'quiet';
  // The status marks and the sorted column follow the table when nothing is said, and the rest follow the view.
  const own = (part: Part, prop = 'weight', around = base) => (mix[part] === around ? '' : ` ${prop}="${mix[part]}"`);
  return [
    `<DataView rows={runs} fields={fields}${base === 'strong' ? ' weight="strong"' : ''}>`,
    `  <DataSearch${own('search')}><DataMenu /></DataSearch>`,
    `  <DataCount${own('count')} />`,
    `  <DataRows${own('table')}${own('status', 'statusWeight', mix.table)}${own('sorted', 'sortedWeight', mix.table)} />`,
    `  <DataPager${own('pager')}${mix.chart === 'none' ? '' : ` chart="${mix.chart}"`} />`,
    '</DataView>',
  ].join('\n');
}
