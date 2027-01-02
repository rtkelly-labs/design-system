'use client';

import { flushSync } from 'react-dom';
import { useId, useMemo, useRef, type HTMLAttributes, type KeyboardEvent, type RefAttributes } from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { CHART_TEXT, chartFrame, useChartZoom } from '../hooks/useChartZoom';
import { useRovingFocus } from '../hooks/useRovingFocus';
import { circlePoint, layoutDependencyCircle, linkThickness, type DependencyCircleLink, type DependencyCircleSlot, type DependencyGraph } from '../lib/dependencyGraph';
import { recipe } from '../lib/recipe';
import { dependencyCircle as dependencyCircleMessages } from '../messages/en/observability';
import type { Labels, MessagesOf } from '../messages/messages';
import { useMessages } from './LocaleProvider';
import { DIMMED } from '../constants/drawing';

/** 13-unit Barlow for a node and 14-unit bold for a heading, so a character is about this wide. */
const CHAR = { node: 6.8, group: 7.8 };
/** From the rim to the start of a label. */
const LABEL_GAP = 10;
const LABEL_HEIGHT = 22;
/** A drawing wider than this shrinks no further than it, and scrolls. A narrower one shrinks to fit, until the reader asks for larger text. */
const MIN_WIDTH = 672;

const dependencyCircle = recipe({
  slots: {
    root: '@container min-w-0 type-data text-content-primary',
    body: 'flex min-w-0 flex-col gap-3 @4xl:flex-row @4xl:items-start',
    figure: 'flex min-w-0 flex-1 flex-col gap-3',
    scroll: 'min-w-0 overflow-x-auto',
    canvas: 'mx-auto block h-auto max-w-full',
    item: 'cursor-pointer',
    ring: 'fill-transparent stroke-transparent stroke-2',
    label: 'fill-content-secondary type-note',
    key: 'm-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-content-secondary',
    keyItem: 'm-0 flex items-center gap-2 p-0',
    details: 'flex w-full shrink-0 flex-col gap-3 border border-edge-default strong:border-2 strong:border-edge-strong bg-surface-base p-3 @4xl:w-72',
    name: 'm-0 type-strong wrap-anywhere',
    kind: 'm-0 text-content-muted',
    list: 'm-0 flex list-none flex-col gap-1 p-0',
    link: 'flex min-w-0 flex-1 cursor-pointer items-baseline justify-between gap-2 border border-edge-subtle bg-surface-base px-2 py-1 text-left hover:border-edge-strong hover:bg-surface-raised',
    lines: 'shrink-0 cursor-pointer border border-edge-subtle bg-surface-base px-2 py-1 text-content-secondary hover:border-edge-strong hover:bg-surface-raised',
    clear: 'cursor-pointer self-start border border-edge-default px-2 py-1 hover:bg-surface-raised',
    muted: 'm-0 text-content-muted',
  },
  variants: {
    heading: { true: { label: 'fill-content-primary type-data type-strong' } },
    selected: { true: { label: 'fill-accent-primary', ring: 'stroke-accent-primary' } },
    wide: { true: { canvas: 'min-w-2xl' }, larger: { canvas: 'min-w-4xl' }, whole: { canvas: 'max-w-none' } },
  },
});

type LinkTone = 'plain' | 'selected' | 'mutual';
const STROKE: Record<LinkTone, string> = { plain: 'stroke-edge-default', selected: 'stroke-accent-primary', mutual: 'stroke-intent-danger' };
const FILL: Record<LinkTone, string> = { plain: 'fill-edge-default', selected: 'fill-accent-primary', mutual: 'fill-intent-danger' };

interface Neighbour { id: string; label: string; links: number; inferred: boolean }

function KeyLine({ className, width, dashed = false }: { className: string; width: number; dashed?: boolean }) {
  return (
    <svg width={28} height={12} aria-hidden="true" className="shrink-0">
      <path d="M0 6H28" fill="none" strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined} className={className} />
    </svg>
  );
}

/** Names the marks that are on screen, and no others. */
function CircleKey({ links, mutual, grouped, selecting, messages }: { links: readonly DependencyCircleLink[]; mutual: boolean; grouped: boolean; selecting: boolean; messages: MessagesOf<'dependencyCircle'> }) {
  const styles = dependencyCircle();
  return (
    <ul data-slot="dependency-circle-key" aria-label={messages.key} className={styles.key()}>
      {links.length ? <li className={styles.keyItem()}><KeyLine className={STROKE.plain} width={1.5} /><span dir="auto">{messages.keyUses({ selected: selecting })}</span></li> : null}
      {selecting ? <li className={styles.keyItem()}><KeyLine className={STROKE.selected} width={2} /><span dir="auto">{messages.keySelected}</span></li> : null}
      {mutual ? <li className={styles.keyItem()}><KeyLine className={STROKE.mutual} width={2} /><span dir="auto">{messages.keyMutual}</span></li> : null}
      {links.some((link) => link.inferred) ? <li className={styles.keyItem()}><KeyLine className={STROKE.plain} width={1.5} dashed /><span dir="auto">{messages.keyInferred}</span></li> : null}
      {grouped ? <li className={styles.keyItem()}><KeyLine className="stroke-edge-strong" width={5} /><span dir="auto">{messages.keyGroup}</span></li> : null}
    </ul>
  );
}

