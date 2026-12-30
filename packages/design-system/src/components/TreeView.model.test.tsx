import { act, fireEvent, render } from '@testing-library/react';
import * as fc from 'fast-check';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TreeView } from './TreeView';
import type { TreeViewItem } from './TreeView';

/**
 * TreeView against a model of a tree of things that can be opened, chosen, ticked and fetched.
 *
 * The model keeps four plain facts: what is in the tree, which branches are open, which item is
 * focused, and which items at the ends are ticked. After every step the tree must show those facts
 * and no others. Random trees, because every ticking bug is about a shape: an empty branch in a
 * branch, a disabled item among ticked ones, a branch whose children come after it was ticked.
 */

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 30);
const TIMEOUT = Math.max(10_000, NUM_RUNS * 250);
const LOADING = 'Loading…';

interface Shape {
  letter: string;
  disabled: boolean;
  /** `far` has children that have not been fetched, and `leaf` cannot have any. */
  inside: 'leaf' | 'far' | Shape[];
}

const letter = fc.constantFrom('a', 'b', 'c');
const { shape } = fc.letrec<{ shape: Shape; list: Shape[] }>((tie) => ({
  shape: fc.record({
    letter,
    disabled: fc.boolean().chain((one) => (one ? fc.boolean() : fc.constant(false))),
    inside: fc.oneof({ maxDepth: 3, depthIdentifier: 'tree' }, fc.constant('leaf' as const), fc.constant('far' as const), tie('list')),
  }),
  list: fc.array(tie('shape'), { maxLength: 3, depthIdentifier: 'tree' }),
}));
const forest = fc.array(shape, { minLength: 1, maxLength: 3 });

/** An item's id is where it is, "0.1.2", so a failure reads as a place in the tree. */
const build = (shapes: readonly Shape[], under = ''): TreeViewItem[] =>
  shapes.map(({ letter: first, disabled, inside }, index) => {
    const id = `${under}${index}`;
    return {
      id,
      label: `${first} ${id}`,
      disabled,
      ...(inside === 'far' ? { hasChildren: true } : inside === 'leaf' ? {} : { children: build(inside, `${id}.`) }),
    };
  });

const every = (items: readonly TreeViewItem[]): TreeViewItem[] => items.flatMap((item) => [item, ...every(item.children ?? [])]);
const parentOf = (id: string) => (id.includes('.') ? id.slice(0, id.lastIndexOf('.')) : undefined);
const leaves = (item: TreeViewItem) => every([item]).filter((at) => !at.children?.length);
const change = (items: readonly TreeViewItem[], id: string, next: Partial<TreeViewItem>): TreeViewItem[] =>
  items.map((item) => (item.id === id ? { ...item, ...next } : item.children ? { ...item, children: change(item.children, id, next) } : item));

type Step =
  | { do: 'key'; key: string }
  | { do: 'wait' }
  | { do: 'click' | 'click the chevron of'; at: number }
  | { do: 'answer'; at: number; with: 'children' | 'nothing' | 'an error' };

const steps: { weight: number; arbitrary: fc.Arbitrary<Step> }[] = [
  { weight: 6, arbitrary: fc.record({ do: fc.constant('key' as const), key: fc.constantFrom('ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End') }) },
  { weight: 4, arbitrary: fc.record({ do: fc.constant('key' as const), key: fc.constantFrom('Enter', ' ') }) },
  { weight: 2, arbitrary: fc.record({ do: fc.constant('key' as const), key: letter }) },
  { weight: 1, arbitrary: fc.constant({ do: 'wait' as const }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constantFrom('click' as const, 'click the chevron of' as const), at: fc.nat(8) }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constant('answer' as const), at: fc.nat(3), with: fc.constantFrom('children' as const, 'nothing' as const, 'an error' as const) }) },
];
const uniform = fc.array(fc.oneof(...steps), { minLength: 3, maxLength: 25 });
const swarm = fc.subarray(steps, { minLength: 2 }).chain((subset) => fc.array(fc.oneof(...subset), { minLength: 3, maxLength: 25 }));

