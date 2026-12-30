import { chance } from '../front/chance';

/** A piece of the reflection, in percent of the water: where it is cut from, and how far it has slipped to one side. */
export interface Piece {
  top: number;
  height: number;
  left: number;
  right: number;
  slip: number;
}

/** Bars thinner and further apart as they come nearer, each as `piece` makes it: `far` is 0 at the edge and 1 at the bottom. */
function bars(thick: (i: number) => number, gap: (i: number) => number, piece: (top: number, height: number, i: number, far: number) => Piece | Piece[]): Piece[] {
  const pieces: Piece[] = [];
  for (let top = 2.5, i = 0; top < 100; top += thick(i) + gap(i), i++) pieces.push(...[piece(top, thick(i), i, top / 100)].flat());
  return pieces;
}

/** Whole bars that ride a wave, wider the further it has come. */
export const SWELL = bars(
  (i) => Math.max(1, 6.1 - i * 0.43),
  (i) => 1 + i * 0.2,
  (top, height, i, far) => ({ top, height, left: 0, right: 0, slip: 3 * far ** 0.8 * Math.sin(i * 0.75) }),
);

/** No two bars alike, and all but the first two snapped in three, which drift apart. */
export const BROKEN = bars(
  (i) => Math.max(0.8, (5.8 - i * 0.32) * (0.55 + 0.9 * chance(i, 9))),
  (i) => 0.7 + i * 0.11 + 0.6 * chance(i, 8),
  (top, height, i, far) => {
    if (i < 2) return { top, height, left: 0, right: 0, slip: 0 };
    const cuts = [0, 20 + 25 * chance(i, 2), 60 + 25 * chance(i, 3), 100];
    return [0, 1, 2].map((k) => {
      const drift = (chance(i, k + 4) - 0.5) * far;
      return { top: top + drift * 2.2, height: height * (1 - 0.35 * far * chance(i, k + 20)), left: cuts[k]!, right: 100 - cuts[k + 1]!, slip: drift * 13 + (k - 1) * 1.2 * far };
    });
  },
);
