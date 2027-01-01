import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import type { PointerEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useDrag } from '../src/apps/desktop/useDrag.ts';
import { byHand, commandsOf } from '../src/apps/desktop/commands.ts';
import { layoutOf, screenOf } from '../src/apps/desktop/screen.ts';
import { frontWindow, openAll, readOpen, settle, snapAt, spreadOut, writeOpen } from '../src/apps/desktop/windows.ts';
import { KEYS } from '../src/apps/desktop/keys.ts';
import { isTiled, neighbour, placesOf, readWorkspaces, reduceDesktop, startWith, tilesOf, windowsHere, windowsIn, writeWorkspaces } from '../src/apps/desktop/workspaces.ts';
import type { Desktop, DesktopAction } from '../src/apps/desktop/workspaces.ts';
import { NOWHERE, lastIn, leave, name, recent, refuse, step, visit } from '../src/apps/desktop/trail.ts';
import { keep, raise } from '../src/apps/desktop/copies.ts';
import { reduceTray, waiting } from '../src/apps/desktop/tray.ts';
import { readFromApp, readFromDesktop } from '../src/samples/bridge.ts';
import { listenForCopies } from '../src/samples/copies.ts';
import { isInPage, readAppLink } from '../src/samples/links.ts';
import { reduceNotifications } from '../src/apps/desktop/notifications.ts';

const area = screenOf('desktop', { width: 1200, height: 800 });
const three = openAll(['a', 'b', 'c']);

const after = (...actions: DesktopAction[]) => actions.reduce(reduceDesktop, startWith(three));
const idsIn = (desktop: Desktop) => desktop.splits.map((_, i) => windowsIn(desktop, i).map((w) => w.id));

test('opening a window that is open raises it, minimised or not', () => {
  const away = after({ type: 'minimise', id: 'a' });
  assert.equal(frontWindow(away.windows)?.id, 'c');
  const again = reduceDesktop(away, { type: 'open', id: 'a' });
  assert.equal(again.windows.length, 3);
  assert.equal(frontWindow(again.windows)?.id, 'a');
});

test('no window is in front when every one is minimised', () => {
  assert.equal(frontWindow(after({ type: 'show-desktop' }).windows), undefined);
});

test('a window opens where a closed one was, and not over another', () => {
  const { windows } = after({ type: 'close', id: 'a' }, { type: 'open', id: 'd' });
  assert.deepEqual(windows.map((w) => [w.id, w.rect.x]), [['b', 184], ['c', 232], ['d', 136]]);
});

test('a snapped window goes back to its own size, and placing one lets it go', () => {
  const { rect } = three[0]!;
  const snapped = after({ type: 'snap', id: 'a', snap: 'left' });
  assert.deepEqual(reduceDesktop(snapped, { type: 'snap', id: 'a', snap: null }).windows[0]!.rect, rect);
  assert.equal(reduceDesktop(snapped, { type: 'place', id: 'a', rect }).windows[0]!.snap, null);
});

test('each key does what the list of keys says it does', () => {
  const does = (desktop: Desktop) => Object.fromEntries(Object.entries(commandsOf(desktop, area)).map(([key, command]) => [key, command()]));
  const always = {
    desktop: { type: 'show-desktop' },
    full: { type: 'snap', id: 'c', snap: 'full' },
    minimise: { type: 'minimise', id: 'c' },
    close: { type: 'close', id: 'c' },
    ...Object.fromEntries([1, 2, 3, 4].map((n) => [`go-${n}`, { type: 'go', to: n - 1 }])),
    ...Object.fromEntries([2, 3, 4].map((n) => [`send-${n}`, { type: 'send', id: 'c', to: n - 1 }])),
  };
  // Each a step down and across from the last, and c is in front.
  assert.deepEqual(does(startWith(three)), {
    ...always,
    tile: { type: 'tile' },
    left: { type: 'raise', id: 'b' }, right: null, up: { type: 'raise', id: 'b' }, down: null,
    'move-left': { type: 'snap', id: 'c', snap: 'left' }, 'move-right': { type: 'snap', id: 'c', snap: 'right' },
    'move-up': { type: 'snap', id: 'c', snap: 'full' }, 'move-down': { type: 'snap', id: 'c', snap: null },
  });
  // a on the left, b over c on the right.
  assert.deepEqual(does(after({ type: 'tile' })), {
    ...always,
    tile: { type: 'float' }, wider: { type: 'split', by: 0.05 }, narrower: { type: 'split', by: -0.05 },
    left: { type: 'raise', id: 'a' }, right: null, up: { type: 'raise', id: 'b' }, down: null,
    'move-left': { type: 'swap', id: 'c', with: 'a' }, 'move-right': null, 'move-up': { type: 'swap', id: 'c', with: 'b' }, 'move-down': null,
  });
  assert.deepEqual(does(after({ type: 'snap', id: 'c', snap: 'full' })).full, { type: 'snap', id: 'c', snap: null });
  assert.deepEqual(Object.keys(does(startWith([]))), ['go-1', 'go-2', 'go-3', 'go-4'], 'with no windows there is only somewhere else to go');
});