function run(shapes: readonly Shape[], openAtFirst: readonly number[], sequence: readonly Step[], checkable: boolean, owned: 'uncontrolled' | 'controlled') {
  const first = build(shapes);
  const branches = every(first).filter((item) => item.children ?? item.hasChildren);
  const opened = branches.filter((_, index) => openAtFirst.includes(index)).map((item) => item.id);
  const calls = { checked: [] as string[][], asked: [] as string[] };
  let setItems: (items: TreeViewItem[]) => void = () => {};

  function Harness() {
    const [items, set] = useState(first);
    const [checkedIds, setCheckedIds] = useState<readonly string[]>([]);
    const [expandedIds, setExpandedIds] = useState<readonly string[]>(opened);
    setItems = set;
    return (
      <TreeView
        label="Tree"
        items={items}
        checkable={checkable}
        onLoadChildren={(id) => calls.asked.push(id)}
        defaultExpandedIds={opened}
        {...(owned === 'controlled' && { checkedIds, expandedIds, onExpandedChange: setExpandedIds })}
        onCheckedChange={(ids) => { calls.checked.push(ids); setCheckedIds(ids); }}
      />
    );
  }
  const { container, unmount } = render(<Harness />);
  const drawn = () => [...container.querySelectorAll<HTMLElement>('[role="treeitem"]')];

  const model = {
    items: first,
    open: new Set(opened),
    focused: undefined as string | undefined,
    chosen: null as string | null,
    ticked: new Set<string>(),
    /** What has been typed without a pause. Any other key ends it. */
    typed: '',
    checked: 0,
    asked: [] as string[],
    /** The branches on show that say they are waiting. */
    waiting: [] as string[],
  };
  /** What is on show, in order. A branch that is open and not fetched has a line for that in it. */
  const rows = (items = model.items): { id: string; label: string; item?: TreeViewItem }[] =>
    items.flatMap((item) => [
      { id: item.id, label: item.label, item },
      ...(!model.open.has(item.id) ? [] : item.hasChildren && !item.children ? [{ id: `${item.id}.note`, label: item.loadError ?? LOADING }] : rows([...(item.children ?? [])])),
    ]);
  const isBranch = (item?: TreeViewItem) => Boolean(item?.children ?? item?.hasChildren);

  const toggle = (item: TreeViewItem) => {
    if (!model.open.delete(item.id)) model.open.add(item.id);
  };
  const activate = (item?: TreeViewItem) => {
    if (!item) return;
    if (!checkable) {
      if (!item.disabled) model.chosen = item.id;
      if (isBranch(item)) toggle(item);
      return;
    }
    // What is disabled keeps its tick, and so does everything in it.
    const held = every([item]).filter((one) => one.disabled).map((one) => one.id);
    const able = leaves(item).filter((leaf) => !held.some((id) => leaf.id === id || leaf.id.startsWith(`${id}.`)));
    if (item.disabled || able.length === 0) return;
    const all = able.every((leaf) => model.ticked.has(leaf.id));
    for (const leaf of able) {
      if (all) model.ticked.delete(leaf.id);
      else model.ticked.add(leaf.id);
    }
    model.checked += 1;
  };
  const type = (key: string, index: number) => {
    model.typed += key;
    const same = [...model.typed].every((one) => one === key);
    const now = rows();
    const order = [...now.slice(index + (same ? 1 : 0)), ...now.slice(0, index + (same ? 1 : 0))];
    const found = order.find((row) => row.label.toLowerCase().startsWith(same ? key : model.typed));
    if (found) model.focused = found.id;
  };

  let clock = 0;
  let told = 0;
  try {
    for (const step of [null, ...sequence]) {
      if (step?.do === 'wait') {
        clock += 1000;
        model.typed = '';
      } else if (step?.do === 'key') {
        const now = rows();
        const index = now.findIndex((row) => row.id === model.focused);
        if (index < 0) continue;
        const { id, item } = now[index]!;
        const event = new KeyboardEvent('keydown', { key: step.key, bubbles: true, cancelable: true });
        clock += 50;
        Object.defineProperty(event, 'timeStamp', { value: 1_000_000 + clock });
        const to = (row?: { id: string }) => { if (row) model.focused = row.id; };
        const wasOpen = model.open.has(id);
        switch (step.key) {
          case 'ArrowDown': to(now[index + 1]); break;
          case 'ArrowUp': to(now[index - 1]); break;
          case 'Home': to(now[0]); break;
          case 'End': to(now.at(-1)); break;
          case 'ArrowRight':
            if (item && isBranch(item) && !wasOpen) toggle(item);
            else if (wasOpen && now[index + 1]?.id.startsWith(`${id}.`)) to(now[index + 1]);
            break;
          case 'ArrowLeft':
            if (item && wasOpen) toggle(item);
            else if (parentOf(id)) model.focused = parentOf(id);
            break;
          case ' ': if (model.typed) type(' ', index); else activate(item); break;
          case 'Enter': activate(item); break;
          default: type(step.key, index);
        }
        if (step.key.length > 1) model.typed = '';
        fireEvent(document.activeElement!, event);
        expect(event.defaultPrevented, 'a key the tree uses does not scroll the page').toBe(true);
      } else if (step?.do === 'click' || step?.do === 'click the chevron of') {
        const now = rows();
        const row = now[step.at % now.length]!;
        const element = drawn()[step.at % now.length]!;
        const chevron = step.do === 'click the chevron of';
        // A browser focuses what is pressed before the click.
        act(() => element.focus());
        fireEvent.click(chevron ? element.querySelector('[data-slot="tree-view-toggle"]')! : element);
        model.focused = row.id;
        model.typed = '';
        if (chevron && row.item && isBranch(row.item)) toggle(row.item);
        else activate(row.item);
      } else if (step?.do === 'answer') {
        const waiting = every(model.items).filter((item) => item.hasChildren && !item.children);
        const item = waiting[step.at % Math.max(1, waiting.length)];
        if (!item) continue;
        const children = step.with === 'an error' ? undefined : step.with === 'nothing' ? [] : ['a', 'b'].map((one, index) => ({ id: `${item.id}.${index}`, label: `${one} ${item.id}.${index}`, disabled: index === 1 && step.at % 2 === 1 }));
        if (children?.length && model.ticked.delete(item.id)) for (const child of children) model.ticked.add(child.id);
        model.items = change(model.items, item.id, step.with === 'an error' ? { loadError: 'It did not come' } : { children });
        act(() => setItems(model.items));
        if (model.focused === `${item.id}.note` && children) model.focused = item.id;
      }
      // What had focus can have been folded away.
      while (model.focused && !rows().some((row) => row.id === model.focused)) model.focused = parentOf(model.focused);

      const now = rows();
      const elements = drawn();
      const facts = now.map(({ id, label, item }) => {
        const ends = item ? leaves(item) : [];
        const on = ends.filter((end) => model.ticked.has(end.id)).length;
        return {
          id,
          label,
          level: String(id.split('.').length),
          open: item && isBranch(item) ? String(model.open.has(id)) : null,
          busy: item?.hasChildren && !item.children && !item.loadError && model.open.has(id) ? 'true' : null,
          checked: checkable && item ? (on === 0 ? 'false' : on === ends.length ? 'true' : 'mixed') : null,
          chosen: checkable || !item ? null : String(model.chosen === id),
        };
      });
      expect(elements.map((element, index) => ({
        id: now[index]?.id,
        label: element.querySelector('[data-slot="tree-view-label"]')!.textContent,
        level: element.getAttribute('aria-level'),
        open: element.getAttribute('aria-expanded'),
        busy: element.getAttribute('aria-busy'),
        checked: element.getAttribute('aria-checked'),
        chosen: element.getAttribute('aria-selected'),
      }))).toEqual(facts);

      const stops = elements.filter((element) => element.tabIndex === 0);
      expect(stops, 'a tree is one tab stop').toHaveLength(1);
      if (model.focused) {
        expect(now[elements.indexOf(document.activeElement as HTMLElement)]?.id ?? 'nothing in the tree', 'focus').toBe(model.focused);
        expect(stops[0]).toBe(document.activeElement);
      }
      // Asked for once each time it comes on show without its children, whoever opened it.
      const waiting = now.filter(({ id }) => id.endsWith('.note')).map(({ id }) => id.slice(0, -'.note'.length));
      model.asked.push(...waiting.filter((id) => !model.waiting.includes(id)));
      model.waiting = waiting;
      expect(calls.asked).toEqual(model.asked);
      expect(calls.checked).toHaveLength(model.checked);
      if (model.checked > told) expect([...calls.checked.at(-1)!].sort(), 'what the caller is given').toEqual([...model.ticked].sort());
      told = model.checked;
    }
  } finally {
    unmount();
  }
}

describe.each([['checkable', true], ['one chosen', false]] as const)('TreeView model (%s)', (_, checkable) => {
  it.each([
    ['uniform', 'uncontrolled', uniform],
    ['swarm', 'uncontrolled', swarm],
    ['swarm', 'controlled', swarm],
  ] as const)('agrees with the model under %s steps, %s', async (_mix, owned, sequence) => {
    await fc.assert(
      fc.property(forest, fc.subarray([0, 1, 2, 3, 4, 5]), sequence, (shapes, openAtFirst, all) => run(shapes, openAtFirst, all, checkable, owned)),
      { numRuns: NUM_RUNS, verbose: true },
    );
  }, TIMEOUT);
});
