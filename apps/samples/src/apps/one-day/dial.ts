/** The dial moves in steps of 15 degrees, so an hour on a twelve hour face is two. */
export const STEPS_PER_HOUR = 2;
export const DEGREES = 15;
const ROUND = 24;

/** The shortest way round from one step to another, from -12 to 11. */
const away = (from: number, to: number) => ((((to - from) % ROUND) + ROUND + ROUND / 2) % ROUND) - ROUND / 2;

/** One step for every ring towards its goal. An outer ring waits until the one inside it is no further off. */
export function turnRings(at: readonly number[], goals: readonly number[]): number[] {
  const left = at.map((step, ring) => away(step, goals[ring]!));
  return at.map((step, ring) => {
    const waits = ring > 0 && Math.abs(left[ring - 1]!) > Math.abs(left[ring]!);
    return waits ? step : step + Math.sign(left[ring]!);
  });
}

export const settled = (at: readonly number[], goals: readonly number[]) => at.every((step, ring) => away(step, goals[ring]!) === 0);

const point = (radius: number, degrees: number) => {
  const turn = (degrees * Math.PI) / 180;
  return `${(radius * Math.sin(turn)).toFixed(3)} ${(-radius * Math.cos(turn)).toFixed(3)}`;
};

/** A flat ring round the origin, with a gap at twelve o'clock. */
export function ringPath(inner: number, outer: number, gap: number): string {
  const [from, to] = [gap / 2, 360 - gap / 2];
  return `M${point(outer, from)}A${outer} ${outer} 0 1 1 ${point(outer, to)}L${point(inner, to)}A${inner} ${inner} 0 1 0 ${point(inner, from)}Z`;
}