test('one app at a time can be put away or closed, and nothing else is done to its window', () => {
  assert.deepEqual(Object.keys(commandsOf(startWith(three), screenOf('phone', { width: 390, height: 700 }))), ['desktop', 'minimise', 'close']);
});

test('the screens people have are laid out as what they are, either way up', () => {
  const both = (width: number, height: number, touch: boolean) => [layoutOf({ width, height, touch }), layoutOf({ width: height, height: width, touch })];
  assert.deepEqual(both(390, 664, true), ['phone', 'phone'], 'iPhone 14');
  assert.deepEqual(both(440, 956, true), ['phone', 'phone'], 'the largest phone');
  assert.deepEqual(both(768, 1024, true), ['tablet', 'tablet'], 'iPad Mini');
  assert.deepEqual(both(1024, 1366, true), ['tablet', 'tablet'], 'the largest tablet, wide as a laptop');
  assert.equal(layoutOf({ width: 1080, height: 400, touch: true }), 'tablet', 'a tablet with its keyboard up');
  assert.equal(layoutOf({ width: 1280, height: 420, touch: false }), 'desktop', 'a low browser window');
  assert.deepEqual([767, 768, 1023, 1024].map((width) => layoutOf({ width, height: 900, touch: false })), ['phone', 'tablet', 'tablet', 'desktop']);
});

test('on an upright tablet two tiles are one above the other, and turned they are side by side, clear of the dock', () => {
  const two = [{ type: 'close', id: 'c' }, { type: 'tile' }] as const;
  const drawn = (width: number, height: number) => [...placesOf(after(...two), screenOf('tablet', { width, height })).values()].map(({ x, y, width: w, height: h }) => [x, y, w, h]);
  assert.deepEqual(drawn(812, 1092), [[12, 12, 788, 488], [12, 512, 788, 488]]);
  assert.deepEqual(drawn(1092, 812), [[12, 12, 528, 708], [552, 12, 528, 708]]);
});

test('a window that was minimised among tiles can be put to a half', () => {
  const tiled = after({ type: 'tile' }, { type: 'minimise', id: 'a' });
  const half = byHand(tiled, { type: 'snap', id: 'a', snap: 'left' }, area).reduce(reduceDesktop, tiled);
  assert.deepEqual([isTiled(half), half.windows[0]!.snap], [false, 'left']);
});

test('a minimised window has no tile, and the others share its place', () => {
  const tiled = after({ type: 'tile' }, { type: 'minimise', id: 'b' });
  assert.deepEqual([...tilesOf(tiled, area).keys()], ['a', 'c']);
  assert.deepEqual([...tilesOf(reduceDesktop(tiled, { type: 'open', id: 'b' }), area).keys()], ['a', 'b', 'c']);
});

test('windows let go of their tiles go back to their own places', () => {
  assert.deepEqual(after({ type: 'tile' }, { type: 'float' }), startWith(three));
});

