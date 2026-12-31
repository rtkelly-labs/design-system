import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  apcaContrast,
  auditContrast,
  auditHueAgreement,
  auditReaderApca,
  auditRestraint,
  auditSelectionDevices,
  auditTextHierarchy,
  contrastRatio,
  isReadableTextPair,
  MINIMUM_RATIO,
  oklab,
  parseColor,
  READER_APCA_FLOOR,
} from './contrast';
import { LEVELS, READER_COLOR_SETS, THEME_LEVELS, type LevelDefinition } from './levels';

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

  it('rides along on every readable pair the gate audits', () => {
    const readable = auditContrast(LEVELS).filter(isReadableTextPair);
    expect(readable.length).toBeGreaterThan(0);
    expect(readable.every((r) => typeof r.apca === 'number' && r.apca !== 0)).toBe(true);
  });
});

describe('isReadableTextPair', () => {
  it('includes text, code, diff, status mark, accent, intent, delta, and select pairs', () => {
    const results = auditContrast(LEVELS);
    const readable = results.filter(isReadableTextPair);
    const prefixes = [
      'text.',
      'accent.',
      'intent.',
      'delta.',
      'syntax.',
      'diff row: text.primary on deltaGround.',
      'diff sign: delta.',
      'diff hunk: text.secondary on deltaGround.hunk',
      'status mark: statusInk.',
      'select.option',
      'select.placeholder:',
    ];
    for (const prefix of prefixes) {
      expect(
        readable.some((r) => r.pair.startsWith(prefix)),
        `expected readable pairs to include ${prefix}`,
      ).toBe(true);
    }
  });

  it('excludes borders, raw palette swatches, and non-text separations', () => {
    const results = auditContrast(LEVELS);
    const nonReadable = results.filter((r) => !isReadableTextPair(r));
    expect(nonReadable.some((r) => r.pair.startsWith('border.'))).toBe(true);
    expect(nonReadable.some((r) => r.pair.startsWith('palette.'))).toBe(true);
    expect(nonReadable.some((r) => r.apca === null)).toBe(true);
    // Every non-readable pair must be explicitly accounted for so a newly added
    // text/code/status pair cannot slip past the filter unnoticed.
    const unclassified = nonReadable.filter(
      (r) => r.apca !== null && !r.pair.startsWith('border.') && !r.pair.startsWith('palette.'),
    );
    expect(unclassified).toEqual([]);
  });
});

describe('text hierarchy', () => {
  it('keeps muted clearly below secondary and stays monotonic on every ground', () => {
    // The trade #372 made: muted was darkened for legibility, but not so far that
    // it reads as a second secondary. 10 Lc is a floor for the regression, not a
    // standard; the shipped values sit at 12 or more.
    const steps = auditTextHierarchy(LEVELS);
    const tight = steps
      .filter((s) => s.mutedStep < 10)
      .map((s) => `${s.level} ${s.ground}: ${s.mutedStep.toFixed(1)}`);
    expect(tight).toEqual([]);
    expect(steps.every((s) => s.monotonic)).toBe(true);
  });

  it('detects non-monotonic text tones', () => {
    const inverted = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        text: { ...LEVELS.slate.text, muted: LEVELS.slate.text.primary },
      },
    };
    const broken = auditTextHierarchy(inverted).filter((s) => s.level === 'slate' && !s.monotonic);
    expect(broken).toHaveLength(3);
  });
});

