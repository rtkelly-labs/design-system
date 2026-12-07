import { describe, expect, it } from 'vitest';
import {
  apcaContrast,
  auditContrast,
  auditRestraint,
  auditSelectionDevices,
  auditTextHierarchy,
  contrastRatio,
  MINIMUM_RATIO,
} from './contrast';
import { LEVELS, THEME_LEVELS } from './levels';

/**
 * The state rule — selected state is an accent fill or edge, never a surface
 * pair — rests on two facts about the ladder. Both are asserted here so a
 * palette change that broke either would say so, rather than letting the rule
 * quietly become wrong.
 */
describe('selection devices', () => {
  const results = auditSelectionDevices(LEVELS);

  it('audits every level', () => {
    for (const level of THEME_LEVELS) {
      expect(results.some((r) => r.level === level)).toBe(true);
    }
  });

  it('fill and edge clear the non-text bar on every level and every surface', () => {
    const devices = results.filter((r) => r.device !== 'surface pair');
    const failing = devices.filter((r) => !r.passes).map((r) => `${r.level}: ${r.pair} ${r.ratio.toFixed(2)}`);
    expect(failing).toEqual([]);
    expect(devices.every((r) => r.minimum === MINIMUM_RATIO.stateDevice)).toBe(true);
  });

  it('no surface pair is a selection device on any level', () => {
    // This is the fact the rule is built on. If a wider surface ramp ever makes
    // it false on one rung, the rule needs re-stating before the ramp ships:
    // a surface-pair widget would pass review there and vanish on the others.
    const pairs = results.filter((r) => r.device === 'surface pair');
    expect(pairs.length).toBe(THEME_LEVELS.length * 3);
    const usable = pairs.filter((r) => r.passes).map((r) => `${r.level}: ${r.pair} ${r.ratio.toFixed(2)}`);
    expect(usable).toEqual([]);
  });

  it('measures the light level where the trap actually bites', () => {
    // The concrete number behind the rule: on a light level the raised surface
    // is barely off the page, so elevation cannot be carried by the ground.
    // `sketch` goes base #f5f3ec -> raised #ffffff, which is the whole available
    // headroom above warm paper — and it is still only a 1.11:1 step. That is
    // why the offset shadow and the 2px border do the work; see DESIGN.md § 5.
    const ratio = contrastRatio(LEVELS.sketch.surface.raised, LEVELS.sketch.surface.base);
    expect(ratio).toBeLessThan(1.3);
  });
});

/**
 * APCA is reported, not gated, but a reported number that is wrong is worse
 * than none. Pinned to the reference values the APCA-W3 0.0.98G README
 * publishes for its own implementation.
 */
describe('apcaContrast', () => {
  it('matches the published reference values', () => {
    expect(apcaContrast('#888888', '#ffffff')).toBeCloseTo(63.056, 2);
    expect(apcaContrast('#ffffff', '#888888')).toBeCloseTo(-68.541, 2);
    expect(apcaContrast('#000000', '#aaaaaa')).toBeCloseTo(58.146, 2);
    expect(apcaContrast('#aaaaaa', '#000000')).toBeCloseTo(-56.241, 2);
  });

  it('is signed by polarity and not symmetric, unlike a WCAG ratio', () => {
    expect(contrastRatio('#888888', '#ffffff')).toBeCloseTo(contrastRatio('#ffffff', '#888888'), 6);
    expect(Math.abs(apcaContrast('#888888', '#ffffff'))).not.toBeCloseTo(
      Math.abs(apcaContrast('#ffffff', '#888888')),
      0,
    );
  });

  it('rides along on every text pair the gate audits', () => {
    const text = auditContrast(LEVELS).filter((r) => r.pair.startsWith('text.'));
    expect(text.length).toBeGreaterThan(0);
    expect(text.every((r) => typeof r.apca === 'number' && r.apca !== 0)).toBe(true);
  });
});

describe('text hierarchy', () => {
  it('keeps muted clearly below secondary on every ground', () => {
    // The trade #372 made: muted was darkened for legibility, but not so far that
    // it reads as a second secondary. 10 Lc is a floor for the regression, not a
    // standard; the shipped values sit at 12 or more.
    const tight = auditTextHierarchy(LEVELS)
      .filter((s) => s.mutedStep < 10)
      .map((s) => `${s.level} ${s.ground}: ${s.mutedStep.toFixed(1)}`);
    expect(tight).toEqual([]);
  });
});

