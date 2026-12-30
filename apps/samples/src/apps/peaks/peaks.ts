import { seeded } from '../../data/fixtures.ts';

/** The box the mountains stand in. They are cropped by its foot, and by its right-hand side. */
export const LAND = { width: 1440, height: 620 } as const;

/** Heights are measured up from the foot. Left of `from` the ground is the title's, and stays low. */
const LOW = { from: 620, high: 150 } as const;
const HIGH = { from: 1000, high: 500 } as const;

/** The highest anything may stand at `x`, so that no seed draws a mountain through the title. */
export function ceilingAt(x: number): number {
  const climb = Math.min(1, Math.max(0, (x - LOW.from) / (HIGH.from - LOW.from)));
  return LOW.high + climb * (HIGH.high - LOW.high);
}

export interface Peak {
  at: number;
  high: number;
  /** How far the foot reaches to each side. */
  left: number;
  right: number;
  /** The edge between the two faces, from the top to the foot, as x and height in turn. */
  ridge: readonly (readonly [number, number])[];
}

export interface Landscape {
  /** Back to front. */
  peaks: readonly Peak[];
  /** The middle of the sun, as shares of the picture. */
  sun: { x: number; y: number };
}

/** One landscape for each seed: the same one every time, on the server and in the browser. */
export function landscape(seed: number): Landscape {
  const { next } = seeded(seed);
  const between = (min: number, max: number) => min + next() * (max - min);

  const peak = (at: number, wanted: number, spread: number): Peak => {
    const high = Math.min(wanted, ceilingAt(at));
    // A tall peak's left side is steep enough to be down by the time it reaches the title's ground.
    const steepest = high > LOW.high ? (at - LOW.from) / (1 - LOW.high / high) : Infinity;
    const left = Math.min(spread * between(0.85, 1.2), steepest);
    const right = spread * between(0.85, 1.2);
    const lean = between(-0.1, 0.25) * right;
    const kink = between(0.1, 0.2) * spread;
    const ridge = [[at, high], [at + lean * 0.3 + kink, high * 0.68], [at + lean * 0.6 - kink * 0.6, high * 0.4], [at + lean, 0]] as const;
    return { at, high, left, right, ridge };
  };

  const tallest = Math.floor(next() * 3);
  const back = [990, 1180, 1370].map((at, i) =>
    peak(at + between(-45, 45), i === tallest ? between(450, 500) : between(270, 390), between(250, 330)));
  const front = [30, 290, 550, 810, 1080, 1350].map((at) =>
    peak(at + between(-60, 60), at < LOW.from ? between(80, LOW.high) : between(120, 220), between(190, 260)));
  const farFirst = (a: Peak, b: Peak) => b.high - a.high;

  return {
    peaks: [...back.sort(farFirst), ...front.sort(farFirst)],
    sun: { x: between(0.68, 0.85), y: between(0.33, 0.46) },
  };
}

/** Below the box, so that no outline is drawn along the foot of the page. */
const SUNK = 40;
const path = (points: readonly (readonly [number, number])[]) =>
  `M${points.map(([x, high]) => `${x.toFixed(1)} ${(LAND.height - high).toFixed(1)}`).join('L')}Z`;

/** The two faces of a peak, as closed paths. */
export function faces({ at, left, right, ridge }: Peak): { lit: string; shade: string } {
  const foot = ridge.at(-1)![0];
  return {
    lit: path([[at - left, 0], ...ridge, [foot, -SUNK], [at - left, -SUNK]]),
    shade: path([[at + right, 0], ...ridge, [foot, -SUNK], [at + right, -SUNK]]),
  };
}
