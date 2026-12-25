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
}

/**
 * Tone and alpha are rounded to steps nobody can see, because marks can only
 * share a stroke when their styles are equal.
 */
export const TONE_STEPS = 16;
export const ALPHA_STEPS = 32;

export const step = (v: number, steps: number): number => Math.round(Math.min(1, Math.max(0, v)) * steps) / steps;

const percent = (v: number): string => `${Math.round(v * 1000) / 10}%`;

const mix = (a: string, b: string, amount: number): string => `color-mix(in oklab, ${a}, ${b} ${percent(amount)})`;

export function rampColour(roles: InkRoles, tone: number): string {
  if (roles.from === roles.to || tone === 0) return roles.from;
  return tone === 1 ? roles.to : mix(roles.from, roles.to, tone);
}

export function faceColour(roles: InkRoles, tone: number, tint: number): string {
  return tint === 0 ? roles.ground : mix(roles.ground, rampColour(roles, tone), tint);
}
