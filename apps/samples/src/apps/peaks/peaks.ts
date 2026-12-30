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

/** Where the sun may stand from side to side when the words are beside it, as shares of the picture. */
export const SKY = { from: 0.52, to: 0.985 } as const;
/** Half the sun at its usual size, as a share of the picture's width and of its height. */
export const HALF = { across: 0.165, down: 0.37 } as const;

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
  /** The middle of the sun, as shares of the picture, and how large it is beside its usual size. */
  sun: { x: number; y: number; size: number };
  /** The side the light falls on. */
  light: 'left' | 'right';
}

/** How high the three far mountains stand: one alone, a pair, and a range that climbs or falls away. */
const RANGES = [
  [300, 490, 350],
  [480, 300, 440],
  [270, 380, 495],
  [490, 390, 280],
] as const;

/** One landscape for each seed: the same one every time, on the server and in the browser. */
export function landscape(seed: number): Landscape {
  const { next, pick } = seeded(seed);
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

  const range = pick(RANGES);
  const far = [1000, 1180, 1360].map((at, i) => peak(at + between(-40, 40), range[i]! + between(-20, 20), between(240, 330)));
  const near = [30, 290, 550, 810, 1080, 1350].map((at) =>
    peak(at + between(-60, 60), at < LOW.from ? between(80, LOW.high) : between(110, 230), between(190, 260)));
  const farFirst = (a: Peak, b: Peak) => b.high - a.high;

  const size = between(0.7, 1.2);
  const half = HALF.across * size;
  return {
    peaks: [...far.sort(farFirst), ...near.sort(farFirst)],
    sun: { x: between(SKY.from + half, SKY.to - half), y: HALF.down * size + between(0.04, 0.2), size },
    light: pick(['left', 'right']),
  };
}

/** Below the box, so that no outline is drawn along the foot of the page. */
const SUNK = 40;
const path = (points: readonly (readonly [number, number])[]) =>
  `M${points.map(([x, high]) => `${x.toFixed(1)} ${(LAND.height - high).toFixed(1)}`).join('L')}Z`;

/** The two faces of a peak, and the whole of it, as closed paths. */
export function faces({ at, high, left, right, ridge }: Peak): { left: string; right: string; whole: string } {
  const side = (foot: number) => path([[foot, 0], ...ridge, [ridge.at(-1)![0], -SUNK], [foot, -SUNK]]);
  return {
    left: side(at - left),
    right: side(at + right),
    whole: path([[at - left, -SUNK], [at - left, 0], [at, high], [at + right, 0], [at + right, -SUNK]]),
  };
}
