'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { HTMLAttributes, KeyboardEvent, ReactNode, RefAttributes } from 'react';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, MinusIcon } from '../icons';
import { useControllableState } from '../hooks/useControllableState';
import { nearestShown, useRovingFocus } from '../hooks/useRovingFocus';
import { recipe } from '../lib/recipe';
import { booleanControl } from './booleanControl';
import { useMessages } from './LocaleProvider';
import { treeView as treeViewMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';
import { inlineKey } from '../lib/direction';

export interface TreeViewItem {
  /** Unique in the whole tree, not only among its siblings. */
  id: string;
  /** What it is called. Typing the start of it moves the keyboard to it. */
  label: string;
  /** A glyph before the label. Decoration: what it says has to be in the label or the `detail` too. */
  icon?: ReactNode;
  /** A short note at the end of the row: a count, a status. */
  detail?: ReactNode;
  /**
   * Shown, and cannot be chosen or ticked. A branch can still be opened, and what
   * is in it chosen. Ticking the branch round it leaves everything in it as it was.
   */
  disabled?: boolean;
  /** What is inside it. An empty list is a branch with nothing in it. */
  children?: readonly TreeViewItem[];
  /**
   * There are things inside it that have not been fetched. It is drawn as a
   * branch, `onLoadChildren` is called when it opens, and it says it is loading
   * until it is given `children`.
   */
  hasChildren?: boolean;
  /** Why they could not be fetched, said in their place. Closing and opening the branch asks again. */
  loadError?: string;
}

export interface TreeViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> {
  /** What the tree is of: "Files". Its accessible name. */
  label: string;
  /** The items at the top, each with its own `children`. */
  items: readonly TreeViewItem[];
  /** The chosen item's id. Controlled when defined; `null` is none. */
  selectedId?: string | null;
  /** The item chosen at first, uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called with the id of the item a click, Enter or Space chooses. */
  onSelectedChange?: (id: string | null) => void;
  /** Ids of the open branches. Controlled when defined. */
  expandedIds?: readonly string[];
  /** Ids of the branches open at first, uncontrolled. */
  defaultExpandedIds?: readonly string[];
  /** Called with the ids of the open branches whenever one opens or closes. */
  onExpandedChange?: (ids: string[]) => void;
  /**
   * Called with the id of a branch with `hasChildren` and no `children` when it
   * opens, or is open from the start, to fetch them.
   */
  onLoadChildren?: (id: string) => void;
  /** What an open branch says while its children are being fetched. The `loading` message when left out. */
  loadingText?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'treeView'>;
  /**
   * Any number of items can be ticked, and none chosen: a checkbox on each
   * takes the place of `selectedId`. Ticking a branch ticks everything in it.
   */
  checkable?: boolean;
  /**
   * Ids of the ticked items. Controlled when defined. The id of a branch stands
   * for everything in it, and an id that is not in `items` is kept.
   */
  checkedIds?: readonly string[];
  /** Ids of the items ticked at first, uncontrolled. */
  defaultCheckedIds?: readonly string[];
  /**
   * Called with the ids of the ticked items whenever one changes. They are the
   * items with nothing inside them, and never a branch whose children are here.
   */
  onCheckedChange?: (ids: string[]) => void;
  /** Merged into the root's classes. */
  className?: string;
}

const treeView = recipe({
  slots: {
    root: 'flex w-full min-w-0 flex-col text-content-primary',
    // Chosen is the edge and the weight, as a selected `Table` row's is; `RunTree` draws its rows the same.
    row:
      'flex min-h-control-sm min-w-0 cursor-pointer items-center gap-1.5 border-s-4 border-transparent pe-2 ps-1 type-data select-none '
      + '[--ds-focus-offset:-2px] hover:bg-surface-raised aria-selected:border-accent-primary aria-selected:type-strong '
      + 'forced-colors:border-s-[Canvas] forced-colors:aria-selected:border-s-[Highlight] '
      + 'aria-disabled:cursor-not-allowed aria-disabled:text-content-muted touch-targets:min-h-11',
    guide: 'ms-2 w-2 shrink-0 self-stretch border-s border-edge-subtle',
    toggle: 'flex size-4 shrink-0 items-center justify-center text-content-secondary',
    icon: 'flex shrink-0 items-center text-content-secondary',
    // The box is what a click on the row ticks, so it takes no press of its own.
    check: 'pointer-events-none size-4 [--field-accent:var(--ds-accent-primary)]',
    label: 'min-w-0 flex-1 truncate',
    note: 'min-w-0 flex-1 type-note text-content-muted',
    failed: 'min-w-0 flex-1 type-note text-intent-danger',
    detail: 'shrink-0 type-note tabular-nums text-content-muted',
  },
});

interface Row {
  item: TreeViewItem;
  level: number;
  parentId?: string;
  position: number;
  siblings: number;
  /** Not an item: what an open branch says in place of children that are not here. */
  note?: boolean;
}

const isBranch = (item: TreeViewItem) => Boolean(item.children ?? item.hasChildren);
const isUnloaded = (item: TreeViewItem) => Boolean(item.hasChildren) && !item.children;
const noteId = (id: string) => `${id}\u0000note`;

function shownRows(items: readonly TreeViewItem[], open: ReadonlySet<string>, loadingText: string, level = 1, parentId?: string): Row[] {
  return items.flatMap((item, index) => {
    const row = { item, level, parentId, position: index + 1, siblings: items.length };
    if (!open.has(item.id)) return [row];
    if (!isUnloaded(item)) return [row, ...shownRows(item.children ?? [], open, loadingText, level + 1, item.id)];
    const note = { id: noteId(item.id), label: item.loadError ?? loadingText, loadError: item.loadError, disabled: true };
    return [row, { item: note, level: level + 1, parentId: item.id, position: 1, siblings: 1, note: true }];
  });
}

function parentsOf(items: readonly TreeViewItem[], parentId?: string, into = new Map<string, string | undefined>()) {
  for (const item of items) {
    into.set(item.id, parentId);
    // Kept once the children are here: a reader who was on the line that said so goes back to the branch.
    into.set(noteId(item.id), item.id);
    if (item.children) parentsOf(item.children, item.id, into);
  }
  return into;
}

/** The items a tick is kept on: those with nothing inside them that is here. */
const ends = (item: TreeViewItem): TreeViewItem[] => (item.children?.length ? item.children.flatMap(ends) : [item]);

/** The ends a tick on it reaches. What is disabled keeps its tick, and so does everything in it. */
const canTick = (item: TreeViewItem): string[] =>
  item.disabled ? [] : item.children?.length ? item.children.flatMap(canTick) : [item.id];

/** The ticked ends, with each branch named in `ids` read as everything in it. */
function tickedEnds(items: readonly TreeViewItem[], ids: ReadonlySet<string>, inside = false, into = new Set<string>()) {
  for (const item of items) {
    const on = inside || ids.has(item.id);
    if (item.children?.length) tickedEnds(item.children, ids, on, into);
    else if (on) into.add(item.id);
  }
  return into;
}

/** Every item's box: a branch is ticked when all of it is, and mixed when some is. */
function boxes(items: readonly TreeViewItem[], ticked: ReadonlySet<string>, into = new Map<string, boolean | 'mixed'>()) {
  for (const item of items) {
    if (!item.children?.length) {
      into.set(item.id, ticked.has(item.id));
      continue;
    }
    boxes(item.children, ticked, into);
    const states = new Set(item.children.map((child) => into.get(child.id)!));
    into.set(item.id, states.size === 1 ? [...states][0]! : 'mixed');
  }
  return into;
}

/**
 * Things inside things, opened a branch at a time: files, an outline, a set of
 * nested groups.
 *
 * One item can be chosen. A click on a branch chooses it and opens or closes
 * it; a click on its chevron does only the second. With `checkable` any number
 * can be ticked instead: a click or Space ticks an item, and a branch is ticked
 * with everything in it.
 *
 * A branch too big to send at first takes `hasChildren`, and `onLoadChildren`
 * says when to fetch what is inside it.
 *
 * For two fixed levels an `Accordion` or a grouped list is easier to read, for a
 * site's navigation use `DocsSidebar` or `AppShell`, and for the agents of
 * a run `RunTree`.
 *
 * It is one stop in the tab order. The up and down arrows move, right opens a
 * branch and then goes into it, left closes it and then goes to its parent,
 * Home and End go to the ends, and typing goes to the next label that starts
 * that way. Hand-written on `useRovingFocus`, because Base UI has no tree.
 *
 * ```tsx
 * <TreeView
 *   label="Files"
 *   defaultExpandedIds={['src']}
 *   items={[{ id: 'src', label: 'src', children: [{ id: 'src/index.ts', label: 'index.ts' }] }]}
 *   onSelectedChange={open}
 * />
 * ```
 */
export function TreeView(
  {
    ref,
    label,
    items,
    selectedId: selectedProp,
    defaultSelectedId = null,
    onSelectedChange,
    expandedIds: expandedProp,
    defaultExpandedIds = [],
    onExpandedChange,
    onLoadChildren,
    loadingText: givenLoadingText,
    labels,
    checkable = false,
    checkedIds: checkedProp,
    defaultCheckedIds = [],
    onCheckedChange,
    className,
    ...props
  }: TreeViewProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('treeView', treeViewMessages, labels);
  const loadingText = givenLoadingText ?? messages.loading;
  const [selectedId, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId, onSelectedChange);
  const [expandedIds, setExpandedIds] = useControllableState<readonly string[], string[]>(expandedProp, defaultExpandedIds, onExpandedChange);
  const open = useMemo(() => new Set(expandedIds), [expandedIds]);
  const [checkedIds, setCheckedIds] = useControllableState<readonly string[], string[]>(checkedProp, defaultCheckedIds, onCheckedChange);
  const ticked = useMemo(() => tickedEnds(items, new Set(checkedIds)), [items, checkedIds]);
  const ticks = useMemo(() => boxes(items, ticked), [items, ticked]);
  const rows = useMemo(() => shownRows(items, open, loadingText), [items, open, loadingText]);
  const parents = useMemo(() => parentsOf(items), [items]);
  const typed = useRef({ text: '', at: 0 });
  const styles = treeView();
  const box = booleanControl({ shape: 'box' });

  const isShown = (id: string) => rows.some((row) => row.item.id === id);
  const { tabStop, moveTo, itemProps } = useRovingFocus<HTMLDivElement>(
    (activeId) =>
      nearestShown(activeId, isShown, (id) => parents.get(id))
      ?? nearestShown(selectedId, isShown, (id) => parents.get(id))
      ?? rows[0]?.item.id
      ?? null,
  );

  // Here and not in `toggle`, for a branch that `expandedIds` opens.
  const asked = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const waiting = rows.filter(({ item, note }) => !note && open.has(item.id) && isUnloaded(item)).map(({ item }) => item.id);
    const before = asked.current;
    asked.current = new Set(waiting);
    for (const id of waiting) if (!before.has(id)) onLoadChildren?.(id);
  }, [rows, open, onLoadChildren]);

  const toggle = (item: TreeViewItem) => {
    const { id } = item;
    if (open.has(id)) {
      setExpandedIds(expandedIds.filter((other) => other !== id));
      return;
    }
    setExpandedIds([...expandedIds, id]);
  };
  /** Ticks everything in it that can be, or clears it when that is all ticked already. */
  const tick = (item: TreeViewItem) => {
    const inside = canTick(item);
    if (inside.length === 0) return;
    // An id that is not here can be inside a branch that has not been fetched.
    const next = new Set([...checkedIds.filter((id) => !parents.has(id)), ...ticked]);
    const clear = inside.every((id) => ticked.has(id));
    for (const id of inside) {
      if (clear) next.delete(id);
      else next.add(id);
    }
    setCheckedIds([...next]);
  };
  const activate = (item: TreeViewItem) => {
    if (checkable) {
      tick(item);
      return;
    }
    if (!item.disabled) setSelectedId(item.id);
    if (isBranch(item)) toggle(item);
  };

  /** The next label, going round, that starts with what was typed in the last half second. */
  const typeAhead = (key: string, index: number, at: number) => {
    const text = at - typed.current.at < 500 ? typed.current.text + key : key;
    typed.current = { text, at };
    // One letter, pressed once or over and over, goes to the next row that starts with it.
    const again = Array.from(text).every((letter) => letter === key);
    const wanted = (again ? key : text).toLowerCase();
    const from = again ? index + 1 : index;
    const round = [...rows.slice(from), ...rows.slice(0, from)];
    moveTo(round.find((row) => row.item.label.toLowerCase().startsWith(wanted))?.item.id);
  };

  const onKeyDown = (event: KeyboardEvent, { item, parentId, note }: Row, index: number) => {
    const isOpen = isBranch(item) && open.has(item.id);
    switch (inlineKey(event)) {
      case 'ArrowDown': moveTo(rows[index + 1]?.item.id); break;
      case 'ArrowUp': moveTo(rows[index - 1]?.item.id); break;
      case 'Home': moveTo(rows[0]?.item.id); break;
      case 'End': moveTo(rows.at(-1)?.item.id); break;
      case 'ArrowRight':
        if (isBranch(item) && !isOpen) toggle(item);
        else if (isOpen && rows[index + 1]?.parentId === item.id) moveTo(rows[index + 1]?.item.id);
        break;
      case 'ArrowLeft':
        if (isOpen) toggle(item);
        else moveTo(parentId);
        break;
      case 'Enter': if (!note) activate(item); break;
      case ' ':
        // Part of a name being typed, "read me", and otherwise a press.
        if (typed.current.text && event.timeStamp - typed.current.at < 500) {
          typeAhead(' ', index, event.timeStamp);
          event.preventDefault();
          return;
        }
        if (!note) activate(item);
        break;
      default:
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
        typeAhead(event.key, index, event.timeStamp);
        event.preventDefault();
        return;
    }
    // Any other key ends the name, so a Space after an arrow is a press.
    typed.current.text = '';
    event.preventDefault();
  };

  return (
    <div ref={ref} role="tree" aria-label={label} aria-multiselectable={checkable || undefined} data-slot="tree-view" className={styles.root({ class: className })} {...props}>
      {rows.map((row, index) => {
        const { item, level, position, siblings, note } = row;
        const branch = isBranch(item);
        const checked = checkable && !note ? ticks.get(item.id) : undefined;
        const mark = checked === 'mixed' ? 'data-indeterminate' : checked ? 'data-checked' : 'data-unchecked';
        return (
          <div
            key={item.id}
            {...itemProps(item.id)}
            role="treeitem"
            tabIndex={item.id === tabStop ? 0 : -1}
            aria-level={level}
            aria-posinset={position}
            aria-setsize={siblings}
            aria-expanded={branch ? open.has(item.id) : undefined}
            aria-busy={(branch && open.has(item.id) && isUnloaded(item) && !item.loadError) || undefined}
            aria-selected={checkable || note ? undefined : item.id === selectedId}
            aria-checked={checked}
            aria-disabled={item.disabled || undefined}
            data-slot="tree-view-item"
            className={styles.row()}
            onKeyDown={(event) => onKeyDown(event, row, index)}
            onClick={(event) => {
              typed.current.text = '';
              if ((event.target as Element).closest('[data-slot="tree-view-toggle"]') && branch) toggle(item);
              else if (!note) activate(item);
            }}
          >
            {Array.from({ length: level - 1 }, (_, depth) => (
              <span key={depth} aria-hidden="true" data-slot="tree-view-guide" className={styles.guide()} />
            ))}
            <span aria-hidden="true" data-slot="tree-view-toggle" className={styles.toggle()}>
              {branch ? open.has(item.id) ? <ChevronDownIcon size="sm" /> : <ChevronRightIcon size="sm" /> : null}
            </span>
            {checked === undefined ? null : (
              <span
                aria-hidden="true"
                data-slot="tree-view-check"
                {...{ [mark]: '' }}
                data-disabled={item.disabled ? '' : undefined}
                className={box.control({ class: styles.check() })}
              >
                <span data-disabled={item.disabled ? '' : undefined} className={box.mark()}>
                  {checked === 'mixed' ? <MinusIcon size="sm" /> : checked ? <CheckIcon size="sm" /> : null}
                </span>
              </span>
            )}
            {item.icon ? <span aria-hidden="true" data-slot="tree-view-icon" className={styles.icon()}>{item.icon}</span> : null}
            <span data-slot="tree-view-label" className={!note ? styles.label() : item.loadError ? styles.failed() : styles.note()}>{item.label}</span>
            {item.detail ? <span data-slot="tree-view-detail" className={styles.detail()}>{item.detail}</span> : null}
          </div>
        );
      })}
    </div>
  );
}
