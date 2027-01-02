import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { TimeSeriesPoint } from './timeSeries';
import { cleanUsual, usualAt, usualRange } from './usual';

const HOUR = 3_600_000;
const START = Date.UTC(2026, 9, 5);
/** One sample an hour for some days. */
const hourly = (days: number, value: (hour: number, day: number) => number | null): TimeSeriesPoint[] =>
  Array.from({ length: days * 24 }, (_, i) => [START + i * HOUR, value(i % 24, Math.floor(i / 24))] as const);
const value = fc.oneof({ weight: 6, arbitrary: fc.integer({ min: 0, max: 200 }) }, { weight: 1, arbitrary: fc.integer({ min: -20, max: 200 }) }, { weight: 1, arbitrary: fc.constant(null) });
const days = fc.integer({ min: 1, max: 8 }).chain((count) => fc.array(value, { minLength: count * 24, maxLength: count * 24 }).map((values) => hourly(count, (hour, day) => values[day * 24 + hour]!)));

describe('usualRange', () => {
  it('has the busy hours and the quiet ones apart', () => {
    const points = hourly(8, (hour, day) => (hour >= 9 && hour < 17 ? 900 : 100) + ((day * 7 + hour * 3) % 10));
    const last = usualRange(points).slice(-24);
    expect(last.map(([time]) => time)).toEqual(points.slice(-24).map(([time]) => time));
    expect(last[3]![2]).toBeLessThan(130);
    expect(last[12]![1]).toBeGreaterThan(880);
    for (const [time, now] of points.slice(-24)) {
      const [low, high] = usualAt(last, time)!;
      expect(now! >= low && now! <= high).toBe(true);
    }
  });

  it('is not known in the first five days', () => {
    const usual = usualRange(hourly(6, () => 10));
    expect(usual.slice(0, 24 * 5).every(([, low, high]) => low === null && high === null)).toBe(true);
    expect(usual.at(-1)).toEqual([START + (6 * 24 - 1) * HOUR, 10, 10]);
  });

  it('does not take one bad day for a usual one', () => {
    const usual = usualRange(hourly(8, (hour, day) => (day === 6 ? 5000 : 100 + ((day + hour) % 5))));
    expect(usual.at(-1)![2]).toBeLessThan(120);
    // However few days there are, and whichever it was.
    for (let count = 2; count <= 12; count += 1) for (let bad = 0; bad < count; bad += 1) {
      const daily = Array.from({ length: count + 1 }, (_, day) => [START + day * 24 * HOUR, day === bad ? 5000 : 100] as const);
      expect([null, 100], `day ${bad} of ${count}`).toContain(usualRange(daily).at(-1)![2]);
    }
  });

  it('seldom leaves out an ordinary sample, however few days there are', () => {
    // The same noise each time: the sum of three dice is nearly normal.
    let seed = 7;
    const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const sets = Array.from({ length: 20 }, () => hourly(11, () => 100 + roll() + roll() + roll()) as (readonly [number, number])[]);
    for (let day = 5; day <= 10; day += 1) {
      const outside = sets.flatMap((set) => usualRange(set).slice(day * 24, (day + 1) * 24).map(([, low, high], i) => { const now = set[day * 24 + i]![1]; return now < low! || now > high!; }));
      expect(outside.filter(Boolean).length / outside.length, `after ${day} days`).toBeLessThan(0.08);
    }
  });

  it('is narrow where every day rises as steeply', () => {
    const usual = usualRange(hourly(8, (hour, day) => hour * 100 + ((day + hour) % 5)));
    for (const [, low, high] of usual.slice(-24)) expect(high! - low!).toBeLessThan(40);
  });

  it('counts each day once, however many samples it has', () => {
    const bad = Array.from({ length: 100 }, (_, i) => [START + 4 * 24 * HOUR + i * 100, 5000] as const);
    const points: TimeSeriesPoint[] = [...[0, 1, 2, 3, 5].map((day) => [START + day * 24 * HOUR, 100] as const), ...bad];
    expect(usualRange(points).at(-1)).toEqual([START + 5 * 24 * HOUR, 100, 100]);
  });

  it('repeats after as long as it is told', () => {
    const weekly = Array.from({ length: 42 }, (_, i) => [START + i * 24 * HOUR, i % 7 >= 5 ? 20 : 300 + (i % 4)] as const);
    const usual = usualRange(weekly, { every: 7 * 24 * HOUR });
    expect(usual.at(-1)).toEqual([weekly.at(-1)![0], 20, 20]);
    expect(usual.at(-3)![1]).toBeGreaterThan(290);
  });

  it('goes below zero only after a sample has', () => {
    const points = hourly(8, (_, day) => (day === 6 ? -1 : day % 2 ? 1 : 10));
    const lowest = (day: number) => Math.min(...usualRange(points).slice(day * 24, (day + 1) * 24).map(([, low]) => low!));
    expect([lowest(5), lowest(7) < 0]).toEqual([0, true]);
  });

  it('only knows what came before, and has the lower one first', async () => {
    await fc.assert(fc.property(days, fc.integer({ min: 0, max: 8 * 24 }), (points, cut) => {
      const usual = usualRange(points);
      expect(usual).toHaveLength(points.length);
      // What happens later changes nothing.
      expect(usualRange(points.slice(0, cut))).toEqual(usual.slice(0, cut));
      for (const [, low, high] of usual) { expect(low === null).toBe(high === null); if (low !== null) expect(low).toBeLessThanOrEqual(high!); }
    }), { numRuns: 30 });
  });
});

const usual = fc.array(fc.tuple(fc.integer({ min: 0, max: 50 }), fc.option(fc.integer({ min: -99, max: 99 })), fc.oneof(fc.integer({ min: -99, max: 99 }), fc.constant(Number.NaN))), { maxLength: 20 });
describe('usualAt', () => {
  it('is between the ones beside it, and not known beside a gap or past the ends', async () => {
    await fc.assert(fc.property(usual, fc.integer({ min: -10, max: 600 }).map((tenths) => tenths / 10), (given, time) => {
      const clean = cleanUsual(given);
      const beside = [clean.filter(([at]) => at <= time).at(-1), clean.find(([at]) => at >= time)];
      const found = usualAt(clean, time);
      if (beside.some((one) => !one || one[1] === null) && !clean.some(([at]) => at === time)) { expect(found).toBeUndefined(); return; }
      if (!found) return;
      const near = clean.filter(([at]) => at === beside[0]![0] || at === beside[1]![0]);
      expect(found[0]).toBeGreaterThanOrEqual(Math.min(...near.map((one) => one[1] ?? Infinity)) - 1e-9);
      expect(found[1]).toBeLessThanOrEqual(Math.max(...near.map((one) => one[2] ?? -Infinity)) + 1e-9);
      expect(found[0]).toBeLessThanOrEqual(found[1]);
    }));
  });
});