test('a window goes to another workspace with whoever sends it, and opening it again goes back there', () => {
  const sent = after({ type: 'send', id: 'a', to: 2 });
  assert.equal(sent.at, 2);
  assert.deepEqual(windowsHere(sent).map((w) => w.id), ['a']);
  assert.deepEqual(sent.windows.map((w) => w.id), ['a', 'b', 'c'], 'its place in the list is kept, or its app would load again');
  const back = reduceDesktop(sent, { type: 'go', to: 0 });
  assert.deepEqual(windowsHere(back).map((w) => w.id), ['b', 'c']);
  assert.equal(reduceDesktop(back, { type: 'open', id: 'a' }).at, 2);
  assert.deepEqual(idsIn(reduceDesktop(back, { type: 'open', id: 'd' })), [['b', 'c', 'd'], [], ['a'], []]);
  assert.deepEqual(reduceDesktop(back, { type: 'show-desktop' }).windows.map((w) => w.minimised), [false, true, true]);
  assert.equal(reduceDesktop(back, { type: 'go', to: 9 }), back);
});

test('the arrows go to the window that way and stop at the edge, among tiles and among windows that float', () => {
  // a on the left, b over c on the right, and c is in front.
  const tiled = after({ type: 'tile' });
  const way = (from: string, to: 'left' | 'right' | 'up' | 'down') => neighbour(reduceDesktop(tiled, { type: 'raise', id: from }), area, to)?.id;
  assert.deepEqual([way('c', 'up'), way('c', 'left'), way('b', 'down'), way('b', 'left')], ['b', 'a', 'c', 'a']);
  assert.deepEqual([way('a', 'left'), way('b', 'right'), way('b', 'up')], [undefined, undefined, undefined]);
  assert.ok(['b', 'c'].includes(way('a', 'right')!));
  // Each a step down and across from the last.
  assert.deepEqual([neighbour(startWith(three), area, 'left')?.id, neighbour(startWith(three), area, 'right')], ['b', undefined]);
  assert.equal(neighbour(startWith([]), area, 'left'), undefined);
});

test('a window at a half becomes a tile like the others', () => {
  assert.deepEqual(after({ type: 'snap', id: 'c', snap: 'left' }, { type: 'tile' }).windows.map((w) => w.snap), [null, null, null]);
});

test('tiles change places, and the first keeps enough width to be of use', () => {
  const swapped = after({ type: 'tile' }, { type: 'swap', id: 'c', with: 'a' });
  assert.deepEqual(idsIn(swapped)[0], ['c', 'b', 'a']);
  const reopened = after({ type: 'close', id: 'a' }, { type: 'open', id: 'd' }, { type: 'swap', id: 'd', with: 'c' });
  assert.deepEqual(idsIn(reopened)[0], ['b', 'd', 'c'], 'one opened since has a turn of its own');
  assert.equal(after({ type: 'tile' }, { type: 'split', by: 5 }).splits[0], 0.8);
  assert.equal(after({ type: 'tile' }, { type: 'split', by: -5 }).splits[0], 0.2);
  assert.equal(after({ type: 'split', by: 0.1 }).splits[0], null);
});

test('a link names the workspaces when there is something to say', () => {
  assert.equal(writeWorkspaces(startWith(three)), null, 'a desktop with one workspace has nothing to say');
  const desktop = after({ type: 'tile' }, { type: 'split', by: 0.1 }, { type: 'swap', id: 'a', with: 'c' }, { type: 'send', id: 'b', to: 1 });
  assert.equal(writeWorkspaces(desktop), '2.60_c_a.0_b.0.0');
  assert.deepEqual(idsIn(readWorkspaces('2.60_c_a.0_b.0.0', three)), [['c', 'a'], ['b'], [], []]);
  assert.deepEqual(idsIn(readWorkspaces('1.0_c', three)), [['c', 'a', 'b'], [], [], []], 'after those it does');
  assert.deepEqual(idsIn(readWorkspaces('1.0.0_b', three)), [['a', 'c'], ['b'], [], []], 'one it does not place is in the first');
  assert.equal(writeWorkspaces(after({ type: 'raise', id: 'a' })), '1.0_a_b_c.0.0.0', 'a tile keeps its turn, whichever window is in front');
});

