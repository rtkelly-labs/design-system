/** Regular tilings, generated one cell past every edge so motion never shows a bare margin. */

import type { Trace } from './types';

export interface Cell {
  /** Centroid. */
  x: number;
  y: number;
  /** Vertices as flat `x, y` pairs, in draw order. */
  points: number[];
  /** Triangles only: points down. */
  flipped: boolean;
}

const SQRT3 = Math.sqrt(3);

/** Pointy-top hexagons of circumradius `size`. */
export function hexagons(width: number, height: number, size: number): Cell[] {
  const stepX = SQRT3 * size;
  const stepY = 1.5 * size;
  const rows = Math.ceil(height / stepY) + 1;
  const cols = Math.ceil(width / stepX) + 1;
  const cells: Cell[] = [];
  for (let row = -1; row < rows; row++) {
    for (let col = -1; col < cols; col++) {
      const x = col * stepX + (row & 1 ? stepX / 2 : 0);
      const y = row * stepY;
      const points: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        points.push(x + size * Math.cos(a), y + size * Math.sin(a));
      }
      cells.push({ x, y, points, flipped: false });
    }
  }
  return cells;
}

/**
 * Equilateral triangles of side `size`, alternating up and down.
 *
 * A pair is offset by half a side, and so is each row from the last. Without
 * either the two orientations land on each other and make stars.
 */
export function triangles(width: number, height: number, size: number): Cell[] {
  const h = (size * SQRT3) / 2;
  const rows = Math.ceil(height / h) + 1;
  const cols = Math.ceil(width / size) * 2 + 2;
  const cells: Cell[] = [];
  for (let row = -1; row < rows; row++) {
    const y = row * h;
    for (let col = -3; col < cols; col++) {
      const flipped = (col & 1) === 1;
      const x = (col / 2) * size + (row & 1 ? size / 2 : 0);
      cells.push({
        x: x + size / 2,
        y: flipped ? y + h / 3 : y + (2 * h) / 3,
        points: flipped
          ? [x, y, x + size, y, x + size / 2, y + h]
          : [x, y + h, x + size, y + h, x + size / 2, y],
        flipped,
      });
    }
  }
  return cells;
}

/** A cell shrunk towards its own centroid, so gaps open evenly and no cell enters another. */
export function scaledCell(trace: Trace, cell: Cell, scale: number): void {
  const { x, y, points } = cell;
  for (let i = 0; i < points.length; i += 2) {
    const px = x + (points[i]! - x) * scale;
    const py = y + (points[i + 1]! - y) * scale;
    if (i === 0) trace.moveTo(px, py);
    else trace.lineTo(px, py);
  }
  trace.closePath();
}
