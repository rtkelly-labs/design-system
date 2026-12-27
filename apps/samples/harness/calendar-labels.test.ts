/**
 * The calendar's events and dates stay readable, in the sample and in the docs site's copy of it.
 *
 * In the day view three or more events at once used to be laid over each other, so only the last
 * one's title could be read; labels were cut part-way through a time; and "OCT 1" broke over two lines in a phone's
 * month cell, which has room for one.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import * as sample from '../src/apps/calendar/model.ts';
import * as site from '../../site/src/examples/calendar/model.ts';

const REPO = path.join(import.meta.dirname, '../../..');
const COPIES = [
  { name: 'apps/samples', model: sample, app: 'apps/samples/src/apps/calendar/app.tsx' },
  { name: 'apps/site', model: site, app: 'apps/site/src/examples/calendar/app.tsx' },
];

for (const { name, model, app } of COPIES) {
  const source = readFileSync(path.join(REPO, app), 'utf8');

  test(`${name}: the day view's events never cover each other`, () => {
    let crowded = 0;
    for (const day of new Set(model.SEED_EVENTS.map((ev) => Math.floor(ev.s / model.MIN_DAY)))) {
      const blocks = model.layoutDay(model.SEED_EVENTS, day, 30).map((p) => ({ ...p, ...model.blockBox(p, false) }));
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
    assert.ok(source.includes('const cascade = n > 1 && p.cols >= 3;'), 'the day view (n = 1) cascades');
  });

  test(`${name}: an event's label shows whole lines, and its time whole or not at all`, () => {
    const block = source.slice(source.indexOf('title={`${ev.title} / ${whenLabel(ev)}`}'), source.indexOf('function EventPopover'));
    assert.match(block, /flex flex-wrap [^`]*overflow-hidden/);
    assert.ok(block.includes('maxHeight: lines * LINE_PX'));
    assert.ok(block.includes("lines > 1 ? '' : 'truncate'"), 'a title too long for its one line needs its ellipsis');
  });

  test(`${name}: a month cell's date stays on one line`, () => {
    const date = source.slice(0, source.indexOf('{parts(d).d === 1 ?')).split('<span className=').at(-1) ?? '';
    assert.match(date, /\bwhitespace-nowrap\b/);
  });
}