test('no key of the desktop is given twice, or is one that a browser or a system keeps', () => {
  assert.equal(new Set(KEYS.map((one) => one.hotkey)).size, KEYS.length);
  assert.equal(new Set(KEYS.map((one) => one.id)).size, KEYS.length);
  for (const { hotkey } of KEYS) {
    assert.match(hotkey, /^Alt\+/);
    assert.doesNotMatch(hotkey, /Tab|Space|F4|Escape/);
  }
});

test('a window cannot be put where its title bar is out of reach', () => {
  const size = { width: 400, height: 300 };
  assert.deepEqual(settle({ x: -900, y: -50, ...size }, area), { x: -240, y: 0, ...size });
  assert.deepEqual(settle({ x: 5000, y: 5000, ...size }, area), { x: 1040, y: 760, ...size });
});

test('a window snaps to the edge it is let go at', () => {
  assert.equal(snapAt(2, 400, area), 'left');
  assert.equal(snapAt(1199, 400, area), 'right');
  assert.equal(snapAt(600, 0, area), 'full');
  assert.equal(snapAt(600, 400, area), null);
});

test('a link opens its windows from back to front, and skips what it does not know', () => {
  const known = ['a', 'b', 'c'];
  assert.deepEqual(readOpen('c.nope.a.c', known), openAll(['c', 'a']));
  assert.deepEqual(readOpen('', known), []);
  assert.equal(readOpen(null, known), null);
});

test('a link brings back what was open, where it was and how it was shown', () => {
  const { windows } = after(
    { type: 'place', id: 'a', rect: { x: -40, y: 12.4, width: 500.6, height: 300 } },
    { type: 'snap', id: 'b', snap: 'left' },
    { type: 'minimise', id: 'b' },
    { type: 'raise', id: 'a' },
  );
  const link = writeOpen(windows);
  const back = readOpen(link, ['a', 'b', 'c'])!;
  assert.equal(writeOpen(back), link);
  assert.equal(frontWindow(back)?.id, 'a');
  assert.deepEqual(back.find((w) => w.id === 'a')?.rect, { x: -40, y: 12, width: 501, height: 300 });
  const b = back.find((w) => w.id === 'b');
  assert.deepEqual([b?.snap, b?.minimised, b?.rect], ['left', true, three[1]!.rect]);
});

test('a link with a place that makes no sense opens the window anyway', () => {
  const [opened] = openAll(['a']);
  for (const link of ['a_', 'a_1_2', 'a_x_y_z_w', 'a_1e9_0_1_1', 'a_NaN_0_0_0']) assert.deepEqual(readOpen(link, ['a']), [opened], link);
  assert.deepEqual(readOpen('a_0_-50_1_1', ['a'])![0]!.rect, { x: 0, y: 0, width: 160, height: 40 });
  assert.deepEqual(readOpen('a_-99999_24_840_560', ['a'])![0]!.rect, { x: -680, y: 24, width: 840, height: 560 });
});

test('a link to many tiles keeps them as small as they were', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const small = { width: 1024, height: 600 };
  const { windows } = [{ type: 'tile' }, { type: 'float', area: small } as const].reduce<ReturnType<typeof startWith>>((all, one) => reduceDesktop(all, one as DesktopAction), startWith(openAll(ids)));
  const back = readOpen(writeOpen(windows), ids)!;
  assert.deepEqual(back.map((w) => w.rect), windows.map((w) => ({
    x: Math.round(w.rect.x), y: Math.round(w.rect.y), width: Math.round(w.rect.width), height: Math.round(w.rect.height),
  })));
  assert.ok(back[0]!.rect.width < 360 && back[0]!.rect.height < 240);
});

test('in the overview of a desktop with no room for it, windows are small and not upside down', () => {
  for (const { frame } of spreadOut(openAll([...'abcdefghi']), screenOf('desktop', { width: 1200, height: 60 }))) assert.ok(frame.width > 0 && frame.height > 0);
});

