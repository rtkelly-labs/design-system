import { StrictMode, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Checkbox, SegmentedControl, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../src';
import type { Weight } from '../../src/lib/theme';
import { FIELDS, RUNS, duration, money } from '../data-view/rows';
import { ColumnSummary } from './ColumnSummary';
import { DISTRIBUTION_VIEWS, Distribution } from './Distribution';
import type { DistributionView } from './Distribution';
import { CHANGES, COLUMNS, DAYS, Explorer } from './Explorer';
import { Plot } from './Plot';
import { RankedBars } from './RankedBars';
import { ShareBar } from './ShareBar';
import type { Part } from './ShareBar';
import { Strips } from './Strips';
import type { Stretch, Strip } from './Strips';
import { DAY, group, middle, percent, plain, tally } from './measure';
import { Papers } from './Papers';
import { A, Grid, Section, ThemeSwitch } from './page';
import '../../src/styles.css';

const steps = FIELDS.find((f) => f.key === 'duration')!.steps;
const code = (text: string) => <code className="font-mono text-sm">{text}</code>;

/* --------------------------------------------------------------- sections */

function Pick<T extends string>({ label, value, onChange, of }: { label: string; value: T; onChange: (value: T) => void; of: ReadonlyArray<readonly [T, string]> }) {
  return <SegmentedControl label={label} value={value} onValueChange={(v) => onChange(v as T)} choices={of.map(([v, l]) => ({ value: v, label: l }))} />;
}
/** The switches, the component, and the same thing written down. */
function Bench({ switches, children, written }: { switches: ReactNode; children: ReactNode; written: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-edge-subtle pb-4 *:w-auto" data-control-size="sm">{switches}</div>
      <div className="min-w-0">{children}</div>
      <pre tabIndex={0} role="region" aria-label="As code" className="overflow-x-auto border border-edge-default bg-code-ground px-4 py-3 font-mono text-sm"><code>{written}</code></pre>
    </div>
  );
}

const BY_DAY = group(RUNS, (r) => r.started, DAYS);
const failed = BY_DAY.map((d) => d.filter((r) => r.status === 'failed').length / d.length);
const usual = [...failed].sort((a, b) => a - b)[Math.floor(failed.length / 2)]!;
const KINDS: Strip[] = [
  { key: 'bars', kind: 'bars', tall: true, label: 'bars', values: BY_DAY.map((d) => d.length) },
  { key: 'below', kind: 'bars', label: 'bars, below zero', values: failed.map((f) => f - usual), say: (v) => `${v < 0 ? '−' : '+'}${percent(Math.abs(v))}` },
  { key: 'line', kind: 'line', label: 'line', values: failed, say: percent },
  { key: 'range', kind: 'range', label: 'range', values: BY_DAY.map((d) => middle(d.map((r) => r.duration))), say: duration },
  { key: 'heat', kind: 'heat', label: 'heat', values: failed, say: percent },
  { key: 'events', kind: 'events', label: 'events', marks: CHANGES.map((c) => ({ x: DAYS.place(c.time), label: c.label, tone: c.tone })) },
  { key: 'spans', kind: 'spans', label: 'spans', spans: [{ x0: 0, x1: DAYS.place(Date.UTC(2026, 10, 30)), label: 'Node 22' }, { x0: DAYS.place(Date.UTC(2026, 10, 30)), x1: 1, label: 'Node 24' }] },
];
const WORKFLOWS = ['smoke', 'regression', 'release', 'evidence', 'docs'];

function StripsBench() {
  const [what, setWhat] = useState<'read' | 'move' | 'mark'>('read');
  const [rows, setRows] = useState<'kinds' | 'split'>('kinds');
  const [scale, setScale] = useState<'own' | 'shared'>('own');
  const [weight, setWeight] = useState<Weight>('quiet');
  const [day, setDay] = useState(12);
  const [stretch, setStretch] = useState<Stretch | null>({ from: 15, to: 19 });
  const count = DAYS.bins.length;
  const split = WORKFLOWS.map((w): Strip => ({ key: w, kind: 'bars', label: w, values: BY_DAY.map((d) => d.filter((r) => r.workflow === w).length) }));
  const strips = rows === 'kinds' ? KINDS : split;
  return (
    <Bench
      switches={<>
        <Pick label="Rows" value={rows} onChange={(r) => { setRows(r); setScale(r === 'split' ? 'shared' : 'own'); }} of={[['kinds', 'Every kind'], ['split', 'One measure, split']]} />
        <Pick label="Dragging" value={what} onChange={setWhat} of={[['read', 'Nothing'], ['move', 'Moves a day'], ['mark', 'Marks a stretch']]} />
        {rows === 'split' && <Pick label="Scale" value={scale} onChange={setScale} of={[['own', 'Each its own'], ['shared', 'Shared']]} />}
        <Pick label="Weight" value={weight} onChange={setWeight} of={[['quiet', 'Quiet'], ['strong', 'Loud']]} />
      </>}
      written={`<Strips label="Runs by day" bins={days}${scale === 'shared' ? ' scale="shared"' : ''}${weight === 'strong' ? ' weight="strong"' : ''}${what === 'move' ? ' mover={day}' : what === 'mark' ? ' stretch={stretch} onStretch={setStretch}' : ''} strips={${rows === 'kinds' ? 'measures' : 'workflows'}} />`}
    >
      <Strips
        label="Runs by day, example" bins={DAYS.bins} ticks={DAYS.ticks} strips={strips} scale={scale} weight={weight}
        mover={what === 'move' ? { value: day, max: count, onMove: setDay, valueAt: (x) => Math.floor(x * count) + 1, extent: (d) => [(d - 1) / count, d / count], fills: true, text: (d) => DAYS.bins[d - 1]!.name } : undefined}
        stretch={what === 'mark' ? stretch : null} onStretch={what === 'mark' ? setStretch : undefined}
      />
    </Bench>
  );
}

const TIMES = RUNS.map((r) => r.duration);
const REGRESSION = RUNS.filter((r) => r.workflow === 'regression').map((r) => r.duration);
const OTHERS = RUNS.filter((r) => r.workflow !== 'regression').map((r) => r.duration);
const VIEW = { bars: 'Bars', cumulative: 'Running share', rank: 'Rank', box: 'Five numbers' } as const;

function DistributionBench() {
  const [view, setView] = useState<DistributionView>('bars');
  const [scale, setScale] = useState<'linear' | 'log'>('linear');
  const [against, setAgainst] = useState(false);
  const [filter, setFilter] = useState(false);
  const [kept, setKept] = useState<[number, number] | null>([300, 1200]);
  const inside = kept ? TIMES.filter((t) => t >= kept[0] && t < kept[1]).length : TIMES.length;
  const axis = view === 'bars' || view === 'cumulative';
  const filters = filter && axis && !against;
  return (
    <Bench
      switches={<>
        <Pick label="View" value={view} onChange={setView} of={DISTRIBUTION_VIEWS.map((v) => [v, VIEW[v]] as const)} />
        {axis && <Pick label="Scale" value={scale} onChange={(s) => { setScale(s); setKept(null); }} of={[['linear', 'Even steps'], ['log', 'Log']]} />}
        {axis && <Checkbox label="Against another set" checked={against} onCheckedChange={setAgainst} />}
        {axis && !against && <Checkbox label="As a range filter" checked={filter} onCheckedChange={setFilter} />}
      </>}
      written={`<Distribution label="Duration" noun="runs" values={durations} format={duration}${view === 'bars' ? '' : ` view="${view}"`}${axis && scale === 'log' ? ' scale="log"' : ''}${axis && against ? ' against={{ label: \'Other runs\', values: others }}' : ''}${filters ? ' selection={kept} onSelectionChange={setKept}' : ''} />`}
    >
      <Distribution
        label={against && axis ? 'Regression' : 'Duration'} noun="runs" values={against && axis ? REGRESSION : TIMES} format={duration} steps={steps} view={view} scale={scale}
        against={against && axis ? { label: 'Other runs', values: OTHERS } : undefined} marks={view === 'bars' && !against ? [{ value: 1800, label: '30m limit' }] : []}
        selection={filters ? kept : null} onSelectionChange={filters ? setKept : undefined}
      />
      {filters && <p role="status" className="mt-3 text-sm text-content-secondary">{kept ? <><b className="font-semibold text-content-primary">{plain(inside)} runs</b> from {duration(Math.round(kept[0]))} to {duration(Math.round(kept[1]))}. Drag to change it.</> : 'Drag across the bars to keep a range.'}</p>}
    </Bench>
  );
}

const STATUSES = ['passed', 'failed', 'cancelled', 'needs-you', 'running'];
const statusParts = (rows: readonly (typeof RUNS)[number][]): Part[] => STATUSES.map((s) => ({ key: s, label: s.replace('-', ' '), value: rows.filter((r) => r.status === s).length }));
const ANSWERS = [
  ['Reviews are quick', [22, 38, 14, 18, 8]], ['Tests can be trusted', [9, 27, 21, 29, 14]], ['Releases are calm', [31, 41, 16, 9, 3]],
] as const;
const SCALE = ['Strongly agree', 'Agree', 'Neither', 'Disagree', 'Strongly disagree'];
const answers = ANSWERS.map(([label, votes]) => ({ key: label, label, parts: votes.map((value, i) => ({ key: SCALE[i]!, label: SCALE[i]!, value })) }));

function ShareBench() {
  const [data, setData] = useState<'one' | 'many' | 'answers'>('one');
  const [size, setSize] = useState<'tall' | 'thin'>('tall');
  const [width, setWidth] = useState<'share' | 'amount'>('share');
  const [stress, setStress] = useState(false);
  const tone = (parts: Part[]) => (stress ? parts.map((p) => ({ ...p, tone: p.key === 'failed' ? 'danger' as const : 'neutral' as const })) : parts);
  const rows = data === 'one' ? [{ key: 'all', parts: tone(statusParts(RUNS)) }] : data === 'many' ? WORKFLOWS.map((w) => ({ key: w, label: w, parts: tone(statusParts(RUNS.filter((r) => r.workflow === w))) })) : answers;
  return (
    <Bench
      switches={<>
        <Pick label="Data" value={data} onChange={setData} of={[['one', 'One whole'], ['many', 'Several'], ['answers', 'Agree to disagree']]} />
        <Pick label="Size" value={size} onChange={setSize} of={[['tall', 'Tall'], ['thin', 'Thin']]} />
        {data === 'many' && <Pick label="Row length" value={width} onChange={setWidth} of={[['share', 'Full'], ['amount', 'Its total']]} />}
        {data !== 'answers' && <Checkbox label="Stress one part" checked={stress} onCheckedChange={setStress} />}
      </>}
      written={`<ShareBar label="${data === 'answers' ? 'Survey' : 'Status'}"${size === 'thin' ? ' size="thin"' : ''}${data === 'many' && width === 'amount' ? ' width="amount"' : ''}${data === 'answers' ? ' centre="Neither"' : ''} rows={${data === 'one' ? '[runs]' : data === 'many' ? 'byWorkflow' : 'answers'}} />`}
    >
      <ShareBar label={data === 'answers' ? 'Survey answers' : 'Runs by status'} rows={rows} size={size} width={data === 'many' ? width : 'share'} centre={data === 'answers' ? 'Neither' : undefined} format={data === 'one' ? (v) => `${plain(v)}` : undefined} />
    </Bench>
  );
}

const newest = RUNS[0]!.started;
const [week, before] = [RUNS.filter((r) => r.started > newest - 14 * DAY), RUNS.filter((r) => r.started <= newest - 14 * DAY && r.started > newest - 28 * DAY)];
const AREAS = tally(RUNS, (r) => r.branch.split('/').at(-1)!).map(({ key }) => ({ key, label: key, value: week.filter((r) => r.branch.endsWith(key)).length, against: before.filter((r) => r.branch.endsWith(key)).length })).filter((a) => a.key !== 'main');

function RankedBench() {
  const [show, setShow] = useState<'value' | 'change'>('value');
  const [against, setAgainst] = useState(true);
  const [switches, setSwitches] = useState(false);
  const [on, setOn] = useState<ReadonlySet<string>>(new Set());
  const items = against || show === 'change' ? AREAS : AREAS.map(({ against: _, ...a }) => a);
  return (
    <Bench
      switches={<>
        <Pick label="Show" value={show} onChange={setShow} of={[['value', 'Amounts'], ['change', 'Change']]} />
        {show === 'value' && <Checkbox label="Mark the two weeks before" checked={against} onCheckedChange={setAgainst} />}
        <Checkbox label="As a filter" checked={switches} onCheckedChange={setSwitches} />
      </>}
      written={`<RankedBars label="Runs by topic" items={topics}${show === 'change' ? ' show="change"' : ''}${against || show === 'change' ? ' againstLabel="The two weeks before"' : ''}${switches ? ' selected={topics} onSelect={toggle}' : ''} />`}
    >
      <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_14rem]">
        {['wide', 'narrow'].map((w) => (
          <RankedBars
            key={w} label={`Runs by topic, ${w}`} items={items} show={show} againstLabel={against || show === 'change' ? 'The two weeks before' : undefined} selected={switches ? on : undefined}
            onSelect={switches ? (key) => { const next = new Set(on); if (!next.delete(key)) next.add(key); setOn(next); } : undefined}
          />
        ))}
      </div>
    </Bench>
  );
}

