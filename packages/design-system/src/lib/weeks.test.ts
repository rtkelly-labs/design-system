import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DAY } from '../constants/time';
import { weeksOf } from './weeks';

const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

describe('weeksOf', () => {
  it('puts a day in the week it is in', () => {
    // A Sunday.
    const days = [{ date: '2026-05-17', value: 3 }];
    expect(iso(weeksOf(days, 1).weeks[0]!)).toBe('2026-05-11');
    expect(iso(weeksOf(days, 0).weeks[0]!)).toBe('2026-05-17');
  });
  it('leaves out what is not a day, and adds up one that is given twice', () => {
    const { rows } = weeksOf([{ date: '2026-02-31', value: 9 }, { date: 'May', value: 9 }, { date: '2026-05-11', value: 3 }, { date: '2026-05-11', value: 4 }], 1);
    expect(rows.flat().filter((value) => value !== null)).toEqual([7]);
  });
  it('has every day in its own place, whichever they are', async () => {
    const day = fc.integer({ min: -3000, max: 30_000 });
    await fc.assert(fc.property(day, fc.array(fc.nat(700), { minLength: 1, maxLength: 40 }), fc.constantFrom(0 as const, 1 as const), (first, later, startsOn) => {
      const days = [...new Set(later)].map((after) => ({ date: iso((first + after) * DAY), value: after }));
      const { weeks, rows } = weeksOf(days, startsOn);
      for (const week of weeks) expect(new Date(week).getUTCDay()).toBe(startsOn);
      const placed = rows.flatMap((row, i) => row.flatMap((value, j) => (value === null ? [] : [`${iso(weeks[j]! + i * DAY)} ${value}`])));
      expect(placed.sort()).toEqual(days.map(({ date, value }) => `${date} ${value}`).sort());
    }));
  });
});