test('notifications are newest first, unread until read, and no more than anyone would read', () => {
  const say = (title: string) => ({ type: 'add', app: 'a', title, intent: 'info', at: '10:42' }) as const;
  const two = reduceNotifications(reduceNotifications([], say('one')), say('two'));
  assert.deepEqual(two.map((n) => [n.title, n.unread]), [['two', true], ['one', true]]);
  assert.ok(reduceNotifications(two, { type: 'read' }).every((n) => !n.unread));
  assert.deepEqual(reduceNotifications(two, { type: 'dismiss', key: two[0]!.key }).map((n) => n.title), ['one']);
  let many = two;
  for (let i = 0; i < 50; i += 1) many = reduceNotifications(many, say(String(i)));
  assert.equal(many.length, 30);
  assert.equal(new Set(many.map((n) => n.key)).size, 30);
});

test('only a link to one of the apps opens a window, whichever site the app is on', () => {
  const inbox = 'https://samples.test/inbox/';
  const board = 'https://board.test/';
  const read = (href: string) => readAppLink(href, [inbox, board]);
  assert.deepEqual(read('https://samples.test/inbox/?item=DS-0871'), { app: inbox, item: 'DS-0871' });
  assert.deepEqual(read('https://samples.test/inbox'), { app: inbox });
  assert.deepEqual(read('https://board.test/?item=4'), { app: board, item: '4' });
  for (const other of ['https://elsewhere.test/inbox/', 'https://samples.test/', 'https://samples.test/blog/', 'https://samples.test/inbox/deeper/', 'mailto:a@b.test', '']) {
    assert.equal(read(other), null, other);
  }
});

test('a link to a place in the page is the page\'s own', () => {
  const here = 'https://samples.test/pull-request/?embed=1#files';
  assert.ok(isInPage('https://samples.test/pull-request/?embed=1#checks', here));
  for (const other of ['https://samples.test/pull-request/?embed=1', 'https://samples.test/inbox/#checks', 'https://samples.test/pull-request/?item=4#checks']) {
    assert.equal(isInPage(other, here), false, other);
  }
});

