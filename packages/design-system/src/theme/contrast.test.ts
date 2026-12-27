import { readFileSync } from 'node:fs';
import path from 'node:path';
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
import { LEVELS, THEME_LEVELS, type LevelDefinition } from './levels';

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

  it('catches a name a colour-blind reader cannot tell from a keyword', () => {
    // Types and functions in accent.primary: far enough apart with full colour
    // vision, and nearly one colour without it.
    const { midnight } = LEVELS;
    const close = { ...LEVELS, midnight: { ...midnight, syntax: { ...midnight.syntax, type: midnight.accent.primary } } };
    const failed = auditRestraint(close).filter((r) => !r.passes);
    expect(failed.map((r) => `${r.level} ${r.rule}`)).toEqual(['midnight syntax distance']);
    expect(failed[0]!.detail).toContain('syntax.type, with deuteranopia');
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
