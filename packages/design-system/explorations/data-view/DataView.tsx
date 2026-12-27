import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowDownIcon, ArrowUpIcon, Button, CheckIcon, Checkbox, FailedIcon, HandIcon, MinusIcon, PlayIcon, Popover, SegmentedControl, SlidersIcon, SortIcon,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, UndoIcon, useCopyToClipboard,
} from '../../src';
import type { TableDensity } from '../../src';
import { cn } from '../../src/lib/recipe';
import type { Weight } from '../../src/lib/theme';
import { TablePager, n, pageForSize } from './Pager';
import { QueryBox } from './QueryBox';
import type { SavedView } from './QueryBox';
import { apply, describe, format, read, run } from './query';
import type { Query, Sort } from './query';
import { profileOf } from './profile';
import { FIELDS, NOW, RUNS, duration, money } from './rows';
import type { Run } from './rows';

const VIEWS: readonly SavedView[] = [
  { name: 'Needs someone', query: 'status:needs-you sort:-started' },
  { name: 'Slow regressions this month', query: 'workflow:regression duration:>30 started:this-month sort:-duration' },
  { name: 'Failed on main', query: 'status:failed branch:main' },
];
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

/* ------------------------------------------------------------------ state */

export interface View { query: Query; page: number; size: number }
const START: View = { query: apply({ clauses: [] }, read('failed regression runs slowest first', FIELDS)), page: 2, size: 10 };

/** Everything the parts share. Any part can be left out, moved or repeated, because none of them holds state of its own. */
function useView(initial?: View, onView?: (view: View) => void) {
  const [view, setView] = useState<View>(initial ?? START);
  const [past, setPast] = useState<View | null>(null);
  const [density, setDensity] = useState<TableDensity | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set(['author']));
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const { query, page, size } = view;
  const found = run(RUNS, query, FIELDS, NOW);
  const go = (next: View) => { setView(next); onView?.(next); };
  return {
    ...view, found, rows: found.slice((page - 1) * size, page * size), past, density, setDensity, hidden, setHidden, picked, setPicked,
    // A new question starts at its first page. The one before it is kept, so Undo can bring it back.
    ask: (next: Query) => { setPast(view); go({ query: next, page: 1, size }); },
    undo: () => { if (past) { setPast(null); go(past); } },
    turn: (to: number) => go({ ...view, page: to }),
    resize: (to: number, onPage = pageForSize(page, size, to)) => go({ ...view, size: to, page: onPage }),
    pick: (ids: string[], on: boolean) => setPicked((now) => { const next = new Set(now); for (const id of ids) if (on) next.add(id); else next.delete(id); return next; }),
  };
}

const ViewContext = createContext<ReturnType<typeof useView> | null>(null);
const WeightContext = createContext<Weight>('quiet');

function useShared() {
  const view = useContext(ViewContext);
  if (!view) throw new Error('This part needs a DataView around it.');
  return view;
}
/** A part's own weight, or the nearest one above it. */
const useWeight = (own?: Weight) => { const near = useContext(WeightContext); return own ?? near; };

interface PartProps {
  /** How loud this part is. Left out, it follows the view. */
  weight?: Weight;
}

/** One question asked of one set of rows. It holds the state, and the parts inside show it in any order and at any weight. */
export function DataView({ weight = 'quiet', initial, onView, children }: PartProps & { initial?: View; onView?: (view: View) => void; children: ReactNode }) {
  const view = useView(initial, onView);
  return (
    <ViewContext.Provider value={view}>
      <WeightContext.Provider value={weight}>
        <div className="flex flex-col font-sans text-content-primary">{children}</div>
      </WeightContext.Provider>
    </ViewContext.Provider>
  );
}

/* ----------------------------------------------------------------- search */

/** The search box, with room beside it for a control that goes with it. */
export function DataSearch({ weight: own, children }: PartProps & { children?: ReactNode }) {
  const weight = useWeight(own);
  const { query, ask } = useShared();
  return (
    <WeightContext.Provider value={weight}>
      <div className={cn('flex items-start', weight === 'strong' ? 'gap-4 sm:gap-5' : 'gap-2')}>
        <div className="min-w-0 flex-1"><QueryBox query={query} onQueryChange={ask} fields={FIELDS} rows={RUNS} now={NOW} views={VIEWS} noun="runs" weight={weight} /></div>
        {children}
      </div>
    </WeightContext.Provider>
  );
}

