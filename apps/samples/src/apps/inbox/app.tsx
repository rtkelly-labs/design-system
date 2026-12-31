'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from 'react';
import { flushSync } from 'react-dom';
import {
  Badge,
  Button,
  ButtonGroup,
  Checkbox,
  Drawer,
  EmptyState,
  FileDrop,
  InlineAction,
  Input,
  Menu,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MoreIcon,
  Select,
  Skeleton,
  StagedFiles,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  useToast,
} from '@rtkelly-labs/design-system';
import type { AccentToken, StagedFile, TableDensity } from '@rtkelly-labs/design-system';
import { shown, useTakesFiles } from '../../samples/useDesktop';
import { reveal, useLinkedItem } from '../../samples/useLinkedItem';
import { TASKS } from '../kanban/data';
import {
  ISSUES,
  ME,
  PRIORITIES,
  STATUSES,
  stamp,
  type Issue,
  type Priority,
  type Status,
} from './data';

/*
 * Dense inbox / issue list: the Linear list + Gmail inbox archetype.
 *
 * Built from the package's exports only. `DataTable` has no row selection, no
 * row-level props and no custom row, so the list is composed from the `Table`
 * primitives instead. Every site-local shim is marked `SHIM:` and mirrored in
 * the findings report.
 */

const STATUS_ACCENT: Record<Status, AccentToken> = {
  Backlog: 'quiet',
  'To do': 'secondary',
  'In progress': 'warning',
  Review: 'info',
  Done: 'success',
};

const PRIORITY_CLASS: Record<Priority, string> = {
  P0: 'text-intent-danger',
  P1: 'text-intent-warning',
  P2: 'text-content-secondary',
  P3: 'text-content-muted',
};

type View = 'all' | 'mine' | 'unread';

