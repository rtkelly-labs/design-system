import assert from 'node:assert/strict';
import test from 'node:test';
import * as fc from 'fast-check';
import { byHand, commandsOf } from '../src/apps/desktop/commands.ts';
import { KEYS } from '../src/apps/desktop/keys.ts';
import { drawnRect, frontWindow, openAll, readOpen, spreadOut, writeOpen } from '../src/apps/desktop/windows.ts';
import type { Area, Rect } from '../src/apps/desktop/windows.ts';
import { asPlaced, layout, neighbour, readWorkspaces, reduceDesktop, startWith, tilesOf, windowsHere, windowsIn, writeWorkspaces } from '../src/apps/desktop/workspaces.ts';
import type { Desktop, DesktopAction, Direction, WindowAction } from '../src/apps/desktop/workspaces.ts';

/**
 * What is true of the desktop whatever has been done to it: fast-check makes up
 * lists of actions, and shortens one that breaks a rule to the least that does.
 * `desktop.test.ts` has the examples. `FC_NUM_RUNS=20000` looks for longer.
 */
const holds = <T>(any: fc.Arbitrary<T>, rule: (one: T) => void) =>
  fc.assert(fc.property(any, rule), { numRuns: Number(process.env.FC_NUM_RUNS ?? 200) });

const IDS = [...'abcdefgh'];
const id = fc.constantFrom(...IDS);
/** One past either end too. */
const to = fc.integer({ min: -1, max: 4 });
const area: fc.Arbitrary<Area> = fc.record({ width: fc.integer({ min: 768, max: 2560 }), height: fc.integer({ min: 480, max: 1440 }) });
const rect: fc.Arbitrary<Rect> = fc.record({
  x: fc.integer({ min: 0, max: 2000 }), y: fc.integer({ min: 0, max: 1000 }), width: fc.integer({ min: 360, max: 1600 }), height: fc.integer({ min: 240, max: 1000 }),
});
const windowAction: fc.Arbitrary<WindowAction> = fc.oneof(
  fc.record({ type: fc.constantFrom('open', 'close', 'raise', 'minimise'), id }),
  fc.record({ type: fc.constant('place'), id, rect }),
  fc.record({ type: fc.constant('snap'), id, snap: fc.constantFrom('left', 'right', 'full', null) }),
);
const action: fc.Arbitrary<DesktopAction> = fc.oneof(
  windowAction,
  fc.record({ type: fc.constantFrom('show-desktop', 'tile') }),
  fc.record({ type: fc.constant('float'), area }, { requiredKeys: ['type'] }),
  fc.record({ type: fc.constant('split'), by: fc.double({ min: -1, max: 1, noNaN: true }) }),
  fc.record({ type: fc.constant('swap'), id, with: id }),
  fc.record({ type: fc.constant('go'), to }),
  fc.record({ type: fc.constant('send'), id, to }),
);
/** Half of them have tiles where somebody is, which chance alone seldom leaves. */
const desktop = fc.tuple(fc.array(action, { maxLength: 25 }), fc.boolean(), fc.array(fc.record({ type: fc.constant('minimise'), id }), { maxLength: 2 }))
  .map(([all, tiled, away]) => [...all, ...(tiled ? [{ type: 'tile' } as const] : []), ...away].reduce(reduceDesktop, startWith(openAll(['a', 'b', 'c']))));

const NEAR = 1e-6;
const apart = (all: readonly Rect[]) => all.every((r, i) => all.slice(i + 1).every(
  (o) => r.x + r.width <= o.x + NEAR || o.x + o.width <= r.x + NEAR || r.y + r.height <= o.y + NEAR || o.y + o.height <= r.y + NEAR,
));
const within = (all: readonly Rect[], { width, height }: Area) => all.every(
  (r) => r.x >= 0 && r.y >= 0 && r.width > 0 && r.height > 0 && r.x + r.width <= width + NEAR && r.y + r.height <= height + NEAR,
);
const unique = (all: readonly unknown[]) => new Set(all).size === all.length;
/** Where each window that can be seen is drawn. */
const seen = (one: Desktop, at: Area) => new Map(asPlaced(one, at).filter((w) => !w.minimised).map((w) => [w.id, drawnRect(w, at)]));