/** Columns, row height and rows per page. */
export function DataMenu({ weight: own }: PartProps) {
  const strong = useWeight(own) === 'strong';
  const { size, resize, density, setDensity, hidden, setHidden } = useShared();
  const label = <><SlidersIcon /><span className="hidden sm:inline">View</span></>;
  const name = 'View: columns, row height and rows per page';
  const shown = COLUMNS.filter((c) => !hidden.has(c.key)).length;
  return (
    <Popover
      title="View" align="end"
      trigger={strong ? <Button aria-label={name} className="h-16 border-edge-strong shadow-hard-lg">{label}</Button> : <Button variant="bare" aria-label={name}>{label}</Button>}
    >
      <div className="flex flex-col gap-4">
        <SegmentedControl label="Row height" value={density ?? 'auto'} onValueChange={(d) => setDensity(d === 'auto' ? null : (d as TableDensity))} choices={[{ value: 'auto', label: 'Auto' }, { value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Roomy' }]} />
        <SegmentedControl label="Rows per page" value={String(size)} onValueChange={(s) => resize(Number(s))} choices={[10, 25, 50].map((s) => ({ value: String(s), label: String(s) }))} />
        <fieldset className="flex flex-col gap-1">
          <legend className="pb-1 text-sm font-semibold">Columns</legend>
          {COLUMNS.map((c) => (
            <Checkbox key={c.key} label={c.label} checked={!hidden.has(c.key)} disabled={shown === 1 && !hidden.has(c.key)} onCheckedChange={(on) => setHidden((h) => { const next = new Set(h); if (on) next.delete(c.key); else next.add(c.key); return next; })} />
          ))}
        </fieldset>
      </div>
    </Popover>
  );
}

/* ------------------------------------------------------------------ count */

/** How many rows match, or how many are selected and what can be done with them. */
export function DataCount({ weight: own }: PartProps) {
  const strong = useWeight(own) === 'strong';
  const { found, rows, picked, setPicked, pick, past, undo, query } = useShared();
  const copy = useCopyToClipboard();
  const some = picked.size > 0;
  const allFound = found.length > 0 && found.every((r) => picked.has(r.id));
  const outside = picked.size - found.filter((r) => picked.has(r.id)).length;
  const of = found.length === RUNS.length ? null : <span className="font-normal text-content-secondary">of {n(RUNS.length)}</span>;
  return (
    <div className={cn('flex flex-wrap gap-x-4 gap-y-1', strong ? 'items-baseline pt-7 pb-4' : 'min-h-12 items-center text-sm')} data-control-size="xs">
      <span role="status" className={cn('flex items-baseline tabular-nums', strong ? 'gap-3' : 'gap-1')}>
        <b className={cn('font-bold', strong ? 'text-[5.5rem] leading-[4.5rem] tracking-tight' : 'font-semibold', strong && some && 'text-accent-primary')}>{n(some ? picked.size : found.length)}</b>
        <span className={strong ? 'text-2xl font-bold' : 'text-content-secondary'}>{some ? 'selected' : <>runs {of}</>}</span>
      </span>
      {some ? (
        <>
          {outside > 0 && <span className="text-content-secondary">{n(outside)} not in this search</span>}
          {!allFound && found.length > rows.length && <TextButton onClick={() => pick(found.map((r) => r.id), true)}>Select all {n(found.length)} that match</TextButton>}
          <TextButton onClick={() => void copy.copy([...picked].join('\n'))}>{copy.copied ? 'Copied' : 'Copy run ids'}</TextButton>
          <TextButton onClick={() => setPicked(new Set())}>Clear selection</TextButton>
        </>
      ) : (
        <>
          {past && <TextButton onClick={undo}><UndoIcon /> Undo</TextButton>}
          {(query.clauses.length > 0 || query.sort) && <TextButton onClick={() => void copy.copy(format(query, FIELDS))}>{copy.copied ? 'Copied' : 'Copy search as text'}</TextButton>}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------- rows */

const STATUS = {
  passed: { Icon: CheckIcon, ink: 'text-intent-success' }, failed: { Icon: FailedIcon, ink: 'text-intent-danger' }, running: { Icon: PlayIcon, ink: 'text-intent-info' },
  'needs-you': { Icon: HandIcon, ink: 'text-intent-warning' }, cancelled: { Icon: MinusIcon, ink: 'text-content-muted' },
} as const;
/** The two that want a person are the only ones a loud column stamps. */
const STAMP: Record<string, string> = { failed: 'bg-status-ground-danger text-status-ink-danger', 'needs-you': 'bg-status-ground-warning text-status-ink-warning' };

function Status({ value, weight }: { value: string; weight: Weight }) {
  const said = value.replace('-', ' ');
  if (weight === 'strong' && STAMP[value]) return <span className={cn('inline-flex h-6 items-center px-2 align-middle type-stamp whitespace-nowrap', STAMP[value])}>{said}</span>;
  const { Icon, ink } = STATUS[value as keyof typeof STATUS];
  return <span className="inline-flex items-center gap-1.5 align-middle whitespace-nowrap"><Icon size="sm" className={ink} />{said}</span>;
}

const COLUMNS: ReadonlyArray<{ key: keyof Run & string; label: string; right?: boolean; cell: (run: Run, status: Weight) => ReactNode }> = [
  { key: 'status', label: 'Status', cell: (r, status) => <Status value={r.status} weight={status} /> },
  { key: 'repo', label: 'Repo', cell: (r) => r.repo },
  { key: 'workflow', label: 'Workflow', cell: (r) => r.workflow },
  { key: 'branch', label: 'Branch', cell: (r) => r.branch },
  { key: 'author', label: 'Author', cell: (r) => r.author },
  { key: 'duration', label: 'Duration', right: true, cell: (r) => duration(r.duration) },
  { key: 'cost', label: 'Cost', right: true, cell: (r) => money(r.cost) },
  { key: 'started', label: 'Started', right: true, cell: (r) => day.format(r.started) },
];

interface DataRowsProps extends PartProps {
  /** The status marks. Left out, they follow the table. */
  statusWeight?: Weight;
  /** The column in order, drawn as bars when it is a number. Left out, it follows the table. */
  sortedWeight?: Weight;
}

/** The table. Its frame and header, its status marks and its sorted column each have a weight. */
export function DataRows({ weight: own, statusWeight, sortedWeight }: DataRowsProps) {
  const weight = useWeight(own);
  const strong = weight === 'strong';
  const status = statusWeight ?? weight;
  const { query, ask, page, size, found, rows, picked, pick, density, hidden } = useShared();
  const columns = COLUMNS.filter((c) => !hidden.has(c.key));
  const sorted = (sortedWeight ?? weight) === 'strong' ? query.sort?.field : undefined;
  const drawn = sorted === 'duration' || sorted === 'cost' ? sorted : undefined;
  const most = drawn ? Math.max(...found.map((r) => r[drawn])) : 0;

  const sortBy = (key: string) => {
    const now = query.sort?.field === key ? query.sort.dir : undefined;
    const type = FIELDS.find((f) => f.key === key)!.type;
    const first: Sort['dir'] = type === 'number' || type === 'date' ? 'desc' : 'asc';
    const dir = now === undefined ? first : now === first ? (first === 'asc' ? 'desc' : 'asc') : undefined;
    ask({ clauses: query.clauses, sort: dir && { field: key, dir } });
  };
  const onPage = rows.filter((r) => picked.has(r.id)).length;

  // The quiet gutter numbers the rows, as the foot counts them. The number gives way to a checkbox under
  // the pointer, on the keyboard, on a touch screen, and once a row is selected.
  const waits = !strong && picked.size === 0;
  const box = waits ? 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100' : undefined;
  const gutter = cn('relative w-0 border-r-0', !strong && 'pl-0 shadow-none!');
  return (
    <Table
      label="Runs" density={density ?? (strong ? 'comfortable' : 'compact')} aria-rowcount={found.length + 1} appearance={strong ? 'grid' : 'quiet'}
      containerClassName={strong ? 'border-2 border-edge-strong' : 'border-b border-edge-default'}
    >
      <TableHeader className={strong ? 'bg-content-primary' : undefined}>
        <TableRow className="group/row hover:bg-transparent">
          <TableHead className={gutter}><Checkbox className={box} aria-label="Select the runs on this page" checked={rows.length > 0 && onPage === rows.length} indeterminate={onPage > 0 && onPage < rows.length} disabled={rows.length === 0} onCheckedChange={(on) => pick(rows.map((r) => r.id), on)} /></TableHead>
          <TableHead className={cn('border-r-0', strong && 'text-sm text-content-inverse')}>Run</TableHead>
          {columns.map((c) => {
            const dir = query.sort?.field === c.key ? query.sort.dir : undefined;
            const Mark = dir === 'asc' ? ArrowUpIcon : dir === 'desc' ? ArrowDownIcon : SortIcon;
            const filled = strong && dir !== undefined;
            return (
              <TableHead key={c.key} aria-sort={dir && (dir === 'asc' ? 'ascending' : 'descending')} className={cn('group relative border-r-0', c.right && 'text-right', strong && 'text-sm text-content-inverse', filled && 'bg-accent-primary')}>
                <button type="button" onClick={() => sortBy(c.key)} className={cn('inline-flex cursor-pointer items-center gap-1 align-middle whitespace-nowrap after:absolute after:inset-0', strong ? 'underline-offset-4 hover:underline' : 'hover:text-content-primary', !strong && dir && 'text-content-primary', c.right && 'flex-row-reverse')}>
                  {c.label}<Mark size="sm" className={dir ? (strong ? undefined : 'text-accent-primary') : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'} />
                </button>
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={r.id} className="group/row" aria-rowindex={(page - 1) * size + i + 2} data-state={picked.has(r.id) ? 'selected' : undefined}>
            <TableCell className={gutter}>
              {waits && <span aria-hidden="true" className="absolute inset-y-0 left-0 flex items-center text-content-muted group-hover/row:opacity-0 group-has-focus-visible/row:opacity-0 pointer-coarse:hidden">{n((page - 1) * size + i + 1)}</span>}
              <Checkbox className={box} aria-label={`Select ${r.id}`} checked={picked.has(r.id)} onCheckedChange={(on) => pick([r.id], on)} />
            </TableCell>
            <TableHead scope="row" className={cn('border-r-0 whitespace-nowrap', strong ? 'text-base' : 'font-normal')}>{r.id}</TableHead>
            {columns.map((c) => (
              <TableCell key={c.key} className={cn('border-r-0 whitespace-nowrap', c.right && 'text-right', strong && 'text-base', c.key === sorted && 'font-bold')}>
                {c.key === drawn ? <Bar share={r[drawn] / most}>{c.cell(r, status)}</Bar> : c.cell(r, status)}
              </TableCell>
            ))}
          </TableRow>
        ))}
        {rows.length === 0 && <TableRow><TableCell colSpan={columns.length + 2} className="py-8"><NoMatches /></TableCell></TableRow>}
      </TableBody>
    </Table>
  );
}

/** Which condition to drop, and what dropping it leaves. */
function NoMatches() {
  const { query, ask } = useShared();
  const ways = query.clauses.map((clause) => {
    const without = { ...query, clauses: query.clauses.filter((c) => c !== clause) };
    return { clause, without, left: run(RUNS, without, FIELDS, NOW).length };
  }).filter(({ left }) => left > 0).sort((a, b) => b.left - a.left);
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="font-semibold">{query.clauses.length === 1 ? 'No runs match.' : `No runs match all ${query.clauses.length} conditions.`}</p>
      <ul className="flex flex-col gap-1">
        {ways.map(({ clause, without, left }) => (
          <li key={format({ clauses: [clause] }, FIELDS)}><TextButton onClick={() => ask(without)}>Drop “{Object.values(describe(clause, FIELDS)).filter(Boolean).join(' ')}”</TextButton> <span className="tabular-nums text-content-secondary">leaves {n(left)}</span></li>
        ))}
      </ul>
    </div>
  );
}

/** A number with its share of the largest one drawn beside it. */
function Bar({ share, children }: { share: number; children: ReactNode }) {
  return (
    <span className="flex min-w-52 items-center justify-end gap-3">
      <span aria-hidden="true" className="flex h-4 flex-1 justify-end"><span className="bg-accent-primary" style={{ width: `${share * 100}%` }} /></span>
      <span className="w-[7ch]">{children}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ pager */

/** The way to the other pages. The quiet one sits on the rule under the table, and the loud one stands clear of it. */
export function DataPager({ weight: own }: PartProps) {
  const weight = useWeight(own);
  const { found, page, size, query, turn, resize } = useShared();
  return (
    <div className={weight === 'strong' ? 'pt-8' : '-mt-px'}>
      <TablePager
        weight={weight} profile={profileOf(found, size, query.sort)} page={page} pageSize={size} count={{ rows: found.length, as: 'exact' }} noun="runs" label="Pages of runs"
        onPageChange={turn} onPageSizeChange={weight === 'strong' ? resize : undefined}
      />
    </div>
  );
}

function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className="inline-flex cursor-pointer items-center gap-1 underline decoration-edge-default underline-offset-4 hover:decoration-accent-primary">{children}</button>;
}
