/** The land behind the title and the hills before it, as closed paths. Deterministic, with no clock of its own. */

/** The mountains: a box of 1440 by 620, whose foot is the top of the hills. */
export const SKY = { width: 1440, height: 620 } as const;
/** The hills: each repeats every 1440, so it can be drawn twice and moved along for ever. */
export const HILLS = { width: 1440, height: 200 } as const;

const STEP = 12;

/** A line of height `at(x)`, filled down to `foot`, a little wider than its box so no end shows. */
function under(from: number, to: number, foot: number, at: (x: number) => number): string {
  const points = Array.from({ length: Math.round((to - from) / STEP) + 1 }, (_, i) => from + i * STEP);
  return `M${points.map((x) => `${x} ${at(x).toFixed(1)}`).join('L')}L${to} ${foot}L${from} ${foot}Z`;
}

/** Far to near. `rise` is how high the ground climbs on the right; each peak is where, how wide, how high. */
const MOUNTAINS = [
  { base: 556, rise: 330, peaks: [[1210, 82, 150]] },
  { base: 570, rise: 262, peaks: [[1140, 84, 62], [1408, 84, 164]] },
  { base: 584, rise: 206, peaks: [[1258, 78, 92]] },
  { base: 598, rise: 150, peaks: [[1118, 70, 72], [1420, 130, 84]] },
] as const;

/** The mountains start as level lines behind the title, and climb where it ends. */
export function mountain(index: number): string {
  const { base, rise, peaks } = MOUNTAINS[index]!;
  return under(-24, SKY.width + 24, SKY.height * 2, (x) =>
    peaks.reduce<number>((y, [at, wide, high]) => y - high * Math.exp(-(((x - at) / wide) ** 2)), base - rise / (1 + Math.exp((1012 - x) / 62))));
}

/** Two waves each, whole numbers of them to a turn, so the end meets the start. */
const ROLL = [
  { base: 24, waves: [[2, 9, 0.4], [3, 7, 2.1]] },
  { base: 58, waves: [[2, 10, 2.6], [5, 4, 0.9]] },
  { base: 92, waves: [[1, 6, 4.2], [3, 7, 0.2]] },
] as const;

export const hillAt = (index: number, x: number): number =>
  ROLL[index]!.waves.reduce<number>((y, [turns, high, start]) => y - high * Math.sin((x / HILLS.width) * Math.PI * 2 * turns + start), ROLL[index]!.base);

export function hill(index: number): string {
  return under(-24, HILLS.width * 2 + 24, HILLS.height * 9, (x) => hillAt(index, x));
}

/** How far each hill has gone after so many steps. The nearest goes furthest. */
export const gone = (index: number, steps: number): number => (steps * (index + 1) * 2) % HILLS.width;
