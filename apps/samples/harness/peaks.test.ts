import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appeal, landscape } from '../src/apps/peaks/appeal.ts';
import { ceilingAt, draw, faces, GENES, HALF, LAND, PLACES_FOR_TALLEST, SIDES, SKY } from '../src/apps/peaks/peaks.ts';
import type { Landscape, Peak } from '../src/apps/peaks/peaks.ts';
import { seeded } from '../src/data/fixtures.ts';

/** Days spread over a year, and some numbers that are not days. */
const SEEDS = [0, 1, 999_999_999, ...Array.from({ length: 60 }, (_, i) => 20260101 + i * 19)];
const WALKED = SEEDS.map((seed) => landscape(seed));

const slope = ({ at, high, left, right }: Peak, x: number) => high * (1 - (x < at ? (at - x) / left : (x - at) / right));

function sound({ far, near, sun: { x, y, size } }: Landscape, name: string) {
  for (const peak of [...far, ...near]) {
    for (let at = 0; at <= LAND.width; at += 20) assert.ok(slope(peak, at) <= ceilingAt(at) + 1e-6, `${name}: in the title at ${at}`);
    for (const [at, up] of peak.ridge) assert.ok(up <= slope(peak, at) + 1e-6, `${name}: the edge between two faces leaves the peak`);
  }
  assert.ok(x - HALF.across * size >= SKY.from - 1e-9 && x + HALF.across * size <= SKY.to + 1e-9 && y > HALF.down * size, `${name}: the sun is cut`);
}

test('a seed always draws the same landscape, and another seed another', () => {
  assert.deepEqual(landscape(20260914), landscape(20260914));
  assert.equal(new Set(WALKED.map(({ far }) => JSON.stringify(far.map(faces)))).size, SEEDS.length);
});

test('nothing a seed can draw reaches the title, or cuts the sun', () => {
  const { next, pick } = seeded(7);
  // The corners as well as the middle: a walk may go to either end of anything.
  for (let i = 0; i < 2000; i++) {
    const genes = Array.from({ length: GENES }, () => (next() < 0.3 ? Math.round(next()) : next()));
    sound(draw(genes, { tallest: pick(PLACES_FOR_TALLEST), light: pick(SIDES) }), `picture ${i}`);
  }
});

test('the walk makes better pictures, and leaves none of them poor', () => {
  const middle = (marks: number[]) => marks.sort((a, b) => a - b)[Math.floor(marks.length / 2)]!;
  const after = WALKED.map(appeal);
  assert.ok(middle(after) > middle(SEEDS.map((seed) => appeal(landscape(seed, {}, 0)))) + 0.2);
  assert.ok(Math.min(...after) > 0.7, `the poorest is ${Math.min(...after)}`);
});

test('what is asked for is what is drawn', () => {
  for (const [i, tallest] of PLACES_FOR_TALLEST.entries()) {
    for (const light of SIDES) {
      const got = landscape(20260914, { sun: 1.3, tallest, light });
      assert.equal(got.sun.size, 1.3);
      assert.equal(got.light, light);
      assert.equal(got.far.findIndex(({ high }) => high === Math.max(...got.far.map((peak) => peak.high))), i);
      sound(got, `${tallest}, lit from the ${light}`);
    }
  }
  assert.equal(landscape(3, { sun: 99 }).sun.size, 1.35);
});
