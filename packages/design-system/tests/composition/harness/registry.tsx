/** Draws each part of the vocabulary with the shipped component, the way a consumer writes it. */

import { Fragment, type ReactNode } from 'react';
import {
  Avatar, Badge, BoxPlot, Button, CalendarGrid, Card, Checkbox, DataTable, DeltaValue, DumbbellChart, EmptyState, FieldAction, Fieldset, FilterBar, FreshnessIndicator,
  FunnelChart, HeatGrid, IdChip, Inline, Input, ItemList, ItemListGroup, ItemListItem, MetadataGrid, NoteBlock, PageState, Pagination, Progress, Radio, RadioGroup, RankChart,
  ResourceState, SankeyChart, SegmentedControl, Select, SettingsIcon, SlopeChart, Sparkline, Spinner, Stack, StatCard, StatusMark, Switch, Tabs, TabsList, TabsTab, Tag,
  TimeRangePicker, TimeRangeProvider, Toolbar, Treemap, WaterfallChart,
} from '../../../src/index';
import type { AccentToken, CompositionGap, ControlSize, InlineAlign, InlineJustify } from '../../../src/index';
import { valueOf, type PartName, type SceneNode, type Words } from '../vocabulary';

const NOW = Date.UTC(2026, 0, 5, 14, 0, 0);
const TOKEN = 'arn:aws:s3:::publishing-statements-eu-west-2';
const nothing = () => {};

const words = (usual: string, short: string, long: string): Record<Words, string> => ({ usual, short, long, token: TOKEN });
const SAY = {
  button: words('Request review', 'Add', 'Request another review from the platform team'),
  label: words('Assignee', 'To', 'Who should review this statement before it is published'),
  tick: words('Notify me when it fails', 'Notify', 'Notify everybody who follows this statement each time that a run of it fails'),
  mark: words('needs review', 'new', 'waiting for a review from the platform team'),
  text: words('Updated by the nightly run', 'Nightly', 'Updated by the nightly run after the statements for the last quarter were corrected and sent again'),
  heading: words('Statement runs', 'Runs', 'Statement runs that need a person to look at them before the end of the quarter'),
  figure: words('Statements sent', 'Sent', 'Statements sent to publishers in the last quarter'),
};

type Props = { get: (prop: string) => string; slot: (name: string) => ReactNode; id: string };
const inherit = <T extends string>(value: string): T | undefined => (value === 'inherit' ? undefined : (value as T));
const said = (kind: keyof typeof SAY, get: Props['get'], prop = 'words') => SAY[kind][get(prop) as Words];

const field = ({ get }: Props) => {
  const label = said('label', get);
  const shown = get('label') !== 'none';
  return {
    ...(shown ? { label, labelPlacement: get('label') as 'above' | 'beside' } : { 'aria-label': label }),
    size: inherit<ControlSize>(get('size')),
    error: get('message') === 'error' ? 'Enter a name that is on the team' : undefined,
  };
};

const COLUMNS: Record<string, string> = {
  2: 'grid grid-cols-2 gap-4',
  3: 'grid grid-cols-3 gap-4',
  'sm:2': 'grid gap-4 sm:grid-cols-2',
  fit: 'grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]',
};

