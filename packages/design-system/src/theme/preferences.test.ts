import { describe, expect, it } from 'vitest';
import { READER_DISTANCE, auditContrast, auditReaderColors } from './contrast';
import { LEVELS, READER_COLOR_SETS, THEME_LEVELS } from './levels';
import { applyMoreContrast, applyReaderColors, readerLadder } from './preferences';

describe('reader colour sets', () => {
  it('clears every contrast floor, alone and with more contrast', () => {
    const failed = [undefined, ...READER_COLOR_SETS].flatMap((colors) =>
      ([undefined, 'more'] as const).flatMap((contrast) =>
        auditContrast(readerLadder(LEVELS, { colors, contrast })).filter((r) => !r.passes).map((r) => `${colors} ${contrast} ${r.level} ${r.pair}`),
      ),
    );
    expect(failed).toEqual([]);
  });

  it('keeps its colours apart for the reader it is for', () => {
    const checks = auditReaderColors(LEVELS);
    expect(checks).toHaveLength(THEME_LEVELS.length * 2 * 2);
    expect(checks.filter((r) => !r.passes).map((r) => r.detail)).toEqual([]);
  });

  it('does better than the standard colours, which is the point of choosing it', () => {
    // The standard diff on slate, measured as the set replaces it: 0.04 with deuteranopia.
    const midnight = { ...LEVELS.midnight.palette, blue: LEVELS.midnight.delta.added, orange: LEVELS.midnight.delta.removed };
    const standard = auditReaderColors({ ...LEVELS, midnight: { ...LEVELS.midnight, palette: midnight } });
    const diff = standard.find((r) => r.level === 'midnight' && r.set === 'red-green' && r.what === 'delta')!;
    expect(diff.passes).toBe(false);
    expect(diff.distance).toBeLessThan(READER_DISTANCE.delta / 4);
  });

  it('uses one ink for names without colour, and the quieter one for strings', () => {
    for (const level of THEME_LEVELS) {
      const def = LEVELS[level];
      const { keyword, string, constant, function: fn, type } = applyReaderColors(level, def, 'none').syntax;
      expect([keyword, constant, fn, type]).toEqual(Array(4).fill(def.text.primary));
      expect(string).toBe(def.text.secondary);
    }
  });
});

describe('more contrast', () => {
  it('never weakens a pair', () => {
    const before = auditContrast(LEVELS);
    const after = auditContrast(readerLadder(LEVELS, { contrast: 'more' }));
    after.forEach((r, i) => {
      expect(r.pair).toBe(before[i]!.pair);
      expect(r.ratio, `${r.level} ${r.pair}`).toBeGreaterThanOrEqual(before[i]!.ratio);
    });
  });

  it('uses only colours the Level already declares', () => {
    for (const level of THEME_LEVELS) {
      const def = LEVELS[level];
      const own = new Set([...Object.values(def.text), ...Object.values(def.border)]);
      const more = applyMoreContrast(def);
      for (const value of [...Object.values(more.border), more.text.muted, more.accent.quiet, more.syntax.comment]) expect(own).toContain(value);
    }
  });
});