test('a message is read only when it is one of ours and whole, and nothing else in it gets through', () => {
  const mark = 'desktop-app';
  assert.deepEqual(readFromApp({ mark, type: 'notify', title: 'Saved', intent: 'success', html: '<b>' }), { type: 'notify', title: 'Saved', intent: 'success' });
  assert.deepEqual(readFromApp({ mark, type: 'at', item: 'DS-1', title: 'One' }), { type: 'at', item: 'DS-1', title: 'One' });
  const longest = 'x'.repeat(1_000_000);
  assert.deepEqual(readFromApp({ mark, type: 'copied', text: longest }), { type: 'copied', text: longest });
  assert.equal(readFromApp({ mark, type: 'copied', text: `${longest}x` }), null, 'a copy that is too long');
  assert.equal(readFromApp({ mark, type: 'copied', text: '' }), null, 'a copy of nothing');
  assert.deepEqual(readFromApp({ mark, type: 'copied', text: 'x', item: 'DS-1', title: 'One' }), { type: 'copied', text: 'x', item: 'DS-1', title: 'One' });
  assert.deepEqual(readFromApp({ mark, type: 'copied', text: 'x', item: 4, title: 'One' }), { type: 'copied', text: 'x' });
  assert.deepEqual(readFromApp({ mark, type: 'at', item: 'DS-1', title: 'x'.repeat(2001) }), { type: 'at', item: 'DS-1', title: 'x'.repeat(2000) }, 'a long title is cut');
  assert.deepEqual(readFromApp({ mark, type: 'look', theme: 'sketch', weight: 'quiet' }), { type: 'look', theme: 'sketch', weight: 'quiet' });
  assert.equal(readFromApp({ mark, type: 'look', theme: 'sketch' }), null, 'half a look');
  assert.deepEqual(readFromDesktop({ mark, type: 'look', theme: 'sketch', weight: 'quiet' }), { type: 'look', theme: 'sketch', weight: 'quiet' });
  assert.deepEqual(
    readFromApp({ mark, type: 'bar', title: 'Overview', items: [{ id: 'logs', label: 'Logs', current: true, href: 'x' }, { id: 'a', label: 'A', current: 1 }] }),
    { type: 'bar', title: 'Overview', items: [{ id: 'logs', label: 'Logs', current: true }, { id: 'a', label: 'A' }] },
  );
  assert.deepEqual(readFromDesktop({ mark, type: 'bar', drawn: true }), { type: 'bar', drawn: true });
  assert.deepEqual(readFromDesktop({ mark, type: 'pick', id: 'logs' }), { type: 'pick', id: 'logs' });
  for (const junk of [{ mark, type: 'bar', drawn: 'yes' }, { mark, type: 'pick' }]) assert.equal(readFromDesktop(junk), null);
  for (const junk of [
    { mark, type: 'bar', title: '', items: [] }, { mark, type: 'bar', title: 'x' }, { mark, type: 'bar', title: 'x', items: [null] }, { mark, type: 'bar', title: 'x', items: [{ id: 'a' }] },
    null, undefined, 'ready', 7, [], {}, { type: 'ready' }, { mark, type: 'item', item: 'DS-1' }, { mark, type: 'notify', title: 'x', intent: 'loud' },
    { mark, type: 'at', item: 'DS-1' }, { mark, type: 'at', item: 'x'.repeat(2001), title: 'One' }, { mark, type: 'refused' }, { mark, type: 'done' }, { mark, type: 'open', href: 4 }, { mark, type: 'open', href: 'x'.repeat(2001) },
  ]) assert.equal(readFromApp(junk), null, JSON.stringify(junk));
  assert.deepEqual(readFromApp({ mark, type: 'key', key: 'Alt+K', code: 'KeyK' }), { type: 'key', key: 'Alt+K' });
  assert.deepEqual(readFromDesktop({ mark, type: 'keys', keys: ['Alt+K'] }), { type: 'keys', keys: ['Alt+K'] });
  assert.equal(readFromApp({ mark, type: 'key' }), null);
  assert.equal(readFromDesktop({ mark, type: 'keys', keys: [1] }), null);
  const file = new File(['x'], 'a.txt');
  assert.deepEqual(readFromDesktop({ mark, type: 'files', files: [file] }), { type: 'files', files: [file] });
  assert.deepEqual(readFromApp({ mark, type: 'takes', into: null }), { type: 'takes', into: null });
  for (const files of [[], ['a.txt'], [file, {}], file]) assert.equal(readFromApp({ mark, type: 'files', files }), null);
  // A list can come with gaps in it, and `every` passes over them.
  assert.equal(readFromApp({ mark, type: 'files', files: new Array(4_000_000_000) }), null);
  for (const junk of [null, { mark, type: 'ready' }, { mark, type: 'item', item: '' }, { mark, type: 'apps', hrefs: 'all' }, { mark, type: 'apps', hrefs: [1] }, { mark, type: 'apps', hrefs: new Array(1) }]) {
    assert.equal(readFromDesktop(junk), null, JSON.stringify(junk));
  }
});

const issue = { app: 'inbox', item: 'DS-1' };
const card = { app: 'kanban', item: 'DS-2' };

test('back and forward go through what was opened, and opening something forgets what was ahead', () => {
  let trail = [issue, card, { app: 'calendar' }].reduce(visit, NOWHERE);
  trail = step(step(trail, -1), -1);
  assert.deepEqual(trail.places[trail.at], issue);
  assert.equal(step(trail, -1), trail, 'there is nothing before the first');
  assert.deepEqual(step(trail, 1).places[1], card);
  trail = visit(trail, { app: 'editor' });
  assert.deepEqual(trail.places, [issue, { app: 'editor' }]);
  assert.equal(step(trail, 1), trail);
});

test('going where one already is goes nowhere, and a title is kept for every visit', () => {
  const twice = visit(visit(NOWHERE, issue), issue);
  assert.equal(twice.places.length, 1);
  const trail = visit(visit(name(twice, { ...issue, title: 'Flaky test' }), card), issue);
  assert.deepEqual(trail.places.map((one) => one.title), ['Flaky test', undefined, 'Flaky test']);
});