function isSound({ windows, splits, at }: Desktop) {
  assert.ok(unique(windows.map((w) => w.id)), 'a window is there once');
  assert.ok(unique(windows.map((w) => w.z)), 'no two are equally in front');
  assert.ok(unique(windows.map((w) => w.turn)), 'no two have the same turn');
  assert.ok([at, ...windows.map((w) => w.workspace)].every((one) => one in splits), 'and every one is in a workspace there is');
  assert.equal(splits.length, 4);
  assert.ok(splits.every((split) => split === null || (split >= 0.2 && split <= 0.8)), 'the first tile keeps enough width to be of use');
}

test('no list of actions breaks the desktop, with windows and workspaces that are not there too', () => holds(desktop, isSound));

test('nothing moves a window in the list, which an iframe would load again for', () => holds(fc.tuple(desktop, action), ([before, one]) => {
  const now = reduceDesktop(before, one).windows.map((w) => w.id);
  const kept = before.windows.map((w) => w.id).filter((was) => now.includes(was));
  assert.deepEqual(now.slice(0, kept.length), kept);
}));

test('what is done to a workspace leaves the windows of the others alone', () => holds(
  fc.tuple(desktop, fc.constantFrom<DesktopAction>({ type: 'show-desktop' }, { type: 'tile' }, { type: 'float' }, { type: 'split', by: 0.1 })),
  ([before, one]) => {
    const others = (all: Desktop) => all.windows.filter((w) => w.workspace !== before.at);
    assert.deepEqual(others(reduceDesktop(before, one)), others(before));
  },
));

test('a window that is opened or sent is in front of somebody, wherever it was', () => holds(fc.tuple(desktop, id, to), ([before, which, place]) => {
  const was = before.windows.find((w) => w.id === which);
  const opened = reduceDesktop(before, { type: 'open', id: which });
  assert.deepEqual([frontWindow(windowsHere(opened))?.id, opened.at], [which, was?.workspace ?? before.at]);
  const sent = reduceDesktop(before, { type: 'send', id: which, to: place });
  if (!was || was.workspace === place || !(place in before.splits)) assert.equal(sent, before);
  else assert.deepEqual([frontWindow(windowsHere(sent))?.id, windowsHere(sent).at(-1)?.id, sent.at], [which, which, place]);
}));

test('a window opens over another only when every step is taken', () => holds(fc.tuple(desktop, id), ([before, fresh]) => {
  if (before.windows.some((w) => w.id === fresh)) return;
  const place = ({ rect: { x, y } }: { rect: Rect }) => `${x} ${y}`;
  const taken = before.windows.map(place);
  const opened = place(reduceDesktop(before, { type: 'open', id: fresh }).windows.at(-1)!);
  if (taken.includes(opened)) assert.ok(openAll(['1', '2', '3', '4', '5', '6']).every((w) => taken.includes(place(w))));
}));

test('tiles fill the desktop and do not overlap, however many there are', () => holds(
  fc.tuple(fc.integer({ min: 1, max: 24 }), fc.double({ min: 0.2, max: 0.8, noNaN: true })),
  ([count, split]) => {
    const tiles = layout(count, split);
    assert.equal(tiles.length, count);
    assert.ok(apart(tiles) && within(tiles, { width: 1, height: 1 }));
    assert.ok(Math.abs(tiles.reduce((sum, t) => sum + t.width * t.height, 0) - 1) < NEAR);
  },
));

test('windows that are tiled are all in view, and stay where they are when they are let go', () => holds(fc.tuple(desktop, area), ([before, at]) => {
  const tiled = reduceDesktop(before, { type: 'tile' });
  const drawn = seen(tiled, at);
  assert.ok(apart([...drawn.values()]) && within([...drawn.values()], at));
  assert.deepEqual(seen(reduceDesktop(tiled, { type: 'float', area: at }), at), drawn);
}));

const WAYS: readonly Direction[] = ['left', 'right', 'up', 'down'];

