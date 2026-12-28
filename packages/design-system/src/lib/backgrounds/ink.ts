/**
 * Turning a mark's tone into a colour.
 *
 * The pens share this so that the still and the moving picture agree. Both
 * leave the mixing to CSS, in Oklab: halfway between two saturated hues in sRGB
 * is grey, and in Oklab it is a colour.
 */

/** The three colours a background is drawn with: any CSS colour, including a `var()`. */
export interface InkRoles {
  /** The near end of the ramp. */
  from: string;
  /** The far end. The same as `from` for a background in one colour. */
  to: string;
  /** What the background sits on, for faces that hide what is behind them. */
  ground: string;
  /** Strongest any mark may be. See `quieten`. */
  ceiling: number;
}

/**
 * Tone and alpha are rounded to steps nobody can see, because marks can only
 * share a stroke when their styles are equal.
 */
export const TONE_STEPS = 16;
export const ALPHA_STEPS = 64;

export const step = (v: number, steps: number): number => Math.round(Math.min(1, Math.max(0, v)) * steps) / steps;

/**
 * Brings a mark's strength under a ceiling, the strong ones most.
 *
 * Text has to clear its contrast against the strongest mark a word lands on.
 * Fading the whole picture until that one passes loses the quiet marks, so the
 * range is compressed instead: the order of strengths is kept, and at a ceiling
 * of 1 nothing changes.
 */
export const quieten = (alpha: number, ceiling: number): number =>
  ceiling >= 1 ? alpha : ceiling * (1 - Math.exp(-alpha / ceiling));

const percent = (v: number): string => `${Math.round(v * 1000) / 10}%`;

/** Mixes two colours, `amount` of the way from the first to the second. */
export type Mix = (a: string, b: string, amount: number) => string;

const mixInCss: Mix = (a, b, amount) => `color-mix(in oklab, ${a}, ${b} ${percent(amount)})`;

export function rampColour(roles: InkRoles, tone: number, mix: Mix = mixInCss): string {
  if (roles.from === roles.to || tone === 0) return roles.from;
  return tone === 1 ? roles.to : mix(roles.from, roles.to, tone);
}

export function faceColour(roles: InkRoles, tone: number, tint: number, mix: Mix = mixInCss): string {
  return tint === 0 ? roles.ground : mix(roles.ground, rampColour(roles, tone, mix), tint);
}
