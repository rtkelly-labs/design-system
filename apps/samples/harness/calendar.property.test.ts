/**
 * What is true of the calendar's layout whatever is in the diary: fast-check makes up days, and
 * shortens one that breaks a rule to the least that does. `calendar-labels.test.ts` has the seed.
 * `FC_NUM_RUNS=20000` looks for longer.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as fc from 'fast-check';
import { blockBox, dayWidths, layoutDay, layoutLanes, MIN_COL_PX, MIN_DAY } from '../src/apps/calendar/model.ts';
import type { CalEvent } from '../src/apps/calendar/model.ts';

const holds = <T>(any: fc.Arbitrary<T>, rule: (one: T) => void) =>
  fc.assert(fc.property(any, rule), { numRuns: Number(process.env.FC_NUM_RUNS ?? 200) });

/** A Monday, and the week the events are drawn in. */
const WEEK = 20_739;
const NEAR = 1e-6;

/** Minutes people pick, with the edges of a day far more often than chance would give them. */
const minute = fc.oneof(
  fc.integer({ min: 0, max: 95 }).map((q) => q * 15),
  fc.constantFrom(0, 1, 15, 719, 720, 1425, 1430, 1439),
  fc.integer({ min: 0, max: MIN_DAY - 1 }),
);
const length = fc.oneof(
  { weight: 4, arbitrary: fc.constant(15) },
  { weight: 4, arbitrary: fc.constantFrom(30, 45, 60, 90) },
  { weight: 1, arbitrary: fc.constantFrom(1, 5, MIN_DAY, 2 * MIN_DAY) },
  { weight: 1, arbitrary: fc.integer({ min: 1, max: 3 * MIN_DAY }) },
);
const timed = fc.record({ day: fc.integer({ min: -1, max: 7 }), at: minute, length, allDay: fc.constant(false) });
const whole = fc.record({ day: fc.integer({ min: -2, max: 7 }), at: fc.constant(0), length: fc.integer({ min: 1, max: 10 }).map((d) => d * MIN_DAY), allDay: fc.constant(true) });
/** Half the diaries put everything about ten in the morning of one day, or there is seldom a crowd. */
const crowd = fc.record({ day: fc.constant(2), at: fc.integer({ min: 38, max: 44 }).map((q) => q * 15), length: fc.constantFrom(15, 30, 60, 120), allDay: fc.constant(false) });
const diary: fc.Arbitrary<CalEvent[]> = fc.oneof(
  fc.array(fc.oneof({ weight: 4, arbitrary: timed }, { weight: 1, arbitrary: whole }), { maxLength: 24 }),
  fc.array(fc.oneof({ weight: 6, arbitrary: crowd }, { weight: 1, arbitrary: timed }, { weight: 1, arbitrary: whole }), { maxLength: 24 }),
).map((all) => all.map(({ day, at, length: long, allDay }, i) => {
  const s = (WEEK + day) * MIN_DAY + at;
  return { id: `e${i}`, title: `Event ${i}`, cal: 'work' as const, s, e: s + long, allDay };
}));
const DAYS = [0, 1, 2, 3, 4, 5, 6].map((d) => WEEK + d);
/** The two densities: 18px of the least height, in minutes. */
const minVisible = fc.constantFrom(Math.ceil(18 / (36 / 60)), Math.ceil(18 / (52 / 60)));
const drawn = fc.record({ events: diary, minVisible });

test('no two events of a day are drawn over each other', () => holds(drawn, ({ events, minVisible: least }) => {
  for (const day of DAYS) {
    const blocks = layoutDay(events, day, least).map((p) => ({ ...p, ...blockBox(p) }));
    blocks.forEach((a, i) => blocks.slice(i + 1).forEach((b) => assert.ok(
      a.top + a.height <= b.top + NEAR || b.top + b.height <= a.top + NEAR
      || a.left + a.width <= b.left + NEAR || b.left + b.width <= a.left + NEAR,
      `${a.ev.id} and ${b.ev.id} overlap`,
    )));
  }
}));

