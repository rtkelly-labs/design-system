import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import type { PointerEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useDrag } from '../src/apps/desktop/useDrag.ts';
import { frontWindow, keepReachable, openAll, readOpen, reduceWindows, snapAt, spreadOut, writeOpen } from '../src/apps/desktop/windows.ts';
import { NOWHERE, lastIn, leave, name, recent, refuse, step, visit } from '../src/apps/desktop/trail.ts';
import { keep, raise } from '../src/apps/desktop/copies.ts';
import { reduceTray, waiting } from '../src/apps/desktop/tray.ts';
import { readFromApp, readFromDesktop } from '../src/samples/bridge.ts';
import { listenForCopies } from '../src/samples/copies.ts';
import { isInPage, readAppLink } from '../src/samples/links.ts';
import { reduceNotifications } from '../src/apps/desktop/notifications.ts';

const area = { width: 1200, height: 800 };
const three = openAll(['a', 'b', 'c']);

test('opening a window that is open raises it, minimised or not', () => {
  const away = reduceWindows(three, { type: 'minimise', id: 'a' });
  assert.equal(frontWindow(away)?.id, 'c');
  const again = reduceWindows(away, { type: 'open', id: 'a' });
  assert.equal(again.length, 3);
  assert.equal(frontWindow(again)?.id, 'a');
});

test('raising a window leaves its place in the list, which an iframe would load again for', () => {
  const raised = reduceWindows(three, { type: 'raise', id: 'a' });
  assert.deepEqual(raised.map((w) => w.id), ['a', 'b', 'c']);
  assert.equal(frontWindow(raised)?.id, 'a');
});

test('no window is in front when every one is minimised', () => {
  assert.equal(frontWindow(reduceWindows(three, { type: 'show-desktop' })), undefined);
});

test('a snapped window goes back to its own size, and placing one lets it go', () => {
  const { rect } = three[0]!;
  const snapped = reduceWindows(three, { type: 'snap', id: 'a', snap: 'left' });
  assert.deepEqual(reduceWindows(snapped, { type: 'snap', id: 'a', snap: null })[0]!.rect, rect);
  assert.equal(reduceWindows(snapped, { type: 'place', id: 'a', rect })[0]!.snap, null);
});

test('tiles stay on the desktop, do not overlap, and leave a minimised window alone', () => {
  const windows = reduceWindows(openAll(['a', 'b', 'c', 'd', 'e', 'f']), { type: 'minimise', id: 'b' });
  const tiled = reduceWindows(windows, { type: 'tile', area });
  assert.deepEqual(tiled[1], windows[1]);
  const rects = tiled.filter((w) => !w.minimised).map((w) => w.rect);
  for (const [i, r] of rects.entries()) {
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= area.width && r.y + r.height <= area.height);
    for (const o of rects.slice(i + 1)) {
      assert.ok(r.x + r.width <= o.x || o.x + o.width <= r.x || r.y + r.height <= o.y || o.y + o.height <= r.y);
    }
  }
});

test('a window cannot be put where its title bar is out of reach', () => {
  const size = { width: 400, height: 300 };
  assert.deepEqual(keepReachable({ x: -900, y: -50, ...size }, area), { x: -240, y: 0, ...size });
  assert.deepEqual(keepReachable({ x: 5000, y: 5000, ...size }, area), { x: 1040, y: 760, ...size });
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
  let windows = reduceWindows(three, { type: 'place', id: 'a', rect: { x: -40, y: 12.4, width: 500.6, height: 300 } });
  windows = reduceWindows(windows, { type: 'snap', id: 'b', snap: 'left' });
  windows = reduceWindows(windows, { type: 'minimise', id: 'b' });
  windows = reduceWindows(windows, { type: 'raise', id: 'a' });
  const link = writeOpen(windows);
  assert.equal(new URLSearchParams({ open: link }).toString(), `open=${link}`, 'nothing in it is escaped');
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
  const tiled = reduceWindows(openAll(ids), { type: 'tile', area: { width: 1024, height: 600 } });
  const back = readOpen(writeOpen(tiled), ids)!;
  assert.deepEqual(back.map((w) => w.rect), tiled.map((w) => ({
    x: Math.round(w.rect.x), y: Math.round(w.rect.y), width: Math.round(w.rect.width), height: Math.round(w.rect.height),
  })));
  assert.ok(back[0]!.rect.width < 360 && back[0]!.rect.height < 240);
});

test('in the overview every window is inside the desktop, in its own shape, and none covers another', () => {
  for (const at of [area, { width: 390, height: 780 }, { width: 1200, height: 130 }]) {
    for (let count = 1; count <= 9; count += 1) {
      const windows = reduceWindows(openAll([...'abcdefghi'].slice(0, count)), { type: 'minimise', id: 'a' });
      const frames = spreadOut(windows, at).map((one) => one.frame);
      assert.equal(frames.length, count);
      frames.forEach((f, i) => {
        assert.ok(f.width > 0 && f.x >= 0 && f.y >= 0 && f.x + f.width <= at.width && f.y + f.height + 32 <= at.height, `${count} at ${at.width}`);
        assert.ok(Math.abs(f.width / f.height - 840 / 560) < 0.001);
        for (const g of frames.slice(i + 1)) {
          assert.ok(f.x + f.width <= g.x || g.x + g.width <= f.x || f.y + f.height <= g.y || g.y + g.height <= f.y, `${count} overlap`);
        }
      });
    }
  }
});

test('in the overview of a desktop with no room for it, windows are small and not upside down', () => {
  for (const { frame } of spreadOut(openAll([...'abcdefghi']), { width: 1200, height: 60 })) assert.ok(frame.width > 0 && frame.height > 0);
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
  assert.deepEqual(readFromDesktop({ mark, type: 'look', theme: 'sketch', weight: 'quiet' }), { type: 'look', theme: 'sketch', weight: 'quiet' });
  for (const junk of [
    null, undefined, 'ready', 7, [], {}, { type: 'ready' }, { mark, type: 'item', item: 'DS-1' }, { mark, type: 'notify', title: 'x', intent: 'loud' },
    { mark, type: 'at', item: 'DS-1' }, { mark, type: 'at', item: 'x'.repeat(2001), title: 'One' }, { mark, type: 'refused' }, { mark, type: 'done' }, { mark, type: 'open', href: 4 }, { mark, type: 'open', href: 'x'.repeat(2001) },
  ]) assert.equal(readFromApp(junk), null, JSON.stringify(junk));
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

test('on a low desktop, tiles go in fewer rows, and stay as they are when none would do', () => {
  const windows = openAll(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  const low = reduceWindows(windows, { type: 'tile', area: { width: 1400, height: 200 } });
  assert.deepEqual([...new Set(low.map((w) => w.rect.height))], [82]);
  assert.equal(new Set(low.map((w) => w.rect.y)).size, 2);
  assert.equal(reduceWindows(windows, { type: 'tile', area: { width: 1024, height: 150 } }), windows);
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
