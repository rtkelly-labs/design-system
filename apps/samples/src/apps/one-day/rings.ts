/** The long hand moves in steps of five degrees. Nought is straight up. */
export const DEGREES = 5;
const ROUND = 360 / DEGREES;

/** The step that points in a direction, the shortest way round from where the hand is. Steps go on past a full turn. */
export function stepTowards(at: number, degrees: number): number {
  const away = (Math.round(degrees / DEGREES) - at) % ROUND;
  return at + ((away + ROUND * 1.5) % ROUND) - ROUND / 2;
}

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

/**
 * An arc from one angle to another. It is drawn in two halves, because the middle of an arc close to
 * half a circle is not fixed by its two ends, and rounding them would move it.
 */
function arc(radius: number, from: number, to: number): string {
  const size = radius.toFixed(2);
  const sweep = to > from ? 1 : 0;
  return [(from + to) / 2, to].map((end) => `A${size} ${size} 0 0 ${sweep} ${at(radius, end)}`).join('');
}

/** The cuts in order round the ring, starting after the widest space, so that cuts either side of twelve stay together. */
function inOrder(cuts: readonly Cut[]): Cut[] {
  const sorted = cuts.toSorted((a, b) => a.angle - b.angle);
  const space = (index: number) => sorted[index]!.angle - (index ? sorted[index - 1]!.angle : sorted.at(-1)!.angle - 360);
  const first = sorted.reduce((widest, _, index) => (space(index) > space(widest) ? index : widest), 0);
  return [...sorted.slice(first), ...sorted.slice(0, first).map((cut) => ({ ...cut, angle: cut.angle + 360 }))];
}

/** What is left of a flat ring once the cuts are out of it. Cuts that touch become one. */
export function ringPath(inner: number, outer: number, cuts: readonly Cut[]): string {
  if (cuts.length === 0) return `M${at(outer, 0)}${arc(outer, 0, 360)}ZM${at(inner, 360)}${arc(inner, 360, 0)}Z`;
  const gaps: { near: [number, number]; far: [number, number] }[] = [];
  for (const cut of inOrder(cuts)) {
    const [near, far] = [halfAngle(cut, inner), halfAngle(cut, outer)];
    const last = gaps.at(-1);
    if (last && (cut.angle - near <= last.near[1] || cut.angle - far <= last.far[1])) {
      last.near[1] = Math.max(last.near[1], cut.angle + near);
      last.far[1] = Math.max(last.far[1], cut.angle + far);
    } else gaps.push({ near: [cut.angle - near, cut.angle + near], far: [cut.angle - far, cut.angle + far] });
  }
  return gaps
    .map((gap, index) => {
      const next = gaps[(index + 1) % gaps.length]!;
      const round = index === gaps.length - 1 ? 360 : 0;
      return `M${at(outer, gap.far[1])}${arc(outer, gap.far[1], next.far[0] + round)}L${at(inner, next.near[0] + round)}${arc(inner, next.near[0] + round, gap.near[1])}Z`;
    })
    .join('');
}
