import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { oklab, parseColor, simulateVision } from '../theme/contrast';
import { LEVELS, type LevelDefinition } from '../theme/levels';
import { readerLadder } from '../theme/preferences';
import { fillColor, type SeriesColorStrategy, type SeriesFill, seriesFills, TEXTURES } from './seriesFills';

const VISIONS = ['all colours', 'protanopia', 'deuteranopia', 'tritanopia', 'no colours'] as const;
const themes = [LEVELS, readerLadder(LEVELS, { contrast: 'high' })].flatMap((ladder) => Object.values(ladder));
const roles = (level: LevelDefinition): Record<string, string> => ({ 'var(--ds-accent-primary)': level.accent.primary, 'var(--ds-accent-secondary)': level.accent.secondary, 'var(--ds-text-secondary)': level.text.secondary, 'var(--ds-accent-tertiary)': level.accent.tertiary, ...Object.fromEntries(Object.entries(level.intent).map(([name, color]) => [`var(--ds-intent-${name})`, color])) });

/** The fill as it is on the page, as hex. */
function drawn({ role, share }: SeriesFill, level: LevelDefinition): string {
  const [ink, page] = [parseColor(roles(level)[role]!), parseColor(level.surface.base)];
  return `#${(['r', 'g', 'b'] as const).map((part) => Math.round(ink[part] * share + page[part] * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}
/** How far apart the two nearest are, in OKLab, for the reader and theme where they are nearest. */
function nearest(fills: readonly SeriesFill[]): number {
  return Math.min(...themes.flatMap((level) => VISIONS.flatMap((vision) => {
    const seen = fills.map((fill) => {
      const color = drawn(fill, level);
      const [light, a, b] = oklab(vision === 'all colours' || vision === 'no colours' ? color : simulateVision(color, vision));
      return vision === 'no colours' ? [light, 0, 0] as const : [light, a, b] as const;
    });
    return seen.flatMap((x, i) => seen.slice(i + 1).map((y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])));
  })));
}
const fills = (count: number, strategy: SeriesColorStrategy, emphasised = 0) => seriesFills(Array.from({ length: count }), strategy, emphasised);

describe('seriesFills', () => {
  it('can be told apart by every reader, in every theme, with no colour at all', () => {
    // 0.08 is the floor for the colours of code: READER_DISTANCE in theme/contrast.ts.
    expect([2, 3, 4].map((count) => nearest(fills(count, 'categorical'))).filter((d) => d < 0.08)).toEqual([]);
    expect([2, 3, 4].map((count) => nearest(fills(count, 'ordered'))).filter((d) => d < 0.08)).toEqual([]);
    for (const at of [0, 1, 2]) expect(nearest(fills(3, 'emphasis', at))).toBeGreaterThan(0.08);
  });
  it('gives no two series the same look, whatever there is, while a colour has one left', async () => {
    const accents = fc.array(fc.constantFrom(undefined, 'primary' as const, 'secondary' as const, 'success' as const, 'info' as const), { minLength: 1, maxLength: 20 });
    await fc.assert(fc.property(accents, fc.constantFrom('categorical' as const, 'ordered' as const, 'emphasis' as const), fc.nat(), (given, strategy, at) => {
      const made = seriesFills(given, strategy, at % given.length);
      for (const level of themes) for (const kind of ['lines', 'readerLines'] as const) for (const color of new Set(made.map((fill) => drawn(fill, level)))) {
        const same = made.filter((fill) => drawn(fill, level) === color).map((fill) => TEXTURES[fill[kind] - 1] ?? 'plain');
        // A colour has as many looks as there are lines, and one with none.
        expect(new Set(same).size).toBe(Math.min(same.length, TEXTURES.length + 1));
      }
    }), { numRuns: 500 });
  });
  it('keeps a colour that has a meaning, and has lines for a reader who cannot see it', () => {
    expect(seriesFills(['success', 'danger'], 'ordered', 0)).toEqual([
      { role: 'var(--ds-intent-success)', share: 1, lines: 0, readerLines: 0 },
      { role: 'var(--ds-intent-danger)', share: 1, lines: 0, readerLines: 1 },
    ]);
  });
});
