/**
 * Movement in a post is a function of the frame number and of nothing else: no
 * CSS transition, no timer, no clock. That is what makes a clip the same every
 * time it is rendered, however long each frame took.
 */

/** Frames a pose is held for. Motion in this system steps and does not glide. */
const HOLD = 2;

/** The progress of a clip in held poses, which still ends on exactly 1. */
export const stepped = (frame: number, last: number): number => (frame >= last ? 1 : (Math.floor(frame / HOLD) * HOLD) / last);

/** How far through `from` to `to` the clip is, 0 to 1, slowing as it arrives. */
export function during(progress: number, from: number, to: number): number {
  const at = Math.min(1, Math.max(0, (progress - from) / (to - from)));
  return 1 - (1 - at) ** 3;
}

/** The same, at an even pace. */
export function steadily(progress: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (progress - from) / (to - from)));
}
