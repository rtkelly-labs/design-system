'use client';

import { forwardRef, useMemo, useRef } from 'react';
import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { ChevronDownIcon, ChevronRightIcon } from '../icons';
import { useControllableState } from '../hooks/useControllableState';
import { nearestShown, useRovingFocus } from '../hooks/useRovingFocus';
import { recipe } from '../lib/recipe';

export interface TreeViewItem {
  /** Unique in the whole tree, not only among its siblings. */
  id: string;
  /** What it is called. Typing the start of it moves the keyboard to it. */
  label: string;
  /** A glyph before the label. Decoration: what it says has to be in the label or the `detail` too. */
  icon?: ReactNode;
  /** A short note at the end of the row: a count, a status. */
  detail?: ReactNode;
  /** Shown, and cannot be chosen. A branch can still be opened. */
  disabled?: boolean;
  /** What is inside it. An empty list is a branch with nothing in it. */
  children?: readonly TreeViewItem[];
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
  /** Merged into the root's classes. */
  className?: string;
}

const treeView = recipe({
  slots: {
    root: 'flex w-full min-w-0 flex-col text-content-primary',
    // Chosen is the edge and the weight, as a selected `Table` row's is; `RunTree` draws its rows the same.
    row:
      'flex min-h-control-sm min-w-0 cursor-pointer items-center gap-1.5 border-l-4 border-transparent pr-2 pl-1 type-data select-none '
      + '[--ds-focus-offset:-2px] hover:bg-surface-raised aria-selected:border-accent-primary aria-selected:type-strong '
      + 'forced-colors:border-l-[Canvas] forced-colors:aria-selected:border-l-[Highlight] '
      + 'aria-disabled:cursor-not-allowed aria-disabled:text-content-muted [@media(any-pointer:coarse)]:min-h-11',
    guide: 'ml-2 w-2 shrink-0 self-stretch border-l border-edge-subtle',
    toggle: 'flex size-4 shrink-0 items-center justify-center text-content-secondary',
    icon: 'flex shrink-0 items-center text-content-secondary',
    label: 'min-w-0 flex-1 truncate',
    detail: 'shrink-0 type-note tabular-nums text-content-muted',
  },
});

interface Row {
  item: TreeViewItem;
  level: number;
  parentId?: string;
  position: number;
  siblings: number;
}

function shownRows(items: readonly TreeViewItem[], open: ReadonlySet<string>, level = 1, parentId?: string): Row[] {
  return items.flatMap((item, index) => [
    { item, level, parentId, position: index + 1, siblings: items.length },
    ...(item.children && open.has(item.id) ? shownRows(item.children, open, level + 1, item.id) : []),
  ]);
}

function parentsOf(items: readonly TreeViewItem[], parentId?: string, into = new Map<string, string | undefined>()) {
  for (const item of items) {
    into.set(item.id, parentId);
    if (item.children) parentsOf(item.children, item.id, into);
  }
  return into;
}

