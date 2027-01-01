import assert from 'node:assert/strict';
import test from 'node:test';
import * as fc from 'fast-check';
import { byHand, commandsOf } from '../src/apps/desktop/commands.ts';
import { KEYS } from '../src/apps/desktop/keys.ts';
import { layoutOf, screenOf } from '../src/apps/desktop/screen.ts';
import type { Screen } from '../src/apps/desktop/screen.ts';
import { REACH, frontWindow, openAll, readOpen, settle, spreadOut, writeOpen } from '../src/apps/desktop/windows.ts';
import type { Area, Rect } from '../src/apps/desktop/windows.ts';
import { asPlaced, layout, neighbour, placesOf, readWorkspaces, reduceDesktop, startWith, tilesOf, windowsHere, windowsIn, writeWorkspaces } from '../src/apps/desktop/workspaces.ts';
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
const browser = fc.record({ width: fc.integer({ min: 320, max: 2560 }), height: fc.integer({ min: 320, max: 1600 }), touch: fc.boolean() });
const screen = browser.map((one) => screenOf(layoutOf(one), one));
/** One with windows, and not one app at a time. */
const area = screen.filter((one) => one.layout !== 'phone');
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
const seen = placesOf;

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
  fc.tuple(fc.integer({ min: 1, max: 24 }), fc.double({ min: 0.2, max: 0.8, noNaN: true }), fc.boolean()),
  ([count, split, upright]) => {
    const tiles = layout(count, split, upright);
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
  const tiles = [...tilesOf(tiled, at).keys()];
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
  if (one.type === 'place' || one.snap === 'left' || one.snap === 'right') assert.equal(tilesOf(now, at).size, 0);
  const others = (all: Desktop) => [...seen(all, at)].filter(([other]) => other !== one.id);
  assert.deepEqual(others(now), others(before));
}));

test('every key that can be used is in the list of keys, and is for a window that is here', () => holds(fc.tuple(desktop, screen), ([before, at]) => {
  const here = windowsHere(before).map((w) => w.id);
  for (const [key, command] of Object.entries(commandsOf(before, at))) {
    assert.ok(KEYS.some((one) => one.id === key), key);
    const does = command();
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

test('in the overview every window is inside the desktop with room round it and for its name, and none covers another', () => holds(fc.tuple(desktop, screen), ([one, at]) => {
  const frames = spreadOut(asPlaced(one, at), at).map(({ frame }) => ({ ...frame, width: frame.width + 24, height: frame.height + 32 }));
  assert.equal(frames.length, windowsHere(one).length);
  assert.ok(apart(frames) && within(frames, at));
}));

test('a phone and a tablet are the same thing when they are turned', () => {
  const side = fc.tuple(fc.integer({ min: 320, max: 1400 }), fc.integer({ min: 320, max: 1400 })).map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const);
  const turned = ([short, long]: readonly [number, number]) => [layoutOf({ width: short, height: long, touch: true }), layoutOf({ width: long, height: short, touch: true })];
  holds(side.filter(([short, long]) => short < 480 && long < 1000), (one) => assert.deepEqual(turned(one), ['phone', 'phone']));
  holds(side.filter(([short]) => short >= 768), (one) => assert.deepEqual(turned(one), ['tablet', 'tablet']));
});

test('a phone shows the front app and nothing else, over all of the screen', () => holds(fc.tuple(desktop, screen), ([one, at]) => {
  if (at.layout !== 'phone') return;
  const front = frontWindow(windowsHere(one));
  assert.deepEqual([...placesOf(one, at)], front ? [[front.id, { x: 0, y: 0, width: at.width, height: at.height }]] : []);
}));

test('with windows, every one here that is not minimised can be seen: on a tablet all of it, elsewhere its title', () => holds(fc.tuple(desktop, area), ([one, at]) => {
  const places = placesOf(one, at);
  assert.deepEqual([...places.keys()], windowsHere(one).filter((w) => !w.minimised).map((w) => w.id));
  if (at.layout === 'tablet') return assert.ok(within([...places.values()], at));
  for (const { x, y, width } of places.values()) assert.ok(x <= at.width - REACH.x && x + width >= REACH.x && y >= 0 && y <= at.height - REACH.y);
}));

test('a window is put where it may be, and once there is not moved again', () => holds(fc.tuple(rect, screen), ([one, at]) => {
  const put = settle(one, at);
  assert.deepEqual(settle(put, at), put);
  if (at.layout !== 'desktop') assert.ok(within([put], at));
}));

/** What a phone can do to the windows, by its bar, its keys and its overview. */
const onPhone: fc.Arbitrary<(at: Desktop, phone: Screen) => DesktopAction | null> = fc.oneof(
  fc.record({ type: fc.constantFrom('open', 'close'), id }).map((one) => () => one),
  fc.nat().map((n) => (one: Desktop, phone: Screen) => {
    const all = Object.values(commandsOf(one, phone));
    return all.length > 0 ? all[n % all.length]!() : null;
  }),
);

test('what is done on a phone leaves every window where it was, for when the screen is larger again', () => {
  const phone = screenOf('phone', { width: 390, height: 700 });
  const kept = ({ windows, splits }: Desktop) => ({ splits, places: new Map(windows.map(({ id: which, rect: at, snap, workspace, turn }) => [which, { at, snap, workspace, turn }])) });
  holds(fc.tuple(desktop, fc.array(onPhone, { maxLength: 12 })), ([before, all]) => {
    const closed = new Set<string>();
    const now = all.reduce((one, make) => {
      const does = make(one, phone);
      if (does?.type === 'close') closed.add(does.id);
      return does ? reduceDesktop(one, does) : one;
    }, before);
    isSound(now);
    assert.deepEqual(kept(now).splits, before.splits);
    for (const [which, was] of kept(before).places) if (!closed.has(which)) assert.deepEqual(kept(now).places.get(which), was);
  });
});
