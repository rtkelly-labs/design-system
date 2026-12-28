/**
 * Room left in a drawing for what is on top of it.
 *
 * It says how much room there is anywhere, so that a generator can decide about each thing it
 * draws, and it holds the shape for a pen to cut out of what is drawn regardless, such as a long
 * line. Both pens use this one, so the still and the moving picture leave out the same things.
 */

import type { Trace } from './types';

/**
 * Shapes to keep clear, each a closed outline of flat `x, y` pairs in frame units. They may
 * overlap. One wound the other way is a hole in the shape it is in, like the middle of an O.
 */
export type Clear = readonly (readonly number[])[];

/** Frame units between the places where room is measured. */
const CELL = 4;
const FAR = 1e9;

/** Squared distance to the nearest zero along one row or column (Felzenszwalb and Huttenlocher, 2012). */
function spread(field: Float32Array, start: number, stride: number, length: number): void {
  const value = (i: number): number => field[start + i * stride]!;
  const from = new Int32Array(length);
  const until = new Float32Array(length + 1);
  const own = Float32Array.from({ length }, (_, i) => value(i));
  const meet = (p: number, q: number): number => (own[q]! + q * q - own[p]! - p * p) / (2 * (q - p));
  let k = 0;
  until[0] = -Infinity;
  until[1] = Infinity;
  for (let q = 1; q < length; q++) {
    let at = meet(from[k]!, q);
    while (at <= until[k]!) at = meet(from[--k]!, q);
    from[++k] = q;
    until[k] = at;
    until[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < length; q++) {
    while (until[k + 1]! < q) k++;
    field[start + q * stride] = (q - from[k]!) ** 2 + own[from[k]!]!;
  }
}

export class Clearing {
  private readonly cols: number;
  private readonly rows: number;
  /** Distance in cells from each place to the nearest cleared one. */
  private readonly away: Float32Array;

  constructor(
    private readonly shapes: Clear,
    width: number,
    height: number,
  ) {
    this.cols = Math.ceil(width / CELL) + 1;
    this.rows = Math.ceil(height / CELL) + 1;
    const { cols, rows } = this;
    this.away = new Float32Array(cols * rows).fill(FAR);
    for (let row = 0; row < rows; row++) this.markRow(row);
    for (let col = 0; col < cols; col++) spread(this.away, col, cols, rows);
    for (let row = 0; row < rows; row++) spread(this.away, row * cols, 1, cols);
    for (let i = 0; i < this.away.length; i++) this.away[i] = Math.sqrt(this.away[i]!);
  }

  /** How far a place is from the cleared ground, in frame units, and never more than it is. 0 on it and beside it. */
  room(x: number, y: number): number {
    // Past the edge of the frame the answer for the edge will do: it is nearer to everything inside.
    const col = Math.min(this.cols - 1, Math.max(0, Math.round(x / CELL)));
    const row = Math.min(this.rows - 1, Math.max(0, Math.round(y / CELL)));
    return Math.max(0, this.away[row * this.cols + col]! - 1.5) * CELL;
  }

  /** The shapes, for a pen to cut out. */
  outline(trace: Trace): void {
    for (const shape of this.shapes) {
      trace.moveTo(shape[0]!, shape[1]!);
      for (let i = 2; i < shape.length; i += 2) trace.lineTo(shape[i]!, shape[i + 1]!);
      trace.closePath();
    }
  }

  /** Marks what is inside along one row. A place is inside when the outlines wind round it. */
  private markRow(row: number): void {
    const y = row * CELL;
    const crossings: { x: number; way: number }[] = [];
    for (const shape of this.shapes) {
      for (let i = 0; i < shape.length; i += 2) {
        const j = (i + 2) % shape.length;
        const [y0, y1] = [shape[i + 1]!, shape[j + 1]!];
        if (y0 <= y === y1 <= y) continue;
        crossings.push({ x: shape[i]! + ((y - y0) * (shape[j]! - shape[i]!)) / (y1 - y0), way: y1 > y0 ? 1 : -1 });
      }
    }
    crossings.sort((a, b) => a.x - b.x);
    let winding = 0;
    crossings.forEach(({ x, way }, i) => {
      winding += way;
      if (winding === 0) return;
      const first = Math.max(0, Math.ceil(x / CELL));
      const last = Math.min(this.cols - 1, Math.floor((crossings[i + 1]?.x ?? x) / CELL));
      this.away.fill(0, row * this.cols + first, row * this.cols + Math.max(first, last + 1));
    });
  }
}
