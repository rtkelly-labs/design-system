import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { scaleLinear } from '@visx/scale';
import { aboutWidth, axisNumbers, breakNames, clearOfLines, clearTicks, cutName, exact, fitTicks, LINE, placeLevels, placeNames, placeNotes, type TextWidth, thinTicks, valueNumbers, valuesAlong, widest } from './chartText';

const size = fc.integer({ min: 120, max: 900 });
/** Anything from thousandths to billions. */
const amount = fc.tuple(fc.integer({ min: -999, max: 999 }), fc.integer({ min: -6, max: 6 })).map(([digits, power]) => digits * 10 ** power);
const word = fc.string({ minLength: 1, maxLength: 24 });
const written = (ticks: number[], locale?: string) => ticks.map(axisNumbers(ticks, locale));

describe('chartText', () => {
  it('counts a whole axis in one unit', () => {
    expect(written([0, 500_000, 1_000_000])).toEqual(['0', '0.5M', '1M']);
    expect(written([0, 5000, 10_000])).toEqual(['0', '5k', '10k']);
    expect(written([0, 500, 1000])).toEqual(['0', '500', '1,000']);
    expect(written([-0.002, 0, 0.002])).toEqual(['−0.002', '0', '0.002']);
  });
  it('writes numbers for the locale', () => {
    expect(written([0, 500_000, 1_000_000], 'de')).toEqual(['0', '0,5M', '1M']);
    expect([12_840, 9320].map(valueNumbers([12_840, 9320], 'de')[0]!)).toEqual(['12,8k', '9,3k']);
  });
  it('writes values as they are until they are long, and then as 12.8k and 13k', () => {
    expect(valueNumbers([1204, 87]).map((way) => way(1204))).toEqual(['1,204']);
    expect(valueNumbers([12_840, 9320]).map((way) => [way(12_840), way(9320)])).toEqual([['12.8k', '9.3k'], ['13k', '9k']]);
  });
  it('never rounds two bars that look different to the same words', () => {
    // 1.84M, 1.62M and 2.31M would all be 2M.
    const ways = valueNumbers([1_840_000, 1_620_000, 2_310_000]);
    expect(ways.at(-1)!(1_840_000)).toBe('1.8M');
  });
  it('reads a value out in full, without what a computer adds', () => {
    expect([0.1 + 0.2, 1234.56789, Number.MAX_SAFE_INTEGER].map((value) => exact(value, 'en'))).toEqual(['0.3', '1,234.56789', '9,007,199,254,740,991']);
  });
  it('cuts the words of a level in the weight they are drawn in', () => {
    const bold: TextWidth = (text, strong) => text.length * (strong ? 8 : 7);
    const [place] = placeLevels(bold, [{ y: 50, texts: ['Database threshold label'], weight: 1 }], 120, 100);
    expect(bold(place!.text, true)).toBeLessThanOrEqual(120);
  });
  it('places a level beside one that is not a number', () => {
    const [placed, lost] = placeLevels(aboutWidth, [{ y: 50, texts: ['Page'], weight: 2 }, { y: NaN, texts: ['Warn'], weight: 1 }], 200, 100);
    expect([placed?.text, lost]).toEqual(['Page', undefined]);
  });
  it('never writes two values alike that are 5% of a given axis apart', async () => {
    const share = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(fc.property(fc.integer({ min: 10_000, max: 2_000_000_000 }), share, fc.double({ min: 0.051, max: 1, noNaN: true }), (most, from, apart) => {
      const low = from * (1 - apart) * most;
      for (const way of valueNumbers([0, most], undefined, true)) expect(way(low)).not.toBe(way(low + apart * most));
    }), { numRuns: 1000 });
  });
  it('writes no value between the ends of an axis longer than those it measures the axis by', async () => {
    const end = fc.tuple(fc.integer({ min: 100, max: 999 }), fc.integer({ min: -4, max: 9 })).map(([digits, power]) => digits * 10 ** power);
    const share = fc.oneof(fc.double({ min: 0, max: 1, noNaN: true }), fc.integer({ min: 0, max: 99 }).map((part) => part / 100));
    await fc.assert(fc.property(end, fc.boolean(), share, fc.boolean(), (most, below, of, under) => {
      const ends = below ? [-most / 2, most] : [0, most];
      const part = most * of;
      // Just under a power of ten is where a value rounds to one digit more.
      const value = under && part > 0 ? 10 ** Math.floor(Math.log10(part)) * 0.999999 : part;
      const way = valueNumbers(ends, undefined, true).at(-1)!;
      expect(aboutWidth(way(value))).toBeLessThanOrEqual(widest(aboutWidth, valuesAlong(ends).map(way)));
    }), { numRuns: 5000, examples: [[1_000_000, false, 1, true], [2_000_000, false, 0.5, true], [6_480_000, false, 0.01, false]] });
  });

  it('measures an axis that is only zero by its zero', () => {
    expect(valuesAlong([0, 0])).toContain(0);
  });

  it('writes what would be 1,000k as 1M, and a tiny value as it is', () => {
    expect([999_400, 999_999].map(valueNumbers([0, 2_000_000], undefined, true).at(-1)!)).toEqual(['999k', '1M']);
    expect(valueNumbers([0, 1e-21], undefined, true).at(-1)!(1e-21)).not.toBe('0');
  });

  it('places a level as if one outside the plot were not there', async () => {
    const at = (y: fc.Arbitrary<number>) => fc.record({ y, texts: fc.tuple(word), weight: fc.integer({ min: 0, max: 2 }) });
    const outside = at(fc.oneof(fc.integer({ min: -40, max: -1 }), fc.integer({ min: 61, max: 100 })));
    await fc.assert(fc.property(fc.array(at(fc.integer({ min: 0, max: 60 })), { maxLength: 4 }), fc.array(outside, { maxLength: 3 }), (levels, others) => {
      expect(placeLevels(aboutWidth, [...levels, ...others], 400, 60).slice(0, levels.length)).toEqual(placeLevels(aboutWidth, levels, 400, 60));
    }), { numRuns: 1000 });
  });
  it('cuts a name between characters, never inside one', async () => {
    const characters = fc.array(fc.constantFrom('a', '-', 'é', 'e\u0301', '😀', '👩‍💻', '🇬🇧', '語'), { minLength: 1, maxLength: 20 });
    await fc.assert(fc.property(characters, fc.integer({ min: 20, max: 160 }), (name, room) => {
      const text = cutName(aboutWidth, name.join(''), room);
      if (text === name.join('') || text === '…') return;
      const [start, end] = text.split('…');
      expect(name.map((_, i) => name.slice(0, i).join(''))).toContain(start);
      expect(name.map((_, i) => name.slice(i).join(''))).toContain(end);
    }), { numRuns: 1000 });
  });
  it('breaks a name after a hyphen, a space or a slash, and cuts its middle', () => {
    expect(breakNames(aboutWidth, ['image-resizer', 'web'], 70)).toEqual([['image-', 'resizer'], ['web']]);
    expect(breakNames(aboutWidth, ['notifications'], 60)).toBeUndefined();
    expect(cutName(aboutWidth, 'src/cart/checkout.ts', 90)).toBe('src/c…ut.ts');
  });

  it('keeps an axis of two to five numbers, clear of each other, for any data', async () => {
    await fc.assert(fc.property(fc.tuple(amount, amount), size, fc.constantFrom('x' as const, 'y' as const), (ends, length, along) => {
      const low = Math.min(0, ...ends);
      const high = Math.max(0, ...ends) || 1;
      const { scale, ticks, write } = fitTicks(aboutWidth, () => scaleLinear<number>({ domain: [low, high], range: along === 'x' ? [0, length] : [length, 0] }), axisNumbers, along, length);
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks.length).toBeLessThanOrEqual(5);
      ticks.forEach((tick, i) => {
        if (i === 0) return;
        const apart = Math.abs(scale(tick) - scale(ticks[i - 1]!));
        expect(apart).toBeGreaterThanOrEqual(along === 'y' ? LINE : (aboutWidth(write(tick)) + aboutWidth(write(ticks[i - 1]!))) / 2);
      });
    }), { numRuns: 1000 });
  });
  it('thins numbers it did not choose, and keeps zero', () => {
    expect(thinTicks([-20, -10, 0, 10, 20], (value) => 50 - value)).toEqual([-20, 0, 20]);
    expect(clearTicks(aboutWidth, (count) => Array.from({ length: count }, (_, i) => i * 1000), (value) => value / 100, String, 10)).toHaveLength(1);
  });

  it('puts the words of notes where they touch nothing', async () => {
    await fc.assert(fc.property(fc.array(fc.record({ x: fc.integer({ min: 0, max: 600 }), text: word }), { maxLength: 8 }), fc.integer({ min: 1, max: 4 }), (given, rows) => {
      const notes = given.sort((a, b) => a.x - b.x);
      const boxes = placeNotes(aboutWidth, notes, 620, rows).flatMap((place, i) => {
        if (!place) return [];
        const wide = aboutWidth(notes[i]!.text, true);
        const from = place.anchor === 'start' ? notes[i]!.x + 3 : notes[i]!.x - 3 - wide;
        return [{ from, to: from + wide, row: place.row }];
      });
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(a.row !== b.row || a.to <= b.from || b.to <= a.from).toBe(true)));
      // A note on its own always has its words, when they fit at all.
      if (notes.length === 1 && aboutWidth(notes[0]!.text) < 300) expect(boxes).toHaveLength(1);
    }), { numRuns: 1000 });
  });
  it('keeps off the line of a note that has no words yet, so that three close together all have theirs', () => {
    const notes = [{ x: 350, text: 'deploy v4.12' }, { x: 385, text: 'flag on' }, { x: 405, text: 'rollback' }];
    expect(placeNotes(aboutWidth, notes, 640, 3)).toEqual([{ row: 0, anchor: 'end' }, { row: 1, anchor: 'start' }, { row: 0, anchor: 'start' }]);
  });
  it('gives the words of a danger the room, wherever it is among the notes', () => {
    const notes = [{ x: 300, text: 'Database failover', weight: 2 }, { x: 305, text: 'flag on' }, { x: 310, text: 'flag off' }];
    expect(placeNotes(aboutWidth, notes, 640, 1)[0]).toBeDefined();
    const last = [{ x: 300, text: 'flag on' }, { x: 305, text: 'flag off' }, { x: 310, text: 'Database failover', weight: 2 }];
    expect(placeNotes(aboutWidth, last, 640, 1)[2]).toBeDefined();
  });
  it('keeps the words of limits a line apart, and leaves out a warning before a danger', async () => {
    const level = fc.record({ y: fc.integer({ min: 0, max: 200 }), texts: fc.tuple(word), weight: fc.constantFrom(0, 1) });
    await fc.assert(fc.property(fc.array(level, { maxLength: 6 }), (levels) => {
      const at = placeLevels(aboutWidth, levels, 400, 200).flatMap((place) => (place ? [place.y] : [])).sort((a, b) => a - b);
      at.forEach((y, i) => { if (i > 0) expect(y - at[i - 1]!).toBeGreaterThanOrEqual(LINE); });
    }), { numRuns: 1000 });
    const crowded = [{ y: 5, texts: ['Warn'], weight: 0 }, { y: 6, texts: ['Page'], weight: 1 }];
    expect(placeLevels(aboutWidth, crowded, 200, 24).map((place) => place?.text)).toEqual([undefined, 'Page']);
  });
  it('ends words at the edge, or before a line that would run through them', () => {
    const peak = [{ x: 0, y: 90 }, { x: 300, y: 90 }, { x: 350, y: 10 }, { x: 400, y: 90 }];
    expect(clearOfLines([peak], 80, 130, 400)).toBe(400);
    expect(clearOfLines([peak], 80, 30, 400)).toBeCloseTo(331);
    expect(clearOfLines([[{ x: 0, y: 30 }, { x: 400, y: 30 }]], 80, 30, 400)).toBe(400);
    // A reading that stands alone has no line, and is drawn all the same.
    expect(clearOfLines([[{ x: 360, y: 30 }]], 80, 30, 400)).toBe(356);
  });
  it('has no line through words that are not at the edge, and keeps them on the chart', async () => {
    const line = fc.array(fc.tuple(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 0, max: 200 })), { minLength: 2, maxLength: 40 }).map((steps) => {
      let x = 0;
      return steps.map(([by, y]) => ({ x: (x += by), y }));
    });
    await fc.assert(fc.property(fc.array(line, { maxLength: 3 }), fc.integer({ min: 20, max: 200 }), fc.integer({ min: 12, max: 200 }), (lines, wide, y) => {
      const right = clearOfLines(lines, wide, y, 400);
      expect(right).toBeLessThanOrEqual(400);
      expect(right - wide).toBeGreaterThanOrEqual(0);
      if (right === 400) return;
      for (const each of lines) for (const [i, to] of each.slice(1).entries()) for (const share of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
        const x = each[i]!.x + share * (to.x - each[i]!.x);
        const at = each[i]!.y + share * (to.y - each[i]!.y);
        expect(x > right - wide && x < right && at > y - 12 && at < y + 4).toBe(false);
      }
    }), { numRuns: 1000 });
  });
  it('puts names beside their points, clear of each other and of every point', async () => {
    const point = fc.record({ text: word, x: fc.integer({ min: 0, max: 500 }), y: fc.integer({ min: 0, max: 240 }) });
    await fc.assert(fc.property(fc.array(point, { minLength: 1, maxLength: 20 }), fc.integer({ min: 1, max: 6 }), (points, count) => {
      const spots = placeNames(aboutWidth, points.slice(0, count), points, 520, 250).flatMap((spot) => {
        if (!spot) return [];
        const wide = aboutWidth(spot.text, true);
        const from = spot.anchor === 'start' ? spot.x : spot.x - wide;
        return [{ from, to: from + wide, y: spot.y }];
      });
      spots.forEach((a, i) => {
        spots.slice(i + 1).forEach((b) => expect(Math.abs(a.y - b.y) >= LINE || a.to <= b.from || b.to <= a.from).toBe(true));
        points.forEach((p) => expect(Math.abs(p.y - a.y) < 11 && p.x > a.from && p.x < a.to).toBe(false));
      });
    }), { numRuns: 500 });
  });
  it('writes a name further from a larger point, and keeps the others off it', () => {
    expect(placeNames(aboutWidth, [{ text: 'Search', x: 200, y: 100, more: 11 }], [], 520, 250)[0]).toMatchObject({ x: 221, y: 100, moved: false });
    const beside = (more: number) => placeNames(aboutWidth, [{ text: 'Search', x: 200, y: 100 }], [{ x: 265, y: 100, more }], 520, 250)[0]!.anchor;
    expect([beside(0), beside(20)]).toEqual(['start', 'end']);
  });
});