describe('accessibility mode APCA and hierarchy gate', () => {
  it('passes every shipped Accessibility Mode combination', () => {
    const checks = auditReaderApca(LEVELS);
    const expectedSettings = (READER_COLOR_SETS.length + 1) * 2 - 1;
    const settings = new Set(checks.map((c) => c.setting));
    expect(settings.size).toBe(expectedSettings);
    const failing = checks
      .filter((c) => !c.passes)
      .map((c) => `${c.level} ${c.setting} ${c.pair}: ${c.detail}`);
    expect(failing).toEqual([]);
  });

  it('gates text-hierarchy monotonicity on Accessibility Mode ladders', () => {
    const inverted = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        text: { ...LEVELS.slate.text, muted: LEVELS.slate.text.primary },
      },
    };
    const failures = auditReaderApca(inverted).filter((c) => c.kind === 'hierarchy' && !c.passes);
    expect(failures.length).toBeGreaterThan(0);
    expect(failures.every((c) => c.level === 'slate')).toBe(true);
    expect(failures.some((c) => c.setting === 'red-green')).toBe(true);
  });

  it('catches high-contrast text that passes WCAG AA but fails the APCA content floor', () => {
    // On pure black, #767676 clears WCAG AA (4.62:1) while scoring only Lc -30.
    // `applyHighContrast` maps `def.text.secondary` to high-contrast `text.muted`.
    expect(contrastRatio('#767676', '#000000')).toBeGreaterThan(MINIMUM_RATIO.text);
    expect(Math.abs(apcaContrast('#767676', '#000000'))).toBeLessThan(READER_APCA_FLOOR.highContrastText);

    const weakMuted = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        text: { ...LEVELS.slate.text, secondary: '#767676' },
      },
    };
    const failures = auditReaderApca(weakMuted).filter(
      (c) => c.kind === 'apca' && c.level === 'slate' && c.setting === 'high contrast' && !c.passes,
    );
    expect(failures.some((c) => c.pair === 'text.muted on surface.base' && c.minimum === READER_APCA_FLOOR.highContrastText)).toBe(true);
  });

  it('catches high-contrast readable code/status pairs below highContrastReadable', () => {
    const weakStatus = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        statusInk: { ...LEVELS.slate.statusInk, danger: '#6b3636' },
      },
    };
    const failures = auditReaderApca(weakStatus).filter(
      (c) => c.kind === 'apca' && c.level === 'slate' && c.setting === 'high contrast' && !c.passes,
    );
    expect(
      failures.some(
        (c) =>
          c.pair === 'status mark: statusInk.danger on statusGround.danger' &&
          c.minimum === READER_APCA_FLOOR.highContrastReadable,
      ),
    ).toBe(true);
  });

  it('catches reader colour-set pairs below the base readable APCA floor without gating default auditContrast', () => {
    const dimMuted = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        surface: { ...LEVELS.slate.surface, base: '#000000', raised: '#000000', sunken: '#000000' },
        text: { ...LEVELS.slate.text, muted: '#767676' },
      },
    };
    // Default `auditContrast` only gates WCAG ratio, so #767676 on #000000 passes there.
    const defaultMuted = auditContrast(dimMuted).find(
      (c) => c.level === 'slate' && c.pair === 'text.muted on surface.base',
    )!;
    expect(defaultMuted.passes).toBe(true);
    expect(Math.abs(defaultMuted.apca!)).toBeLessThan(READER_APCA_FLOOR.readable);

    // Accessibility Mode gates APCA |Lc| and catches it.
    const readerFailures = auditReaderApca(dimMuted).filter(
      (c) => c.kind === 'apca' && c.level === 'slate' && c.setting === 'red-green' && !c.passes,
    );
    expect(
      readerFailures.some(
        (c) => c.pair === 'text.muted on surface.base' && c.minimum === READER_APCA_FLOOR.readable,
      ),
    ).toBe(true);
  });
});

describe('oklab', () => {
  it('parses 3-digit hex, 6-digit hex, whitespace, rgb(), and rgba() identically', () => {
    const ref = oklab('#aabbcc');
    expect(oklab('#abc')).toEqual(ref);
    expect(oklab('  #AABBCC  ')).toEqual(ref);
    expect(oklab('rgb(170, 187, 204)')).toEqual(ref);
    expect(oklab('rgba(170, 187, 204, 0.5)')).toEqual(ref);
    expect(oklab('rgb(170 187 204 / 0.25)')).toEqual(ref);
  });

  it('produces exact endpoints for black and white', () => {
    const [bl, ba, bb] = oklab('#000');
    expect(bl).toBeCloseTo(0, 6);
    expect(ba).toBeCloseTo(0, 6);
    expect(bb).toBeCloseTo(0, 6);

    const [wl, wa, wb] = oklab('rgb(255, 255, 255)');
    expect(wl).toBeCloseTo(1, 6);
    expect(wa).toBeCloseTo(0, 6);
    expect(wb).toBeCloseTo(0, 6);
  });

  it('throws on unparseable colours instead of returning NaN', () => {
    expect(() => oklab('not-a-colour')).toThrow('Unparseable colour');
    expect(() => oklab('#12')).toThrow('Unparseable colour');
  });

  it('works through auditHueAgreement neutral chroma check with shorthand and rgb() colours', () => {
    const neutralRgb = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        accent: { ...LEVELS.slate.accent, quiet: 'rgb(153, 153, 176)' },
        syntax: { ...LEVELS.slate.syntax, comment: '#999' },
      },
    };
    const neutrals = auditHueAgreement(neutralRgb).filter(
      (r) => r.level === 'slate' && (r.role === 'accent.quiet' || r.role === 'syntax.comment'),
    );
    expect(neutrals).toHaveLength(2);
    expect(neutrals.every((r) => r.passes)).toBe(true);
  });
});

