'use client';

import { CheckIcon, ChevronDownIcon, ChevronRightIcon, FailedIcon, HandIcon } from '../icons';
import { useMemo, type HTMLAttributes, type KeyboardEvent, type RefAttributes } from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { nearestShown, useRovingFocus } from '../hooks/useRovingFocus';
import { recipe } from '../lib/recipe';
import { buildRunTree, visibleRunNodes, type RunNode, type RunNodeStatus } from '../lib/runTree';
import { buildTrace, formatTraceCost, formatTraceDuration, formatTraceTokens, type BuildTraceOptions, type TraceModel, type TraceSpanInput } from '../lib/trace';
import { runTree as runTreeMessages } from '../messages/en/traces';
import type { Labels, MessagesOf } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';
import { Spinner } from './Spinner';
import { inlineKey } from '../lib/direction';

/** Which message is the word for a status. */
const STATUS_WORD = { running: 'statusRunning', waiting: 'statusWaiting', done: 'statusDone', failed: 'statusFailed' } as const satisfies Record<RunNodeStatus, keyof MessagesOf<'runTree'>>;

const runTree = recipe({
  slots: {
    root: 'flex min-w-0 flex-col border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base text-content-primary',
    header: 'flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b strong:border-b-2 border-edge-subtle strong:border-edge-strong bg-surface-raised px-3 py-2 type-data',
    // The run's one large figure. It shares a line with the counts, so a heading's size and not a stat's.
    total: 'type-heading-3 tabular-nums leading-none',
    count: 'text-content-muted',
    running: 'inline-flex items-center gap-1.5 text-intent-info',
    // The one emphasised count is the one that needs a person (DESIGN.md §9).
    waiting: 'type-strong text-intent-warning',
    tree: 'flex flex-col py-1',
    row: 'grid cursor-pointer grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-s-4 border-transparent py-1.5 pe-3 ps-2.5 hover:bg-surface-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary',
    who: 'flex min-w-0 items-center gap-1.5',
    guide: 'h-8 w-3 flex-none border-s-2 border-edge-subtle',
    toggle: 'w-4 flex-none text-content-muted',
    label: 'flex min-w-0 flex-col',
    name: 'type-data type-strong',
    model: 'type-code text-content-muted',
    task: 'truncate type-data text-content-secondary',
    state: 'inline-flex items-center gap-1 border border-current px-1.5 type-label whitespace-nowrap',
    money: 'flex min-w-[4.5rem] flex-col items-end',
    cost: 'type-data type-strong',
    time: 'relative type-note tabular-nums text-content-muted',
    folded: 'type-note text-content-muted',
    errors: 'type-note type-strong text-intent-danger',
    empty: 'px-3 py-4 type-data text-content-muted',
  },
  variants: {
    selected: { true: { row: 'border-accent-primary bg-surface-raised' } },
    status: {
      running: { state: 'text-intent-info' },
      waiting: { state: 'text-intent-warning' },
      done: { state: 'text-intent-success' },
      failed: { state: 'text-intent-danger' },
    },
  },
});