test('the arrows reach every tile from any other', () => holds(fc.tuple(desktop, area), ([before, at]) => {
  const tiled = reduceDesktop(before, { type: 'tile' });
  const tiles = [...tilesOf(tiled).keys()];
  for (const from of tiles) {
    const reached = new Set([from]);
    for (const one of reached) {
      for (const way of WAYS) {
        const next = neighbour(reduceDesktop(tiled, { type: 'raise', id: one }), at, way);
        if (next) reached.add(next.id);
      }
    }
    assert.equal(reached.size, tiles.length, `from ${from}`);
  }
}));

test('a window moved by hand goes where it was put, and the others stay', () => holds(fc.tuple(desktop, area, windowAction), ([before, at, one]) => {
  if (one.type !== 'place' && one.type !== 'snap') return;
  if (!windowsHere(before).some((w) => w.id === one.id)) return;
  const now = byHand(before, one, at).reduce(reduceDesktop, before);
  const moved = now.windows.find((w) => w.id === one.id)!;
  if (one.type === 'place') assert.deepEqual([moved.rect, moved.snap], [one.rect, null]);
  else assert.equal(moved.snap, one.snap);
  // Among tiles it would be drawn as one of them, wherever it was put.
  if (one.type === 'place' || one.snap === 'left' || one.snap === 'right') assert.equal(tilesOf(now).size, 0);
  const others = (all: Desktop) => [...seen(all, at)].filter(([other]) => other !== one.id);
  assert.deepEqual(others(now), others(before));
}));

test('every key that can be used is in the list of keys, and is for a window that is here', () => holds(fc.tuple(desktop, area), ([before, at]) => {
  const here = windowsHere(before).map((w) => w.id);
  for (const [key, command] of Object.entries(commandsOf(before))) {
    assert.ok(KEYS.some((one) => one.id === key), key);
    const does = command(at);
    if (does && 'id' in does) assert.ok(here.includes(does.id), key);
    if (does) isSound(reduceDesktop(before, does));
  }
}));

test('a link brings the desktop back, and nothing in it is escaped', () => holds(fc.tuple(desktop, area), ([before, at]) => {
  const link = { open: writeOpen(before.windows), workspaces: writeWorkspaces(before) ?? '' };
  assert.equal(new URLSearchParams(link).toString(), `open=${link.open}&workspaces=${link.workspaces}`);
  const back = readWorkspaces(link.workspaces, readOpen(link.open, IDS)!);
  const inOrder = (one: Desktop) => one.splits.map((_, i) => windowsIn(one, i).map(({ id: which, snap, minimised }) => ({ which, snap, minimised })));
  assert.deepEqual([back.at, inOrder(back)], [before.at, inOrder(before)]);
  assert.deepEqual([...seen(back, at).keys()], [...seen(before, at).keys()]);
  assert.deepEqual([writeOpen(back.windows), writeWorkspaces(back) ?? ''], [link.open, link.workspaces]);
}));

test('no link breaks the desktop, or loses a window it opened', () => {
  const part = fc.array(fc.oneof(id, fc.constantFrom('0', '1', '50', '99', '-5', 'min', 'left', 'nope', '')), { maxLength: 6 }).map((all) => all.join('_'));
  const words = fc.oneof(fc.string(), fc.array(part, { maxLength: 7 }).map((all) => all.join('.')));
  holds(fc.tuple(words, words), ([open, workspaces]) => {
    const windows = readOpen(open, IDS)!;
    const read = readWorkspaces(workspaces, windows);
    isSound(read);
    assert.deepEqual(read.windows.map((w) => w.id), windows.map((w) => w.id));
  });
});

test('in the overview every window is inside the desktop with room round it and for its name, and none covers another', () => holds(fc.tuple(desktop, area), ([one, at]) => {
  const frames = spreadOut(asPlaced(one, at), at).map(({ frame }) => ({ ...frame, width: frame.width + 24, height: frame.height + 32 }));
  assert.equal(frames.length, windowsHere(one).length);
  assert.ok(apart(frames) && within(frames, at));
}));
