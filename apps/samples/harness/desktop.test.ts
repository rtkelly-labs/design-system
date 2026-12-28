import assert from 'node:assert/strict';
import test from 'node:test';
import { frontWindow, keepReachable, openAll, readOpen, reduceWindows, snapAt, spreadOut, writeOpen } from '../src/apps/desktop/windows.ts';
import { readAppLink } from '../src/apps/desktop/links.ts';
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
  assert.deepEqual(keepReachable({ x: -900, y: -50, ...size }, area), { x: -304, y: 0, ...size });
  assert.deepEqual(keepReachable({ x: 5000, y: 5000, ...size }, area), { x: 1104, y: 760, ...size });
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
  assert.deepEqual(readOpen('a_0_-50_1_1', ['a'])![0]!.rect, { x: 0, y: 0, width: 96, height: 40 });
  assert.deepEqual(readOpen('a_-99999_24_840_560', ['a'])![0]!.rect, { x: -744, y: 24, width: 840, height: 560 });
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
  for (const at of [area, { width: 390, height: 780 }]) {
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

test('only a link to one of the apps, on this site, opens a window', () => {
  const read = (href: string) => readAppLink(href, 'https://samples.test', ['inbox', 'kanban']);
  assert.deepEqual(read('https://samples.test/inbox/?item=DS-0871'), { app: 'inbox', item: 'DS-0871' });
  assert.deepEqual(read('https://samples.test/kanban'), { app: 'kanban' });
  for (const other of ['https://elsewhere.test/inbox/', 'https://samples.test/', 'https://samples.test/blog/', 'https://samples.test/inbox/deeper/', 'mailto:a@b.test', '']) {
    assert.equal(read(other), null, other);
  }
});
