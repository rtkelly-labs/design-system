/** The hands move in steps of five degrees. Nought is straight up, and the half that shows runs from -18 to 18. */
export const DEGREES = 5;
const APART = 4;
/** Close enough for every hand of a shut fan to stay above the base. */
const LOWEST = 13;

/** The hands at rest, spread evenly from low on the left to low on the right. */
export const spread = (count: number): number[] => Array.from({ length: count }, (_, hand) => (hand - (count - 1) / 2) * APART);

/** The hands closed up beside each other round one direction. */
export function shut(count: number, towards: number): number[] {
  const middle = Math.min(LOWEST, Math.max(-LOWEST, towards));
  return Array.from({ length: count }, (_, hand) => middle + hand - (count - 1) / 2);
}

/** One step for every hand towards its goal. */
export const turnHands = (at: readonly number[], goals: readonly number[]) => at.map((step, hand) => step + Math.sign(goals[hand]! - step));

/** A cut from the middle out to `reach`, narrow at the middle and widest at its tip. The angle is in degrees. */
export interface Cut {
  angle: number;
  reach: number;
  /** Half the width, at the middle and at the tip. */
  from: number;
  to: number;
}

/** Rounded, so server and browser agree. */
const at = (radius: number, degrees: number) => {
  const turn = (degrees * Math.PI) / 180;
  return `${(radius * Math.sin(turn)).toFixed(2)} ${(-radius * Math.cos(turn)).toFixed(2)}`;
};

/** Half the angle a cut takes up at a radius. */
function halfAngle({ from, to, reach }: Cut, radius: number): number {
  const width = from + ((to - from) * radius) / reach;
  return (Math.asin(Math.min(1, width / radius)) * 180) / Math.PI;
}

/** What is left of a flat ring once the cuts are out of it. Cuts that touch become one. */
export function ringPath(inner: number, outer: number, cuts: readonly Cut[]): string {
  const gaps: { near: [number, number]; far: [number, number] }[] = [];
  for (const cut of cuts.toSorted((a, b) => a.angle - b.angle)) {
    const [near, far] = [halfAngle(cut, inner), halfAngle(cut, outer)];
    const last = gaps.at(-1);
    if (last && (cut.angle - near <= last.near[1] || cut.angle - far <= last.far[1])) {
      last.near[1] = Math.max(last.near[1], cut.angle + near);
      last.far[1] = Math.max(last.far[1], cut.angle + far);
    } else gaps.push({ near: [cut.angle - near, cut.angle + near], far: [cut.angle - far, cut.angle + far] });
  }
  const [r, R] = [inner.toFixed(2), outer.toFixed(2)];
  return gaps
    .map((gap, index) => {
      const next = gaps[(index + 1) % gaps.length]!;
      const round = index === gaps.length - 1 ? 360 : 0;
      const [near, far] = [next.near[0] + round, next.far[0] + round];
      const long = far - gap.far[1] > 180 ? 1 : 0;
      return `M${at(outer, gap.far[1])}A${R} ${R} 0 ${long} 1 ${at(outer, far)}L${at(inner, near)}A${r} ${r} 0 ${long} 0 ${at(inner, gap.near[1])}Z`;
    })
    .join('');
}