export interface RunTreeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** The run's spans, or a model built with `buildTrace`. Only agent spans become rows. */
  spans: readonly TraceSpanInput[] | TraceModel;
  /** Where in-flight spans end, for a live run. Ignored when `spans` is a model. */
  now?: number;
  /** Each span's cost. See `buildTrace`. Ignored when `spans` is a model. */
  price?: BuildTraceOptions['price'];
  /** A numeric attribute holding each span's cost. Ignored when `spans` is a model. */
  costAttribute?: string;
  /** The currency costs are shown in. Default `USD`. */
  currency?: string;
  /** The selected agent's span id. Controlled when defined; `null` selects nothing. */
  selectedId?: string | null;
  /** The agent selected on mount when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called with the span id a click, Enter or Space selects, so a consumer can open that agent's trace beside it. */
  onSelectedChange?: (id: string | null) => void;
  /** Ids of folded agents. Controlled when defined. */
  collapsed?: readonly string[];
  /** Ids folded on mount when uncontrolled. */
  defaultCollapsed?: readonly string[];
  /** Called with the new folded set when a branch is folded or unfolded. */
  onCollapsedChange?: (ids: string[]) => void;
  /** Accessible name for the tree. Default: the `label` message, `Agents`. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'runTree'>;
}

/**
 * An orchestrator and the agents it started, with each branch's status, cost
 * and time (`DESIGN.md` §9). The waterfall answers *when*; this answers *who*.
 *
 * A second view over the same span model: only agent spans become rows, and
 * each agent's own tool and model calls fold into it as counts. Cost and time
 * roll up every branch, folded or not, and a failure anywhere below shows on
 * every ancestor. The header's one emphasised figure is how many agents are
 * waiting on a person.
 *
 * Indented, so it works at any width and matches the tree a screen reader
 * hears: `role="tree"`, `aria-level`, `aria-expanded`, and a hand-rolled
 * roving tabindex (arrows move, Left and Right fold, Home and End jump, Enter
 * or Space selects), per the one-interaction-library rule. The header carries
 * the region's one live mark; the rows hold theirs still (`DESIGN.md` §8).
 */
