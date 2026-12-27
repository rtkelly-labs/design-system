/**
 * What a reader's settings change about a Level, as data (ADR 0018).
 *
 * A setting is an override of whichever Level is active, never a Level of its
 * own, so there is no `midnight-high-contrast` to keep in step. Each function
 * here takes a Level and returns the Level that reader gets, and the generator
 * emits the difference. The result is an ordinary {@link LevelDefinition}, so
 * the same gate that measures a Level measures it.
 */
import type { SyntaxHueRef } from '../lib/theme.ts';
import { READER_COLORS } from './levels.ts';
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
 * A Level with more contrast. Every value is another the same Level already
 * declares: small text takes the tone above it, and each line steps up until
 * the outline of a control is drawn in the ink itself.
 */
export function applyMoreContrast(def: LevelDefinition): LevelDefinition {
  return {
    ...def,
    text: { ...def.text, muted: def.text.secondary },
    border: { strong: def.text.primary, default: def.text.secondary, subtle: def.border.default },
    accent: { ...def.accent, quiet: def.text.secondary },
    syntax: { ...def.syntax, comment: def.text.secondary },
  };
}

/** The ladder as a reader with these settings sees it. */
export function readerLadder(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
  { colors, contrast }: { colors?: ReaderColorSet; contrast?: 'more' },
): Record<ThemeLevel, LevelDefinition> {
  const out = {} as Record<ThemeLevel, LevelDefinition>;
  for (const level of Object.keys(ladder) as ThemeLevel[]) {
    const coloured = colors ? applyReaderColors(level, ladder[level], colors) : ladder[level];
    out[level] = contrast ? applyMoreContrast(coloured) : coloured;
  }
  return out;
}