test('an app is at what it is showing, wherever one has gone back to, until it is closed', () => {
  const trail = step([issue, card].reduce(visit, NOWHERE), -1);
  assert.deepEqual([lastIn(trail, 'inbox'), lastIn(trail, 'kanban'), lastIn(trail, 'editor')], [issue, card, { app: 'editor' }]);
  assert.deepEqual(lastIn(leave(trail, 'inbox'), 'inbox'), { app: 'inbox' });
  assert.deepEqual(lastIn(leave(trail, 'inbox'), 'kanban'), card);
});

test('an app that will not go somewhere leaves the history as it was', () => {
  const other = { ...card, item: 'DS-3' };
  const before = [other, card].reduce(visit, NOWHERE);
  assert.deepEqual(refuse(step(before, -1), before, other), before);
  // Asked from another app, the one that would not is now in front, with what it had.
  const away = visit(before, issue);
  assert.deepEqual(refuse(visit(away, other), away, other).places, [other, card, issue, card]);
  // What was done before it said so is not undone.
  assert.equal(refuse(leave(visit(away, other), 'inbox'), away, other).shown.inbox, undefined);
  const on = visit(visit(away, other), { app: 'editor' });
  assert.equal(refuse(on, away, other), on);
});

test('the recent things are newest first, once each, without the one that is open or an app alone', () => {
  const trail = [issue, card, { app: 'editor' }, issue, { app: 'calendar', item: 'e1' }].reduce(visit, NOWHERE);
  assert.deepEqual(recent(trail), [issue, card]);
  assert.deepEqual(recent(trail, 1), [issue]);
  let long = NOWHERE;
  for (let i = 0; i < 90; i += 1) long = visit(long, { app: 'inbox', item: String(i) });
  assert.deepEqual([long.places.length, long.at], [50, 49]);
});

test('files wait until they are sent, and what comes after waits for the next time', () => {
  const file = (name: string) => new File(['x'], name);
  let tray = reduceTray([], { type: 'add', files: [file('a.txt'), file('a.txt'), file('b.txt')] });
  tray = reduceTray(tray, { type: 'remove', id: tray[0]!.id });
  tray = reduceTray(tray, { type: 'send', to: 'DS-1 in Inbox' });
  tray = reduceTray(tray, { type: 'add', files: [file('c.txt')] });
  assert.deepEqual(tray.map((one) => [one.name, one.state, one.note]), [['a.txt', 'sent', 'DS-1 in Inbox'], ['b.txt', 'sent', 'DS-1 in Inbox'], ['c.txt', 'ready', undefined]]);
  assert.deepEqual(waiting(tray).map((one) => one.name), ['c.txt']);
  assert.equal(new Set(tray.map((one) => one.id)).size, 3);
});

test('the same text is kept once, from where it was copied last, and the oldest go', () => {
  const copies = ['a', 'b', 'a'].reduce<Parameters<typeof keep>[0]>((all, text, i) => keep(all, { text, from: { app: String(i) } }), []);
  assert.deepEqual(copies, [{ text: 'a', from: { app: '2' } }, { text: 'b', from: { app: '1' } }]);
  const many = Array.from({ length: 30 }, (_, i) => String(i)).reduce<Parameters<typeof keep>[0]>((all, text) => keep(all, { text, from: { app: 'x' } }), copies);
  assert.equal(many.length, 20);
  assert.equal(many[0]!.text, '29');
});

test('a copy made again goes first, and does not come back once it is gone', () => {
  const [b, a] = ['a', 'b'].reduce<Parameters<typeof keep>[0]>((all, text) => keep(all, { text, from: { app: 'x' } }), []);
  assert.deepEqual(raise([b!, a!], a!), [a, b]);
  assert.deepEqual(raise([b!], a!), [b]);
});

