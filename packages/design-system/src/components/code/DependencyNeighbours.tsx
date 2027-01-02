'use client';

import { useMemo, useRef, type HTMLAttributes, type RefAttributes } from 'react';
import { flushSync } from 'react-dom';
import { useControllableState } from '../../hooks/useControllableState';
import { dependencyNeighbours, linkThickness, type DependencyGraph, type DependencyNeighbour } from '../../lib/dependencyGraph';
import { recipe } from '../../lib/recipe';
import { dependencyNeighbours as dependencyNeighboursMessages } from '../../messages/en/review';
import type { Labels } from '../../messages/messages';
import { useLocale, useMessages } from '../LocaleProvider';

/** A row and the space under it. The connectors are drawn to these, so the rows keep them on a wide page. */
const ROW = 32;
const GAP = 4;
const WIDTH = 56;
const HEAD = 9;

const neighbourhood = recipe({
  slots: {
    root: '@container min-w-0 type-data text-content-primary',
    body: 'flex min-w-0 flex-col gap-4 @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_3.5rem_minmax(auto,14rem)_3.5rem_minmax(0,1fr)] @2xl:items-center @2xl:gap-0',
    // The space under a list is as high as its heading, so the list and not the column is centred on the connectors.
    side: 'min-w-0 @2xl:pb-7',
    heading: 'm-0 h-7 text-content-secondary',
    list: 'm-0 flex list-none flex-col gap-1 p-0',
    row: 'm-0 flex min-w-0 gap-1 p-0 @2xl:h-8',
    neighbour: 'flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 border border-edge-default bg-surface-base px-2 py-1 text-start hover:border-edge-strong hover:bg-surface-sunken',
    name: 'min-w-0 wrap-anywhere @2xl:truncate',
    lines: 'shrink-0 cursor-pointer border border-edge-subtle bg-surface-base px-2 py-1 text-content-secondary hover:border-edge-strong hover:bg-surface-sunken',
    connectors: 'hidden @2xl:block',
    centre: 'min-w-0 border-2 border-accent-primary bg-surface-raised px-3 py-2',
    centreName: 'm-0 type-strong wrap-anywhere',
    note: 'm-0 text-content-muted',
    key: 'm-0 mt-4 hidden list-none flex-wrap gap-x-5 gap-y-1 p-0 text-content-secondary @2xl:flex',
    keyItem: 'm-0 flex items-center gap-2 p-0',
  },
  variants: {
    mutual: { true: { neighbour: 'border-intent-danger' } },
  },
});

export interface DependencyNeighboursProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** The whole graph, the same one `DependencyCircle` draws. Only what touches the centre is shown. */
  graph: DependencyGraph;
  /** The id of the node in the middle. Pass it to control it. */
  centreId?: string;
  /** The id in the middle at first, for uncontrolled use. Default: the first node. */
  defaultCentreId?: string;
  /** Called with the id of a neighbour the reader presses, which becomes the centre. */
  onCentreChange?: (id: string) => void;
  /** Called when the reader asks for the lines behind a link: `from` uses `to`. Adds a "Lines" button to each neighbour. Show a `DependencyLink` for it. */
  onLinkSelect?: (link: { from: string; to: string }) => void;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'dependencyNeighbours'>;
}

/**
 * One thing in the middle, what uses it on the left, and what it uses on the right. Press a
 * neighbour to put it in the middle, and so walk through the code.
 *
 * `DependencyCircle` shows everything at once, to find where to look. This shows one step from
 * where you are, with names that can be read, however large the graph is.
 *
 * Two that use each other are in the danger role, joined by a line with a head at each end, and on
 * both sides. A dashed line is a link that nothing has confirmed. In a narrow space the two lists
 * stack around the middle and the lines are left out.
 *
 * @example
 * ```tsx
 * <DependencyNeighbours graph={graph} defaultCentreId="cart" />
 * ```
 */
