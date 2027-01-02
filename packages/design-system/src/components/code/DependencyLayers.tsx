'use client';

import type { HTMLAttributes, RefAttributes } from 'react';
import { dependencyLayers, type DependencyGraph, type DependencyLayer, type DependencyLayerBreak, type DependencyLayerRule } from '../../lib/dependencyGraph';
import { recipe } from '../../lib/recipe';
import { dependencyLayers as dependencyLayersMessages } from '../../messages/en/review';
import type { Labels } from '../../messages/messages';
import type { Noun } from '../../messages/noun';
import { useMessages } from '../LocaleProvider';

/** A layer's box and the space under it, which the lines beside them are drawn to, in sixteenths of a rem. */
const BOX = 48;
const SPACE = 36;
const LANE = 14;
const HEAD = 10;
/** The most room the lines take. Past eight pairs they are nearer to each other, and the boxes keep their width. */
const LANES = 8 * LANE;
/** The boxes grow with the reader's text size, so the drawings beside them are measured in rem too. */
const rem = (size: number) => `${size / 16}rem`;

const layersRecipe = recipe({
  slots: {
    root: '@container min-w-0 type-data text-content-primary',
    rule: 'm-0 pb-3 type-note text-content-secondary',
    broken: 'type-strong text-intent-danger',
    body: 'flex min-w-0 flex-col gap-4 @2xl:flex-row @2xl:gap-6',
    drawing: 'flex min-w-0 flex-1 items-start',
    layers: 'm-0 min-w-0 flex-1 list-none p-0',
    layer: 'm-0 p-0',
    box: 'flex h-12 min-w-0 items-center justify-between gap-3 border border-edge-default strong:border-2 strong:border-edge-strong bg-surface-raised px-3',
    name: 'min-w-0 truncate type-strong',
    count: 'shrink-0 tabular-nums text-content-muted',
    between: 'flex h-9 items-center gap-2 ps-4 tabular-nums text-content-secondary',
    breaks: 'flex min-w-0 flex-col gap-4 @2xl:w-2/5 @2xl:shrink-0',
    pair: 'm-0 pb-1 type-strong text-intent-danger',
    list: 'm-0 flex list-none flex-col gap-1 p-0',
    link: 'm-0 flex min-w-0 items-center justify-between gap-2 border-t border-edge-subtle py-1',
    linkName: 'min-w-0 wrap-anywhere',
    note: 'text-content-muted',
    lines: 'shrink-0 cursor-pointer border border-edge-subtle bg-surface-base px-2 py-1 text-content-secondary hover:border-edge-strong hover:bg-surface-sunken',
    outside: 'm-0 pt-3 type-note text-content-muted',
  },
});

export interface DependencyLayersProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The whole graph, the same one `DependencyCircle` draws. Its groups are the layers. */
  graph: DependencyGraph;
  /** The ids of the groups that are layers, the top one first. Default: every group, in the graph's order. */
  layers?: readonly string[];
  /** `down`, the default, lets a layer use any layer under it. `next` lets it use only the one right under it. */
  rule?: DependencyLayerRule;
  /** What is in a layer: one and several, or a form for each plural category of your language. Default `item` and `items`, which are its messages. */
  noun?: Noun;
  /** Called when the reader asks for the lines behind a link: `from` uses `to`. Adds a "Lines" button to each link that breaks the rule. Show a `DependencyLink` for it. */
  onLinkSelect?: (link: { from: string; to: string }) => void;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'dependencyLayers'>;
}

/**
 * Layers in order, and only the links that break their rule.
 *
 * Most links between layers are as they should be, so they are a number on the way down. The ones
 * that break the rule are drawn, in the danger role, and named: that list is the work to do.
 *
 * It checks the graph it is given, so what the graph leaves out it cannot find. Things in no layer
 * are counted and not checked. To see everything at once, use `DependencyCircle`.
 *
 * @example
 * ```tsx
 * <DependencyLayers graph={graph} layers={['pages', 'features', 'data']} noun={['file', 'files']} />
 * ```
 */