test('a copy by a button says what was open when it was pressed, and nothing once stopped', async () => {
  const written: (() => void)[] = [];
  const write = () => new Promise<void>((done) => written.push(done));
  const clipboard = { writeText: write as (text: string) => Promise<void> };
  const page = Object.assign(new EventTarget(), { defaultView: { navigator: { clipboard } } }) as unknown as Document;
  let open = 'DS-1';
  const heard: string[] = [];
  const stop = listenForCopies(page, () => {
    const from = open;
    return (text) => heard.push(`${text} from ${from}`);
  });
  const settle = () => new Promise((done) => setTimeout(done));
  void clipboard.writeText('one');
  open = 'DS-2';
  written[0]!();
  await settle();
  assert.deepEqual(heard, ['one from DS-1']);
  void clipboard.writeText('two');
  stop();
  written[1]!();
  await settle();
  assert.deepEqual(heard, ['one from DS-1']);
  assert.equal(clipboard.writeText, write);
});

test('a drag is one pointer\'s, and a second does not move it or end it', () => {
  const said: string[] = [];
  let drag!: ReturnType<typeof useDrag>;
  renderToStaticMarkup(createElement(() => {
    drag = useDrag({ onStart: () => said.push('start'), onMove: (dx) => said.push(`move ${dx}`), onEnd: () => said.push('end') });
    return null;
  }));
  const captured = new Set<number>();
  const currentTarget = { setPointerCapture: (id: number) => captured.add(id), hasPointerCapture: (id: number) => captured.has(id) };
  const at = (pointerId: number, clientX: number) => ({ button: 0, pointerId, clientX, clientY: 0, currentTarget }) as unknown as PointerEvent<HTMLElement>;
  drag.onPointerDown(at(1, 200));
  drag.onPointerMove(at(1, 210));
  drag.onPointerDown(at(2, 400));
  drag.onPointerMove(at(2, 450));
  drag.onPointerUp(at(2, 450));
  drag.onPointerCancel(at(2, 450));
  drag.onPointerMove(at(1, 215));
  drag.onPointerUp(at(1, 215));
  assert.deepEqual(said, ['start', 'move 10', 'move 15', 'end']);
  // One that went without a word does not keep the next from starting.
  said.length = 0;
  drag.onPointerDown(at(3, 0));
  captured.clear();
  drag.onPointerDown(at(4, 100));
  drag.onPointerMove(at(4, 120));
  assert.deepEqual(said, ['start', 'move 20']);
});

test('nothing marked private is kept, by a button or by hand', async () => {
  // As much of an element as the listener asks about.
  class Element {
    inPrivate: boolean;
    constructor(inPrivate: boolean) { this.inPrivate = inPrivate; }
    closest() { return this.inPrivate ? this : null; }
  }
  class HTMLInputElement extends Element {
    value = 'sk_live_1';
    selectionStart = 0;
    selectionEnd = 9;
  }
  class HTMLTextAreaElement extends Element {}
  const before = Object.fromEntries(['Element', 'HTMLInputElement', 'HTMLTextAreaElement'].map((key) => [key, Reflect.get(globalThis, key)]));
  Object.assign(globalThis, { Element, HTMLInputElement, HTMLTextAreaElement });
  try {
    const clipboard = { writeText: (() => Promise.resolve()) as (text: string) => Promise<void> };
    // Whether the text that is selected takes in something private.
    let selectsPrivate = true;
    const page = Object.assign(new EventTarget(), {
      defaultView: { navigator: { clipboard } },
      querySelectorAll: () => [new Element(true)],
      getSelection: () => ({ containsNode: () => selectsPrivate, toString: () => 'sk_live_1' }),
    });
    const kept: string[] = [];
    listenForCopies(page as unknown as Document, () => (text) => kept.push(text));
    const send = (type: string, target: Element) => page.dispatchEvent(Object.defineProperty(new Event(type), 'target', { value: target }));

    for (const inPrivate of [true, false]) {
      selectsPrivate = inPrivate;
      send('click', new Element(inPrivate));
      await clipboard.writeText('sk_live_1');
      send('copy', new HTMLInputElement(inPrivate));
      send('copy', new Element(inPrivate));
      assert.equal(kept.length, inPrivate ? 0 : 3, inPrivate ? 'a secret was kept' : 'and what is not marked still is');
    }
  } finally {
    Object.assign(globalThis, before);
  }
});
