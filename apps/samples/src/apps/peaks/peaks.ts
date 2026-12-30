/** The box the mountains stand in. They are cropped by its foot, and by its right-hand side. */
export const LAND = { width: 1440, height: 620 } as const;

/** Heights are measured up from the foot. Left of `from` the ground is the title's, and stays low. */
const LOW = { from: 620, high: 150 } as const;
const HIGH = { from: 1000, high: 500 } as const;

/** The highest anything may stand at `x`, so that nothing draws a mountain through the title. */
export function ceilingAt(x: number): number {
  const climb = Math.min(1, Math.max(0, (x - LOW.from) / (HIGH.from - LOW.from)));
  return LOW.high + climb * (HIGH.high - LOW.high);
}

/** Where the sun may stand from side to side when the words are beside it, as shares of the picture. */
export const SKY = { from: 0.52, to: 0.985 } as const;
/** Half the sun at size 1, as a share of the picture's width and of its height. */
export const HALF = { across: 0.165, down: 0.37 } as const;
export const SIZE = { least: 0.7, most: 1.35 } as const;

export interface Peak {
  at: number;
  high: number;
  /** How far the foot reaches to each side. */
  left: number;
  right: number;
  /** The edge between the two faces, from the top to the foot, as x and height in turn. */
  ridge: readonly (readonly [number, number])[];
}

export const PLACES_FOR_TALLEST = ['left', 'middle', 'right'] as const;
export const SIDES = ['left', 'right'] as const;

/** What can be asked of a picture. Whatever is left out is the seed's to choose. */
export interface Wish {
  /** The sun's size, from 0.7 to 1.35. */
  sun?: number;
  /** Which of the three far mountains is the tallest. */
  tallest?: (typeof PLACES_FOR_TALLEST)[number];
  /** The side the light falls on. */
  light?: (typeof SIDES)[number];
}

export interface Landscape {
  /** The far mountains, left to right, and then the near ones. */
  far: readonly Peak[];
  near: readonly Peak[];
  /** The middle of the sun, as shares of the picture, and its size. */
  sun: { x: number; y: number; size: number };
  light: (typeof SIDES)[number];
}

/** Everything about a picture that is a matter of degree, each from 0 to 1. Any values make a whole picture. */
export type Genes = readonly number[];
const EACH = 6;
const FAR = [1000, 1180, 1360] as const;
const NEAR = [30, 290, 550, 810, 1080, 1350] as const;
export const GENES = 3 + EACH * (FAR.length + NEAR.length);

const mix = (gene: number, min: number, max: number) => min + gene * (max - min);

export function draw(genes: Genes, { sun, tallest, light }: Required<Pick<Wish, 'tallest' | 'light'>> & Wish): Landscape {
  const peak = (index: number, x: number, sway: number, least: number, most: number, spread: number): Peak => {
    const [place, height, west, east, tilt, bend] = genes.slice(3 + index * EACH, 3 + (index + 1) * EACH) as [number, number, number, number, number, number];
    const at = x + mix(place, -sway, sway);
    const high = Math.min(mix(height, least, most), ceilingAt(at));
    // A tall peak's left side is steep enough to be down by the time it reaches the title's ground.
    const steepest = high > LOW.high ? (at - LOW.from) / (1 - LOW.high / high) : Infinity;
    const left = Math.min(spread * mix(west, 0.8, 1.25), steepest);
    const right = spread * mix(east, 0.8, 1.25);
    const lean = mix(tilt, -0.1, 0.25) * right;
    const kink = mix(bend, 0.1, 0.18) * spread;
    const ridge = [[at, high], [at + lean * 0.3 + kink, high * 0.68], [at + lean * 0.6 - kink * 0.6, high * 0.4], [at + lean, 0]] as const;
    return { at, high, left, right, ridge };
  };
  const top = PLACES_FOR_TALLEST.indexOf(tallest);
  const size = sun === undefined ? mix(genes[0]!, SIZE.least, SIZE.most) : Math.min(SIZE.most, Math.max(SIZE.least, sun));
  const half = HALF.across * size;
  return {
    far: FAR.map((x, i) => (i === top ? peak(i, x, 45, 440, 500, 300) : peak(i, x, 45, 230, 430, 270))),
    near: NEAR.map((x, i) => (x < LOW.from ? peak(3 + i, x, 60, 70, LOW.high, 220) : peak(3 + i, x, 60, 100, 230, 220))),
    sun: { x: mix(genes[1]!, SKY.from + half, SKY.to - half), y: HALF.down * size + mix(genes[2]!, 0.04, 0.2), size },
    light,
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
