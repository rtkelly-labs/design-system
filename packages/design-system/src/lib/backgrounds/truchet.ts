/** The tile field the three Truchet backgrounds share, and the turn that crosses it. */

import { chance, cycles, disorderAt, intRange, scramble, seeded } from './kit';
import type { SceneOptions, Trace } from './types';

export interface Tile {
  x: number;
  y: number;
  quarter: number;
  hot: boolean;
  roll: number;
  mirrored: boolean;
}

interface Field {
  salt?: number;
  showChance: number;
  hotChance: number;
}

/** Tiles covering the frame. Those the roll hides are left out, not drawn in no colour. */
export function tileField(o: SceneOptions, size: number, { salt = 0, showChance, hotChance }: Field): Tile[] {
  const rng = seeded(o.seed + salt);
  const tiles: Tile[] = [];
  for (let row = 0, y = 0; y < o.height + size; y += size, row++) {
    for (let col = 0, x = 0; x < o.width + size; x += size, col++) {
      const quarter = intRange(rng, 0, 1);
      const hot = chance(rng, hotChance);
      const shown = chance(rng, showChance);
      const roll = rng();
      const chaos = disorderAt(o, y);
      if (!shown) continue;
      tiles.push({
        x: x + chaos * size * 0.45 * scramble(x, y, 5),
        y: y + chaos * size * 0.45 * scramble(x, y, 6),
        quarter,
        hot,
        roll,
        mirrored: (row + col) % 2 === 1,
      });
    }
  }
  return tiles;
}

/** How wide the turning front is, as a share of the diagonal. */
const FRONT = 0.11;

/** A tile's angle: at rest on a quarter turn, and passing through one more as the front crosses it. */
export function tileAngle(tile: Tile, t: number, span: number): number {
  const at = ((tile.x + tile.y) / span + tile.roll * 0.12) % 1;
  const gap = Math.abs(at - ((t * cycles(tile.roll, 2)) % 1));
  const near = Math.min(gap, 1 - gap);
  const ramp = near < FRONT ? 1 - near / FRONT : 0;
  return ((tile.quarter + ramp * ramp * (3 - 2 * ramp)) * Math.PI) / 2;
}

/** Two arcs of one radius at opposite corners of a turned tile, `flipped` choosing which one bulges into it. */
export function cornerArcs(
  trace: Trace,
  tile: Tile,
  size: number,
  radius: number,
  angle: number,
  flipped = false,
): void {
  const half = size / 2;
  const cx = tile.x + half;
  const cy = tile.y + half;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const at = (x: number, y: number): [number, number] => [cx + x * c - y * s, cy + x * s + y * c];
  for (const side of [-1, 1]) {
    const bulge = side < 0 !== flipped;
    // From the corner's one edge to its other. Bulging the other way is the
    // same two ends about the corner of the square those ends make.
    const [sx, sy] = at(side * half, side * (half - radius));
    const inset = bulge ? half - radius : half;
    const [ox, oy] = at(side * inset, side * inset);
    const start = Math.atan2(sy - oy, sx - ox);
    trace.moveTo(sx, sy);
    trace.arc(ox, oy, radius, start, start + (bulge ? Math.PI / 2 : -Math.PI / 2), !bulge);
  }
}
