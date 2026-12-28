import type { CSSProperties } from 'react';
import { Badge, Button, Input } from '../../src';
import { RUNS } from '../data-view/rows';
import { DAYS } from './Explorer';
import { RankedBars } from './RankedBars';
import { ShareBar } from './ShareBar';
import { Strips } from './Strips';
import { PAPERS, toneVars } from './tones';
import type { Paper } from './tones';
import { group, percent, tally } from './measure';

const BY_DAY = group(RUNS, (r) => r.started, DAYS);
const NAMES = tally(RUNS, (r) => r.workflow).slice(0, 4).map((t) => ({ key: t.key, label: t.key, value: t.value }));
const PARTS = tally(RUNS, (r) => r.status).map((t) => ({ key: t.key, label: t.key.replace('-', ' '), value: t.value }));

/** The same things drawn with each set of neutrals, always on sketch. */
export function Papers() {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {(Object.keys(PAPERS) as Paper[]).map((paper) => (
        <section key={paper} data-theme="sketch" aria-label={PAPERS[paper].name} style={toneVars(paper) as CSSProperties} className="flex min-w-0 flex-col gap-6 border border-edge-default bg-surface-base p-5 text-content-primary">
          <div><h3 className="text-lg font-semibold">{PAPERS[paper].name}</h3><p className="mt-1 text-sm text-content-muted lg:min-h-15">{PAPERS[paper].says}</p></div>
          <Strips
            label={`Runs by day, ${PAPERS[paper].name}`} bins={DAYS.bins} ticks={DAYS.ticks}
            strips={[{ key: 'runs', kind: 'bars', tall: true, label: 'Runs', values: BY_DAY.map((d) => d.length), summary: '40 a day' }, { key: 'failed', kind: 'bars', label: 'Failed', values: BY_DAY.map((d) => d.filter((r) => r.status === 'failed').length / d.length), say: percent, summary: '23%' }]}
          />
          <RankedBars label={`Workflows, ${PAPERS[paper].name}`} items={NAMES} selected={new Set(['regression'])} />
          <ShareBar label={`Statuses, ${PAPERS[paper].name}`} size="thin" legend={false} rows={[{ key: 'all', parts: PARTS }]} />
          <div className="flex flex-col gap-3 border border-edge-subtle bg-surface-raised p-4">
            <Input label="Branch" defaultValue="feat/icons" />
            <div className="flex flex-wrap items-center gap-3"><Button size="sm">Save</Button><Badge>draft</Badge><span className="text-sm text-content-muted">Saved 2 minutes ago</span></div>
          </div>
          <p className="bg-surface-sunken px-3 py-2 text-sm text-content-secondary">A note, set into the page.</p>
        </section>
      ))}
    </div>
  );
}
