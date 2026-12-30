import { describe, expect, it } from 'vitest';
import { READER_DISTANCE, auditContrast, auditReaderColors, contrastRatio } from './contrast';
import { FIXED_COLOURS, LEVELS, READER_COLOR_SETS, THEME_LEVELS } from './levels';
import { applyHighContrast, applyReaderColors, readerLadder } from './preferences';

describe('reader colour sets', () => {
  it('clears every contrast floor, alone and in high contrast', () => {
    const failed = [undefined, ...READER_COLOR_SETS].flatMap((colors) =>
      ([undefined, 'high'] as const).flatMap((contrast) =>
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
    const slate = { ...LEVELS.slate.palette, blue: LEVELS.slate.delta.added, orange: LEVELS.slate.delta.removed };
    const standard = auditReaderColors({ ...LEVELS, slate: { ...LEVELS.slate, palette: slate } });
    const diff = standard.find((r) => r.level === 'slate' && r.set === 'red-green' && r.what === 'delta')!;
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

describe('high contrast', () => {
  it('never weakens a pair', () => {
    const before = auditContrast(LEVELS);
    const after = auditContrast(readerLadder(LEVELS, { contrast: 'high' }));
    after.forEach((r, i) => {
      expect(r.pair).toBe(before[i]!.pair);
      expect(r.ratio, `${r.level} ${r.pair}`).toBeGreaterThanOrEqual(before[i]!.ratio);
    });
  });

  it('puts everything on one pure ground', () => {
    for (const level of THEME_LEVELS) {
      const { surface, codeGround, text, border, polarity } = applyHighContrast(LEVELS[level]);
      const [ground, ink] = polarity === 'dark' ? [FIXED_COLOURS.black, FIXED_COLOURS.white] : [FIXED_COLOURS.white, FIXED_COLOURS.black];
      expect(new Set([surface.base, surface.raised, surface.sunken, codeGround])).toEqual(new Set([ground]));
      expect([text.primary, border.strong, border.default]).toEqual([ink, ink, ink]);
      // The quiet tones are still text at AAA, and a line anyone can see.
      expect(contrastRatio(text.muted, ground)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(border.subtle, ground)).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps a moved line in the secondary ink', () => {
    for (const level of THEME_LEVELS) {
      const { delta, text } = applyHighContrast(LEVELS[level]);
      expect(delta.moved, level).toBe(text.secondary);
    }
  });
});