function CellPlots() {
  const [kind, setKind] = useState<'bars' | 'line' | 'heat' | 'range'>('bars');
  return (
    <Bench
      switches={<Pick label="Kind" value={kind} onChange={setKind} of={[['bars', 'Bars'], ['line', 'Line'], ['heat', 'Heat'], ['range', 'Range']]} />}
      written={`<Plot kind="${kind}" bins={days} values={${kind === 'range' ? 'durations' : 'runs'}} className="h-6" />`}
    >
      <Table label="Workflows" appearance="quiet" className="min-w-[34rem]">
        <TableHeader><TableRow><TableHead className="pl-0">Workflow</TableHead><TableHead>{kind === 'range' ? 'Duration by day' : 'Runs by day'}</TableHead><TableHead className="text-right">Runs</TableHead><TableHead className="text-right">Typical</TableHead><TableHead className="pr-0 text-right">Cost</TableHead></TableRow></TableHeader>
        <TableBody>
          {WORKFLOWS.map((w) => {
            const mine = BY_DAY.map((d) => d.filter((r) => r.workflow === w));
            const all = mine.flat();
            const values = mine.map((d) => d.length);
            return (
              <TableRow key={w}>
                <TableHead scope="row" className="pl-0">{w}</TableHead>
                <TableCell><span className="block h-6 w-56">{kind === 'range' ? <Plot kind="range" bins={DAYS.bins} values={mine.map((d) => middle(d.map((r) => r.duration)))} /> : <Plot kind={kind} bins={DAYS.bins} values={values} />}</span></TableCell>
                <TableCell className="text-right">{plain(all.length)}</TableCell><TableCell className="text-right">{duration(middle(all.map((r) => r.duration))!.mid)}</TableCell><TableCell className="pr-0 text-right">{money(all.reduce((a, r) => a + r.cost, 0))}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Bench>
  );
}

/* ------------------------------------------------------------------- text */

const CHOOSE: ReactNode[][] = [
  ['How do several things move together?', 'Strips', 'A row for each, on one axis', 'New'],
  ['How are the values of one number spread?', 'Distribution', 'Bars, running share, rank, five numbers. Even or log. Against another set', 'New'],
  ['How does a whole divide?', 'ShareBar', 'One bar or a row each. Tall or thin. Lined up on a middle', 'New'],
  ['Which are the biggest? What changed?', 'RankedBars', 'Amounts or change. As a filter', 'New'],
  ['What is in this column?', 'ColumnSummary', 'Over a column, or as a card. It picks the drawing', 'New'],
  ['How did it go, in a cell?', 'Plot', 'Bars, line, range, heat, events, spans', 'New'],
  ['What was the exact value at a time?', 'TimeSeriesChart', 'Line, area or stacked, with a value axis', 'Have it'],
  ['Did it reach the target?', 'BulletChart', 'One number against a target and bands', 'Have it'],
  ['Time against latency, for many requests', 'LatencyHeatmap', 'A grid of shades', 'Have it'],
];
const OLD: ReactNode[][] = [
  ['LatencyHistogram', <>Make it a preset of {code('Distribution')}: a log scale, milliseconds and percentile marks. Two histograms with different switches would drift apart</>],
  ['Sparkline', <>Keep it. It needs only a list of numbers. {code('Plot')} is for when the axis is shared with something else</>],
  ['BarChart', <>Keep it for columns in a report, with axes. {code('RankedBars')} is for lists in an interface, where long names have to fit and rows can be pressed</>],
  ['TimeSeriesChart', <>Keep it. Several measures with different units go in {code('Strips')}, and never on a second value axis</>],
];
const BUILD: ReadonlyArray<readonly [string, string, string]> = [
  ['Plot and the measures', 'The drawing, and the pure functions that cut a column into bars.', 'Nothing depends on it yet, so its props can still change'],
  ['Distribution', 'All four views and the range filter. LatencyHistogram becomes a preset of it.', 'Useful alone. Its tests exist'],
  ['RankedBars and ShareBar', 'Plain HTML, with no axis to share.', 'Can go in beside Distribution'],
  ['Strips', 'Reading first, then marking a stretch, then moving something.', 'The largest one. The pager and TimeRangeProvider both need it'],
  ['ColumnSummary', 'As an option on DataTable’s headers.', 'Last, because it uses three of the others'],
];

function Page() {
  return (
    <main className="mx-auto max-w-[76rem] px-4 pb-16 font-sans text-base leading-normal text-content-primary sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-6 pt-8 pb-8 sm:pt-12">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Small charts for data</h1>
          <p className="mt-3 max-w-[68ch] text-content-secondary">Six parts taken out of the pager and made to work anywhere. Below, every chart is also a filter. Drag across the days where failures rise, from 8 to 12 December, then look at which workflow stands out once you press <q>failed</q>.</p>
        </div>
        <ThemeSwitch />
      </header>
      <Explorer />
      <p className="mt-6 pb-12 text-sm text-content-muted">The 1,284 runs are made up, with a broken smoke test planted on 8 to 12 December. So are the survey answers further down.</p>

      <Section id="slate" title="Sketch, in slate" lead="Sketch’s ink is already a cool near-black. Its pencil, which draws borders, bars and quiet text, is brown. The first is what you have. The second changes the pencil, and the third changes the paper too. All three pass the system’s contrast check. The switch at the top changes this whole page.">
        <Papers />
      </Section>
      <Section id="choose" title="Start from the question" lead="Each part answers one question, and its modes are ways of putting that question. If two parts could both do it, the question is not clear yet.">
        <Grid label="Which chart to use" head={['The question', 'Use', 'Its modes', '']} rows={CHOOSE.map(([q, name, modes, have]) => [q, code(String(name)), modes, have])} />
      </Section>
      <Section id="strips" title="Strips: several measures, one axis" lead="A place on one row is the same place on all of them, so you read down to see what goes together. Point at it, or focus it and use the arrow keys. The pager is this with a page as the thing that moves.">
        <StripsBench />
      </Section>
      <Section id="distribution" title="Distribution: the shape of one column" lead="An average hides whether there is one usual value or two. This works for any number or date, and it is also the range filter that two number boxes cannot be, because you can see what you are cutting off.">
        <DistributionBench />
      </Section>
      <Section id="share" title="ShareBar: parts of a whole" lead="Parts are told apart by name and place, with a shade to help. That keeps colour free for the one part that matters. More than five parts are folded into Other.">
        <ShareBench />
      </Section>
      <Section id="ranked" title="RankedBars: names in order" lead="Every bar starts from one line, so close amounts can still be compared. It follows its own width, so the same list works in a page and in a side panel.">
        <RankedBench />
      </Section>
      <Section id="column" title="ColumnSummary: what is in this column" lead="Give it a column and it picks the drawing: a distribution for numbers and dates, bars for a few names. The small size is over the table at the top of this page.">
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {COLUMNS.filter((c) => ['duration', 'started', 'workflow', 'branch'].includes(c.key)).map((c) => <ColumnSummary key={c.key} column={c} size="card" noun="runs" values={RUNS.map((r) => r[c.key])} />)}
        </div>
      </Section>
      <Section id="plot" title="Plot: the drawing on its own" lead="What the others are made of. It has no words, so it fits in a cell or a card, and the number beside it has to say what matters.">
        <CellPlots />
      </Section>

      <Section id="rules" title="What they share">
        <ul className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          {[
            ['One accent, for where you are.', 'Data is drawn in greys. The accent marks the place being read, or what is switched on.'],
            ['No telling things apart by hue.', 'Names, places and shades do it. Danger and warning mean what they mean everywhere else in the system.'],
            ['Every value can be read as text.', 'Beside the drawing, in a legend, or by arrow keys. Nothing is only in a tooltip.'],
            ['They fit their container.', 'Each one folds by its own width, so a side panel gets the narrow layout on a wide screen.'],
            ['The app can do the counting.', <>{code('Strips')}, {code('Plot')}, {code('ShareBar')} and {code('RankedBars')} take finished numbers, so a server can send them. {code('Distribution')} and {code('ColumnSummary')} count raw values in the browser, and need a way to take counted ones before they suit a big table.</>],
          ].map(([t, d], i) => <li key={i}><b className="font-semibold">{t}</b> <span className="text-content-secondary">{d}</span></li>)}
        </ul>
      </Section>
      <Section id="old" title="Beside the charts you already have">
        <Grid label="Existing charts" head={['Today', 'What I would do']} rows={OLD.map(([n, d]) => [code(String(n)), d])} />
      </Section>
      <Section id="build" title="Build it in five pull requests" lead={<>These live in the explorations folder and are not exported. The <A href="https://claude.ai/artifact/2GDBZJ2VCZeRLrnMzjvhck">table search and paging prototype</A> already runs on them.</>}>
        <ol className="flex flex-col">
          {BUILD.map(([t, d, w]) => (
            <li key={t} className="grid gap-x-8 gap-y-1 border-b border-edge-subtle py-4 first:pt-0 md:grid-cols-[13rem_minmax(0,1fr)_20rem]"><h3 className="font-semibold">{t}</h3><p>{d}</p><p className="text-content-secondary">{w}</p></li>
          ))}
        </ol>
      </Section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
