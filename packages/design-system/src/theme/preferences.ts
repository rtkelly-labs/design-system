/**
 * What a reader's settings change about a Level, as data (ADR 0018).
 *
 * A setting is an override of whichever Level is active, never a Level of its
 * own, so there is no `slate-high-contrast` to keep in step. Each function
 * here takes a Level and returns the Level that reader gets, and the generator
 * emits the difference. The result is an ordinary {@link LevelDefinition}, so
 * the same gate that measures a Level measures it.
 */
import type { SyntaxHueRef } from '../lib/theme.ts';
import { FIXED_COLOURS, READER_COLORS } from './levels.ts';
import type { LevelDefinition, ReaderColorSet, ThemeLevel } from './levels.ts';

/** The colour a Hue reference stands for on a Level. `neutral` is whatever the Role falls back to. */
function resolveHue(def: LevelDefinition, ref: SyntaxHueRef, neutral: string): string {
  if (ref === 'neutral') return neutral;
  return ref.startsWith('bright.')
    ? def.paletteBright[ref.slice('bright.'.length) as keyof LevelDefinition['paletteBright']]
    : def.palette[ref as keyof LevelDefinition['palette']];
}

/** A Level with one of the reader colour sets in place of the standard code and diff colours. */
export function applyReaderColors(level: ThemeLevel, def: LevelDefinition, set: ReaderColorSet): LevelDefinition {
  const { syntaxHue, syntaxInk, deltaHue, deltaGround } = READER_COLORS[level][set];
  const ink = (ref: SyntaxHueRef) => resolveHue(def, ref, def.text.primary);
  const mark = (ref: SyntaxHueRef) => resolveHue(def, ref, def.text.secondary);
  return {
    ...def,
    syntax: {
      ...def.syntax,
      keyword: ink(syntaxHue.keyword),
      // A string has its quotes, so without a hue it is the quieter ink.
      string: mark(syntaxHue.string),
      constant: ink(syntaxHue.constant),
      function: ink(syntaxHue.function),
      type: ink(syntaxHue.type),
      ...syntaxInk,
    },
    ...(deltaHue && {
      delta: { added: mark(deltaHue.added), removed: mark(deltaHue.removed), moved: mark(deltaHue.moved) },
    }),
    ...(deltaGround && { deltaGround: { ...def.deltaGround, ...deltaGround } }),
  };
}

/**
 * DECISION (owner, 2026-12, ADR 0018): a Level in high contrast is ink on one
 * ground. Every surface is pure white or pure black and the ink is the other,
 * so lines hold the layout together instead of tones. A divider stays quieter
 * than an outline, or a table and a chart's grid would be louder than what is
 * in them. Diff tints and filled statuses stay, because they carry meaning.
 *
 * A state that only a surface showed is outlined instead: `readerSettings` in
 * `scripts/build-tokens.mjs`, and the `high-contrast:` variant.
 */
export function applyHighContrast(def: LevelDefinition): LevelDefinition {
  const { black, white } = FIXED_COLOURS;
  const [ground, ink] = def.polarity === 'dark' ? [black, white] : [white, black];
  return {
    ...def,
    surface: { ...def.surface, base: ground, raised: ground, sunken: ground, overlay: 'rgba(0, 0, 0, 0.8)' },
    codeGround: ground,
    text: { primary: ink, secondary: ink, muted: def.text.secondary, inverse: ground },
    border: { strong: ink, default: ink, subtle: def.border.default },
    accent: { ...def.accent, quiet: def.text.secondary },
    syntax: { ...def.syntax, comment: def.text.secondary },
    delta: { ...def.delta, moved: ink },
    deltaGround: { ...def.deltaGround, hunk: ground },
  };
}

/** The ladder as a reader with these settings sees it. */
export function readerLadder(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
  { colors, contrast }: { colors?: ReaderColorSet; contrast?: 'high' },
): Record<ThemeLevel, LevelDefinition> {
  const out = {} as Record<ThemeLevel, LevelDefinition>;
  for (const level of Object.keys(ladder) as ThemeLevel[]) {
    const coloured = colors ? applyReaderColors(level, ladder[level], colors) : ladder[level];
    out[level] = contrast ? applyHighContrast(coloured) : coloured;
  }
  return out;
}