export interface DependencyCircleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** What to draw: the things, their groups, and what uses what. */
  graph: DependencyGraph;
  /** The selected node or group id. Controlled when defined; `null` selects nothing. */
  selectedId?: string | null;
  /** The node or group selected on mount when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called with the id a click, Enter or Space selects, or `null` when Escape or the clear button clears it. */
  onSelectedChange?: (id: string | null) => void;
  /**
   * Called when the reader asks for the lines behind a link: `from` uses `to`. Adds a "Lines" button to each
   * neighbour of the selection. With a group selected, the ids are groups'. Show a `DependencyLink` for it.
   */
  onLinkSelect?: (link: { from: string; to: string }) => void;
  /** Accessible name for the drawing. Default: the `title` message, `Dependency circle`. */
  title?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'dependencyCircle'>;
}

/**
 * What uses what, on a circle: every item on the rim beside its group, its links bundled through
 * the middle.
 *
 * It holds more than a map can, up to about a hundred items, and shows where the tangles are. Which
 * item uses which is only readable once something is selected: that dims every other link, puts an
 * arrowhead at the item that is used, and lists both directions as buttons to the neighbour.
 *
 * Two items that use each other are drawn in the danger role with an arrowhead at each end. A link
 * that nothing has confirmed is dashed, which means only that. The key names the marks on screen.
 *
 * The labels are one tab stop. Arrows go round the rim, Home and End go to its ends, Enter or Space
 * selects and Escape clears. It draws in full without client script, selection included.
 */
