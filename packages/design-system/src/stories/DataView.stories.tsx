import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Weight } from '../lib/theme';
import { DataCount, DataMenu, DataPager, DataRows, DataSearch, DataView } from './dataView/DataView';
import type { Chart } from './dataView/DataView';
import { TablePager } from './dataView/Pager';
import type { TablePaginationProps } from '../components/TablePagination';
import { shapeOf } from './dataView/shape';
import type { Asked } from './dataView/shape';
import { run } from './dataView/query';
import { FIELDS, NOW, RUNS } from './dataView/rows';

/** How loud each part is, and what the pager draws. */
interface Mix { search: Weight; count: Weight; table: Weight; status: Weight; sorted: Weight; pager: Weight; chart: Chart }

const weight = { control: 'inline-radio' as const, options: ['quiet', 'strong'] };

const meta: Meta<Mix> = {
  title: 'Showcase/DataView',
  tags: ['autodocs', 'experimental'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A prototype of table search and paging (issues 345 and 347). Nothing here is exported. One box turns plain words into filters, and the pager can draw the result. The parts share one state, and each can be quiet or loud: change them in the controls. Three things to settle before it moves into `src/components`: a strong table breaks two rules in DESIGN.md (§6 and §10); the open suggestion list puts `aria-hidden` on the chips, which axe reports; and the pager’s chart reads every row in the browser, where a real table needs its bins from the server.',
      },
    },
  },
  args: { search: 'quiet', count: 'quiet', table: 'quiet', status: 'quiet', sorted: 'quiet', pager: 'quiet', chart: 'none' },
  argTypes: { search: weight, count: weight, table: weight, status: weight, sorted: weight, pager: weight, chart: { control: 'inline-radio', options: ['none', 'one', 'many'] } },
  render: (mix) => (
    <DataView>
      <DataSearch weight={mix.search}><DataMenu /></DataSearch>
      <DataCount weight={mix.count} />
      <DataRows weight={mix.table} statusWeight={mix.status} sortedWeight={mix.sorted} />
      <DataPager weight={mix.pager} chart={mix.chart} />
    </DataView>
  ),
};

export default meta;
type Story = StoryObj<Mix>;

/** A table among other things, or one you work in all day. */
export const Quiet: Story = {};

/** A queue that needs someone. It says how many there are, and which ones. */
export const Triage: Story = { args: { count: 'strong', status: 'strong' } };

/** For asking questions of the data. Type “faield or cancelled on oxbow over 10m”, or press Compare under the chart. */
export const Explore: Story = { args: { search: 'strong', sorted: 'strong', pager: 'strong', chart: 'many' } };

/** Read once, by someone who did not run it: the answer, and the evidence for it. */
export const Report: Story = { args: { count: 'strong', table: 'strong', sorted: 'strong', chart: 'one' } };

/** A wall screen, read from across the room. */
export const Loud: Story = { args: { search: 'strong', count: 'strong', table: 'strong', status: 'strong', sorted: 'strong', pager: 'strong', chart: 'many' } };

interface FootProps { title: string; count?: Pick<TablePaginationProps, 'rowCount' | 'rowCountIs'>; start: number; last?: number; busy?: boolean; order?: Pick<Asked, 'sort' | 'across'>; pager: Weight }

function Foot({ title, count = { rowCount: RUNS.length }, start, last, busy, order, pager }: FootProps) {
  const [page, setPage] = useState(start);
  const shape = order && shapeOf(run(RUNS, { clauses: [], sort: order.sort }, FIELDS, NOW), { ...order, size: 25, fields: FIELDS, noun: 'runs' });
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">{title}</h3>
      <TablePager weight={pager} currentPage={page} pageSize={25} {...count} hasNext={last === undefined || page < last} busy={busy} shape={shape} noun="runs" onPageChange={setPage} label={title} />
    </section>
  );
}

/** What the sort means decides the chart. Drag one to turn its page. */
export const PagerCharts: Story = {
  render: ({ pager }) => (
    <div className="grid grid-cols-1 gap-x-12 gap-y-10 font-sans text-content-primary md:grid-cols-2">
      <Foot pager={pager} title="By a number: the value at each page" order={{ sort: { field: 'duration', dir: 'desc' } }} start={7} />
      <Foot pager={pager} title="By a date: rows in each day" order={{}} start={14} />
      <Foot pager={pager} title="By a category: where each value starts and ends" order={{ sort: { field: 'status', dir: 'asc' } }} start={8} />
      <Foot pager={pager} title="By a number, spaced by its value" order={{ sort: { field: 'duration', dir: 'desc' }, across: 'values' }} start={20} />
    </div>
  ),
};

/** Some servers cannot say how many pages there are, so the pager offers only what is true. In a narrow pane it folds. */
export const PagerCounts: Story = {
  render: ({ pager }) => (
    <div className="flex flex-col gap-8 font-sans text-content-primary">
      <Foot pager={pager} title="Exact" start={14} />
      <Foot pager={pager} title="At least: the server stopped counting" count={{ rowCount: 10000, rowCountIs: 'at-least' }} start={4} />
      <Foot pager={pager} title="About: an estimate" count={{ rowCount: 48000, rowCountIs: 'about' }} start={2} />
      <Foot pager={pager} title="Unknown: a cursor that ends at page 5" count={{}} start={3} last={5} />
      <Foot pager={pager} title="Loading: the old rows stay" busy start={6} />
      <div className="max-w-[24rem]"><Foot pager={pager} title="In a side panel" start={14} /></div>
    </div>
  ),
};
