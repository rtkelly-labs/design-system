/**
 * The calendar's events and dates stay readable.
 *
 * In the day view three or more events at once used to be laid over each other, so only the last
 * one's title could be read; labels were cut part-way through a time; and "OCT 1" broke over two lines in a phone's
 * month cell, which has room for one.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import * as model from '../src/apps/calendar/model.ts';

const source = readFileSync(path.join(import.meta.dirname, '../src/apps/calendar/app.tsx'), 'utf8');

test("the day view's events never cover each other", () => {
  let crowded = 0;
  for (const day of new Set(model.SEED_EVENTS.map((ev) => Math.floor(ev.s / model.MIN_DAY)))) {
    const blocks = model.layoutDay(model.SEED_EVENTS, day, 30).map((p) => ({ ...p, ...model.blockBox(p) }));
    if (blocks.some((b) => b.cols >= 3)) crowded++;
    for (const a of blocks) {
      for (const b of blocks) {
        if (a === b || a.top >= b.top + b.height || b.top >= a.top + a.height) continue;
        const apart = a.left + a.width <= b.left + 0.01 || b.left + b.width <= a.left + 0.01;
        assert.ok(apart, `${a.ev.title} and ${b.ev.title} overlap on ${model.dayLabel(day)}`);
      }
    }
  }
  assert.ok(crowded > 0, 'the seed has no day with three events at once, so this proves nothing');
});

test("a month cell's date stays on one line", () => {
  const date = source.slice(0, source.indexOf('{parts(d).d === 1 ?')).split('<span className=').at(-1) ?? '';
  assert.match(date, /\bwhitespace-nowrap\b/);
});
