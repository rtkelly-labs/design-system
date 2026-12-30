import { act, cleanup, fireEvent, render } from '@testing-library/react';
import * as fc from 'fast-check';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { AlertList } from '../components/AlertList';
import { DependencyCircle } from '../components/DependencyCircle';
import { RunTree } from '../components/RunTree';
import { ServiceMap } from '../components/ServiceMap';
import { TraceWaterfall } from '../components/TraceWaterfall';

/**
 * Where focus may go, for every component built on `useRovingFocus`.
 *
 * These four lists had four copies of the same code, and each had lost focus or taken it in a way
 * the others did not. So the promises are stated once, about any list whose items come and go, and
 * random sequences of keys, selections, clicks elsewhere, folds and removals are run against all of them:
 *
 * - One item is in the tab order, for as long as there is an item.
 * - A key moves focus from item to item, never out of the list.
 * - New data leaves focus where it is. If it removes the focused item, focus goes to another item.
 */

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 30);
const TIMEOUT = Math.max(10_000, NUM_RUNS * 60);

const IDS = ['a', 'b', 'c', 'd'] as const;
type Id = (typeof IDS)[number];
/** b is in a, c is in b, and d stands alone. */
const PARENT: Partial<Record<Id, Id>> = { b: 'a', c: 'b' };

const spans = (ids: readonly Id[]) =>
  ids.map((id, index) => ({
    id,
    parentId: PARENT[id],
    name: id,
    service: 'web',
    start: index,
    end: 100 - index,
    attributes: { 'gen_ai.operation.name': 'invoke_agent', 'gen_ai.agent.name': id },
  }));

const LISTS: Record<string, { items: string; draw: (ids: readonly Id[], folded: readonly Id[]) => ReactElement }> = {
  AlertList: {
    items: '[data-slot="alert-list-select"]',
    draw: (ids) => (
      <AlertList now={10} onSelectedChange={() => {}} alerts={ids.map((id) => ({ id, name: id, state: 'firing', severity: 'critical', since: 0 }))} />
    ),
  },
  DependencyCircle: {
    items: '[data-slot="dependency-circle-item"]',
    draw: (ids) => (
      <DependencyCircle graph={{ nodes: ids.map((id) => ({ id })), edges: ids.flatMap((from) => (PARENT[from] ? [{ from, to: PARENT[from] }] : [])) }} />
    ),
  },
  RunTree: {
    items: '[role="treeitem"]',
    draw: (ids, folded) => <RunTree spans={spans(ids)} collapsed={folded} />,
  },
  ServiceMap: {
    items: '[data-slot="service-map-node"]',
    draw: (ids) => (
      <ServiceMap
        graph={{
          nodes: ids.map((id) => ({ id, requests: 1, errors: 0, avgDuration: 1 })),
          edges: ids.flatMap((to) => (PARENT[to] && ids.includes(PARENT[to]) ? [{ from: PARENT[to], to, calls: 1, errors: 0, avgDuration: 1 }] : [])),
        }}
      />
    ),
  },
  TraceWaterfall: {
    items: '[role="treeitem"]',
    draw: (ids, folded) => <TraceWaterfall spans={spans(ids)} collapsed={folded} />,
  },
};

type Step =
  | { do: 'key'; key: string }
  | { do: 'focus item' | 'select item'; at: number }
  | { do: 'focus elsewhere' }
  | { do: 'click the page' }
  | { do: 'add or remove'; id: Id }
  | { do: 'fold or unfold'; id: Id };

const steps: { weight: number; arbitrary: fc.Arbitrary<Step> }[] = [
  { weight: 4, arbitrary: fc.record({ do: fc.constant('key' as const), key: fc.constantFrom('ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End') }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constantFrom('focus item' as const, 'select item' as const), at: fc.nat(3) }) },
  { weight: 1, arbitrary: fc.constant({ do: 'focus elsewhere' as const }) },
  { weight: 1, arbitrary: fc.constant({ do: 'click the page' as const }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constant('add or remove' as const), id: fc.constantFrom(...IDS) }) },
  { weight: 2, arbitrary: fc.record({ do: fc.constant('fold or unfold' as const), id: fc.constantFrom('a' as const, 'b' as const) }) },
];