/**
 * Things inside things, opened a branch at a time: files, an outline, a set of
 * nested groups.
 *
 * One item can be chosen. A click on a branch chooses it and opens or closes
 * it; a click on its chevron does only the second. For two fixed levels an
 * `Accordion` or a grouped list is easier to read, for a site's navigation use
 * `DocsSidebar` or `AppSidebarNav`, and for the agents of a run `RunTree`.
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
export const TreeView = forwardRef<HTMLDivElement, TreeViewProps>(function TreeView(
  {
    label,
    items,
    selectedId: selectedProp,
    defaultSelectedId = null,
    onSelectedChange,
    expandedIds: expandedProp,
    defaultExpandedIds = [],
    onExpandedChange,
    className,
    ...props
  },
  ref,
) {
  const [selectedId, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId, onSelectedChange);
  const [expandedIds, setExpandedIds] = useControllableState<readonly string[], string[]>(expandedProp, defaultExpandedIds, onExpandedChange);
  const open = useMemo(() => new Set(expandedIds), [expandedIds]);
  const rows = useMemo(() => shownRows(items, open), [items, open]);
  const parents = useMemo(() => parentsOf(items), [items]);
  const typed = useRef({ text: '', at: 0 });
  const styles = treeView();

  const isShown = (id: string) => rows.some((row) => row.item.id === id);
  const { tabStop, moveTo, itemProps } = useRovingFocus<HTMLDivElement>(
    (activeId) =>
      nearestShown(activeId, isShown, (id) => parents.get(id))
      ?? nearestShown(selectedId, isShown, (id) => parents.get(id))
      ?? rows[0]?.item.id
      ?? null,
  );

  const toggle = ({ id }: TreeViewItem) => setExpandedIds(open.has(id) ? expandedIds.filter((other) => other !== id) : [...expandedIds, id]);
  const activate = (item: TreeViewItem) => {
    if (!item.disabled) setSelectedId(item.id);
    if (item.children) toggle(item);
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

  const onKeyDown = (event: KeyboardEvent, { item, parentId }: Row, index: number) => {
    const isOpen = item.children && open.has(item.id);
    switch (event.key) {
      case 'ArrowDown': moveTo(rows[index + 1]?.item.id); break;
      case 'ArrowUp': moveTo(rows[index - 1]?.item.id); break;
      case 'Home': moveTo(rows[0]?.item.id); break;
      case 'End': moveTo(rows.at(-1)?.item.id); break;
      case 'ArrowRight':
        if (item.children && !isOpen) toggle(item);
        else moveTo(isOpen ? item.children?.[0]?.id : undefined);
        break;
      case 'ArrowLeft':
        if (isOpen) toggle(item);
        else moveTo(parentId);
        break;
      case 'Enter': activate(item); break;
      case ' ':
        // Part of a name being typed, "read me", and otherwise a press.
        if (typed.current.text && event.timeStamp - typed.current.at < 500) typeAhead(' ', index, event.timeStamp);
        else activate(item);
        break;
      default:
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
        typeAhead(event.key, index, event.timeStamp);
    }
    event.preventDefault();
  };

  return (
    <div ref={ref} role="tree" aria-label={label} data-slot="tree-view" className={styles.root({ class: className })} {...props}>
      {rows.map((row, index) => {
        const { item, level, position, siblings } = row;
        return (
          <div
            key={item.id}
            {...itemProps(item.id)}
            role="treeitem"
            tabIndex={item.id === tabStop ? 0 : -1}
            aria-level={level}
            aria-posinset={position}
            aria-setsize={siblings}
            aria-expanded={item.children ? open.has(item.id) : undefined}
            aria-selected={item.id === selectedId}
            aria-disabled={item.disabled || undefined}
            data-slot="tree-view-item"
            className={styles.row()}
            onKeyDown={(event) => onKeyDown(event, row, index)}
            onClick={(event) => {
              if ((event.target as Element).closest('[data-slot="tree-view-toggle"]') && item.children) toggle(item);
              else activate(item);
            }}
          >
            {Array.from({ length: level - 1 }, (_, depth) => (
              <span key={depth} aria-hidden="true" data-slot="tree-view-guide" className={styles.guide()} />
            ))}
            <span aria-hidden="true" data-slot="tree-view-toggle" className={styles.toggle()}>
              {item.children ? open.has(item.id) ? <ChevronDownIcon size="sm" /> : <ChevronRightIcon size="sm" /> : null}
            </span>
            {item.icon ? <span aria-hidden="true" data-slot="tree-view-icon" className={styles.icon()}>{item.icon}</span> : null}
            <span data-slot="tree-view-label" className={styles.label()}>{item.label}</span>
            {item.detail ? <span data-slot="tree-view-detail" className={styles.detail()}>{item.detail}</span> : null}
          </div>
        );
      })}
    </div>
  );
});