export function RunTree(
  {
    ref,
    spans,
    now,
    price,
    costAttribute,
    currency,
    selectedId: selectedProp,
    defaultSelectedId = null,
    onSelectedChange,
    collapsed: collapsedProp,
    defaultCollapsed = [],
    onCollapsedChange,
    label,
    labels,
    className,
    ...props
  }: RunTreeProps & RefAttributes<HTMLDivElement>,
) {
  const tree = useMemo(() => buildRunTree(buildTrace(spans, { now, price, costAttribute })), [spans, now, price, costAttribute]);
  const [selectedId, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId, onSelectedChange);
  const [collapsedList, setCollapsedList] = useControllableState<readonly string[], string[]>(collapsedProp, defaultCollapsed, onCollapsedChange);
  const collapsed = useMemo(() => new Set(collapsedList), [collapsedList]);
  const rows = useMemo(() => visibleRunNodes(tree, collapsed), [tree, collapsed]);
  const styles = runTree();
  const messages = useMessages('runTree', runTreeMessages, labels);
  const locale = useLocale();

  // A row hidden by a fold, controlled or not, hands the tab stop to its nearest visible ancestor.
  const { tabStop, moveTo, itemProps } = useRovingFocus<HTMLDivElement>((activeId) =>
    nearestShown(activeId, (id) => rows.some((row) => row.id === id), (id) => tree.byId.get(id)?.parentId)
    ?? (rows.find((row) => row.id === selectedId) ?? rows[0])?.id
    ?? null);
  const toggle = (node: RunNode, open?: boolean) => {
    if (!node.children.length) return;
    const isOpen = !collapsed.has(node.id);
    if (open === isOpen) return;
    setCollapsedList(isOpen ? [...collapsedList, node.id] : collapsedList.filter((id) => id !== node.id));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, node: RunNode) => {
    const index = rows.findIndex((row) => row.id === node.id);
    const open = node.children.length > 0 && !collapsed.has(node.id);
    switch (inlineKey(event)) {
      case 'ArrowDown': moveTo(rows[index + 1]?.id); break;
      case 'ArrowUp': moveTo(rows[index - 1]?.id); break;
      case 'Home': moveTo(rows[0]?.id); break;
      case 'End': moveTo(rows[rows.length - 1]?.id); break;
      case 'ArrowRight':
        if (node.children.length && !open) toggle(node, true);
        else if (open) moveTo(rows[index + 1]?.id);
        else return;
        break;
      case 'ArrowLeft':
        if (open) toggle(node, false);
        else if (node.parentId) moveTo(node.parentId);
        else return;
        break;
      case 'Enter':
      case ' ':
        setSelectedId(node.id);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const { summary } = tree;
  return (
    <div ref={ref} data-slot="run-tree" {...props} className={styles.root({ className })}>
      <div data-slot="run-tree-header" className={styles.header()}>
        {summary.cost !== undefined ? <span data-slot="run-tree-total" className={styles.total()}>{formatTraceCost(summary.cost, currency, locale)}</span> : null}
        <span data-slot="run-tree-count" className={styles.count()}>
          {messages.agents({ count: summary.agents })}
        </span>
        {summary.running ? (
          <span data-slot="run-tree-running" className={styles.running()}>
            <Spinner size="sm" accent="current" label="" aria-hidden="true" />
            {messages.running({ count: summary.running })}
          </span>
        ) : null}
        {summary.waiting ? <span data-slot="run-tree-waiting" className={styles.waiting()}><HandIcon /> {messages.waiting({ count: summary.waiting })}</span> : null}
      </div>
      {rows.length ? (
        <div
          role="tree"
          aria-label={label ?? messages.label}
          data-slot="run-tree-items"
          className={styles.tree()}
        >
          {rows.map((node) => {
            const hasChildren = node.children.length > 0;
            const open = hasChildren && !collapsed.has(node.id);
            const selected = node.id === selectedId;
            return (
              <div
                key={node.id}
                {...itemProps(node.id)}
                tabIndex={node.id === tabStop ? 0 : -1}
                role="treeitem"
                aria-level={node.depth + 1}
                aria-expanded={hasChildren ? open : undefined}
                aria-selected={selected}
                data-slot="run-tree-node"
                data-run-id={node.id}
                data-status={node.status}
                className={styles.row({ selected })}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest('[data-slot="run-tree-toggle"]')) toggle(node);
                  else setSelectedId(node.id);
                }}
                onKeyDown={(event) => onKeyDown(event, node)}
              >
                <span data-slot="run-tree-who" className={styles.who()}>
                  {Array.from({ length: node.depth }, (_, index) => (
                    <span key={index} aria-hidden="true" data-slot="run-tree-guide" className={styles.guide()} />
                  ))}
                  <span aria-hidden="true" data-slot="run-tree-toggle" className={styles.toggle()}>
                    {hasChildren ? open ? <ChevronDownIcon size="sm" /> : <ChevronRightIcon size="sm" /> : null}
                  </span>
                  <span data-slot="run-tree-label" className={styles.label()}>
                    <span>
                      <span data-slot="run-tree-name" className={styles.name()}>{node.name}</span> {node.model ? <span data-slot="run-tree-model" className={styles.model()}>{node.model}</span> : null}
                    </span>{' '}
                    <span data-slot="run-tree-task" className={styles.task()}>
                      {node.task}
                      {node.toolCalls ? ` · ${messages.toolCalls({ count: node.toolCalls })}` : ''}
                      {!open && node.descendants ? <span data-slot="run-tree-folded" className={styles.folded()}> · {messages.folded({ count: node.descendants })}</span> : null}
                      {node.errors ? <span data-slot="run-tree-errors" className={styles.errors()}> · {messages.failedBelow({ count: node.errors })}</span> : null}
                    </span>
                  </span>
                </span>{' '}
                <span data-slot="run-tree-state" className={styles.state({ status: node.status })}>
                  {/* Separate elements, so the flex gap separates mark and word. */}
                  {node.status === 'running' ? <Spinner size="sm" accent="current" still label="" aria-hidden="true" /> : <span>{node.status === 'waiting' ? <HandIcon /> : node.status === 'done' ? <CheckIcon /> : <FailedIcon />}</span>}
                  <span>{messages[STATUS_WORD[node.status]]}</span>
                </span>{' '}
                <span data-slot="run-tree-cost" className={styles.money()}>
                  {node.cost !== undefined ? <span data-slot="run-tree-amount" className={styles.cost()}>{formatTraceCost(node.cost, currency, locale)}</span> : null}{' '}
                  <span data-slot="run-tree-time" className={styles.time()}>
                    {formatTraceDuration(node.duration)}
                    {node.tokens ? ` · ${messages.tokenCount({ count: node.tokens, written: formatTraceTokens(node.tokens) })}` : ''}
                    {/* The row takes its name from its text, because the width decides how much of the task is in it. */}
                    {node.cost !== undefined && node.partial ? <span className="sr-only">{messages.costSoFar}</span> : null}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p data-slot="run-tree-empty" className={styles.empty()}>{messages.empty}</p>
      )}
    </div>
  );
}
