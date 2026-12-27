import { useState } from 'react';
import {
  ArrowDownIcon, ArrowUpIcon, Button, CheckIcon, Checkbox, FailedIcon, HandIcon, MinusIcon, PlayIcon, Popover, SegmentedControl, SlidersIcon, SortIcon,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, UndoIcon, useCopyToClipboard,
} from '../../src';
import type { TableDensity } from '../../src';
import { cn } from '../../src/lib/recipe';
import type { Look } from './look';
import { TablePager, pageForSize } from './Pager';
import { profileOf } from './profile';
import { QueryBox } from './QueryBox';
import type { SavedView } from './QueryBox';
import { apply, describe, format, read, run } from './query';
import type { Query, Sort } from './query';
import { FIELDS, NOW, RUNS, duration, money } from './rows';
import type { Run } from './rows';

const n = (value: number) => value.toLocaleString('en-GB');
const VIEWS: readonly SavedView[] = [
  { name: 'Needs someone', query: 'status:needs-you sort:-started' },
  { name: 'Slow regressions this month', query: 'workflow:regression duration:>30 started:this-month sort:-duration' },
  { name: 'Failed on main', query: 'status:failed branch:main' },
];
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

const STATUS = {
  passed: { Icon: CheckIcon, ink: 'text-intent-success' }, failed: { Icon: FailedIcon, ink: 'text-intent-danger' }, running: { Icon: PlayIcon, ink: 'text-intent-info' },
  'needs-you': { Icon: HandIcon, ink: 'text-intent-warning' }, cancelled: { Icon: MinusIcon, ink: 'text-content-muted' },
} as const;

function Status({ value, look }: { value: string; look: Look }) {
  if (look === 'loud' && (value === 'failed' || value === 'needs-you')) {
    const ground = value === 'failed' ? 'bg-status-ground-danger text-status-ink-danger' : 'bg-status-ground-warning text-status-ink-warning';
    return <span className={cn('inline-flex h-6 items-center px-2 align-middle type-stamp whitespace-nowrap', ground)}>{value.replace('-', ' ')}</span>;
  }
  const { Icon, ink } = STATUS[value as keyof typeof STATUS];
  return <span className="inline-flex items-center gap-1.5 align-middle whitespace-nowrap"><Icon size="sm" className={ink} />{value.replace('-', ' ')}</span>;
}

const COLUMNS: ReadonlyArray<{ key: keyof Run & string; label: string; right?: boolean; cell: (run: Run, look: Look) => React.ReactNode }> = [
  { key: 'status', label: 'Status', cell: (r, look) => <Status value={r.status} look={look} /> },
  { key: 'repo', label: 'Repo', cell: (r) => r.repo },
  { key: 'workflow', label: 'Workflow', cell: (r) => r.workflow },
  { key: 'branch', label: 'Branch', cell: (r) => r.branch },
  { key: 'author', label: 'Author', cell: (r) => r.author },
  { key: 'duration', label: 'Duration', right: true, cell: (r) => duration(r.duration) },
  { key: 'cost', label: 'Cost', right: true, cell: (r) => money(r.cost) },
  { key: 'started', label: 'Started', right: true, cell: (r) => day.format(r.started) },
];

interface View { query: Query; page: number; size: number }
const START: View = { query: apply({ clauses: [] }, read('failed regression runs slowest first', FIELDS)), page: 2, size: 10 };

