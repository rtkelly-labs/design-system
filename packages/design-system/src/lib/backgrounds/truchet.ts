/** The tile field the three Truchet backgrounds share, and the turn that crosses it. */

import { chance, clamp, disorderAt, fits, intRange, scramble, seeded } from './kit';
import type { Pen, SceneOptions, Trace } from './types';

export interface Tile {
  x: number;
  y: number;
  /** Which way it lies at rest, in quarter turns. A tile looks the same at 0 and 2. */
  quarter: number;
  hot: boolean;
  /** When the turning front reaches it, 0 to `LATEST`. */
  at: number;
}

/** Share of the time between two turns that a tile spends turning. The rest it lies still. */
const TURNING = 0.16;
/** The last tile is done before the first starts again, so the still has none caught turning. */
export const LATEST = 1 - TURNING;

/** Tiles covering the frame, each lying one way or the other. */
export function tileField(o: SceneOptions, size: number, salt: number, hotChance: number): Tile[] {
  const rng = seeded(o.seed + salt);
  const span = o.width + o.height;
  const tiles: Tile[] = [];
  for (let y = 0; y < o.height + size; y += size) {
    for (let x = 0; x < o.width + size; x += size) {
      const chaos = disorderAt(o, y);
      const quarter = intRange(rng, 0, 1);
      const hot = chance(rng, hotChance);
      tiles.push({
        x: x + chaos * size * 0.45 * scramble(x, y, 5),
        y: y + chaos * size * 0.45 * scramble(x, y, 6),
        quarter,
        hot,
        at: ((x + y) / (span + 2 * size) + rng() * 0.1) * (LATEST / 1.1),
      });
    }
  }
  return tiles;
}

/** The tiles there is room for. By the square each turns in, so one does not come and go as it turns. */
export const tilesWithin = <T extends Tile>(pen: Pen, tiles: readonly T[], size: number): T[] =>
  tiles.filter(({ x, y }) => fits(pen, [x, y, x + size, y, x + size, y + size, x, y + size]));

/**
 * A tile's angle. It makes two quarter turns a loop, both the same way, and
 * after two a tile looks as it did, so the loop closes without going back.
 */
export function tileAngle(tile: Tile, t: number): number {
  const u = ((((t - tile.at * 0.5) % 1) + 1) % 1) * 2;
  const f = clamp((u % 1) / TURNING, 0, 1);
  return ((tile.quarter + Math.floor(u) + f * f * (3 - 2 * f)) * Math.PI) / 2;
}

/**
 * Arcs about two opposite corners of a turned tile.
 *
 * Centred on the corners, so each meets the tile's edge square on. For lines to
 * run on into the next tile the radii must also pair up about half the side.
 */
export function cornerArcs(trace: Trace, tile: Tile, size: number, radii: readonly number[], angle: number): void {
  const half = size / 2;
  const cx = tile.x + half;
  const cy = tile.y + half;
  const c = Math.cos(angle) * half;
  const s = Math.sin(angle) * half;
  for (const side of [-1, 1]) {
    const x = cx + side * (c - s);
    const y = cy + side * (s + c);
    const start = angle + (side < 0 ? 0 : Math.PI);
    for (const share of radii) {
      const radius = share * size;
      trace.moveTo(x + Math.cos(start) * radius, y + Math.sin(start) * radius);
      trace.arc(x, y, radius, start, start + Math.PI / 2);
    }
  }
}
