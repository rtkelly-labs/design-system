import {
  createSortedRowModel,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type SortingState,
} from '@tanstack/react-table';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { A11yProvider } from '../components/A11yProvider';
import { Badge } from '../components/Badge';
import { DataTable, type Column } from '../components/DataTable';
import { ThemeProvider } from '../components/ThemeProvider';
import { LEVELS, THEME_LEVELS } from '../theme/levels';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/Table';

// Outside the component: TanStack needs the same object on every render.
const SORTING = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns });

interface Deployment {
  id: string;
  branch: string;
  state: 'ready' | 'building' | 'error';
  duration: string;
  commits: number;
}

const rows: Deployment[] = [
  { id: 'dpl_1', branch: 'main', state: 'ready', duration: '1m 12s', commits: 42 },
  { id: 'dpl_2', branch: 'preview', state: 'building', duration: '—', commits: 18 },
  { id: 'dpl_3', branch: 'fix/theme', state: 'error', duration: '0m 41s', commits: 5 },
  { id: 'dpl_4', branch: 'feat/headless-primitives', state: 'ready', duration: '2m 04s', commits: 99 },
];

const appearanceColumns: Column<Deployment>[] = [
  { header: 'Branch', accessor: 'branch', rowHeader: true },
  { header: 'State', accessor: 'state' },
  { header: 'Duration', accessor: 'duration' },
  { header: 'Commits', accessor: 'commits' },
];

const STATE_ACCENT = { ready: 'success', building: 'info', error: 'danger' } as const;

const meta: Meta<typeof DataTable<Deployment>> = {
  title: 'Components/Data/DataTable',
  component: DataTable,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof DataTable<Deployment>>;

/** Rows and three plain columns. Each header sorts. */
export const Default: Story = {
  args: {
    data: rows,
    keyExtractor: (row) => row.id,
    columns: [
      { header: 'Branch', accessor: 'branch' },
      { header: 'State', accessor: 'state' },
      { header: 'Duration', accessor: 'duration' },
    ],
  },
};

/** An `accessor` function renders arbitrary nodes, not just field values. */
export const WithRenderedCells: Story = {
  args: {
    data: rows,
    keyExtractor: (row) => row.id,
    columns: [
      { header: 'Branch', accessor: 'branch' },
      {
        header: 'State',
        accessor: (row) => <Badge status accent={STATE_ACCENT[row.state]}>{row.state}</Badge>,
      },
      { header: 'Commits', accessor: 'commits' },
      { header: 'Duration', accessor: 'duration' },
    ],
  },
};

/** No rows: the headers stay, and `emptyText` takes the place of the body. */
export const Empty: Story = {
  args: {
    data: [],
    keyExtractor: (row) => row.id,
    emptyText: 'NO DEPLOYMENTS YET',
    columns: [
      { header: 'Branch', accessor: 'branch' },
      { header: 'State', accessor: 'state' },
    ],
  },
};

/**
 * Ten thousand deployments — the dataset size where the issue #204 said
 * pagination stops being an answer. The data is generated deterministically
 * (no `Math.random`, no clock) per docs/testing.md, because
 * this story carries a snapshot.
 */
const bigRows: Deployment[] = Array.from({ length: 10_000 }, (_, i) => ({
  id: `dpl_${i}`,
  branch: `deploy/batch-${Math.floor(i / 500)}-${i}`,
  state: i % 17 === 0 ? 'error' : i % 5 === 0 ? 'building' : 'ready',
  duration: `${Math.floor(i / 60) % 10}m ${String(i % 60).padStart(2, '0')}s`,
  commits: i,
}));

/** Rows are windowed: the DOM holds the viewport, not the dataset. */
export const Virtualized: Story = {
  args: {
    data: bigRows,
    keyExtractor: (row) => row.id,
    columns: [
      { header: 'Branch', accessor: 'branch' },
      { header: 'State', accessor: 'state' },
      { header: 'Duration', accessor: 'duration' },
      { header: 'Commits', accessor: 'commits' },
    ],
    virtualize: { height: 480 },
  },
};

/** Large targets makes every row 44px, compact ones too, and the window is planned at that height. */
export const VirtualizedLargeTargets: Story = {
  args: { ...Virtualized.args, density: 'compact' },
  render: (args) => (
    <A11yProvider storage={{ read: () => ({ targets: 'large' }), write: () => {} }}>
      <DataTable {...args} />
    </A11yProvider>
  ),
};

/**
 * `pageSize` shows that many rows and puts the system's `Pagination` under the
 * table, so every page is reachable. The table still states the full row count
 * and each row's real position to assistive tech.
 */
export const Paginated: Story = {
  args: {
    data: bigRows.slice(0, 60),
    keyExtractor: (row) => row.id,
    columns: [
      { header: 'Branch', accessor: 'branch' },
      { header: 'State', accessor: 'state' },
      { header: 'Duration', accessor: 'duration' },
      { header: 'Commits', accessor: 'commits' },
    ],
    pageSize: 8,
  },
};

/**
 * Rows a reader can pick for a bulk action. `onSelectionChange` turns the
 * leading checkbox column on; the selection is controlled and keyed by
 * `keyExtractor`, so it follows its rows through a sort or a page change. A
 * row `isRowSelectable` refuses is disabled, and a string refusal is the
 * checkbox's description and its tooltip: here, a deployment still building
 * cannot be selected. The header box is mixed while some rows are picked, and
 * acts on the page the body shows, never on rows the reader cannot see.
 */
export const Selectable: Story = {
  render: () => {
    function SelectableExample() {
      const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(['dpl_1']));
      return (
        <DataTable
          columns={appearanceColumns}
          data={rows}
          keyExtractor={(row) => row.id}
          caption={`Deployments, ${selected.size} selected`}
          selectedKeys={selected}
          onSelectionChange={setSelected}
          isRowSelectable={(row) => (row.state === 'building' ? 'Still building' : true)}
        />
      );
    }

    return <SelectableExample />;
  },
};

