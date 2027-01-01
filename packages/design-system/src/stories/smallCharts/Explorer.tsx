import { useMemo, useState } from 'react';
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../..';
import { FIELDS, RUNS, duration, money } from '../dataView/rows';
import type { Run } from '../dataView/rows';
import { ColumnSummary } from './ColumnSummary';
import type { Column } from './ColumnSummary';
import { RankedBars } from './RankedBars';
import { Strips } from './Strips';
import { axisOf, group, median, middle, percent, plain, sayTime, tally } from './measure';

const steps = FIELDS.find((f) => f.key === 'duration')!.steps;
export const COLUMNS: ReadonlyArray<Column & { key: keyof Run & string; say?: (run: Run) => string }> = [
  { key: 'status', label: 'Status', type: 'choice' }, { key: 'workflow', label: 'Workflow', type: 'choice' }, { key: 'repo', label: 'Repo', type: 'choice' },
  { key: 'branch', label: 'Branch', type: 'text' }, { key: 'duration', label: 'Duration', type: 'number', format: duration, steps },
  { key: 'cost', label: 'Cost', type: 'number', format: money }, { key: 'started', label: 'Started', type: 'date', say: (r) => sayTime(r.started) },
];
const FACETS = [{ key: 'status', label: 'Status' }, { key: 'workflow', label: 'Workflow' }, { key: 'repo', label: 'Repo' }] as const;
type Facet = (typeof FACETS)[number]['key'];
export const CHANGES = [
  { time: Date.UTC(2026, 10, 30, 10), label: 'Node 24', tone: undefined }, { time: Date.UTC(2026, 11, 8, 0), label: 'New runner image', tone: 'warning' }, { time: Date.UTC(2026, 11, 13, 0), label: 'Image rolled back', tone: undefined },
] as const;
export const DAYS = axisOf(RUNS.map((r) => r.started), { type: 'date' });

/** Every part is a filter, and each one counts what the others leave. */
export function Explorer() {
  const [picked, setPicked] = useState<Record<Facet, ReadonlySet<string>>>({ status: new Set(), workflow: new Set(), repo: new Set() });
  const [days, setDays] = useState<{ from: number; to: number } | null>(null);
  const kept = useMemo(() => {
    const passes = (r: Run, ...but: ReadonlyArray<Facet | 'days'>) => FACETS.every(({ key }) => but.includes(key) || picked[key].size === 0 || picked[key].has(r[key]))
      && (but.includes('days') || !days || (r.started >= DAYS.bins[days.from]!.low && r.started < DAYS.bins[days.to]!.high));
    return { all: RUNS.filter((r) => passes(r)), without: (...but: ReadonlyArray<Facet | 'days'>) => RUNS.filter((r) => passes(r, ...but)) };
  }, [picked, days]);
  const byDay = group(kept.without('days'), (r) => r.started, DAYS);
  // A share of failures means nothing once only failures are kept, so this row looks past the status filter.
  const anyStatus = group(kept.without('days', 'status'), (r) => r.started, DAYS);
  const some = days !== null || FACETS.some(({ key }) => picked[key].size > 0);
  const toggle = (facet: Facet) => (key: string) => { const next = new Set(picked[facet]); if (!next.delete(key)) next.add(key); setPicked({ ...picked, [facet]: next }); };
  const share = (part: readonly Run[]) => (part.length ? part.filter((r) => r.status === 'failed').length / part.length : undefined);
  return (
    <div dir="ltr" className="grid gap-x-10 gap-y-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="order-last grid content-start gap-6 sm:grid-cols-3 lg:order-none lg:grid-cols-1">
        {FACETS.map((f) => {
          const now = new Map(tally(kept.without(f.key), (r) => r[f.key]).map((t) => [t.key, t.value]));
          return (
            <div key={f.key}>
              <h3 className="mb-1 font-semibold">{f.label}</h3>
              <RankedBars label={f.label} legend={false} againstLabel="of all runs" order="given" selected={picked[f.key]} onSelect={toggle(f.key)} items={tally(RUNS, (r) => r[f.key]).map((t) => ({ key: t.key, label: f.key === 'status' ? t.key.replace('-', ' ') : t.key, value: now.get(t.key) ?? 0, against: t.value }))} />
            </div>
          );
        })}
        <p className="text-sm text-content-secondary sm:col-span-3 lg:col-span-1">The mark on each bar is its count before any filter.</p>
      </div>
      <div className="flex min-w-0 flex-col gap-7">
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-4">
          <p role="status"><b className="text-3xl font-bold tabular-nums">{plain(kept.all.length)}</b> <span className="text-content-secondary">of {plain(RUNS.length)} runs{days && `, ${DAYS.bins[days.from]!.name}${days.to > days.from ? ` to ${DAYS.bins[days.to]!.name}` : ''}`}</span></p>
          {some && <Button size="sm" variant="bare" onClick={() => { setPicked({ status: new Set(), workflow: new Set(), repo: new Set() }); setDays(null); }}>Clear filters</Button>}
        </div>
        <Strips
          label="Runs by day" bins={DAYS.bins} ticks={DAYS.ticks} stretch={days} onStretch={setDays}
          strips={[
            { key: 'runs', kind: 'bars', tall: true, label: 'Runs', values: byDay.map((d) => d.length), summary: `${plain(Math.round(median(byDay.map((d) => d.length))))} a day` },
            { key: 'failed', kind: 'bars', label: 'Failed', values: anyStatus.map(share), say: percent, summary: percent(share(anyStatus.flat()) ?? 0) },
            { key: 'duration', kind: 'range', label: 'Duration', values: byDay.map((d) => middle(d.map((r) => r.duration))), say: (v) => duration(v), summary: byDay.flat().length ? duration(median(byDay.flat().map((r) => r.duration))) : '–' },
            { key: 'changes', kind: 'events', label: 'Changes', marks: CHANGES.map((c) => ({ x: DAYS.place(c.time), label: c.label, tone: c.tone })), summary: `${CHANGES.length} changes` },
          ]}
        />
        <Table label="Newest runs that match" appearance="quiet" density="compact" className="min-w-[46rem]">
          <TableHeader>
            <TableRow>{COLUMNS.map((c) => <TableHead key={c.key} className="px-2 pb-2 align-bottom first:pl-0"><span className="mb-1 block">{c.label}</span><ColumnSummary column={c} values={kept.all.map((r) => r[c.key])} noun="runs" /></TableHead>)}</TableRow>
          </TableHeader>
          <TableBody>
            {kept.all.slice(0, 12).map((r) => <TableRow key={r.id}>{COLUMNS.map((c) => <TableCell key={c.key} className="px-2 whitespace-nowrap tabular-nums first:pl-0">{c.say?.(r) ?? c.format?.(Number(r[c.key])) ?? (c.key === 'status' ? r.status.replace('-', ' ') : String(r[c.key]))}</TableCell>)}</TableRow>)}
            {kept.all.length === 0 && <TableRow><TableCell colSpan={COLUMNS.length} className="py-6 pl-0">No runs match. Take one of the filters off.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
