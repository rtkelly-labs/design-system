import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FIELDS, RUNS, duration } from './dataView/rows';
import { ColumnSummary } from './smallCharts/ColumnSummary';
import { DISTRIBUTION_VIEWS, Distribution } from './smallCharts/Distribution';
import { CHANGES, COLUMNS, DAYS, Explorer } from './smallCharts/Explorer';
import { RankedBars } from './smallCharts/RankedBars';
import { ShareBar } from './smallCharts/ShareBar';
import { Strips } from './smallCharts/Strips';
import type { Stretch, Strip } from './smallCharts/Strips';
import { group, middle, percent, tally } from './smallCharts/measure';
import { DAY } from '../constants/time';

const meta: Meta = {
  title: 'Showcase/SmallCharts',
  tags: ['autodocs', 'experimental'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Prototypes of six small chart parts for tables, cards and reports. Nothing here is exported. `Strips`, `Distribution`, `ShareBar`, `RankedBars` and `ColumnSummary` each answer one question, and `Plot` is the drawing inside them. Two things to settle before they move into `src/components`: `Plot` draws its own geometry, which ADR 0005 gives to a chart library; and `Distribution` and `ColumnSummary` count raw values in the browser, so a large table needs a way to pass counted ones.',
      },
    },
  },
  decorators: [(Story) => <div className="flex flex-col gap-10 font-sans text-content-primary"><Story /></div>],
};

export default meta;

const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="flex min-w-0 flex-col gap-3"><h3 className="font-semibold">{title}</h3>{children}</section>;

const steps = FIELDS.find((f) => f.key === 'duration')!.steps;
const WORKFLOWS = ['smoke', 'regression', 'release', 'evidence', 'docs'];
const BY_DAY = group(RUNS, (r) => r.started, DAYS);
const failed = BY_DAY.map((d) => d.filter((r) => r.status === 'failed').length / d.length);
const NODE_24 = DAYS.place(Date.UTC(2026, 10, 30));
const KINDS: Strip[] = [
  { key: 'bars', kind: 'bars', tall: true, label: 'bars', values: BY_DAY.map((d) => d.length) },
  { key: 'below', kind: 'bars', label: 'bars, below zero', values: failed.map((f) => f - 0.2), say: (v) => `${v < 0 ? '−' : '+'}${percent(Math.abs(v))}` },
  { key: 'line', kind: 'line', label: 'line', values: failed, say: percent },
  { key: 'range', kind: 'range', label: 'range', values: BY_DAY.map((d) => middle(d.map((r) => r.duration))), say: duration },
  { key: 'heat', kind: 'heat', label: 'heat', values: failed, say: percent },
  { key: 'events', kind: 'events', label: 'events', marks: CHANGES.map((c) => ({ x: DAYS.place(c.time), label: c.label, tone: c.tone })) },
  { key: 'spans', kind: 'spans', label: 'spans', spans: [{ x0: 0, x1: NODE_24, label: 'Node 22' }, { x0: NODE_24, x1: 1, label: 'Node 24' }] },
];
const SPLIT = WORKFLOWS.map((w): Strip => ({ key: w, kind: 'bars', label: w, values: BY_DAY.map((d) => d.filter((r) => r.workflow === w).length) }));

/** Every chart is also a filter, and each one counts what the others leave. */
export const Together: StoryObj = { render: () => <Explorer /> };

function StripsModes() {
  const count = DAYS.bins.length;
  const [day, setDay] = useState(12);
  const [stretch, setStretch] = useState<Stretch | null>({ from: 15, to: 19 });
  return (
    <>
      <Part title="Every kind of row, to read"><Strips label="Runs by day" bins={DAYS.bins} ticks={DAYS.ticks} strips={KINDS} /></Part>
      <Part title="One measure, split, on one scale. Drag to mark a stretch"><Strips label="Runs by workflow" bins={DAYS.bins} ticks={DAYS.ticks} strips={SPLIT} scale="shared" stretch={stretch} onStretch={setStretch} /></Part>
      <Part title="Loud. Drag to move a day">
        <Strips
          label="Day" bins={DAYS.bins} ticks={DAYS.ticks} strips={KINDS.slice(0, 3)} weight="strong"
          mover={{ value: day, max: count, onMove: setDay, valueAt: (x) => Math.floor(x * count) + 1, extent: (d) => [(d - 1) / count, d / count], fills: true, text: (d) => DAYS.bins[d - 1]!.name }}
        />
      </Part>
    </>
  );
}

/** Several measures on one axis, so you read down to see what goes together. */
export const StripRows: StoryObj = { render: () => <StripsModes /> };