const subscribeWide = (cb: () => void) => {
  const mq = window.matchMedia('(min-width: 1024px)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const getWide = () => window.matchMedia('(min-width: 1024px)').matches;

/** Whether the viewport has room for a split pane. Server snapshot is `false`. */
function useWide() {
  return useSyncExternalStore(subscribeWide, getWide, () => false);
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('input, textarea, select, [role="menu"], [role="listbox"], [role="tab"]'));
}

export default function InboxApp() {
  const toast = useToast();
  const wide = useWide();

  const [issues, setIssues] = useState<readonly Issue[]>(ISSUES);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
  const [statusFilter, setStatusFilter] = useState('any');
  const [priorityFilter, setPriorityFilter] = useState('any');
  const [density, setDensity] = useState<TableDensity>('comfortable');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [cursor, setCursor] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [announce, setAnnounce] = useState('');
  const anchor = useRef<string | null>(null);
  // The reading pane is one element across issues, so it would keep the last issue's scroll.
  const pane = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
  }, [openId]);

  const counts = useMemo(
    () => ({
      all: issues.length,
      mine: issues.filter((i) => i.assignee === ME).length,
      unread: issues.filter((i) => i.unread).length,
    }),
    [issues],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter((i) => {
      if (view === 'mine' && i.assignee !== ME) return false;
      if (view === 'unread' && !i.unread) return false;
      if (statusFilter !== 'any' && i.status !== statusFilter) return false;
      if (priorityFilter !== 'any' && i.priority !== priorityFilter) return false;
      return !q || `${i.id} ${i.title} ${i.labels.join(' ')} ${i.assignee ?? ''}`.toLowerCase().includes(q);
    });
  }, [issues, query, view, statusFilter, priorityFilter]);

  const filtered = query.trim() !== '' || statusFilter !== 'any' || priorityFilter !== 'any' || view !== 'all';
  /** Opened on purpose, and not passed by on the way down the list. */
  const openIssue = ({ id, title }: Issue) => {
    setOpenId(id);
    shown(id, title);
  };
  const open = openId ? (issues.find((i) => i.id === openId) ?? null) : null;
  const [attached, setAttached] = useState<Readonly<Record<string, readonly StagedFile[]>>>({});
  const attach = (files: readonly File[]) => {
    if (!open || files.length === 0) return;
    flushSync(() => setAttached((all) => {
      const had = all[open.id] ?? [];
      const next = Math.max(0, ...had.map((one) => Number(one.id))) + 1;
      return { ...all, [open.id]: [...had, ...files.map((file, i): StagedFile => ({ id: String(next + i), name: file.name, bytes: file.size, state: 'ready' }))] };
    }));
    const list = document.getElementById(ATTACHED);
    if (list) reveal(list);
    toast.show({ title: `${files.length} ${files.length === 1 ? 'file' : 'files'} attached`, description: open.id, intent: 'success' });
  };
  useTakesFiles(open?.id ?? null, attach);
  const selectedRows = rows.filter((r) => selected.has(r.id));
  const allSelected = rows.length > 0 && selectedRows.length === rows.length;
  const someSelected = selectedRows.length > 0 && !allSelected;

  // The cursor is a position, not an id, once the rows under it change.
  const cursorIndex = cursor ? rows.findIndex((r) => r.id === cursor) : -1;

  const moveCursor = useCallback(
    (delta: number, extend: boolean) => {
      if (rows.length === 0) return;
      const from = cursorIndex < 0 ? (delta > 0 ? -1 : rows.length) : cursorIndex;
      const next = rows[Math.min(rows.length - 1, Math.max(0, from + delta))] as Issue;
      setCursor(next.id);
      // With a reading pane beside the list it follows the cursor, as in a mail client, so the
      // cursor and the open issue are one row and one mark. A phone opens a drawer, so only Enter opens.
      if (wide) setOpenId(next.id);
      if (extend) {
        const a = anchor.current && rows.some((row) => row.id === anchor.current)
          ? anchor.current
          : (rows[Math.max(0, cursorIndex)] as Issue).id;
        anchor.current = a;
        const ai = rows.findIndex((r) => r.id === a);
        const ni = rows.findIndex((r) => r.id === next.id);
        const [lo, hi] = ai < ni ? [ai, ni] : [ni, ai];
        setSelected(new Set(rows.slice(lo, hi + 1).map((r) => r.id)));
      } else {
        anchor.current = null;
      }
      document.getElementById(`inbox-row-${next.id}`)?.scrollIntoView({ block: 'nearest' });
    },
    [rows, cursorIndex, wide],
  );

  const toggle = useCallback((id: string, on?: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const want = on ?? !next.has(id);
      if (want) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const archive = useCallback(
    (ids: readonly string[]) => {
      if (ids.length === 0) return;
      const archived = issues.filter((issue) => ids.includes(issue.id));
      setIssues((prev) => prev.filter((i) => !ids.includes(i.id)));
      setSelected(new Set());
      if (openId && ids.includes(openId)) setOpenId(null);
      setAnnounce(`${ids.length} archived`);
      toast.show({
        title: `${ids.length} ARCHIVED`,
        intent: 'success',
        action: { label: 'Undo', onClick: () => setIssues((current) => {
          const present = new Set(current.map((issue) => issue.id));
          return [...current, ...archived.filter((issue) => !present.has(issue.id))]
            .sort((a, b) => b.updatedMs - a.updatedMs);
        }) },
      });
    },
    [issues, openId, toast],
  );

  const patch = useCallback(
    (ids: readonly string[], change: Partial<Pick<Issue, 'status' | 'priority'>>) => {
      setIssues((prev) => prev.map((i) => (ids.includes(i.id) ? { ...i, ...change } : i)));
      setAnnounce(`${ids.length} updated`);
    },
    [],
  );

  const reload = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 1400);
  };

  // `/` focuses the search field from anywhere that is not already typing.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === '/' && !isTypingTarget(e.target)) {
        e.preventDefault();
        document.getElementById('inbox-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || isTypingTarget(e.target) || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.closest('button, a, [role="button"], [role="checkbox"]')) return;
    const cur = cursorIndex >= 0 ? (rows[cursorIndex] as Issue) : null;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      setSelected(new Set(rows.map((r) => r.id)));
      return;
    }
    if (e.metaKey || e.ctrlKey) return;
    switch (e.key) {
      case 'j':
      case 'J':
      case 'ArrowDown':
        e.preventDefault();
        moveCursor(1, e.shiftKey);
        break;
      case 'k':
      case 'K':
      case 'ArrowUp':
        e.preventDefault();
        moveCursor(-1, e.shiftKey);
        break;
      case 'x':
      case ' ':
        if (!cur) return;
        e.preventDefault();
        toggle(cur.id);
        break;
      case 'Enter':
      case 'o':
        if (!cur) return;
        e.preventDefault();
        openIssue(cur);
        break;
      case 'e':
        e.preventDefault();
        archive(selectedRows.length > 0 ? selectedRows.map((r) => r.id) : cur ? [cur.id] : []);
        break;
      case 'Escape':
        if (selected.size > 0) setSelected(new Set());
        else if (openId) setOpenId(null);
        break;
      default:
    }
  };

  const clearFilters = () => {
    setQuery('');
    setView('all');
    setStatusFilter('any');
    setPriorityFilter('any');
  };

  useLinkedItem((id) => {
    const issue = issues.find((one) => one.id === id);
    if (!issue) return;
    // Whatever it was filtered to may not have it.
    flushSync(() => {
      clearFilters();
      setCursor(id);
      openIssue(issue);
    });
    const row = document.getElementById(`inbox-row-${id}`);
    if (row) reveal(row);
  });

  const detail = open ? (
    <IssueDetail
      issue={open}
      onArchive={() => archive([open.id])}
      onPatch={(c) => patch([open.id], c)}
      attached={attached[open.id] ?? []}
      onAttach={attach}
      onDetach={(id) => setAttached((all) => ({ ...all, [open.id]: all[open.id]!.filter((one) => one.id !== id) }))}
    />
  ) : (
    <div className="flex h-full min-h-48 items-center justify-center p-6 text-center font-mono text-xs text-content-muted">
      No issue open
    </div>
  );

  return (
    // Panes, as mail clients and trackers lay a list out: header, views, toolbar, then the list and
    // its reading pane filling the height, each scrolling on its own. Rules between them, no floating frames.
    // min-h: below about 32rem the header and toolbar would leave the list no height, so the page scrolls.
    <div className="flex h-full min-h-[32rem] flex-col font-mono">
      {/* Title + view tabs */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 pt-4 md:px-6">
        <h2 className="m-0 font-display text-2xl font-bold uppercase tracking-wider text-content-primary">
          Inbox
        </h2>
        <p className="m-0 text-xs text-content-muted">
          {rows.length} of {issues.length} issues
        </p>
      </div>

      <Tabs value={view} onValueChange={(v) => setView(v as View)} variant="underline" accent="primary">
        <TabsList label="Issue views" className="px-4 md:px-6">
          <TabsTab value="all">All {counts.all}</TabsTab>
          <TabsTab value="mine">Mine {counts.mine}</TabsTab>
          <TabsTab value="unread">Unread {counts.unread}</TabsTab>
        </TabsList>
        {/* Panels are required by the tab model; the list below is shared by all three. */}
        <TabsPanel value="all" className="hidden">{null}</TabsPanel>
        <TabsPanel value="mine" className="hidden">{null}</TabsPanel>
        <TabsPanel value="unread" className="hidden">{null}</TabsPanel>
      </Tabs>

      {/* Toolbar: filters, or the bulk bar when something is selected */}
      {selectedRows.length > 0 ? (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          // The toolbar's own row, filled while a selection holds: a state, not a frame.
          className="flex min-h-14 flex-wrap items-center gap-3 border-b border-edge-default bg-surface-raised px-4 py-2 md:px-6"
        >
          <span className="text-sm font-bold text-accent-primary">
            {selectedRows.length} selected
          </span>
          <ButtonGroup aria-label="Apply to selection">
          <Menu trigger={<Button>Status</Button>}>
            {STATUSES.map((s) => (
              <MenuItem key={s} onClick={() => patch(selectedRows.map((r) => r.id), { status: s })}>
                {s}
              </MenuItem>
            ))}
          </Menu>
          <Menu trigger={<Button>Priority</Button>}>
            {PRIORITIES.map((p) => (
              <MenuItem key={p} onClick={() => patch(selectedRows.map((r) => r.id), { priority: p })}>
                {p}
              </MenuItem>
            ))}
          </Menu>
          <Button variant="secondary" onClick={() => archive(selectedRows.map((r) => r.id))}>
            Archive
          </Button>
          <Button onClick={() => setSelected(new Set())}>
            Clear
          </Button>
          </ButtonGroup>
        </div>
      ) : (
        <div className="@container border-b border-edge-default px-4 py-2 md:px-6">
          <div className="grid min-h-14 grid-cols-2 items-center gap-3 @3xl:grid-cols-[minmax(0,1fr)_12rem_12rem_auto_auto]">
            <div className="col-span-2 @3xl:col-span-1">
              <Input
                id="inbox-search"
                aria-label="Filter issues"
                placeholder="filter issues  (press / to focus)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Select
              aria-label="Status"
              value={statusFilter}
              onValueChange={setStatusFilter}
              options={[{ value: 'any', label: 'Status: any' }, ...STATUSES.map((s) => ({ value: s, label: s }))]}
            />
            <Select
              aria-label="Priority"
              value={priorityFilter}
              onValueChange={setPriorityFilter}
              options={[{ value: 'any', label: 'Priority: any' }, ...PRIORITIES.map((p) => ({ value: p, label: p }))]}
            />
            <Menu trigger={<Button>Density</Button>} align="end">
              <MenuRadioGroup label="Row density" value={density} onValueChange={(v) => setDensity(v as TableDensity)}>
                <MenuRadioItem value="compact" closeOnClick>Compact</MenuRadioItem>
                <MenuRadioItem value="comfortable" closeOnClick>Comfortable</MenuRadioItem>
              </MenuRadioGroup>
              <MenuSeparator />
              <MenuItem onClick={reload}>Reload (skeleton)</MenuItem>
            </Menu>
            <Button onClick={clearFilters} disabled={!filtered}>
              Reset
            </Button>
          </div>
        </div>
      )}

      <div aria-live="polite" className="sr-only">
        {selectedRows.length > 0 ? `${selectedRows.length} selected` : announce}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_26rem]">
        {/* The list. Keys are handled here so they work whenever focus is inside it. */}
        {/* SHIM (issue 432): the package has no list or grid primitive with a key model. The handler sits on a
            wrapper that is not itself a focus stop; the focusable thing is `Table`'s own region. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- see SHIM above */}
        <div role="group" aria-label="Issue list" onKeyDown={onListKeyDown} className="flex min-h-0 min-w-0 flex-col">
          {loading ? (
            <ListSkeleton density={density} />
          ) : rows.length === 0 ? (
            <div>
              <EmptyState
                title={filtered ? 'No matching issues' : 'Inbox zero'}
                description={
                  filtered
                    ? 'Nothing matches the current view and filters.'
                    : 'Every issue is archived. Press UNDO on the last toast or reload.'
                }
                action={filtered ? <Button size="xs" onClick={clearFilters}>Reset filters</Button> : undefined}
              />
            </div>
          ) : (
            <Table
              label="Issues. Use J and K to move, X to select, Enter to open, E to archive."
              appearance="quiet"
              density={density}
              containerClassName="min-h-0 flex-1 overflow-y-auto"
              className="table-fixed md:table-auto"
              aria-rowcount={rows.length + 1}
            >
              <TableHeader className="sticky top-0 z-raised bg-surface-raised">
                <TableRow>
                  <TableHead className="w-14 pr-2 pl-4 md:w-16 md:pl-6">
                    <Checkbox
                      aria-label="Select all issues"
                      checked={allSelected}
                      indeterminate={someSelected}
                      onCheckedChange={(on) => setSelected(on ? new Set(rows.map((r) => r.id)) : new Set())}
                    />
                  </TableHead>
                  <TableHead className="w-10 px-1">Pri</TableHead>
                  <TableHead className="hidden w-24 md:table-cell">ID</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead className="hidden w-32 md:table-cell">Status</TableHead>
                  <TableHead className="hidden w-12 text-center md:table-cell">Who</TableHead>
                  <TableHead className="hidden w-12 text-right lg:table-cell">Notes</TableHead>
                  <TableHead className="hidden w-28 text-right md:table-cell">Updated</TableHead>
                  <TableHead className="w-12 pr-4 md:hidden">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, idx) => {
                  const isSel = selected.has(r.id);
                  const isCur = r.id === cursor;
                  return (
                    <TableRow
                      key={r.id}
                      id={`inbox-row-${r.id}`}
                      aria-rowindex={idx + 2}
                      aria-current={isCur ? 'true' : undefined}
                      data-state={isSel ? 'selected' : undefined}
                      data-cursor={isCur ? 'true' : undefined}
                      onClick={() => {
                        setCursor(r.id);
                        openIssue(r);
                      }}
                      // One mark per state. `Table` draws selection as a 4px accent edge; the cursor
                      // is an inset outline. The open row is the cursor's row wherever the reading
                      // pane shows (J/K open), so it carries no third mark of its own.
                      className={`cursor-pointer ${isCur ? 'outline-2 -outline-offset-2 outline-accent-secondary' : ''}`}
                    >
                      {/* Inset to the page's edge (px-4 / md:px-6), so the list lines up with the header and toolbar above it. */}
                      <TableCell className="pr-2 pl-4 md:pl-6" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          aria-label={`Select ${r.id}`}
                          tabIndex={-1}
                          checked={isSel}
                          onCheckedChange={(on) => toggle(r.id, on)}
                        />
                      </TableCell>
                      <TableCell className={`px-1 font-bold ${PRIORITY_CLASS[r.priority]}`}>{r.priority}</TableCell>
                      <TableCell className="hidden whitespace-nowrap text-content-muted md:table-cell">{r.id}</TableCell>
                      {/* A phone has no room for columns, so the row stacks as a mail client's does: the
                          title over a line of status, id and time. From md the title is one line and
                          those are columns again. */}
                      <TableCell className={`max-w-0 max-md:py-2 ${r.unread ? 'font-bold' : 'text-content-secondary'}`}>
                        <div className="flex items-center gap-2 max-md:items-start">
                          {r.unread ? (
                            <span aria-label="unread" className="shrink-0 font-bold text-accent-primary">
                              ●
                            </span>
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <span className="line-clamp-2 md:block md:truncate">{r.title}</span>
                            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-normal text-content-muted md:hidden">
                              <Badge status accent={STATUS_ACCENT[r.status]} className="whitespace-nowrap border">
                                {r.status}
                              </Badge>
                              <span className="whitespace-nowrap">{r.id}</span>
                              <span className="ml-auto whitespace-nowrap tabular-nums">{stamp(r.updatedMs).slice(0, 6)}</span>
                            </span>
                          </div>
                          {r.labels.map((l) => (
                            <Badge
                              key={l}
                              accent="quiet"
                              className="hidden shrink-0 border px-1.5 py-0 text-[calc(0.65rem+var(--ds-text-boost))] 2xl:inline-flex"
                            >
                              {l}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {/* 1px, as quiet frames are; `Badge` still draws 2px at the quiet weight. */}
                        <Badge status accent={STATUS_ACCENT[r.status]} className="whitespace-nowrap border">
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden text-center text-content-secondary md:table-cell">
                        {r.assignee ?? '--'}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums text-content-muted lg:table-cell">
                        {r.comments}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-right text-xs tabular-nums text-content-muted md:table-cell">
                        {stamp(r.updatedMs)}
                      </TableCell>
                      {/* Touch has no hover and no keys, so a row's actions stay in reach without selecting it. */}
                      <TableCell className="pr-4 pl-0 md:hidden" onClick={(e) => e.stopPropagation()}>
                        <Menu
                          align="end"
                          trigger={
                            <Button variant="bare" square aria-label={`Actions for ${r.id}`}>
                              ⋯
                            </Button>
                          }
                        >
                          {STATUSES.map((st) => (
                            <MenuItem key={st} onClick={() => patch([r.id], { status: st })}>
                              {st}
                            </MenuItem>
                          ))}
                          <MenuSeparator />
                          <MenuItem intent="danger" onClick={() => archive([r.id])}>Archive</MenuItem>
                        </Menu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          {/* Keys, as a status line under the list; not on a phone, which has no keyboard. */}
          <p className="m-0 hidden border-t border-edge-default px-4 py-1 text-xs text-content-muted md:block md:px-6">
            J/K move · X select · Shift+J/K range · Enter open · E archive · / filter · Esc clear
          </p>
        </div>

        {/* Split pane on wide screens; a Drawer below it. */}
        {wide ? (
          <aside
            ref={pane}
            aria-label="Issue detail"
            className="min-h-0 overflow-y-auto border-l strong:border-l-2 border-edge-default strong:border-edge-strong bg-surface-raised"
          >
            {detail}
          </aside>
        ) : (
          <Drawer open={open !== null} onOpenChange={(next) => { if (!next) setOpenId(null); }} title={open ? open.id : 'Issue'}>
            {detail}
          </Drawer>
        )}
      </div>
    </div>
  );
}

function ListSkeleton({ density }: { density: TableDensity }) {
  const h = density === 'compact' ? 'h-5' : 'h-6';
  return (
    <div role="status" aria-label="Loading issues" className="flex flex-col gap-0">
      {Array.from({ length: 12 }, (_, i) => (
        <div
          key={i}
          className={`flex items-center gap-3 border-b border-edge-subtle px-3 ${density === 'compact' ? 'py-2' : 'py-3'}`}
        >
          <Skeleton className="h-4 w-4 shrink-0" />
          <Skeleton className={`${h} w-8 shrink-0`} />
          <Skeleton className={`${h} hidden w-16 shrink-0 md:block`} />
          <Skeleton className={`${h} flex-1`} />
          <Skeleton className={`${h} w-24 shrink-0`} />
        </div>
      ))}
    </div>
  );
}

/** The id of what is attached to the open issue. */
const ATTACHED = 'inbox-attached';

function IssueDetail({
  issue,
  onArchive,
  onPatch,
  attached,
  onAttach,
  onDetach,
}: {
  attached: readonly StagedFile[];
  onAttach: (files: readonly File[]) => void;
  onDetach: (id: string) => void;
  issue: Issue;
  onArchive: () => void;
  onPatch: (c: Partial<Pick<Issue, 'status' | 'priority'>>) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const card = TASKS.find((task) => task.issue === issue.id);
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-content-muted">{issue.id}</p>
          <h3 className="font-display text-lg font-bold leading-tight text-content-primary">
            {issue.title}
          </h3>
        </div>
        <Menu trigger={<Button size="icon" aria-label={`Actions for ${issue.id}`}><MoreIcon /></Button>} align="end">
          {STATUSES.map((s) => (
            <MenuItem key={s} onClick={() => onPatch({ status: s })}>
              Set {s}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem intent="danger" onClick={onArchive}>Archive</MenuItem>
        </Menu>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge status accent={STATUS_ACCENT[issue.status]}>{issue.status}</Badge>
        <Badge accent="quiet">{issue.priority}</Badge>
        {issue.labels.map((l) => (
          <Badge key={l} accent="quiet">{l}</Badge>
        ))}
      </div>

      <Tabs defaultValue="details" variant="underline" accent="primary">
        <TabsList label="Issue sections">
          <TabsTab value="details">Details</TabsTab>
          <TabsTab value="activity">Activity {issue.comments}</TabsTab>
        </TabsList>
        <TabsPanel value="details">
          <dl className="mt-3 grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-content-muted">Assignee</dt>
            <dd>{issue.assignee ?? 'Unassigned'}</dd>
            <dt className="text-content-muted">Updated</dt>
            <dd className="tabular-nums">{stamp(issue.updatedMs)} UTC</dd>
            <dt className="text-content-muted">Comments</dt>
            <dd className="tabular-nums">{issue.comments}</dd>
            {card && (
              <>
                <dt className="text-content-muted">Board</dt>
                <dd><InlineAction href={`/kanban/?item=${card.id}`}>{card.id}</InlineAction></dd>
              </>
            )}
          </dl>
          <p className="mt-3 font-sans text-sm leading-relaxed text-content-secondary">{issue.body}</p>
          <div className="mt-4 grid gap-3">
            <FileDrop ref={field} label="Attachments" multiple onFiles={onAttach} />
            <StagedFiles id={ATTACHED} label={`Attached to ${issue.id}`} files={attached} onRemove={(id) => {
              // The list goes with its last file, and the button that was pressed with it.
              if (attached.length === 1) field.current?.focus();
              onDetach(id);
            }} />
          </div>
        </TabsPanel>
        <TabsPanel value="activity">
          <p className="mt-3 text-sm text-content-muted">
            {issue.comments === 0 ? 'NO ACTIVITY YET.' : `${issue.comments} COMMENTS. THREAD NOT LOADED IN THIS FIXTURE.`}
          </p>
        </TabsPanel>
      </Tabs>
    </div>
  );
}
