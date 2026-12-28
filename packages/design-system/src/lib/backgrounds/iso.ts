/** The solid the isometric backgrounds are built from, and the field it stands in. */

import { polygon } from './kit';
import type { Pen } from './types';

export interface IsoCell {
  halfWidth: number;
  halfHeight: number;
}

export const isoCell = (width: number): IsoCell => ({ halfWidth: width / 2, halfHeight: width * 0.29 });

/** How a cube is shaded: how far each opaque face is tinted from the ground. */
export interface CubeInk {
  tone: number;
  left: number;
  right: number;
  cap: number;
  edge: number;
  edgeWidth: number;
}

export interface Cube {
  /** Its near bottom corner. */
  x: number;
  y: number;
  height: number;
  /** Which of the inks it is drawn in. */
  level: number;
  /** How much of each side shows above what stands in front of it. All of it, unless given. */
  leftShows?: number;
  rightShows?: number;
}

/**
 * Cubes that do not overlap each other, such as one diagonal of a field.
 *
 * Drawn a kind of face at a time, so a whole diagonal is a few fills and not a
 * few for every cube. Diagonals themselves go back to front.
 */
export function drawCubes(pen: Pen, { halfWidth: w, halfHeight: h }: IsoCell, cubes: readonly Cube[], inks: readonly CubeInk[]): void {
  inks.forEach((ink, level) => {
    const drawn = cubes.filter((c) => c.level === level);
    if (!drawn.length) return;
    for (const [side, tint] of [
      [-1, ink.left],
      [1, ink.right],
    ] as const) {
      const face = pen.face(ink.tone, tint);
      for (const { x, y, height, leftShows, rightShows } of drawn) {
        const shows = (side < 0 ? leftShows : rightShows) ?? height;
        if (shows <= 0) continue;
        const top = y - height;
        polygon(face, [x, top, x + side * w, top - h, x + side * w, top - h + shows, x, top + shows]);
      }
    }
    const cap = pen.face(ink.tone, ink.cap);
    for (const { x, y, height } of drawn) {
      const top = y - height;
      polygon(cap, [x, top, x + w, top - h, x, top - 2 * h, x - w, top - h]);
    }
    if (ink.edge <= 0) return;
    const edge = pen.stroke(ink.tone, ink.edge, ink.edgeWidth);
    for (const { x, y, height, leftShows = height, rightShows = height } of drawn) {
      const top = y - height;
      polygon(edge, [x, top, x + w, top - h, x, top - 2 * h, x - w, top - h]);
      const front = Math.max(leftShows, rightShows);
      if (front > 0) {
        edge.moveTo(x, top);
        edge.lineTo(x, top + front);
      }
    }
  });
}

/** A cube shorter than this has only a lid, and is left out. */
const LOWEST = 3;

/**
 * How high a cube may stand before it reaches the words, up to `height`. 0 when there is no room for it.
 *
 * It depends on the place and not on the moment, so a rising cube stops short of the words and is not taken away.
 */
export function headroom(pen: Pen, { halfWidth, halfHeight }: IsoCell, x: number, y: number, height: number): number {
  if (pen.room(x, y) === Infinity) return height;
  let up = 0;
  while (up < height) {
    const spare = pen.room(x, y - halfHeight - up) - halfWidth;
    if (spare <= 0) break;
    up += Math.max(2, spare);
  }
  const high = Math.min(up, height);
  return high < LOWEST ? 0 : high;
}

export interface Plot {
  x: number;
  y: number;
  /** Position along the field's own two axes. */
  col: number;
  row: number;
}

/** Plots covering the frame, a diagonal at a time from the back, with `tall` more below for what rises into view. */
export function isoField(width: number, height: number, stepX: number, stepY: number, tall: number): Plot[][] {
  const diagonals: Plot[][] = [];
  for (let d = 0; (d - 2) * stepY < height + tall; d++) {
    const plots: Plot[] = [];
    for (let i = -1; (i - 1) * 2 * stepX < width; i++) {
      const across = i * 2 + (d % 2);
      plots.push({ x: across * stepX, y: d * stepY, col: (d + across) / 2, row: (d - across) / 2 });
    }
    diagonals.push(plots);
  }
  return diagonals;
}