describe('restraint', () => {
  it('holds on every shipped Level', () => {
    const failing = auditRestraint(LEVELS)
      .filter((r) => !r.passes)
      .map((r) => `${r.level} ${r.rule}: ${r.detail}`);
    expect(failing).toEqual([]);
  });

  it('catches the Level this was written for', () => {
    // slate as it shipped (as `midnight`) in 0.20: white text, white frame and shadow,
    // dividers in the muted ink, neon accents with pink beside red.
    const loud = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        surface: { ...LEVELS.slate.surface, base: '#0a0a1a', raised: '#14142a' },
        text: { ...LEVELS.slate.text, primary: '#ffffff', muted: '#9d9db4' },
        border: { ...LEVELS.slate.border, default: '#9d9db4' },
        accent: { ...LEVELS.slate.accent, primary: '#22d3ee', secondary: '#facc15', tertiary: '#f955a4' },
        intent: { ...LEVELS.slate.intent, success: '#39ff14', warning: '#ff8c00', danger: '#ff586e' },
        shadow: '#ffffff',
      },
    };
    const failed = auditRestraint(loud)
      .filter((r) => !r.passes)
      .map((r) => r.rule)
      .sort();
    expect(failed).toEqual([
      'accent distance',
      'elevation step',
      'lightness band',
      'quiet rules',
      'shadow direction',
      'text ceiling',
    ]);
  });

  it('catches a name that is nearly the colour of a keyword', () => {
    const { slate } = LEVELS;
    const close = { ...LEVELS, slate: { ...slate, syntax: { ...slate.syntax, type: slate.accent.secondary } } };
    const failed = auditRestraint(close).filter((r) => !r.passes);
    expect(failed.map((r) => `${r.level} ${r.rule}`)).toEqual(['slate syntax distance']);
    expect(failed[0]!.detail).toContain('syntax.keyword and syntax.type');
  });

  it('enforces quiet rules across surface.raised and surface.sunken, not just surface.base', () => {
    // Move surface.raised so border.default and text.muted are within 0.5:1 on
    // raised while base and sunken still have comfortable margin.
    const tightOnRaised = {
      ...LEVELS,
      slate: {
        ...LEVELS.slate,
        surface: { ...LEVELS.slate.surface, raised: '#85858b' },
      },
    };
    const quietCheck = auditRestraint(tightOnRaised).find(
      (r) => r.level === 'slate' && r.rule === 'quiet rules',
    )!;
    expect(quietCheck.passes).toBe(false);
    expect(quietCheck.detail).toContain('on surface.raised');

    const tightOnSunken = {
      ...LEVELS,
      sketch: {
        ...LEVELS.sketch,
        surface: { ...LEVELS.sketch.surface, sunken: '#68707a' },
      },
    };
    const sunkenCheck = auditRestraint(tightOnSunken).find(
      (r) => r.level === 'sketch' && r.rule === 'quiet rules',
    )!;
    expect(sunkenCheck.passes).toBe(false);
    expect(sunkenCheck.detail).toContain('on surface.sunken');
  });
});

/**
 * Resolve a `--ds-*` colour token used by `.docs-codeblock-copy` against a Level.
 * Keeping the map explicit ensures an unrecognised token fails the test loudly.
 */