export function DependencyCircle(
  { ref, graph, selectedId: selectedProp, defaultSelectedId = null, onSelectedChange, onLinkSelect, title, className, labels, ...props }: DependencyCircleProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('dependencyCircle', dependencyCircleMessages, labels);
  const layout = useMemo(() => layoutDependencyCircle(graph), [graph]);
  const { slots, links, arcs, radius } = layout;
  const slotById = useMemo(() => new Map(slots.map((slot) => [slot.id, slot])), [slots]);

  const [selectedRaw, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId, onSelectedChange);
  const selected = selectedRaw === null ? undefined : slotById.get(selectedRaw);
  const { tabStop, moveTo, itemProps } = useRovingFocus<SVGGElement>((activeId) =>
    activeId !== null && slotById.has(activeId) ? activeId : (selected?.id ?? slots[0]?.id ?? null));

  const detailsRef = useRef<HTMLElement>(null);
  /** From the details to a neighbour's. The button that was pressed is about to go, and focus would go with it. */
  const walk = (id: string) => {
    flushSync(() => setSelectedId(id));
    detailsRef.current?.focus();
  };

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const styles = dependencyCircle();
  const zoom = useChartZoom();

  if (!slots.length) {
    return (
      <div ref={ref} data-slot="dependency-circle" {...props} dir="ltr" className={styles.root({ className })}>
        <p dir="auto" className={styles.muted()}>{messages.empty}</p>
      </div>
    );
  }

  /** Is this item the slot, or in the group the slot heads? */
  const covers = (slot: DependencyCircleSlot, id: string) => slot.id === id || (slot.kind === 'group' && slotById.get(id)?.group === slot.id);
  const touches = (slot: DependencyCircleSlot, link: DependencyCircleLink) => covers(slot, link.from) || covers(slot, link.to);

  /** Who is at the other end of a slot's links. A group's neighbours are groups, where they have one. */
  const neighbours = (slot: DependencyCircleSlot, direction: 'uses' | 'usedBy'): Neighbour[] => {
    const found = new Map<string, Neighbour>();
    for (const link of links) {
      const [near, far] = direction === 'uses' ? [link.from, link.to] : [link.to, link.from];
      if (!covers(slot, near) || covers(slot, far)) continue;
      const end = slotById.get(far)!;
      const other = slot.kind === 'group' && end.group !== undefined ? slotById.get(end.group)! : end;
      const seen = found.get(other.id);
      found.set(other.id, { id: other.id, label: other.label, links: (seen?.links ?? 0) + 1, inferred: link.inferred && (seen?.inferred ?? true) });
    }
    return [...found.values()];
  };

  const lit = new Set<string>();
  if (selected) {
    for (const slot of slots) if (covers(selected, slot.id)) lit.add(slot.id);
    for (const link of links) {
      if (!touches(selected, link)) continue;
      lit.add(link.from).add(link.to);
    }
    // A heading stays with any item of its group that is lit.
    for (const id of [...lit]) {
      const group = slotById.get(id)?.group;
      if (group !== undefined) lit.add(group);
    }
  }

  const nodes = slots.filter((slot) => slot.kind === 'node');
  const label = (id: string) => slotById.get(id)!.label;
  const pairs = links.filter((link) => link.mutual && link.from < link.to);
  const summary = [
    messages.summaryCounts({ items: nodes.length, groups: arcs.length, links: links.length }),
    pairs.length ? messages.summaryMutual({ pairs: pairs.map((link) => [label(link.from), label(link.to)] as const) }) : messages.summaryNoMutual,
  ].join(' ');

  const sizeOf = (group: string) => nodes.filter((node) => node.group === group).length;
  const describe = (slot: DependencyCircleSlot) => {
    const uses = neighbours(slot, 'uses').length;
    const usedBy = neighbours(slot, 'usedBy').length;
    return slot.kind === 'group'
      ? messages.group({ name: slot.label, size: sizeOf(slot.id), uses, usedBy })
      : messages.item({ name: slot.label, group: slot.group === undefined ? undefined : label(slot.group), uses, usedBy });
  };

  const onKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
    const step = (by: number) => moveTo(slots[(index + by + slots.length) % slots.length]!.id);
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown': step(1); break;
      case 'ArrowLeft':
      case 'ArrowUp': step(-1); break;
      case 'Home': moveTo(slots[0]!.id); break;
      case 'End': moveTo(slots[slots.length - 1]!.id); break;
      case 'Enter':
      case ' ': setSelectedId(slots[index]!.id); break;
      case 'Escape':
        if (!selected) return;
        setSelectedId(null);
        break;
      default: return;
    }
    event.preventDefault();
  };

  const widthOf = (slot: DependencyCircleSlot) => Math.ceil(slot.label.length * CHAR[slot.kind]) + 10;
  // As far as the labels reach on each side, rather than a square around the longest.
  const reach = slots.map((slot) => circlePoint(slot.angle, radius + LABEL_GAP + widthOf(slot)));
  const edge = radius + LABEL_HEIGHT;
  const left = Math.floor(Math.min(-edge, ...reach.map(({ x }) => x - LABEL_HEIGHT / 2)));
  const top = Math.floor(Math.min(-edge, ...reach.map(({ y }) => y - LABEL_HEIGHT / 2)));
  const width = Math.ceil(Math.max(edge, ...reach.map(({ x }) => x + LABEL_HEIGHT / 2))) - left;
  const height = Math.ceil(Math.max(edge, ...reach.map(({ y }) => y + LABEL_HEIGHT / 2))) - top;

  const drawn = links
    .map((link) => {
      const near = selected !== undefined && touches(selected, link);
      const tone: LinkTone = link.mutual && (!selected || near) ? 'mutual' : near ? 'selected' : 'plain';
      return { link, tone, dimmed: selected !== undefined && !near };
    })
    // Painted last, so nothing crosses over the links that matter.
    .sort((a, b) => Number(a.tone !== 'plain') - Number(b.tone !== 'plain'));

  const direction = (heading: string, items: readonly Neighbour[], none: string, linkTo: (id: string) => { from: string; to: string }) => (
    <div data-part="direction" className="flex flex-col gap-1">
      <p className={styles.kind()}><bdi>{heading}</bdi></p>
      {items.length ? (
        <ul className={styles.list()}>
          {items.map((item) => (
            <li key={item.id} className="m-0 flex gap-1 p-0">
              <button type="button" data-slot="dependency-circle-details-link" className={styles.link()} onClick={() => walk(item.id)}>
                <span className="min-w-0 wrap-anywhere"><bdi>{item.label}</bdi></span>
                {item.links > 1 || item.inferred ? (
                  <span dir="auto" className="shrink-0 text-content-muted">{messages.neighbour({ links: item.links, inferred: item.inferred })}</span>
                ) : null}
              </button>
              {onLinkSelect ? (
                <button
                  type="button"
                  data-slot="dependency-circle-link-lines"
                  className={styles.lines()}
                  aria-label={messages.linesLabel({ from: label(linkTo(item.id).from), to: label(linkTo(item.id).to) })}
                  onClick={() => onLinkSelect(linkTo(item.id))}
                >
                  <bdi>{messages.lines}</bdi>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : <p dir="auto" className={styles.muted()}>{none}</p>}
    </div>
  );

  return (
    <div ref={ref} data-slot="dependency-circle" {...props} dir="ltr" className={styles.root({ className })}>
      <div className={styles.body()}>
        <div className={styles.figure()}>
          <p id={`${uid}-summary`} className="sr-only">{summary}</p>
          <div className={styles.scroll()}>
            <svg
              data-slot="dependency-circle-canvas"
              role="group"
              aria-label={title ?? messages.title}
              aria-describedby={`${uid}-summary`}
              {...chartFrame(zoom, width, height)}
              viewBox={`${left} ${top} ${width} ${height}`}
              className={styles.canvas({ wide: width > MIN_WIDTH ? zoom === 1 || 'larger' : zoom > 1 && 'whole', class: CHART_TEXT })}
            >
              <g data-part="links">
                {drawn.map(({ link, tone, dimmed }) => (
                  <g
                    key={`${link.from}\u0000${link.to}`}
                    data-slot="dependency-circle-link"
                    data-from={link.from}
                    data-to={link.to}
                    data-mutual={link.mutual || undefined}
                    data-inferred={link.inferred || undefined}
                    opacity={dimmed ? DIMMED : undefined}
                  >
                    <path
                      d={link.path}
                      fill="none"
                      strokeWidth={linkThickness(link.weight) + (tone === 'plain' ? 0 : 1)}
                      strokeDasharray={link.inferred ? '5 4' : undefined}
                      className={STROKE[tone]}
                    />
                    {tone === 'plain' ? null : <path d={link.arrow} className={FILL[tone]} />}
                  </g>
                ))}
              </g>
              <g data-part="arcs" fill="none" strokeWidth={5}>
                {arcs.map((arc) => (
                  <path key={arc.group} d={arc.path} className={selected?.id === arc.group ? 'stroke-accent-primary' : 'stroke-edge-strong'} />
                ))}
              </g>
              <g data-part="labels">
                {slots.map((slot, index) => {
                  // The left half reads outwards from the end, so no label is upside down.
                  const flipped = slot.angle > 180;
                  const { x, y } = circlePoint(slot.angle, radius + LABEL_GAP);
                  const boxWidth = widthOf(slot);
                  const variant = { heading: slot.kind === 'group', selected: selected?.id === slot.id };
                  return (
                    <g
                      key={slot.id}
                      {...itemProps(slot.id)}
                      tabIndex={slot.id === tabStop ? 0 : -1}
                      data-slot="dependency-circle-item"
                      data-id={slot.id}
                      data-kind={slot.kind}
                      data-selected={variant.selected || undefined}
                      role="button"
                      aria-pressed={variant.selected}
                      aria-label={describe(slot)}
                      transform={`translate(${x} ${y}) rotate(${Math.round((slot.angle + (flipped ? 90 : -90)) * 100) / 100})`}
                      opacity={selected && !lit.has(slot.id) ? DIMMED : undefined}
                      className={styles.item()}
                      onClick={() => setSelectedId(slot.id)}
                      onKeyDown={(event) => onKeyDown(event, index)}
                    >
                      <rect x={flipped ? -boxWidth + 5 : -5} y={-LABEL_HEIGHT / 2} width={boxWidth} height={LABEL_HEIGHT} className={styles.ring(variant)} />
                      <text y={4.5} textAnchor={flipped ? 'end' : 'start'} className={styles.label(variant)}>{slot.label}</text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
          <CircleKey links={links} mutual={pairs.length > 0} grouped={arcs.length > 0} selecting={selected !== undefined} messages={messages} />
        </div>
        {selected ? (
          <section ref={detailsRef} tabIndex={-1} data-slot="dependency-circle-details" aria-label={messages.details({ name: selected.label })} className={styles.details()}>
            <div>
              <p className={styles.name()}><bdi>{selected.label}</bdi></p>
              <p dir="auto" className={styles.kind()}>
                {selected.kind === 'group' ? messages.groupOf({ size: sizeOf(selected.id) }) : selected.group !== undefined ? messages.inGroup({ group: label(selected.group) }) : null}
              </p>
            </div>
            {direction(messages.uses, neighbours(selected, 'uses'), selected.kind === 'group' ? messages.nothingOutside : messages.nothing, (id) => ({ from: selected.id, to: id }))}
            {direction(messages.usedBy, neighbours(selected, 'usedBy'), selected.kind === 'group' ? messages.nothingOutside : messages.nothing, (id) => ({ from: id, to: selected.id }))}
            <button type="button" className={styles.clear()} onClick={() => { moveTo(selected.id, (node) => node.focus()); setSelectedId(null); }}><bdi>{messages.clear}</bdi></button>
          </section>
        ) : null}
      </div>
    </div>
  );
}