const DRAW: Record<PartName, (props: Props) => ReactNode> = {
  stack: ({ get, slot }) => (
    <Stack gap={inherit<CompositionGap>(get('gap'))} controlSize={inherit<ControlSize>(get('step'))} align={get('align') as 'stretch' | 'start'}>{slot('children')}</Stack>
  ),
  inline: ({ get, slot }) => (
    <Inline gap={inherit<CompositionGap>(get('gap'))} controlSize={inherit<ControlSize>(get('step'))} align={get('align') as InlineAlign}
      justify={get('justify') as InlineJustify} wrap={get('wrap') === 'yes'}>{slot('children')}</Inline>
  ),
  toolbar: ({ get, slot }) => <Toolbar controlSize={inherit<ControlSize>(get('step'))} actions={slot('actions')}>{slot('children')}</Toolbar>,
  card: ({ get, slot }) => (
    <Card variant="panel" weight={get('weight') as 'quiet' | 'strong'} accent={get('accent') === 'none' ? undefined : (get('accent') as AccentToken)}
      title={get('title') === 'none' ? undefined : said('heading', get, 'title')}>{slot('children')}</Card>
  ),
  fieldset: ({ get, slot }) => <Fieldset legend="Delivery" error={get('error') === 'yes' ? 'Choose where to send it' : undefined}>{slot('children')}</Fieldset>,
  cell: ({ get, slot }) => <div className={get('width') === '14rem' ? 'w-56' : 'w-40'}>{slot('children')}</div>,
  'field-action': ({ slot }) => <FieldAction>{slot('children')}</FieldAction>,
  grid: ({ get, slot }) => <div className={COLUMNS[get('columns')]}>{slot('children')}</div>,

  button: ({ get }) => (
    <Button variant={get('variant') as 'quiet' | 'primary' | 'bare'} size={inherit<ControlSize>(get('size'))} pending={get('pending') === 'yes'}>{said('button', get)}</Button>
  ),
  'icon-button': ({ get }) => {
    const size = inherit<'icon-xs' | 'icon' | 'icon-lg'>(get('size'));
    return size ? <Button size={size} aria-label="Settings"><SettingsIcon /></Button> : <Button square aria-label="Settings"><SettingsIcon /></Button>;
  },
  input: (props) => <Input {...field(props)} helperText={props.get('message') === 'helper' ? 'As it is written on the statement' : undefined} />,
  select: (props) => (
    <Select {...field(props)} value={props.get('value')} onValueChange={nothing}
      options={[{ value: 'short', label: 'Anyone' }, { value: 'long', label: 'Rights and royalties operations' }]} />
  ),
  checkbox: ({ get }) => <Checkbox label={said('tick', get)} checked={get('checked') === 'yes'} onCheckedChange={nothing} />,
  switch: ({ get }) => <Switch label={said('tick', get)} checked={get('checked') === 'yes'} onCheckedChange={nothing} />,
  'segmented-control': ({ get }) => (
    <SegmentedControl label="View" hideLabel={get('label') === 'hidden'} value={get('value')} onValueChange={nothing}
      choices={[{ value: 'a', label: 'Table' }, { value: 'b', label: 'Timeline' }]} />
  ),
  'radio-group': ({ get }) => (
    <RadioGroup legend="Send" value={get('value')} onValueChange={nothing}>
      <Radio value="a" label="Straight away" />
      <Radio value="b" label={said('tick', get)} />
    </RadioGroup>
  ),
  'time-range': () => <TimeRangeProvider now={NOW}><TimeRangePicker /></TimeRangeProvider>,
  'filter-bar': ({ get }) => {
    const all = ['service:royalties', 'state:failed', 'region:eu-west-2', 'owner:platform', 'level:error'].map((text) => {
      const [key, value] = text.split(':') as [string, string];
      return { key, value, operator: "=" as const };
    });
    return <FilterBar label="Filter runs" hideLabel filters={all.slice(0, { none: 0, two: 2, many: 5 }[get('filters')])} onFiltersChange={nothing} />;
  },
  pagination: ({ get }) => <Pagination totalPages={12} currentPage={Number(get('page'))} onPageChange={nothing} />,
  tabs: ({ get }) => (
    <Tabs value={get('value')} onValueChange={nothing} variant={get('variant') as 'merged' | 'underline' | 'segmented'}>
      <TabsList label="Runs"><TabsTab value="a">Overview</TabsTab><TabsTab value="b">Failures</TabsTab><TabsTab value="c">Schedule</TabsTab></TabsList>
    </Tabs>
  ),

  badge: ({ get }) => <Badge accent="warning" status>{said('mark', get)}</Badge>,
  tag: ({ get }) => <Tag text={said('mark', get)} />,
  'id-chip': ({ get }) => <IdChip value="4bf92f3577b34da6a3ce929d0e0e4736" label={get('label') === 'shown' ? 'trace' : undefined} />,
  'status-mark': ({ get }) => <StatusMark vocabulary="outcome" status={get('state') as 'pass' | 'fail' | 'warn'} />,
  'delta-value': ({ get }) => <DeltaValue before={1118} after={get('size') === 'small' ? 1131 : 1994} unit="ms" direction="lower-is-better" />,
  freshness: ({ get }) => <FreshnessIndicator now={NOW} updatedAt={NOW - (get('state') === 'fresh' ? 12_000 : 420_000)} />,
  avatar: ({ get }) => <Avatar fallback="RK" size={get('size') as 'sm' | 'md' | 'lg'} />,
  spinner: () => <Spinner still />,
  text: ({ get }) => <span className="type-body text-content-secondary">{said('text', get)}</span>,
  heading: ({ get }) => <h2 className="type-heading-3">{said('heading', get)}</h2>,

  'stat-card': ({ get }) => (
    <StatCard title={said('figure', get)} value={get('value')} change="+12.4%" changeType="positive" subtitle="Since last quarter" appearance={get('appearance') as 'boxed' | 'quiet'} />
  ),
  metadata: ({ get }) => (
    <MetadataGrid items={[{ label: 'Owner', value: 'Platform' }, { label: 'Source', value: said('mark', get) }, { label: 'Last run', value: '5 January' }]} />
  ),
  table: ({ get }) => (
    <DataTable appearance={get('appearance') as 'grid' | 'quiet'} emptyText="No runs yet"
      columns={[{ header: 'Run', accessor: 'run' }, { header: 'State', accessor: 'state' }, { header: 'Rows', accessor: 'rows' }]}
      data={[{ run: said('mark', get), state: 'passed', rows: 1204 }, { run: 'nightly', state: 'failed', rows: 88 }, { run: 'weekly', state: 'passed', rows: 9120 }].slice(0, Number(get('rows')))} />
  ),
  'item-list': ({ get }) => {
    const actions = get('actions') === 'none' ? undefined : <>{get('actions') === 'two' ? <Button>Open output</Button> : null}<Button>Run now</Button></>;
    return (
      <ItemList>
        <ItemListGroup title="Runs" count={2}>
          <ItemListItem name={said('mark', get)} description={said('text', get)} facts={['Daily', '5h ago, took 12.6 s']} actions={actions}
            {...(get('state') === 'danger' ? { intent: 'danger' as const, status: 'Exited with code 1' } : {})} />
          <ItemListItem name="weekly" facts={['Weekly', '2d ago, took 3m 4s']} actions={actions} />
        </ItemListGroup>
      </ItemList>
    );
  },
  note: ({ get }) => <NoteBlock type="warning">{said('text', get)}</NoteBlock>,
  empty: ({ get, slot }) => <EmptyState title={said('heading', get)} description="A run appears here when it starts." action={slot('action')} />,
  progress: ({ get }) => <Progress label="Statements sent" value={Number(get('value'))} />,
  sparkline: () => <Sparkline data={[4, 6, 5, 9, 12, 8, 14, 11, 16]} ariaLabel="Runs a day" />,
  'rank-chart': () => <RankChart label="Teams by runs" moments={['Mon', 'Tue', 'Wed']} rows={[{ name: 'Platform', values: [4, 6, 15] }, { name: 'Web', values: [8, 14, 11] }]} />,
  'dumbbell-chart': () => <DumbbellChart label="Load time by page" fromLabel="Before" toLabel="After" rows={[{ label: 'Search', from: 3.1, to: 1.4 }, { label: 'Home', from: 1.2, to: 1.3 }]} />,
  'waterfall-chart': () => <WaterfallChart label="Monthly revenue" steps={[{ label: 'January', change: 42, total: true }, { label: 'New', change: 6 }, { label: 'Cancelled', change: -4 }]} />,
  'funnel-chart': () => <FunnelChart label="From a visit to a paid plan" steps={[{ label: 'Visited', value: 18400 }, { label: 'Signed up', value: 3120 }, { label: 'Paid', value: 410 }]} />,
  'sankey-chart': () => <SankeyChart label="Where visitors went" flows={[{ from: 'Search', to: 'Docs', value: 420 }, { from: 'Search', to: 'Pricing', value: 180 }, { from: 'Docs', to: 'Pricing', value: 95 }]} />,
  treemap: () => <Treemap label="Cloud bill by service" items={[{ label: 'Postgres', value: 4200, group: 'Data' }, { label: 'Warehouse', value: 2900, group: 'Data' }, { label: 'Web servers', value: 3100, group: 'Compute' }]} />,
  'slope-chart': () => <SlopeChart label="Services by language" fromLabel="2025" toLabel="2026" rows={[{ label: 'TypeScript', from: 48, to: 57 }, { label: 'Python', from: 18, to: 44 }]} />,
  'calendar-grid': () => <CalendarGrid label="Deploys each day" days={[{ date: '2026-05-11', value: 4 }, { date: '2026-05-12', value: 9 }, { date: '2026-05-19', value: 6 }]} />,
  'box-plot': () => <BoxPlot label="Time to review, by team" rows={[{ label: 'Platform', summary: { low: 2, q1: 6, median: 9, q3: 13, high: 20 } }, { label: 'Web', values: [1, 3, 4, 9, 22] }]} />,
  'heat-grid': () => <HeatGrid label="Runs by team and day" columns={['Mon', 'Tue', 'Wed', 'Thu', 'Fri']} rows={[{ name: 'Platform', values: [4, 6, 5, 9, 12] }, { name: 'Web', values: [8, 14, 11, 16, 3] }]} />,
  resource: ({ get }) => {
    const state = get('state');
    const data = state === 'ready' || state === 'stale' ? 'The last run sent 1,204 statements.' : undefined;
    return (
      <ResourceState state={{ data, error: state === 'failed' || state === 'stale' ? 'The service did not answer' : undefined, loading: state === 'loading' }}>
        {(text) => <p className="type-body">{text}</p>}
      </ResourceState>
    );
  },
  'page-state': ({ get }) => (
    <PageState headline={said('heading', get)} intent={get('intent') === 'none' ? undefined : (get('intent') as 'danger' | 'success')}>{said('text', get)}</PageState>
  ),
  prose: ({ get }) => <p className="type-body text-content-secondary">{said('text', get)}</p>,
};

/**
 * One node. The empty `<template>` before it says whose element comes next: it is `display: none`, so
 * it takes no part in a flex or grid layout, and `mark()` copies its id onto the element.
 */
export function Drawn({ node }: { node: SceneNode }): ReactNode {
  const slot = (name: string) => {
    const held = node.slots[name] ?? [];
    return held.length ? held.map((child) => <Drawn key={child.id} node={child} />) : undefined;
  };
  return (
    <Fragment>
      <template data-next={node.id} />
      {DRAW[node.part]({ get: (prop) => valueOf(node, prop), slot, id: node.id })}
    </Fragment>
  );
}

export function mark(root: Element): void {
  for (const at of root.querySelectorAll('template[data-next]')) at.nextElementSibling?.setAttribute('data-node', at.getAttribute('data-next')!);
}
