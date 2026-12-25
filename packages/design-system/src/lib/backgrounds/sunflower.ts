/** Golden-angle packing, the way a seed head grows, shared by two backgrounds. */

export const GOLDEN_ANGLE = (137.507 * Math.PI) / 180;
/** The spirals an eye finds in a seed head are always a Fibonacci number apart. */
const ARMS = [5, 8, 13, 21, 34];

export interface Seed {
  r: number;
  angle: number;
  /** Heading towards the nearest seed on the same spiral. */
  heading: number;
  /** Distance to it. */
  pitch: number;
}

/** `count` seeds filling a disc of radius `reach` at even density. */
export function seedHead(count: number, reach: number, phase: number): Seed[] {
  const scale = reach / Math.sqrt(Math.max(1, count - 1));
  const last = count + ARMS[ARMS.length - 1]!;
  const x = new Float64Array(last);
  const y = new Float64Array(last);
  for (let i = 0; i < last; i++) {
    const r = scale * Math.sqrt(i);
    x[i] = Math.cos(i * GOLDEN_ANGLE + phase) * r;
    y[i] = Math.sin(i * GOLDEN_ANGLE + phase) * r;
  }
  return Array.from({ length: count }, (_, i) => {
    let pitch = Infinity;
    let next = i;
    for (const arm of ARMS) {
      const d = Math.hypot(x[i + arm]! - x[i]!, y[i + arm]! - y[i]!);
      if (d < pitch) {
        pitch = d;
        next = i + arm;
      }
    }
    return {
      r: scale * Math.sqrt(i),
      angle: i * GOLDEN_ANGLE + phase,
      heading: Math.atan2(y[next]! - y[i]!, x[next]! - x[i]!),
      pitch,
    };
  });
}

/** Distance from a centre to the farthest corner, so a head placed off-centre still fills the frame. */
export const farCorner = (cx: number, cy: number, width: number, height: number): number =>
  Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
