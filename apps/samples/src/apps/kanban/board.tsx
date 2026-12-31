'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { Announcements, CollisionDetection, DragEndEvent, DragOverEvent, DragStartEvent, KeyboardCodes } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Avatar,
  cn,
  Badge,
  Button,
  ButtonGroup,
  DragIcon,
  EmptyState,
  InlineAction,
  Input,
  Menu,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  Modal,
  MoreIcon,
  Progress,
  Select,
  Tag,
  TextArea,
  Toolbar,
  useToast,
} from '@rtkelly-labs/design-system';
import { EdgeRules, PanePager, useScrollCue } from '../scroll-cue';
import { refused, shown } from '../../samples/useDesktop';
import { SAID_ABOVE } from '../../samples/useEmbedded';
import { useLinkedItem } from '../../samples/useLinkedItem';
import {
  ASSIGNEES,
  BOARD,
  COLUMNS,
  INITIAL_ORDER,
  LABELS,
  TASKS,
  formatDue,
  isOverdue,
} from './data';
import type { ColumnId, Priority, Task } from './data';

/* ------------------------------------------------------------------ state */

interface BoardState {
  tasks: Record<string, Task>;
  order: Record<ColumnId, string[]>;
}

const INITIAL: BoardState = {
  tasks: Object.fromEntries(TASKS.map((t) => [t.id, t])),
  order: INITIAL_ORDER,
};

/** Move `id` into `to`, before `beforeId` (or to the end). Pure. */
function place(state: BoardState, id: string, to: ColumnId, beforeId: string | null): BoardState {
  const order = { ...state.order };
  for (const col of COLUMNS) order[col.id] = order[col.id].filter((x) => x !== id);
  const list = [...order[to]];
  const at = beforeId ? list.indexOf(beforeId) : -1;
  if (at === -1) list.push(id);
  else list.splice(at, 0, id);
  order[to] = list;
  return { ...state, order };
}

function columnOf(state: BoardState, id: string): ColumnId {
  return COLUMNS.find((c) => state.order[c.id].includes(id))!.id;
}

const PRIORITY_ACCENT = { P0: 'danger', P1: 'warning', P2: 'info', P3: 'quiet' } as const;

const STRESS_TITLES = [
  'Tighten the retry budget',
  'Regenerate the API client',
  'Fix the off-by-one in the cursor',
  'Document the rollback path',
  'Trim the bundle by one chunk',
];

/* ------------------------------------------------------------------- card */

