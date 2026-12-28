/**
 * When everything in the countdown happens, in frames at 30 a second.
 *
 * Motion here steps and does not glide: a pose is held for two or three frames
 * and then replaced. Long holds sit between short bursts, because stepping all
 * the way through reads as a slow machine and not as a choice.
 */

/** Holds each pose for `frames`. */
export const held = (frame: number, frames: number): number => Math.floor(frame / frames) * frames;

/** 0 to 1 between two frames. */
export const between = (frame: number, from: number, to: number): number => Math.min(1, Math.max(0, (frame - from) / (to - from)));

/** Lands on a long tail. */
export const arrive = (t: number): number => 1 - (1 - t) ** 4;
/** Leaves by speeding up, for going through something. */
export const leave = (t: number): number => t ** 3;

/** Frames each background is shown for while they are counted. */
export const PER_BACKGROUND = 6;
export const SHOWN = 14;

export const AT = {
  /** The last background has landed, and the number stands at 40. */
  counted: PER_BACKGROUND * (SHOWN - 1),
  /** Squares grow over the frame, and go on to uncover the spiral. */
  squares: 100,
  accents: 112,
  squaresGone: 124,
  /** Into one arm of the spiral, whose colour is the top of a cube. */
  into: 166,
  surfaces: 178,
  out: 196,
  /** The line between the two surfaces crosses the frame. */
  line: 214,
  lineEnd: 262,
  system: 270,
  signed: 280,
  home: 286,
  homeEnd: 310,
  /** Two still seconds after the last cube is home. */
  end: 372,
} as const;