function resolveCopyToken(def: LevelDefinition, value: string): string {
  const token = value.match(/^var\((--ds-[a-z-]+)\)$/)?.[1];
  const map: Record<string, string> = {
    '--ds-surface-base': def.surface.base,
    '--ds-surface-raised': def.surface.raised,
    '--ds-surface-sunken': def.surface.sunken,
    '--ds-text-primary': def.text.primary,
    '--ds-text-secondary': def.text.secondary,
    '--ds-text-muted': def.text.muted,
    '--ds-text-inverse': def.text.inverse,
    '--ds-intent-success': def.intent.success,
    '--ds-accent-primary': def.accent.primary,
  };
  if (!token || !(token in map)) throw new Error(`Unexpected token in .docs-codeblock-copy: ${value}`);
  return map[token]!;
}

/**
 * Evaluate the winning `color` and `background-color` for `.docs-codeblock-copy`
 * from `src/prose.css` under a given `{ hovered, copied }` pointer state.
 */
function resolveCopyButtonPair(css: string, state: { hovered: boolean; copied: boolean }): { color: string; background: string } {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media\s*\([^{]+\)\s*\{[\s\S]*?\}\s*\}/g, '');
  const matched: Array<{ specificity: number; order: number; body: string }> = [];
  let order = 0;

  for (const match of stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (match[1] ?? '').split(',').map((s) => s.trim());
    const body = match[2] ?? '';
    for (const selector of selectors) {
      if (!selector.startsWith('.docs-codeblock-copy')) continue;
      const rest = selector.slice('.docs-codeblock-copy'.length);
      if (rest.includes(' ')) continue;
      if (rest.includes(':focus-visible')) continue;
      if (rest.includes(':hover') && !state.hovered) continue;
      if (rest.includes(":not([data-copied='true'])") && state.copied) continue;
      if (rest.includes("[data-copied='true']") && !rest.includes(":not([data-copied='true'])") && !state.copied) continue;
      const specificity = 1 + (rest.match(/(:hover|\[data-copied='true'\])/g)?.length ?? 0);
      matched.push({ specificity, order: order++, body });
    }
  }

  matched.sort((a, b) => a.specificity - b.specificity || a.order - b.order);
  let color = '';
  let background = '';
  for (const rule of matched) {
    for (const decl of rule.body.split(';')) {
      const [prop, val] = decl.split(':').map((s) => s.trim());
      if (prop === 'color' && val) color = val;
      if (prop === 'background-color' && val) background = val;
    }
  }
  return { color, background };
}

describe('codeblock copy button contrast', () => {
  const proseCss = readFileSync(path.join(import.meta.dirname, '..', 'prose.css'), 'utf8');

  it('keeps readable contrast on both levels when copied and still hovered', () => {
    const pair = resolveCopyButtonPair(proseCss, { hovered: true, copied: true });
    expect(pair.color).toBeTruthy();
    expect(pair.background).toBeTruthy();

    for (const level of THEME_LEVELS) {
      const def = LEVELS[level];
      const ratio = contrastRatio(resolveCopyToken(def, pair.color), resolveCopyToken(def, pair.background));
      expect(ratio, `${level}: ${pair.color} on ${pair.background}`).toBeGreaterThanOrEqual(MINIMUM_RATIO.text);
    }
  });

  it('keeps readable contrast on both levels when hovered before copying', () => {
    const pair = resolveCopyButtonPair(proseCss, { hovered: true, copied: false });
    for (const level of THEME_LEVELS) {
      const def = LEVELS[level];
      const ratio = contrastRatio(resolveCopyToken(def, pair.color), resolveCopyToken(def, pair.background));
      expect(ratio, `${level}: ${pair.color} on ${pair.background}`).toBeGreaterThanOrEqual(MINIMUM_RATIO.text);
    }
  });
});

describe('parseColor', () => {
  it('parses 4-digit and 8-digit hex alpha channels into 0–1', () => {
    expect(parseColor('#0000')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseColor('#000f')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(parseColor('#00000080').a).toBeCloseTo(128 / 255, 6);
  });
});
