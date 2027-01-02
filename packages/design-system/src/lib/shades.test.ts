import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { contrastRatio, oklab, parseColor, simulateVision } from '../theme/contrast';
import { LEVELS, type LevelDefinition } from '../theme/levels';
import { readerLadder } from '../theme/preferences';
import { SHADE_FILLS, SHADES, SHADES_UNDER, shadeOf, shadeStarts } from './shades';

const themes = [LEVELS, readerLadder(LEVELS, { contrast: 'high' })].flatMap((ladder) => Object.values(ladder));
/** The fill as it is on the page, as hex. */
function drawn(shade: string, level: LevelDefinition): string {
  const [, role, percent] = /accent-(primary|secondary)(?:\/(\d+))?/.exec(shade)!;
  const share = Number(percent ?? 100) / 100;
  const [ink, page] = [parseColor(level.accent[role as 'primary' | 'secondary']), parseColor(level.surface.base)];
  return `#${(['r', 'g', 'b'] as const).map((part) => Math.round(ink[part] * share + page[part] * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}

describe('SHADES', () => {
  it('are the same in a drawing', () => {
    expect(SHADE_FILLS.map((fill) => fill.replace('fill-', 'bg-'))).toEqual(SHADES.map((shade) => shade.split(' ')[0]));
  });
  it('has a number on every one that can be read, in every theme', () => {
    for (const level of themes) for (const shade of [...SHADES, ...SHADES_UNDER]) {
      expect(contrastRatio(shade.endsWith('inverse') ? level.text.inverse : level.text.primary, drawn(shade, level))).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('can be told apart next to each other by every reader, with no colour at all', () => {
    // 0.08 is the floor for the colours of code: READER_DISTANCE in theme/contrast.ts.
    for (const shades of [SHADES, SHADES_UNDER]) for (const level of themes) for (const vision of [undefined, 'protanopia', 'deuteranopia', 'tritanopia', 'none'] as const) {
      const seen = shades.map((shade) => {
        const [light, a, b] = oklab(vision && vision !== 'none' ? simulateVision(drawn(shade, level), vision) : drawn(shade, level));
        return vision === 'none' ? [light, 0, 0] as const : [light, a, b] as const;
      });
      for (const [i, x] of seen.slice(1).entries()) expect(Math.hypot(x[0] - seen[i]![0], x[1] - seen[i]![1], x[2] - seen[i]![2])).toBeGreaterThan(0.08);
    }
  });
});

const number = fc.oneof(fc.integer({ min: -5000, max: 5_000_000 }), fc.double({ min: -1e9, max: 1e9, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }));
const values = fc.array(number, { minLength: 1, maxLength: 60 });
const scale = fc.constantFrom('even' as const, 'quantile' as const);

describe('shadeStarts', () => {
  it('starts on round numbers', () => {
    expect(shadeStarts([0, 3, 48])).toEqual([0, 12, 24, 36]);
    expect(shadeStarts([95.2, 99.9])).toEqual([94.5, 96, 97.5, 99]);
    expect(shadeStarts([0.1, 0.4])).toEqual([0.08, 0.16, 0.24, 0.32]);
    expect(shadeStarts([7, 7])).toEqual([7]);
    expect(shadeStarts([])).toEqual([]);
    expect(shadeStarts([-0, 0])).toEqual([0]);
  });
  it('tells large numbers apart that are close together', async () => {
    expect(shadeStarts([-6921260482433170, -6921260482433165])).toEqual([-6921260482433170, -6921260482433165]);
    expect(shadeStarts([1151837949190674, 1151837949190683])).toEqual([1151837949190674, 1151837949190683]);
    await fc.assert(fc.property(fc.integer({ min: -Number.MAX_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER - 1000 }), fc.integer({ min: 1, max: 1000 }), (low, more) => {
      const starts = shadeStarts([low, low + more]);
      expect(starts).toEqual([...new Set(starts)].sort((a, b) => a - b));
      expect(shadeOf(low, starts)).toBeLessThan(shadeOf(low + more, starts));
    }), { numRuns: 1000 });
  });
  it('has the lightest and the strongest for the least and the most, whatever they are', async () => {
    expect([shadeStarts([0, Number.MIN_VALUE]), shadeStarts([-1e308, 1e308])]).toEqual([[0, Number.MIN_VALUE], [-1e308, 1e308]]);
    const often = fc.oneof({ weight: 4, arbitrary: fc.constant(0) }, { weight: 4, arbitrary: fc.constant(900) }, { weight: 1, arbitrary: fc.integer({ min: 1, max: 900 }) });
    await fc.assert(fc.property(fc.array(often, { minLength: 2, maxLength: 60 }), (list) => {
      const starts = shadeStarts(list, 'quantile');
      const different = new Set(list).size;
      expect(starts).toHaveLength(Math.min(different, SHADES.length));
      if (different > 1) expect(shadeOf(Math.min(...list), starts)).toBeLessThan(shadeOf(Math.max(...list), starts));
    }));
  });
  it('gives as many cells to each, when a few are far larger than the rest', () => {
    const starts = shadeStarts([1, 2, 3, 4, 5, 6, 7, 9000], 'quantile');
    expect(starts).toEqual([1, 3, 5, 7]);
    // Most of the cells are zero.
    expect(shadeStarts([0, 0, 0, 0, 0, 9], 'quantile')).toEqual([0, 9]);
    expect(shadeStarts([0, 0, 0, 0, 0, 0, 0, 5, 40, 900], 'quantile')).toEqual([0, 5, 40, 900]);
    // Most are the highest.
    expect(shadeStarts([0, 1, 2, 2, 2, 2, 2, 2], 'quantile')).toEqual([0, 1, 2]);
  });
  it('goes up, covers every value, and uses the lightest and the strongest', async () => {
    await fc.assert(fc.property(values, scale, (list, how) => {
      const starts = shadeStarts(list, how);
      expect(starts.length).toBeGreaterThan(0);
      expect(starts.length).toBeLessThanOrEqual(SHADES.length);
      expect(starts).toEqual([...new Set(starts)].sort((a, b) => a - b));
      // Give or take what floating point leaves behind.
      expect(starts[0]!).toBeLessThanOrEqual(Math.min(...list) + 1e-9 * Math.max(...list.map(Math.abs)));
      expect(shadeOf(Math.max(...list), starts)).toBe(SHADES.length - 1);
    }));
  });
  it('gives a larger value a shade as strong or stronger', async () => {
    await fc.assert(fc.property(values, scale, number, number, (list, how, a, b) => {
      const starts = shadeStarts(list, how);
      expect(shadeOf(Math.min(a, b), starts)).toBeLessThanOrEqual(shadeOf(Math.max(a, b), starts));
    }));
  });
});