export function DependencyNeighbours(
  { ref, graph, centreId: centreProp, defaultCentreId, onCentreChange, onLinkSelect, className, labels, ...props }: DependencyNeighboursProps & RefAttributes<HTMLDivElement>,
) {
  const [chosen, setCentreId] = useControllableState<string | null, string>(centreProp, defaultCentreId ?? null, onCentreChange);
  // Read from the graph each time, because the first one may be empty while its data loads.
  const centreId = chosen ?? graph.nodes[0]?.id ?? '';
  const locale = useLocale();
  const around = useMemo(() => dependencyNeighbours(graph, centreId, locale), [graph, centreId, locale]);
  const centreRef = useRef<HTMLDivElement>(null);
  const styles = neighbourhood();
  const messages = useMessages('dependencyNeighbours', dependencyNeighboursMessages, labels);

  if (!around) {
    return (
      <div ref={ref} data-slot="dependency-neighbours" {...props} className={styles.root({ className })}>
        <p className={styles.note()}>{graph.nodes.length ? messages.unknown({ id: centreId }) : messages.empty}</p>
      </div>
    );
  }
  const { node, uses, usedBy } = around;
  const all = [...uses, ...usedBy];

  const walk = (id: string) => {
    // The button that was pressed is about to go, and focus would go with it.
    flushSync(() => setCentreId(id));
    centreRef.current?.focus();
  };

  const side = (heading: string, listLabel: string, items: readonly DependencyNeighbour[], linkTo: (item: DependencyNeighbour) => { from: DependencyNeighbour | typeof node; to: DependencyNeighbour | typeof node }) => (
    <div data-part="side" className={styles.side()}>
      <p className={styles.heading()}>{heading}</p>
      {items.length ? (
        <ul aria-label={listLabel} className={styles.list()}>
          {items.map((item) => {
            const { from, to } = linkTo(item);
            return (
              <li key={item.id} className={styles.row()}>
                <button type="button" data-slot="dependency-neighbours-item" data-id={item.id} data-mutual={item.mutual || undefined} className={styles.neighbour({ mutual: item.mutual })} onClick={() => walk(item.id)}>
                  <span className={styles.name()}>{item.label}</span>
                  {/* Where the lines are drawn they say it, with a head at each end. */}
                  {item.mutual ? <span className="shrink-0 text-content-muted @2xl:sr-only"><span className="sr-only">, </span>{messages.mutual}</span> : null}
                  {item.inferred ? <span className="shrink-0 text-content-muted">{messages.notConfirmed}</span> : null}
                </button>
                {onLinkSelect ? (
                  <button type="button" className={styles.lines()} aria-label={messages.linesWhere({ from: from.label, to: to.label })} onClick={() => onLinkSelect({ from: from.id, to: to.id })}>{messages.lines}</button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : <p className={styles.note()}>{messages.nothing}</p>}
    </div>
  );

  return (
    <div ref={ref} data-slot="dependency-neighbours" {...props} className={styles.root({ className })}>
      <div className={styles.body()}>
        {side(messages.usedBy({ count: usedBy.length }), messages.usedByList({ name: node.label }), usedBy, (item) => ({ from: item, to: node }))}
        <Connectors items={usedBy} towards="centre" className={styles.connectors()} />
        <div ref={centreRef} tabIndex={-1} role="group" aria-label={messages.centre({ name: node.label, uses: uses.length, usedBy: usedBy.length })} data-slot="dependency-neighbours-centre" data-id={node.id} className={styles.centre()}>
          <p className={styles.centreName()}>{node.label}</p>
          {node.group === undefined ? null : <p className={styles.note()}>{messages.inGroup({ group: node.group })}</p>}
        </div>
        <Connectors items={uses} towards="items" className={styles.connectors()} />
        {side(messages.uses({ count: uses.length }), messages.usesList({ name: node.label }), uses, (item) => ({ from: node, to: item }))}
      </div>
      {all.some((item) => item.mutual || item.inferred) ? (
        <ul aria-label={messages.key} className={styles.key()}>
          {all.some((item) => item.mutual) ? <li className={styles.keyItem()}><KeyLine mutual />{messages.keyMutual}</li> : null}
          {all.some((item) => item.inferred) ? <li className={styles.keyItem()}><KeyLine inferred />{messages.keyNotConfirmed}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

/** The lines between one list and the centre. Decoration: the lists say the same. */
function Connectors({ items, towards, className }: { items: readonly DependencyNeighbour[]; towards: 'centre' | 'items'; className: string }) {
  const height = Math.max(items.length * (ROW + GAP) - GAP, ROW);
  const middle = height / 2;
  // Drawn with the list on the left; the other side is the same drawing turned round.
  const flip = towards === 'items';
  const head = (x: number, y: number, by: 1 | -1) => `M${x} ${y}l${-HEAD * by} -4.5v9Z`;
  return (
    <svg aria-hidden="true" data-part="connectors" width={WIDTH} height={height} className={className}>
      <g transform={flip ? `translate(${WIDTH} 0) scale(-1 1)` : undefined}>
        {[...items.map((item, index) => ({ item, y: index * (ROW + GAP) + ROW / 2 }))]
          // Painted last, so nothing crosses over the ones that matter.
          .sort((a, b) => Number(a.item.mutual) - Number(b.item.mutual))
          .map(({ item, y }) => {
            const atList = flip || item.mutual;
            const atCentre = !flip || item.mutual;
            const start = atList ? HEAD : 0;
            const end = WIDTH - (atCentre ? HEAD : 0);
            const bend = WIDTH / 2;
            return (
              <g key={item.id} data-to={item.id}>
                <path
                  d={`M${start} ${y}C${bend} ${y} ${bend} ${middle} ${end} ${middle}`}
                  fill="none"
                  strokeWidth={linkThickness(item.weight) + 0.5}
                  strokeDasharray={item.inferred ? '5 4' : undefined}
                  className={item.mutual ? 'stroke-intent-danger' : 'stroke-edge-strong'}
                />
                <path
                  d={`${atList ? head(0, y, -1) : ''}${atCentre ? head(WIDTH, middle, 1) : ''}`}
                  className={item.mutual ? 'fill-intent-danger' : 'fill-edge-strong'}
                />
              </g>
            );
          })}
      </g>
    </svg>
  );
}

function KeyLine({ mutual = false, inferred = false }: { mutual?: boolean; inferred?: boolean }) {
  return (
    <svg width={34} height={12} aria-hidden="true" className="shrink-0">
      <path d={mutual ? 'M8 6H26' : 'M0 6H34'} fill="none" strokeWidth={2} strokeDasharray={inferred ? '5 4' : undefined} className={mutual ? 'stroke-intent-danger' : 'stroke-edge-strong'} />
      {mutual ? <path d="M0 6l9 -4.5v9ZM34 6l-9 -4.5v9Z" className="fill-intent-danger" /> : null}
    </svg>
  );
}