test('an event is drawn once on every day it touches, all-day ones aside', () => holds(drawn, ({ events, minVisible: least }) => {
  for (const day of DAYS) {
    assert.deepEqual(
      layoutDay(events, day, least).map((p) => p.ev.id).sort(),
      events.filter((ev) => !ev.allDay && ev.e > day * MIN_DAY && ev.s < (day + 1) * MIN_DAY).map((ev) => ev.id).sort(),
    );
  }
}));

test('an event stays inside its day, covers its own time, and is never too short to read', () => holds(drawn, ({ events, minVisible: least }) => {
  for (const day of DAYS) {
    for (const p of layoutDay(events, day, least)) {
      const from = Math.max(p.ev.s, day * MIN_DAY) - day * MIN_DAY;
      const to = Math.min(p.ev.e, (day + 1) * MIN_DAY) - day * MIN_DAY;
      assert.ok(p.top >= 0 && p.top + p.height <= MIN_DAY, `${p.ev.id} runs from ${p.top} to ${p.top + p.height}`);
      assert.ok(p.top <= from && p.top + p.height >= to, `${p.ev.id} is not drawn over its own time`);
      assert.ok(p.height >= least);
      assert.ok(p.col >= 0 && p.span >= 1 && p.col + p.span <= p.cols);
    }
  }
}));

test('the order events are stored in does not move them', () => holds(drawn, ({ events, minVisible: least }) => {
  for (const day of DAYS) assert.deepEqual(layoutDay([...events].reverse(), day, least), layoutDay(events, day, least));
}));

test('no two bars of the all-day row or of a month week share a lane and a day', () => holds(fc.record({ events: diary, month: fc.boolean() }), ({ events, month }) => {
  const lanes = layoutLanes(events, WEEK, 7, month);
  lanes.forEach((a, i) => {
    assert.ok(a.c0 >= 0 && a.c1 <= 6 && a.c0 <= a.c1, `${a.ev.id} spans ${a.c0} to ${a.c1}`);
    lanes.slice(i + 1).forEach((b) => assert.ok(a.lane !== b.lane || a.c1 < b.c0 || b.c1 < a.c0, `${a.ev.id} and ${b.ev.id} overlap`));
  });
}));

/** The grid's own width: a phone's page less its margins, and a desktop's beside the calendar's rail. */
const SCREENS = { phone: 390 - 32, desktop: 1280 - 320 };
const GUTTER = 52;

for (const [name, screen] of Object.entries(SCREENS)) {
  for (const view of ['week', 'day']) {
    test(`${view} on a ${name}: every column is wide enough to read and hit, and the days fill the grid`, () => holds(drawn, ({ events, minVisible: least }) => {
      const most = (view === 'week' ? DAYS : [WEEK + 2]).map((d) => layoutDay(events, d, least).reduce((n, p) => Math.max(n, p.cols), 1));
      const { shares, minWidth } = dayWidths(most, GUTTER);
      const width = Math.max(screen, minWidth) - GUTTER;
      const total = shares.reduce((sum, f) => sum + f, 0);
      const px = shares.map((f) => (f / total) * width);
      assert.ok(Math.abs(px.reduce((sum, w) => sum + w, 0) - width) < NEAR);
      px.forEach((w, i) => assert.ok(w / most[i] >= MIN_COL_PX - NEAR, `${most[i]} events share ${w}px`));
      // A busier day is never the narrower one, and days as busy as each other match.
      most.forEach((a, i) => most.forEach((b, k) => assert.ok(a < b || px[i] >= px[k] - NEAR)));
    }));
  }
}

/** The owner approved these widths: a day of three at once, in a week that still fits where it did. */
test('up to two busy days leave the week as wide as it always was', () => holds(
  fc.array(fc.integer({ min: 1, max: 3 }), { minLength: 7, maxLength: 7 }).filter((most) => most.filter((n) => n > 1).length < 3),
  (most) => assert.equal(dayWidths(most, GUTTER).minWidth, 640),
));