/** Controlled TanStack Table with multi-column sorting. */
export const HeadlessTanStackTable: Story = {
  render: () => {
    function ControlledExample() {
      const [sorting, setSorting] = useState<SortingState>([]);
      const table = useTable({
        features: SORTING,
        data: rows,
        columns: [
          {
            accessorKey: 'branch',
            header: 'Branch',
          },
          {
            accessorKey: 'state',
            header: 'Status',
            cell: (info) => {
              const state = info.getValue() as Deployment['state'];
              return <Badge status accent={STATE_ACCENT[state]}>{state}</Badge>;
            },
          },
          {
            accessorKey: 'commits',
            header: 'Commits',
          },
          {
            accessorKey: 'duration',
            header: 'Duration',
          },
        ],
        state: {
          sorting,
        },
        onSortingChange: setSorting,
      });

      return <DataTable table={table} />;
    }

    return <ControlledExample />;
  },
};

/**
 * The semantics at rest, sorted. A `caption` states what the table is of and
 * names it; the branch column is a row header (`meta.rowHeader`), so moving
 * across a row announces whose row it is; and the commits column is sorted, so
 * its header carries `aria-sort="descending"` — the only header that does.
 * Every sortable header is a real button: Tab to it, Enter or Space to sort.
 */
export const SortedWithCaption: Story = {
  render: () => {
    function SortedExample() {
      const table = useTable({
        features: SORTING,
        data: rows,
        columns: [
          { accessorKey: 'branch', header: 'Branch', meta: { rowHeader: true } },
          { accessorKey: 'state', header: 'State' },
          { accessorKey: 'commits', header: 'Commits' },
          { accessorKey: 'duration', header: 'Duration', enableSorting: false },
        ],
        initialState: { sorting: [{ id: 'commits', desc: true }] },
      });

      return <DataTable table={table} caption="Deployments by commit count" />;
    }

    return <SortedExample />;
  },
};

/** Direct use of compound <Table> primitives. */
export const CompoundTable: Story = {
  render: () => (
    <Table label="Clusters">
      <TableHeader>
        <TableRow>
          <TableHead>Cluster</TableHead>
          <TableHead>Health</TableHead>
          <TableHead>Latency</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>us-east-edge-1</TableCell>
          <TableCell><Badge accent="success">Healthy</Badge></TableCell>
          <TableCell>12ms</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>eu-west-edge-2</TableCell>
          <TableCell><Badge accent="warning">Degraded</Badge></TableCell>
          <TableCell>145ms</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

/**
 * Compares the quiet ruled and keyline index appearances at compact density.
 * Each panel scopes the same two tables to one theme level, so their contrast
 * and hierarchy can be reviewed together without changing the Storybook toolbar.
 */
export const AppearanceMatrix: Story = {
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story:
          'Use Quiet ruled when the data should carry the hierarchy. Use Keyline index when readers need a stronger row-name anchor. Both appearances keep the same table semantics and sort controls.',
      },
    },
  },
  render: () => (
    <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-2">
      {THEME_LEVELS.map((level) => (
        <ThemeProvider
          key={level}
          scoped
          defaultLevel={level}
          persist={false}
          followSystem={false}
          className="flex min-w-0 flex-col gap-4 border-2 border-edge-strong bg-surface-base p-4 text-content-primary"
        >
          <div className="flex items-baseline justify-between gap-4 border-b border-edge-subtle pb-2">
            <h2 className="font-display text-xl font-bold">{LEVELS[level].label}</h2>
            <span className="text-xs text-content-muted">
              {LEVELS[level].polarity} level
            </span>
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-bold text-content-secondary">
              Quiet ruled
            </h3>
            <DataTable
              appearance="quiet"
              density="compact"
              columns={appearanceColumns}
              data={rows}
              keyExtractor={(row) => row.id}
              caption="Deployments with horizontal rules only"
            />
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-bold text-content-secondary">
              Keyline index
            </h3>
            <DataTable
              appearance="index"
              density="compact"
              columns={appearanceColumns}
              data={rows}
              keyExtractor={(row) => row.id}
              caption="Deployments anchored by row headers"
            />
          </section>
        </ThemeProvider>
      ))}
    </div>
  ),
};
