/** The land behind the title and the hills before it, as closed paths. */

export const WIDTH = 1440;
const STEP = 12;

/** Ground as high as `at(x)`, filled down to `foot`, a little wider than its box so no end shows. */
function ground(width: number, foot: number, at: (x: number) => number): string {
  const line = Array.from({ length: width / STEP + 5 }, (_, step) => (step - 2) * STEP);
  return `M${line.map((x) => `${x} ${at(x).toFixed(1)}`).join('L')}V${foot}H${line[0]}Z`;
}

/**
 * Far to near, in a box 620 high: level behind the title, and climbing where it ends. `rise` is how high
 * the ground climbs on the right; each peak is where, how wide, how high.
 */
export const MOUNTAINS = [
  { base: 556, rise: 330, peaks: [[1210, 82, 150]] },
  { base: 570, rise: 262, peaks: [[1140, 84, 62], [1408, 84, 164]] },
  { base: 584, rise: 206, peaks: [[1258, 78, 92]] },
  { base: 598, rise: 150, peaks: [[1118, 70, 72], [1420, 130, 84]] },
].map(({ base, rise, peaks }) =>
  ground(WIDTH, 1240, (x) =>
    peaks.reduce((y, [at, wide, high]) => y - high! * Math.exp(-(((x - at!) / wide!) ** 2)), base - rise / (1 + Math.exp((1012 - x) / 62)))));

/** Far to near, in a box 200 high. Two waves each: how many to a turn, how high, and where it starts. Whole numbers of them, so the end meets the start. */
const ROLLS = [
  { base: 24, waves: [[2, 9, 0.4], [3, 7, 2.1]] },
  { base: 58, waves: [[2, 10, 2.6], [5, 4, 0.9]] },
  { base: 92, waves: [[1, 6, 4.2], [3, 7, 0.2]] },
];

export const hillAt = (index: number, x: number): number =>
  ROLLS[index]!.waves.reduce((y, [turns, high, start]) => y - high! * Math.sin((x / WIDTH) * Math.PI * 2 * turns! + start!), ROLLS[index]!.base);

/** Each hill is drawn twice over, so it can be moved along by one width and start again. */
export const HILLS = ROLLS.map((_, index) => ground(WIDTH * 2, 1800, (x) => hillAt(index, x)));