const TIMES = RUNS.map((r) => r.duration);
const timesOf = (keep: boolean) => RUNS.filter((r) => (r.workflow === 'regression') === keep).map((r) => r.duration);
const spread = { noun: 'runs', format: duration, steps };

function DistributionModes() {
  const [kept, setKept] = useState<[number, number] | null>([240, 1200]);
  return (
    <>
      {DISTRIBUTION_VIEWS.map((view) => <Part key={view} title={view}><Distribution {...spread} label={`Duration, ${view}`} values={TIMES} view={view} marks={view === 'bars' ? [{ value: 1800, label: '30m limit' }] : []} /></Part>)}
      <Part title="On a log scale"><Distribution {...spread} label="Duration, log" values={TIMES} scale="log" /></Part>
      <Part title="Against another set"><Distribution {...spread} label="Regression" values={timesOf(true)} against={{ label: 'Other runs', values: timesOf(false) }} /></Part>
      <Part title="As a range filter"><Distribution {...spread} label="Duration to keep" values={TIMES} selection={kept} onSelectionChange={setKept} /></Part>
    </>
  );
}

/** How the values of one number or date are spread. */
export const Distributions: StoryObj = { render: () => <DistributionModes /> };

const statusParts = (rows: typeof RUNS) => FIELDS[0]!.choices!.map(({ value, label = value }) => ({ key: value, label, value: rows.filter((r) => r.status === value).length }));
const byWorkflow = WORKFLOWS.map((w) => ({ key: w, label: w, parts: statusParts(RUNS.filter((r) => r.workflow === w)) }));
const SCALE = ['Strongly agree', 'Agree', 'Neither', 'Disagree', 'Strongly disagree'];
const answers = Object.entries({ 'Reviews are quick': [22, 38, 14, 18, 8], 'Tests can be trusted': [9, 27, 21, 29, 14], 'Releases are calm': [31, 41, 16, 9, 3] })
  .map(([label, votes]) => ({ key: label, label, parts: votes.map((value, i) => ({ key: SCALE[i]!, label: SCALE[i]!, value })) }));

/** Parts of a whole, told apart by name and place, with a shade to help. */
export const ShareBars: StoryObj = {
  render: () => (
    <>
      <Part title="One whole"><ShareBar label="Runs by status" rows={[{ key: 'all', parts: statusParts(RUNS) }]} /></Part>
      <Part title="Thin, with one part stressed"><ShareBar label="Failed runs" size="thin" rows={[{ key: 'all', parts: statusParts(RUNS).map((p) => ({ ...p, tone: p.key === 'failed' ? 'danger' : 'neutral' })) }]} /></Part>
      <Part title="Several, each as long as its total"><ShareBar label="Status by workflow" width="amount" rows={byWorkflow} /></Part>
      <Part title="Lined up on a middle part"><ShareBar label="Survey answers" centre="Neither" rows={answers} /></Part>
    </>
  ),
};

const newest = RUNS[0]!.started;
const fortnight = (ago: number) => RUNS.filter((r) => r.started <= newest - ago * 14 * DAY && r.started > newest - (ago + 1) * 14 * DAY);
const topic = (r: (typeof RUNS)[number]) => r.branch.split('/').at(-1)!;
const TOPICS = tally(RUNS, topic).filter(({ key }) => key !== 'main').map(({ key }) => {
  const [value, against] = [0, 1].map((ago) => fortnight(ago).filter((r) => topic(r) === key).length) as [number, number];
  return { key, label: key, value, against };
});

function RankedModes() {
  const [on, setOn] = useState<ReadonlySet<string>>(new Set(['pager']));
  return (
    <>
      <Part title="Amounts, against the two weeks before"><RankedBars label="Runs by topic" items={TOPICS} againstLabel="The two weeks before" /></Part>
      <Part title="Change"><RankedBars label="Change by topic" items={TOPICS} show="change" againstLabel="The two weeks before" /></Part>
      <Part title="As a filter, in a narrow pane">
        <div className="max-w-56"><RankedBars label="Topics to keep" items={TOPICS} selected={on} onSelect={(key) => { const next = new Set(on); if (!next.delete(key)) next.add(key); setOn(next); }} /></div>
      </Part>
    </>
  );
}

/** Names in order, from one baseline. */
export const Ranked: StoryObj = { render: () => <RankedModes /> };

/** Give it a column and it picks the drawing. The small size is over the table in `Together`. */
export const ColumnSummaries: StoryObj = {
  render: () => (
    <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
      {COLUMNS.filter((c) => ['duration', 'started', 'workflow', 'branch'].includes(c.key)).map((c) => <ColumnSummary key={c.key} column={c} size="card" noun="runs" values={RUNS.map((r) => r[c.key])} />)}
    </div>
  ),
};