export function RunsTable({ look, initial, onView }: { look: Look; initial?: View; onView?: (view: View) => void }) {
  const [view, setView] = useState<View>(initial ?? START);
  const [past, setPast] = useState<View | null>(null);
  const [density, setDensity] = useState<TableDensity | null>(null);
  const loud = look === 'loud';
  // Each direction has its own row height until the reader picks one.
  const rowHeight = density ?? (loud ? 'comfortable' : 'compact');
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set(['author']));
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const copy = useCopyToClipboard();
  const { query, page, size } = view;
  const found = run(RUNS, query, FIELDS, NOW);
  const rows = found.slice((page - 1) * size, page * size);
  const columns = COLUMNS.filter((c) => !hidden.has(c.key));

  const profile = profileOf(found, size, query.sort);
  // The column in order is the one being compared, so the loud table draws it.
  const drawn = loud && (query.sort?.field === 'duration' || query.sort?.field === 'cost') ? query.sort.field : undefined;
  const most = drawn ? Math.max(...found.map((r) => r[drawn])) : 0;

  const go = (next: View) => { setView(next); onView?.(next); };
  // A new question starts at its first page. The one before it is kept, so Undo can bring it back.
  const ask = (next: Query) => { setPast(view); go({ query: next, page: 1, size }); };
  const sortBy = (key: string) => {
    const now = query.sort?.field === key ? query.sort.dir : undefined;
    const type = FIELDS.find((f) => f.key === key)!.type;
    const first: Sort['dir'] = type === 'number' || type === 'date' ? 'desc' : 'asc';
    const dir = now === undefined ? first : now === first ? (first === 'asc' ? 'desc' : 'asc') : undefined;
    ask({ clauses: query.clauses, sort: dir && { field: key, dir } });
  };

  const onPage = rows.filter((r) => picked.has(r.id)).length;
  const pick = (ids: string[], on: boolean) => { const next = new Set(picked); for (const id of ids) if (on) next.add(id); else next.delete(id); setPicked(next); };
  const allFound = found.length > 0 && found.every((r) => picked.has(r.id));
  const outside = picked.size - found.filter((r) => picked.has(r.id)).length;

  // The quiet gutter numbers the rows, as the foot counts them. The number gives way to a checkbox under
  // the pointer, on the keyboard, on a touch screen, and once a row is selected.
  const waits = !loud && picked.size === 0;
  const box = waits ? 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100' : undefined;
  return (
    <div className="flex flex-col font-sans text-content-primary">
      <div className={cn('flex items-start', loud ? 'gap-4 sm:gap-5' : 'gap-2')}>
        <div className="min-w-0 flex-1"><QueryBox query={query} onQueryChange={ask} fields={FIELDS} rows={RUNS} now={NOW} views={VIEWS} noun="runs" look={look} /></div>
        <Popover title="View" align="end" trigger={loud
          ? <Button aria-label="View: columns and row height" className="h-16 border-edge-strong shadow-hard-lg"><SlidersIcon /><span className="hidden sm:inline">View</span></Button>
          : <Button variant="bare" aria-label="View: columns, row height and rows per page"><SlidersIcon /><span className="hidden sm:inline">View</span></Button>}>
          <div className="flex flex-col gap-4">
            <SegmentedControl label="Row height" value={rowHeight} onValueChange={(d) => setDensity(d as TableDensity)} choices={[{ value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Roomy' }]} />
            {!loud && <SegmentedControl label="Rows per page" value={String(size)} onValueChange={(s) => go({ ...view, size: Number(s), page: pageForSize(page, size, Number(s)) })} choices={[10, 25, 50].map((s) => ({ value: String(s), label: String(s) }))} />}
            <fieldset className="flex flex-col gap-1">
              <legend className="pb-1 text-sm font-semibold">Columns</legend>
              {COLUMNS.map((c) => (
                <Checkbox key={c.key} label={c.label} checked={!hidden.has(c.key)} disabled={columns.length === 1 && !hidden.has(c.key)} onCheckedChange={(on) => setHidden((h) => { const next = new Set(h); if (on) next.delete(c.key); else next.add(c.key); return next; })} />
              ))}
            </fieldset>
          </div>
        </Popover>
      </div>

      <div className={cn('flex flex-wrap gap-x-4 gap-y-1', loud ? 'items-baseline pt-7 pb-4' : 'min-h-12 items-center text-sm')} data-control-size="xs">
        {loud && (
          <span role="status" className="flex items-baseline gap-3 tabular-nums">
            <b className={cn('text-[5.5rem] leading-[4.5rem] font-bold tracking-tight', picked.size > 0 && 'text-accent-primary')}>{n(picked.size > 0 ? picked.size : found.length)}</b>
            <span className="text-2xl font-bold">{picked.size > 0 ? 'selected' : found.length === RUNS.length ? 'runs' : <>runs <span className="font-normal text-content-secondary">of {n(RUNS.length)}</span></>}</span>
          </span>
        )}
        {picked.size > 0 ? (
          <>
            {!loud && <span className="font-semibold tabular-nums">{n(picked.size)} selected</span>}
            {outside > 0 && <span className="text-content-secondary">{n(outside)} not in this search</span>}
            {!allFound && found.length > rows.length && <TextButton onClick={() => pick(found.map((r) => r.id), true)}>Select all {n(found.length)} that match</TextButton>}
            <TextButton onClick={() => void copy.copy([...picked].join('\n'))}>{copy.copied ? 'Copied' : 'Copy run ids'}</TextButton>
            <TextButton onClick={() => setPicked(new Set())}>Clear selection</TextButton>
          </>
        ) : (
          <>
            {!loud && <span role="status" className="tabular-nums"><b className="font-semibold">{n(found.length)}</b> <span className="text-content-secondary">of {n(RUNS.length)} runs</span></span>}
            {past && <TextButton onClick={() => { setPast(null); go(past); }}><UndoIcon /> Undo</TextButton>}
            {(query.clauses.length > 0 || query.sort) && <TextButton onClick={() => void copy.copy(format(query, FIELDS))}>{copy.copied ? 'Copied' : 'Copy search as text'}</TextButton>}
          </>
        )}
      </div>

      <Table label="Runs" density={rowHeight} aria-rowcount={found.length + 1} appearance={loud ? 'grid' : 'quiet'} containerClassName={loud ? 'border-2 border-edge-strong' : undefined}>
        <TableHeader className={loud ? 'bg-content-primary' : undefined}>
          <TableRow className={loud ? 'hover:bg-transparent' : 'group/row hover:bg-transparent'}>
            <TableHead className={cn('w-0 border-r-0', loud ? '' : 'pl-0')}><Checkbox className={box} aria-label="Select the runs on this page" checked={rows.length > 0 && onPage === rows.length} indeterminate={onPage > 0 && onPage < rows.length} disabled={rows.length === 0} onCheckedChange={(on) => pick(rows.map((r) => r.id), on)} /></TableHead>
            <TableHead className={cn('border-r-0', loud && 'text-sm text-content-inverse')}>Run</TableHead>
            {columns.map((c) => {
              const dir = query.sort?.field === c.key ? query.sort.dir : undefined;
              const Mark = dir === 'asc' ? ArrowUpIcon : dir === 'desc' ? ArrowDownIcon : SortIcon;
              return (
                <TableHead key={c.key} aria-sort={dir && (dir === 'asc' ? 'ascending' : 'descending')} className={cn('group relative border-r-0', c.right && 'text-right', loud && 'text-sm text-content-inverse', loud && dir && 'bg-accent-primary')}>
                  <button type="button" onClick={() => sortBy(c.key)} className={cn('inline-flex cursor-pointer items-center gap-1 align-middle whitespace-nowrap after:absolute after:inset-0 ', loud ? 'underline-offset-4 hover:underline' : 'hover:text-content-primary', !loud && dir && 'text-content-primary', c.right && 'flex-row-reverse')}>
                    {c.label}<Mark size="sm" className={dir ? (loud ? undefined : 'text-accent-primary') : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'} />
                  </button>
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.id} className="group/row" aria-rowindex={(page - 1) * size + i + 2} data-state={picked.has(r.id) ? 'selected' : undefined}>
              <TableCell className={cn('relative w-0 border-r-0', !loud && 'pl-0 shadow-none!')}>{waits && <span aria-hidden="true" className="absolute inset-y-0 left-0 flex items-center text-content-muted group-hover/row:opacity-0 group-has-focus-visible/row:opacity-0 pointer-coarse:hidden">{n((page - 1) * size + i + 1)}</span>}<Checkbox className={box} aria-label={`Select ${r.id}`} checked={picked.has(r.id)} onCheckedChange={(on) => pick([r.id], on)} /></TableCell>
              <TableHead scope="row" className={cn('border-r-0 whitespace-nowrap', loud ? 'text-base' : 'font-normal')}>{r.id}</TableHead>
              {columns.map((c) => <TableCell key={c.key} className={cn('border-r-0 whitespace-nowrap', c.right && 'text-right', loud && 'text-base')}>{c.key === drawn ? <Bar share={r[drawn] / most}>{c.cell(r, look)}</Bar> : c.cell(r, look)}</TableCell>)}
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={columns.length + 2} className="py-8">
                <div className="flex flex-col items-start gap-3">
                  <p className="font-semibold">{query.clauses.length === 1 ? 'No runs match.' : `No runs match all ${query.clauses.length} conditions.`}</p>
                  <ul className="flex flex-col gap-1">
                    {query.clauses.map((clause) => {
                      const without = { ...query, clauses: query.clauses.filter((c) => c !== clause) };
                      return { clause, without, left: run(RUNS, without, FIELDS, NOW).length };
                    }).filter(({ left }) => left > 0).sort((a, b) => b.left - a.left).map(({ clause, without, left }) => {
                      return <li key={format({ clauses: [clause] }, FIELDS)}><TextButton onClick={() => ask(without)}>Drop “{Object.values(describe(clause, FIELDS)).filter(Boolean).join(' ')}”</TextButton> <span className="tabular-nums text-content-secondary">leaves {n(left)}</span></li>;
                    })}
                  </ul>
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <div className={loud ? 'pt-8' : undefined}><TablePager look={look} profile={profile} page={page} pageSize={size} count={{ rows: found.length, as: 'exact' }} noun="runs" label="Pages of runs" onPageChange={(p) => go({ ...view, page: p })} onPageSizeChange={loud ? (s, p) => go({ ...view, size: s, page: p }) : undefined} /></div>
    </div>
  );
}

function TextButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="inline-flex cursor-pointer items-center gap-1 underline decoration-edge-default underline-offset-4 hover:decoration-accent-primary">{children}</button>;
}

/** A number with its share of the largest one drawn beside it. */
function Bar({ share, children }: { share: number; children: React.ReactNode }) {
  return (
    <span className="flex min-w-52 items-center justify-end gap-3">
      <span aria-hidden="true" className="flex h-4 flex-1 justify-end"><span className="bg-accent-primary" style={{ width: `${share * 100}%` }} /></span>
      <b className="w-[7ch] font-bold">{children}</b>
    </span>
  );
}