function CardFace({ task, overdueLabel = true }: { task: Task; overdueLabel?: boolean }) {
  const overdue = task.due !== null && isOverdue(task.due);
  return (
    <>
      <p className="m-0 type-data type-strong break-words text-content-primary">{task.title}</p>
      {task.labels.length > 0 && (
        <ul className="m-0 mt-2 flex list-none flex-wrap gap-1 p-0" aria-label="Labels">
          {task.labels.map((l) => (
            <li key={l}>
              <Tag text={LABELS[l].text} className="px-1.5 py-0.5 text-[calc(0.65rem+var(--ds-text-boost))]" />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 type-note">
        <span className="flex items-center gap-2">
          <Badge accent={PRIORITY_ACCENT[task.priority]} className="px-1.5 py-0 text-[calc(0.65rem+var(--ds-text-boost))]">
            {task.priority}
          </Badge>
          {task.due && (
            <span className={overdue ? 'type-strong text-intent-danger' : 'text-content-secondary'}>
              {overdue && overdueLabel ? 'Late: ' : ''}
              {formatDue(task.due)}
            </span>
          )}
        </span>
        {task.assignee ? (
          <Avatar fallback={task.assignee} alt={`Assigned to ${task.assignee}`} size="sm" />
        ) : (
          <span className="text-content-muted" aria-label="Unassigned">
            --
          </span>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ board */

interface Draft {
  id: string | 'new';
  title: string;
  description: string;
  column: ColumnId;
  priority: Priority;
  assignee: string;
}

export default function KanbanBoard() {
  const [state, setState] = useState<BoardState>(INITIAL);
  const [query, setQuery] = useState('');
  const [who, setWho] = useState('all');
  /** The card being dragged, by pointer or keyboard, and the board as it was when it was picked up. */
  const [active, setActive] = useState<{ id: string; snapshot: BoardState } | null>(null);
  const [live, setLive] = useState('');
  const [adding, setAdding] = useState<ColumnId | null>(null);
  const [addTitle, setAddTitle] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const focusId = useRef<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const setFocusId = (id: string) => {
    focusId.current = id;
    setFocusTick((n) => n + 1);
  };
  const toast = useToast();
  const helpId = useId();
  const counter = useRef(116);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });

  const matches = useCallback(
    (t: Task) => {
      const q = query.trim().toLowerCase();
      if (q && !`${t.id} ${t.title}`.toLowerCase().includes(q)) return false;
      if (who !== 'all' && (who === 'none' ? t.assignee !== null : t.assignee !== who)) return false;
      return true;
    },
    [query, who],
  );

  const visible = useCallback(
    (s: BoardState, col: ColumnId) => s.order[col].filter((id) => matches(s.tasks[id])),
    [matches],
  );

  const total = Object.values(state.order).flat().length;
  const done = state.order.done.length;
  const filtering = query.trim() !== '' || who !== 'all';

  const announce = (msg: string) => setLive(msg);

  /* Restore focus to a card after it has been re-parented by a move. */
  useEffect(() => {
    if (!focusId.current) return;
    document.querySelector<HTMLElement>(`[data-card-focus="${focusId.current}"]`)?.focus();
    focusId.current = null;
  }, [focusTick]);

  const startAdding = (col: ColumnId) => {
    // The field has to be there before it can have focus.
    flushSync(() => setAdding(col));
    document.querySelector<HTMLElement>(`[data-col="${col}"] form input`)?.focus();
  };

  const describe = (s: BoardState, id: string) => {
    const col = columnOf(s, id);
    const vis = visible(s, col);
    const colTitle = COLUMNS.find((c) => c.id === col)!.title;
    return `${id}, ${s.tasks[id].title}, ${colTitle}, position ${vis.indexOf(id) + 1} of ${vis.length}`;
  };

  /**
   * Where a lifted card would land. Within its own column the board is reordered only on the drop,
   * so the position is the one `over` points at, not the card's current index.
   */
  const describeOver = (s: BoardState, id: string, overId: string) => {
    const col = columnOf(s, id);
    const vis = visible(s, col);
    const at = overId !== id && overId in s.tasks && columnOf(s, overId) === col ? vis.indexOf(overId) : -1;
    if (at === -1) return describe(s, id);
    const colTitle = COLUMNS.find((c) => c.id === col)!.title;
    return `${id}, ${s.tasks[id].title}, ${colTitle}, position ${at + 1} of ${vis.length}`;
  };

  /* ------------------------------------------------------------------ drag */

  // A mouse drags after 4px; a touch after a short hold, so a swipe still scrolls the board.
  // The keyboard lifts with space, moves with the arrows, drops with space, cancels with escape;
  // enter stays free to open the card.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: KEYS }),
  );

  /** The column a droppable id names: a column itself, or the column a card is in. */
  const columnAt = (id: string): ColumnId | null =>
    COLUMNS.some((c) => c.id === id) ? (id as ColumnId) : id in stateRef.current.tasks ? columnOf(stateRef.current, id) : null;

  // A pointer released outside every column drops nothing: `closestCorners` alone would still pick
  // the nearest column. The keyboard has no pointer and moves only between droppables.
  const insideBoard: CollisionDetection = (args) => {
    const p = args.pointerCoordinates;
    if (p) {
      const inColumn = COLUMNS.some(({ id }) => {
        const r = args.droppableRects.get(id);
        return r !== undefined && p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
      });
      if (!inColumn) return [];
    }
    return closestCorners(args);
  };

  const onDragStart = ({ active: a }: DragStartEvent) => setActive({ id: String(a.id), snapshot: stateRef.current });

  // Crossing into another column moves the card there at once, so the column makes room for it.
  const onDragOver = ({ active: a, over }: DragOverEvent) => {
    if (!over) return;
    const id = String(a.id);
    const to = columnAt(String(over.id));
    if (!to || to === columnOf(stateRef.current, id)) return;
    const before = String(over.id) === to ? null : String(over.id);
    setState((s) => place(s, id, to, before));
  };

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    const id = String(a.id);
    const picked = active;
    setActive(null);
    if (!over) {
      // Dropped outside the board: undo any column the card crossed into on the way.
      if (picked) setState(picked.snapshot);
      return;
    }
    const s = stateRef.current;
    const col = columnOf(s, id);
    const list = s.order[col];
    const from = list.indexOf(id);
    const to = list.indexOf(String(over.id));
    const next = to === -1 || to === from ? s : { ...s, order: { ...s.order, [col]: arrayMove(list, from, to) } };
    setState(next);
    setFocusId(id);
  };

  const onDragCancel = () => {
    if (active) setState(active.snapshot);
    setActive(null);
  };

  const announcements: Announcements = {
    onDragStart: ({ active: a }) => `Picked up. ${describe(stateRef.current, String(a.id))}.`,
    onDragOver: ({ active: a, over }) => (over ? describeOver(stateRef.current, String(a.id), String(over.id)) : 'Not over a column.'),
    onDragEnd: ({ active: a, over }) => (over ? `Dropped. ${describeOver(stateRef.current, String(a.id), String(over.id))}.` : `Dropped outside the board. ${a.id} returned.`),
    onDragCancel: ({ active: a }) => `Cancelled. ${a.id} returned.`,
  };

  /* --------------------------------------------------------------- mutations */

  const draftOf = (id: string | 'new', column: ColumnId = 'backlog'): Draft => {
    if (id === 'new') return { id, title: '', description: '', column, priority: 'P2', assignee: 'none' };
    const t = stateRef.current.tasks[id];
    return {
      id,
      title: t.title,
      description: t.description,
      column: columnOf(stateRef.current, id),
      priority: t.priority,
      assignee: t.assignee ?? 'none',
    };
  };
  const openDraft = (id: string | 'new', column?: ColumnId) => {
    const next = draftOf(id, column);
    setDraft(next);
    if (id !== 'new') shown(id, next.title);
  };

  const saveDraft = () => {
    if (!draft || draft.title.trim() === '') return;
    const assignee = draft.assignee === 'none' ? null : draft.assignee;
    if (draft.id === 'new') {
      const id = `DS-${counter.current++}`;
      const task: Task = {
        id,
        title: draft.title.trim(),
        description: draft.description,
        assignee,
        priority: draft.priority,
        labels: [],
        due: null,
      };
      setState((s) => place({ ...s, tasks: { ...s.tasks, [id]: task } }, id, draft.column, null));
      announce(`Added ${id} to ${COLUMNS.find((c) => c.id === draft.column)!.title}.`);
    } else {
      setState((s) => {
        const t = { ...s.tasks[draft.id], title: draft.title.trim(), description: draft.description, priority: draft.priority, assignee };
        const moved = columnOf(s, draft.id) !== draft.column;
        const withTask = { ...s, tasks: { ...s.tasks, [draft.id]: t } };
        return moved ? place(withTask, draft.id, draft.column, null) : withTask;
      });
    }
    setDraft(null);
  };

  useLinkedItem((id) => {
    // A deleted card is still a task, for Undo, but is in no column.
    if (draft?.id === id || !COLUMNS.some((col) => stateRef.current.order[col.id].includes(id))) return;
    if (draft) {
      const saved = draftOf(draft.id, draft.column);
      if ((Object.keys(saved) as (keyof Draft)[]).some((key) => saved[key] !== draft[key])) {
        toast.show({ title: `${id} not opened`, description: 'Save or cancel the card that is open first.', intent: 'warning' });
        refused(id);
        return;
      }
    }
    openDraft(id);
  });

  const remove = (id: string) => {
    const before = stateRef.current;
    const title = before.tasks[id].title;
    setState((s) => {
      const order = { ...s.order };
      for (const c of COLUMNS) order[c.id] = order[c.id].filter((x) => x !== id);
      return { ...s, order };
    });
    announce(`Deleted ${id}.`);
    toast.show({
      title: `${id} deleted`,
      description: title,
      intent: 'warning',
      action: { label: 'Undo', onClick: () => setState((current) => {
        if (COLUMNS.some((col) => current.order[col.id].includes(id))) return current;
        const col = columnOf(before, id);
        const following = before.order[col].slice(before.order[col].indexOf(id) + 1);
        const nextId = following.find((candidate) => current.order[col].includes(candidate)) ?? null;
        return place(current, id, col, nextId);
      }) },
    });
  };

  const submitInline = (col: ColumnId) => {
    const title = addTitle.trim();
    if (!title) return;
    const id = `DS-${counter.current++}`;
    const task: Task = { id, title, description: '', assignee: null, priority: 'P2', labels: [], due: null };
    setState((s) => place({ ...s, tasks: { ...s.tasks, [id]: task } }, id, col, null));
    setAddTitle('');
    announce(`Added ${id} to ${COLUMNS.find((c) => c.id === col)!.title}.`);
  };

  const stress = () => {
    const start = counter.current;
    counter.current += 20;
    setState((s) => {
      let next = s;
      for (let n = 0; n < 20; n++) {
        const id = `DS-${start + n}`;
        const task: Task = {
          id,
          title: `${STRESS_TITLES[n % STRESS_TITLES.length]} (${n + 1})`,
          description: '',
          assignee: ASSIGNEES[n % ASSIGNEES.length],
          priority: (['P0', 'P1', 'P2', 'P3'] as const)[n % 4],
          labels: n % 3 === 0 ? ['ui', 'api'] : [],
          due: null,
        };
        next = place({ ...next, tasks: { ...next.tasks, [id]: task } }, id, 'backlog', null);
      }
      return next;
    });
  };

  /* ------------------------------------------------------------------ render */

  const colOptions = COLUMNS.map((c) => ({ label: c.title, value: c.id }));
  const draggedTask = active ? state.tasks[active.id] : null;
  const assigneeOptions = useMemo(
    () => [
      { label: 'All assignees', value: 'all' },
      { label: 'Unassigned', value: 'none' },
      ...ASSIGNEES.map((a) => ({ label: a, value: a })),
    ],
    [],
  );

  const boardRef = useRef<HTMLDivElement>(null);
  const cue = useScrollCue(() => boardRef.current, 'section[data-col]');

  return (
    <main data-type-set="dense" className="min-h-screen bg-surface-base p-4 type-body text-content-primary sm:p-6 print:p-0">
      <header className="mb-4 flex flex-col gap-4 print:mb-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className={SAID_ABOVE}>
            <p className="m-0 type-label text-content-secondary">DS Core</p>
            <h1 className="m-0 type-heading-1">{BOARD}</h1>
          </div>
          <div className="w-full max-w-xs print:max-w-[16rem]">
            <Progress
              label="Done"
              value={done}
              max={total}
              showValue
              accent="success"
            />
          </div>
        </div>
        <Toolbar
          controlSize="sm"
          role="search"
          aria-label="Filter cards"
          className="print:hidden"
          actions={
            <>
              <Button variant="primary" onClick={() => openDraft('new')}>
                New card
              </Button>
              <Button onClick={stress}>Stress +20</Button>
              {filtering && (
                <Button
                  onClick={() => {
                    setQuery('');
                    setWho('all');
                  }}
                >
                  Clear filter
                </Button>
              )}
            </>
          }
        >
          <div className="w-full sm:w-72">
            <Input
              label="Filter"
              labelPlacement="beside"
              type="search"
              placeholder="id or title"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-60">
            <Select label="Assignee" labelPlacement="beside" options={assigneeOptions} value={who} onValueChange={setWho} />
          </div>
        </Toolbar>
      </header>

      <DndContext
        sensors={sensors}
        collisionDetection={insideBoard}
        accessibility={{ announcements, screenReaderInstructions: { draggable: HELP } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <PanePager cue={cue} name={COLUMNS[cue.index].title} noun="column" />
        <div className="relative">
          <EdgeRules cue={cue} />
          <div
            ref={boardRef}
            className={cn(
              'flex items-start gap-4 overflow-x-auto pb-4 print:flex-wrap print:overflow-visible print:pb-0',
              // Mandatory snap re-snaps every programmatic scroll, so auto-scroll could never leave the first column by touch.
              active ? 'snap-none' : 'snap-x snap-mandatory sm:snap-none',
            )}
          >
            {COLUMNS.map((col) => {
              const ids = state.order[col.id];
              const vis = visible(state, col.id);
              const over = active !== null && columnOf(state, active.id) === col.id;
              const wipOver = col.wip !== undefined && ids.length > col.wip;
              const headId = `${helpId}-${col.id}`;
              return (
                <section
                  key={col.id}
                  aria-labelledby={headId}
                  data-col={col.id}
                  className={[
                    'w-full shrink-0 snap-start border-2 bg-surface-sunken sm:w-72 print:w-[48%] print:break-inside-avoid',
                    over ? 'border-accent-primary' : wipOver ? 'border-intent-danger' : 'border-transparent',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-1">
                    <h2 id={headId} className="m-0 type-heading-4">
                      {col.title}
                    </h2>
                    <span
                      className={['type-label tabular-nums', wipOver ? 'text-intent-danger' : 'text-content-secondary'].join(' ')}
                      aria-label={
                        col.wip !== undefined
                          ? `${ids.length} of ${col.wip} work in progress limit${wipOver ? ', exceeded' : ''}`
                          : `${ids.length} cards`
                      }
                    >
                      {col.wip !== undefined ? `${ids.length}/${col.wip}${wipOver ? ' over' : ''}` : ids.length}
                    </span>
                  </div>
                  <SortableContext id={col.id} items={vis} strategy={verticalListSortingStrategy}>
                    <CardList column={col.id}>
                      {vis.length === 0 && (
                        <li className="list-none">
                          {filtering && ids.length > 0 ? (
                            <p className="m-0 type-note text-content-muted">{ids.length} hidden by filter</p>
                          ) : (
                            <EmptyState title="No cards" description="Drop a card here or add one." headingLevel={3} />
                          )}
                        </li>
                      )}
                      {vis.map((id) => (
                        <CardItem
                          key={id}
                          task={state.tasks[id]}
                          column={col.id}
                          onOpen={() => openDraft(id)}
                          onMove={(to) => {
                            const next = place(stateRef.current, id, to, null);
                            setState(next);
                            announce(`Moved. ${describe(next, id)}.`);
                          }}
                          onDelete={() => remove(id)}
                        />
                      ))}
                    </CardList>
                  </SortableContext>
                  <div className="border-t-2 border-edge-subtle p-3 print:hidden">
                    {adding === col.id ? (
                      <form
                        className="flex flex-col gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          submitInline(col.id);
                        }}
                      >
                        <Input
                          label="Card title"
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setAdding(null);
                              setAddTitle('');
                            }
                          }}
                          value={addTitle}
                          onChange={(e) => setAddTitle(e.target.value)}
                        />
                        <ButtonGroup className="gap-2">
                          <Button type="submit" size="sm" variant="primary">
                            Add
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setAdding(null);
                              setAddTitle('');
                            }}
                          >
                            Done
                          </Button>
                        </ButtonGroup>
                      </form>
                    ) : (
                      <Button size="xs" onClick={() => startAdding(col.id)}>
                        Add card
                      </Button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        <DragOverlay>
          {draggedTask && (
            <div className="border-2 border-accent-primary bg-surface-raised p-3 shadow-hard-lg">
              <CardFace task={draggedTask} overdueLabel={false} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <div role="status" aria-live="assertive" aria-atomic="true" className="sr-only">
        {live}
      </div>

      <Modal
        open={draft !== null}
        onOpenChange={(next) => { if (!next) setDraft(null); }}
        title={draft?.id === 'new' ? 'New card' : `Edit ${draft?.id ?? ''}`}
        footer={
          <div className="flex w-full flex-wrap justify-between gap-2">
            {draft && draft.id !== 'new' ? (
              <Button
                variant="danger"
                onClick={() => {
                  remove(draft.id);
                  setDraft(null);
                }}
              >
                Delete
              </Button>
            ) : (
              <span />
            )}
            <span className="flex gap-2">
              <Button onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={saveDraft} disabled={!draft || draft.title.trim() === ''}>
                Save
              </Button>
            </span>
          </div>
        }
      >
        {draft && (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveDraft();
            }}
          >
            <Input
              label="Title"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              error={draft.title.trim() === '' ? 'A card needs a title' : undefined}
            />
            <TextArea
              label="Description"
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
            {state.tasks[draft.id]?.issue && (
              <p className="m-0 type-body text-content-secondary">
                Made from <InlineAction href={`/inbox/?item=${state.tasks[draft.id].issue}`}>{state.tasks[draft.id].issue}</InlineAction> in the inbox
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Select
                label="Column"
                options={colOptions}
                value={draft.column}
                onValueChange={(v) => setDraft({ ...draft, column: v as ColumnId })}
              />
              <Select
                label="Priority"
                options={(['P0', 'P1', 'P2', 'P3'] as const).map((p) => ({ label: p, value: p }))}
                value={draft.priority}
                onValueChange={(v) => setDraft({ ...draft, priority: v as Priority })}
              />
              <Select
                label="Assignee"
                options={[{ label: 'None', value: 'none' }, ...ASSIGNEES.map((a) => ({ label: a, value: a }))]}
                value={draft.assignee}
                onValueChange={(v) => setDraft({ ...draft, assignee: v })}
              />
            </div>
          </form>
        )}
      </Modal>
    </main>
  );
}

/* ------------------------------------------------------------- card item */

const HELP =
  'Press space to lift a card, arrow keys to move it between positions and columns, space to drop, escape to cancel. Press enter to open the card.';

/** Space lifts and drops; enter is left to open the card. */
const KEYS: KeyboardCodes = { start: ['Space'], cancel: ['Escape'], end: ['Space'] };

/** A column's list, which takes a card even when it is empty. */
function CardList({ column, children }: { column: ColumnId; children: ReactNode }) {
  const { setNodeRef } = useDroppable({ id: column });
  return (
    <ul
      ref={setNodeRef}
      className="m-0 flex max-h-[62vh] min-h-16 list-none flex-col gap-3 overflow-y-auto p-3 print:max-h-none print:overflow-visible"
    >
      {children}
    </ul>
  );
}

interface CardItemProps {
  task: Task;
  column: ColumnId;
  onOpen: () => void;
  onMove: (to: ColumnId) => void;
  onDelete: () => void;
}

function CardItem({ task, column, onOpen, onMove, onDelete }: CardItemProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="list-none select-none"
    >
      <div
        className={[
          'border p-3 transition-shadow motion-reduce:transition-none print:break-inside-avoid',
          // The card's place in the list while it is lifted: the overlay carries the card itself.
          isDragging ? 'border-2 border-dashed border-accent-primary bg-transparent [&>*]:invisible' : 'border-edge-default bg-surface-raised',
        ].join(' ')}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 type-note text-content-muted">
            <span className="cursor-grab px-1 type-strong" aria-hidden="true">
              <DragIcon />
            </span>
            {task.id}
          </span>
          <span className="print:hidden">
            <Menu
              align="end"
              trigger={
                <Button size="icon" className="border-transparent" aria-label={`Actions for ${task.id}`}>
                  <MoreIcon />
                </Button>
              }
            >
              <MenuItem onClick={onOpen}>Edit</MenuItem>
              <MenuSeparator />
              <MenuRadioGroup label="Move to" value={column} onValueChange={(v) => onMove(v as ColumnId)}>
                {COLUMNS.map((c) => (
                  <MenuRadioItem key={c.id} value={c.id}>
                    {c.title}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
              <MenuSeparator />
              <MenuItem intent="danger" onClick={onDelete}>
                Delete
              </MenuItem>
            </Menu>
          </span>
        </div>
        <div
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          role="button"
          tabIndex={0}
          data-card-focus={task.id}
          aria-roledescription="draggable card"
          onKeyDown={(e: ReactKeyboardEvent<HTMLElement>) => {
            if (e.key === 'Enter' && !isDragging) {
              e.preventDefault();
              onOpen();
              return;
            }
            listeners?.onKeyDown?.(e);
          }}
          onClick={onOpen}
          className="cursor-pointer touch-manipulation outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-primary"
        >
          <CardFace task={task} />
        </div>
      </div>
    </li>
  );
}