const uniform = fc.array(fc.oneof(...steps), { minLength: 3, maxLength: 25 });
/** A subset per run, so some runs only move focus and change data, with nothing to reset them. */
const swarm = fc
  .subarray(steps, { minLength: 1 })
  .chain((subset) => fc.array(fc.oneof(...subset), { minLength: 3, maxLength: 25 }));

const toggled = <T,>(list: readonly T[], item: T) => (list.includes(item) ? list.filter((at) => at !== item) : [...list, item]);

function run({ items: selector, draw }: (typeof LISTS)[string], steps: readonly Step[]) {
  let ids: readonly Id[] = IDS;
  let folded: readonly Id[] = [];
  const ui = () => <><button type="button">elsewhere</button>{draw(IDS.filter((id) => ids.includes(id)), folded)}</>;
  const { container, rerender, getByText } = render(ui());
  const items = () => [...container.querySelectorAll<HTMLElement | SVGElement>(selector)];
  const isItem = (element: Element | null) => element !== null && element.matches(selector);

  for (const next of steps) {
    const before = document.activeElement;
    const wasInList = isItem(before);
    switch (next.do) {
      case 'key':
        if (!wasInList) continue;
        fireEvent.keyDown(before!, { key: next.key });
        expect(isItem(document.activeElement), 'a key moved focus out of the list').toBe(true);
        break;
      case 'focus item':
        act(() => items()[next.at]?.focus());
        break;
      case 'select item':
        if (items()[next.at]) fireEvent.click(items()[next.at]!);
        break;
      case 'focus elsewhere':
        act(() => getByText('elsewhere').focus());
        break;
      case 'click the page':
        act(() => (before as HTMLElement).blur());
        break;
      default:
        if (next.do === 'add or remove') ids = toggled(ids, next.id);
        else folded = toggled(folded, next.id);
        rerender(ui());
        if (before!.isConnected) expect(document.activeElement, 'new data moved focus').toBe(before);
        else if (items().length) expect(isItem(document.activeElement), 'the focused item went, and focus was lost').toBe(true);
    }
    const stops = items().filter((item) => item.getAttribute('tabindex') === '0');
    expect(stops, 'items in the tab order').toHaveLength(items().length ? 1 : 0);
    if (isItem(document.activeElement)) expect(stops[0]).toBe(document.activeElement);
  }
}

describe('roving focus', () => {
  it('leaves focus with whatever took it in the render that removed the item', () => {
    const { draw, items } = LISTS.AlertList!;
    const ui = (searching: boolean) => <>{searching && <input ref={(input) => input?.focus()} aria-label="search" />}{draw(searching ? ['b'] : ['a', 'b'], [])}</>;
    const { container, rerender, getByLabelText } = render(ui(false));
    act(() => container.querySelector<HTMLElement>(items)!.focus());
    rerender(ui(true));
    expect(document.activeElement).toBe(getByLabelText('search'));
  });

  describe.each([['uniform', uniform], ['swarm', swarm]] as const)('under a %s mix', (_, sequence) => {
    it.each(Object.keys(LISTS))('%s keeps one tab stop, and moves focus only when asked', async (name) => {
      await fc.assert(
        fc.property(sequence, (drawn) => {
          try {
            run(LISTS[name]!, drawn);
          } finally {
            cleanup();
          }
        }),
        { numRuns: NUM_RUNS },
      );
    }, TIMEOUT);
  });

  it('keeps the tab stop with focus on an item whose id is empty', () => {
    const node = (id: string) => ({ id, requests: 1, errors: 0, avgDuration: 1 });
    const { container } = render(<ServiceMap defaultSelectedId="b" graph={{ nodes: [node(''), node('b')], edges: [] }} />);
    const items = [...container.querySelectorAll<SVGElement>(LISTS.ServiceMap!.items)];
    act(() => items.find((item) => item.getAttribute('data-service') === 'b')!.focus());
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement?.getAttribute('tabindex')).toBe('0');
  });
});