export function DependencyLayers(
  { ref, graph, layers: order, rule = 'down', noun, onLinkSelect, className, labels, ...props }: DependencyLayersProps & RefAttributes<HTMLDivElement>,
) {
  const styles = layersRecipe();
  const messages = useMessages('dependencyLayers', dependencyLayersMessages, labels);
  const { layers, breaks, outside } = dependencyLayers(graph, order, rule);
  const broken = breaks.reduce((sum, pair) => sum + pair.links.length, 0);
  if (!layers.length) {
    return (
      <div ref={ref} data-slot="dependency-layers" {...props} className={styles.root({ className })}>
        <p className={styles.rule()}>{messages.empty}</p>
      </div>
    );
  }
  return (
    <div ref={ref} data-slot="dependency-layers" {...props} className={styles.root({ className })}>
      <p className={styles.rule()}>
        {`${rule === 'next' ? messages.ruleNext : messages.ruleDown} `}
        {broken ? <span className={styles.broken()}>{messages.broken({ count: broken })}</span> : messages.unbroken}
      </p>
      <div className={styles.body()}>
        <div className={styles.drawing()}>
          <ol aria-label={messages.layers} className={styles.layers()}>
            {layers.map((layer, index) => (
              <li key={layer.id} data-slot="dependency-layers-layer" data-id={layer.id} className={styles.layer()}>
                <div className={styles.box()}>
                  <span className={styles.name()}>{layer.label}</span>
                  <span className={styles.count()}>{messages.items({ count: layer.count, noun })}</span>
                </div>
                {index < layers.length - 1 ? (
                  <div className={styles.between()}>
                    <svg aria-hidden="true" width={rem(9)} height={rem(SPACE)} viewBox={`0 0 9 ${SPACE}`} className="shrink-0">
                      {layer.crossing ? <path d={`M4.5 0V${SPACE - 9}`} strokeWidth={1.5} className="stroke-edge-strong" /> : null}
                      {layer.crossing ? <path d={`M0 ${SPACE - 9}h9l-4.5 9Z`} className="fill-edge-strong" /> : null}
                    </svg>
                    {layer.crossing ? messages.down({ count: layer.crossing }) : messages.noneDown}
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
          {breaks.length ? <Breaks layers={layers} breaks={breaks} /> : null}
        </div>
        {breaks.length ? (
          <div className={styles.breaks()}>
            {breaks.map((pair) => (
              <div key={`${pair.from.id}\u0000${pair.to.id}`} data-slot="dependency-layers-break">
                <p className={styles.pair()}>{messages.uses({ from: pair.from.label, to: pair.to.label })}</p>
                <ul aria-label={messages.linksBetween({ from: pair.from.label, to: pair.to.label })} className={styles.list()}>
                  {pair.links.map(({ from, to, inferred }) => {
                    const [user, used] = [from.label ?? from.id, to.label ?? to.id];
                    return (
                      <li key={`${from.id}\u0000${to.id}`} className={styles.link()}>
                        <span className={styles.linkName()}>{messages.uses({ from: user, to: used })}{inferred ? <span className={styles.note()}>{` ${messages.notConfirmed}`}</span> : null}</span>
                        {onLinkSelect ? <button type="button" className={styles.lines()} aria-label={messages.linesWhere({ from: user, to: used })} onClick={() => onLinkSelect({ from: from.id, to: to.id })}>{messages.lines}</button> : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      {outside ? <p className={styles.outside()}>{messages.outside({ count: outside, noun })}</p> : null}
    </div>
  );
}

/** The links that break the rule, one line for each pair of layers. Decoration: the list names them. */
function Breaks({ layers, breaks }: { layers: readonly DependencyLayer[]; breaks: readonly DependencyLayerBreak[] }) {
  const height = layers.length * (BOX + SPACE) - SPACE;
  const level = new Map(layers.map((layer, index) => [layer.id, index]));
  const span = (pair: DependencyLayerBreak) => Math.abs(level.get(pair.from.id)! - level.get(pair.to.id)!);
  // Short ones nearest the boxes, so that they nest and cross as little as they can.
  const drawn = [...breaks].sort((a, b) => span(a) - span(b));
  const lane = Math.min(LANE, LANES / drawn.length);
  const width = HEAD + drawn.length * lane + 2;
  /** Where on a box's side one end of a line is, when several share the box. */
  const y = (layer: DependencyLayer, pair: DependencyLayerBreak) => {
    const here = drawn.filter((other) => other.from === layer || other.to === layer);
    const step = Math.min(12, (BOX - 12) / here.length);
    return level.get(layer.id)! * (BOX + SPACE) + BOX / 2 + (here.indexOf(pair) - (here.length - 1) / 2) * step;
  };
  return (
    <svg aria-hidden="true" data-part="breaks" width={rem(width)} height={rem(height)} viewBox={`0 0 ${width} ${height}`} className="shrink-0">
      {drawn.map((pair, index) => {
        const x = HEAD + (index + 1) * lane - 1;
        const end = y(pair.to, pair);
        return (
          <g key={`${pair.from.id}\u0000${pair.to.id}`} data-from={pair.from.id} data-to={pair.to.id}>
            <path
              d={`M0 ${y(pair.from, pair)}H${x}V${end}H${HEAD - 1}`}
              fill="none"
              strokeWidth={2}
              strokeDasharray={pair.links.every((link) => link.inferred) ? '5 4' : undefined}
              className="stroke-intent-danger"
            />
            <path d={`M0 ${end}l${HEAD} -5v10Z`} className="fill-intent-danger" />
          </g>
        );
      })}
    </svg>
  );
}
