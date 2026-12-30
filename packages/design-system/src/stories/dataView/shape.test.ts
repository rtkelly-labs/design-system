import { describe, expect, it } from 'vitest';
import { apply, format, read, run } from './query';
import { FIELDS, NOW, RUNS } from './rows';
import { drift, stepFor } from '../smallCharts/measure';
import { clausesFor, differences, plainShape, shapeOf } from './shape';
import type { Asked } from './shape';

const slow = run(RUNS, { clauses: [], sort: { field: 'duration', dir: 'desc' } }, FIELDS, NOW);
const draw = (rows = slow, asked: Partial<Asked> = {}) => shapeOf(rows, { size: 25, sort: { field: 'duration', dir: 'desc' }, fields: FIELDS, ...asked });
const newest = { sort: undefined } as const;

describe('the axis', () => {
  it.each([
    ['pages', draw()], ['many pages', draw(slow, { size: 10 })], ['values', draw(slow, { across: 'values' })],
    ['time', draw([...RUNS], newest)], ['time going up', draw([...RUNS].reverse(), { sort: { field: 'started', dir: 'asc' } })],
    ['time by page', draw([...RUNS], { ...newest, across: 'pages' })], ['one row', draw(slow.slice(0, 1))], ['a flat column', draw(slow.slice(0, 60).map((r) => ({ ...r, duration: 5 })), { across: 'values' })],
  ])('%s: bins hold every row once, and in order', (_, shape) => {
    expect(shape.bins[0]!.from).toBe(0);
    shape.bins.forEach((b, i) => { if (i) expect(b.from).toBe(shape.bins[i - 1]!.to); });
    expect(shape.bins.at(-1)!.x1).toBeCloseTo(1);
    expect(shape.bins.length).toBeLessThanOrEqual(72);
  });

  it('draws time by default, and numbers by page', () => {
    expect(draw([...RUNS], newest).across).toBe('values');
    expect(draw().across).toBe('pages');
    expect(draw(slow, { across: 'values' }).bins.at(-1)!.to).toBe(RUNS.length);
  });

  it.each([['pages', draw()], ['time', draw([...RUNS], newest)], ['values', draw(slow, { across: 'values' })]] as const)('%s: a page found on the axis is where the pointer is', (_, shape) => {
    const last = Math.ceil(RUNS.length / 25);
    let before = 1;
    for (let x = 0; x < 1; x += 0.01) {
      const page = shape.pageAt(x);
      expect(page).toBeGreaterThanOrEqual(before);
      before = page;
      const [from, to] = shape.extent(page);
      const wide = 1 / shape.bins.length;
      expect(x).toBeGreaterThanOrEqual(from - 2 * wide);
      if (shape.across === 'pages') expect(x).toBeLessThanOrEqual(to);
    }
    expect(shape.pageAt(0.9999)).toBe(last);
  });

  it('cuts a column of names into blocks, and a long one at its first letters', () => {
    const by = (field: string) => shapeOf(run(RUNS, { clauses: [], sort: { field, dir: 'asc' } }, FIELDS, NOW), { size: 25, sort: { field, dir: 'asc' }, fields: FIELDS }).main;
    const status = by('status');
    expect(status.kind === 'blocks' && status.blocks.map((b) => b.label)).toEqual(['cancelled', 'failed', 'needs you', 'passed', 'running']);
    const branch = by('branch');
    expect(branch.kind === 'blocks' && branch.blocks.map((b) => b.label)).toEqual(['C', 'D', 'F', 'M']);
  });

  it('takes round steps', () => {
    expect(stepFor(28 * 86_400_000, 40, { type: 'date' })).toBe(86_400_000);
    expect(stepFor(2230, 48, { type: 'number' })).toBe(50);
    expect(stepFor(3300, 48, { type: 'number', steps: [60, 120, 300] })).toBe(120);
  });
  it('draws pages nothing is known about', () => expect(plainShape(52).bins).toHaveLength(52));
});

describe('what changes along the order', () => {
  it('follows the columns that go with duration, and not the ones that do not', () => {
    const keys = draw(slow, { lanes: 'auto' }).lanes.map((l) => l.key);
    expect(keys).toContain('cost');
    expect(keys).toContain('workflow:regression');
    expect(keys.some((k) => k.startsWith('author:') && k !== 'author:release-bot')).toBe(false);
  });
  it('finds nothing in chance', () => {
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const high = Array.from({ length: 400 }, () => drift(Array.from({ length: 300 }, () => (next() < 0.3 ? 1 : 0)), 'share')).filter(({ z }) => z > 4.5);
    expect(high.length).toBeLessThan(4);
  });
  it('draws every value of one column on one scale', () => {
    const lanes = draw(slow, { lanes: 'workflow' }).lanes;
    expect(lanes).toHaveLength(5);
    expect(new Set(lanes.map((l) => l.top)).size).toBe(1);
    lanes[0]!.points.forEach((_, i) => expect(lanes.reduce((sum, l) => sum + (l.points[i] ?? 0), 0)).toBeCloseTo(1));
  });
});

describe('a stretch against the rest', () => {
  const bad = [RUNS.findIndex((r) => r.started < Date.UTC(2026, 11, 13)), RUNS.findIndex((r) => r.started < Date.UTC(2026, 11, 8))] as const;
  it('finds the bad days, and nothing in ordinary ones', () => {
    expect(differences(RUNS, bad[0], bad[1], FIELDS, 'started')[0]).toMatchObject({ key: 'status:failed', clause: { field: 'status', values: ['failed'] } });
    expect(differences(RUNS, bad[1], bad[1] + 200, FIELDS, 'started')).toEqual([]);
  });
  it('keeps the same rows as a search', () => {
    const duration = FIELDS.find((f) => f.key === 'duration')!;
    const kept = run(RUNS, { clauses: clausesFor(slow, 100, 200, duration), sort: { field: 'duration', dir: 'desc' } }, FIELDS, NOW);
    expect(kept.length).toBeGreaterThanOrEqual(100);
    expect(kept).toEqual(expect.arrayContaining(slow.slice(100, 200)));
    const started = FIELDS.find((f) => f.key === 'started')!;
    expect(clausesFor(RUNS, bad[0], bad[1], started).map((c) => c.values[0])).toEqual(['2026-12-08', '2026-12-12']);
  });
  it('keeps only the marked rows when a day is cut', () => {
    const started = FIELDS.find((f) => f.key === 'started')!;
    for (const [from, to] of [[100, 125], [0, 25], [312, 313], [1259, 1284]] as const) {
      const clauses = clausesFor(RUNS, from, to, started);
      expect(run(RUNS, { clauses }, FIELDS, NOW)).toEqual(RUNS.slice(from, to));
      // And it still does once it has been copied and pasted.
      expect(run(RUNS, apply({ clauses: [] }, read(format({ clauses }, FIELDS), FIELDS)), FIELDS, NOW)).toEqual(RUNS.slice(from, to));
    }
  });
});

it('leads from the time of the outage to its workflow', () => {
  const by = { size: 10, sort: { field: 'started', dir: 'desc' } as const, fields: FIELDS, lanes: 'auto' };
  expect(shapeOf(RUNS, by).lanes.map((l) => l.key)).toContain('status:failed');
  expect(shapeOf(RUNS.filter((r) => r.status === 'failed'), by).lanes.map((l) => l.key)).toContain('workflow:smoke');
});