describe('restraint', () => {
  it('holds on every shipped Level', () => {
    const failing = auditRestraint(LEVELS)
      .filter((r) => !r.passes)
      .map((r) => `${r.level} ${r.rule}: ${r.detail}`);
    expect(failing).toEqual([]);
  });

  it('catches a change colour that is an accent', () => {
    // As shipped before "moved" lost its hue: the violet of accent.secondary.
    const shared = {
      ...LEVELS,
      sketch: { ...LEVELS.sketch, delta: { ...LEVELS.sketch.delta, moved: LEVELS.sketch.accent.secondary } },
    };
    const failed = auditRestraint(shared).filter((r) => !r.passes);
    expect(failed.map((r) => `${r.level} ${r.rule}`)).toEqual(['sketch change distance']);
    expect(failed[0]!.detail).toContain('accent.secondary and delta.moved are 0.000 apart');
  });

  it('catches diff grounds left behind by a new page colour', () => {
    // The literals solved for the 0.20 page, on the lifted one.
    const stale = {
      ...LEVELS,
      midnight: { ...LEVELS.midnight, deltaGround: { added: '#0f2a17', removed: '#2e1020', hunk: '#1c1c38' } },
    };
    const failed = auditRestraint(stale).filter((r) => !r.passes);
    expect(failed.map((r) => r.rule)).toEqual(['diff tint', 'diff tint', 'diff tint']);
    expect(failed[1]!.detail).toContain('deltaGround.removed is #2e1020, 1.07:1');
  });

  it('catches a half-levelled palette and a bright Hue that is not brighter', () => {
    // As shipped for one commit: four Hues left at their neon-era lightness.
    const uneven = {
      ...LEVELS,
      midnight: {
        ...LEVELS.midnight,
        palette: { ...LEVELS.midnight.palette, pink: '#fa69af' },
        paletteBright: { ...LEVELS.midnight.paletteBright, red: '#ff939b' },
      },
    };
    const failed = auditRestraint(uneven).filter((r) => !r.passes);
    expect(failed.map((r) => r.rule)).toEqual(['palette band', 'bright lift']);
  });

  it('catches two code colours too close to tell apart', () => {
    // Keyword violet beside a magenta constant, as code looked when it borrowed the accents.
    const blurred = {
      ...LEVELS,
      midnight: { ...LEVELS.midnight, syntax: { ...LEVELS.midnight.syntax, type: LEVELS.midnight.palette.magenta } },
    };
    const failed = auditRestraint(blurred).filter((r) => !r.passes);
    expect(failed.map((r) => `${r.level} ${r.rule}`)).toEqual(['midnight syntax distance']);
    expect(failed[0]!.detail).toContain('syntax.keyword and syntax.type are 0.091 apart');
  });

  it('catches the Level this was written for', () => {
    // midnight as it shipped in 0.20: white text, white frame and shadow,
    // dividers in the muted ink, neon accents with pink beside red.
    const loud = {
      ...LEVELS,
      midnight: {
        ...LEVELS.midnight,
        surface: { ...LEVELS.midnight.surface, base: '#0a0a1a', raised: '#14142a' },
        text: { ...LEVELS.midnight.text, primary: '#ffffff', muted: '#9d9db4' },
        border: { ...LEVELS.midnight.border, default: '#9d9db4' },
        accent: { ...LEVELS.midnight.accent, primary: '#22d3ee', secondary: '#facc15', tertiary: '#f955a4' },
        intent: { ...LEVELS.midnight.intent, success: '#39ff14', warning: '#ff8c00', danger: '#ff586e' },
        shadow: '#ffffff',
      },
    };
    const failed = [...new Set(auditRestraint(loud).filter((r) => !r.passes).map((r) => r.rule))].sort();
    expect(failed).toEqual([
      'accent distance',
      'diff tint',
      'elevation step',
      'lightness band',
      'quiet rules',
      'shadow direction',
      'text ceiling',
    ]);
  });
});
