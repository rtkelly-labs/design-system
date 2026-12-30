/** Lines of equal height through a grid of samples, joined up so each is one unbroken path. */

import type { Trace } from './types';

export interface HeightGrid {
  /** Row by row. */
  heights: Float32Array;
  cols: number;
  rows: number;
  /** Frame units between samples. */
  step: number;
}

/** Scratch shared between levels: which two edges each edge is joined to, and where it is crossed. */
interface Links {
  first: Int32Array;
  second: Int32Array;
  x: Float32Array;
  y: Float32Array;
}

export const linksFor = ({ cols, rows }: HeightGrid): Links => {
  const edges = cols * rows * 2;
  return {
    first: new Int32Array(edges),
    second: new Int32Array(edges),
    x: new Float32Array(edges),
    y: new Float32Array(edges),
  };
};

/** Marching squares, then a walk along the joins. An edge borders two cells, so it never has more than two. */
export function isoline(trace: Trace, grid: HeightGrid, links: Links, level: number): void {
  const { heights, cols, rows, step } = grid;
  const { first, second, x, y } = links;
  first.fill(-1);
  second.fill(-1);
  const join = (a: number, b: number): void => {
    if (first[a] === -1) first[a] = b;
    else second[a] = b;
    if (first[b] === -1) first[b] = a;
    else second[b] = a;
  };
  const across = (col: number, row: number): number => (row * cols + col) * 2;
  const down = (col: number, row: number): number => (row * cols + col) * 2 + 1;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const here = heights[row * cols + col]! - level;
      if (col + 1 < cols) {
        const next = heights[row * cols + col + 1]! - level;
        if (here > 0 !== next > 0) {
          x[across(col, row)] = (col + here / (here - next)) * step;
          y[across(col, row)] = row * step;
        }
      }
      if (row + 1 < rows) {
        const next = heights[(row + 1) * cols + col]! - level;
        if (here > 0 !== next > 0) {
          x[down(col, row)] = col * step;
          y[down(col, row)] = (row + here / (here - next)) * step;
        }
      }
    }
  }
  for (let row = 0; row + 1 < rows; row++) {
    for (let col = 0; col + 1 < cols; col++) {
      const i = row * cols + col;
      const corners =
        (heights[i]! > level ? 1 : 0) |
        (heights[i + 1]! > level ? 2 : 0) |
        (heights[i + cols + 1]! > level ? 4 : 0) |
        (heights[i + cols]! > level ? 8 : 0);
      if (corners === 0 || corners === 15) continue;
      const top = across(col, row);
      const bottom = across(col, row + 1);
      const left = down(col, row);
      const right = down(col + 1, row);
      const inverse = corners > 7 ? 15 - corners : corners;
      if (inverse === 1) join(left, top);
      else if (inverse === 2) join(top, right);
      else if (inverse === 3) join(left, right);
      else if (inverse === 4) join(right, bottom);
      else if (inverse === 6) join(top, bottom);
      else if (inverse === 7) join(left, bottom);
      else {
        // A saddle: two lines pass through one cell, and must not cross.
        join(left, corners === 5 ? top : bottom);
        join(right, corners === 5 ? bottom : top);
      }
    }
  }
  const walk = (start: number, closed: boolean): void => {
    let previous = -1;
    let at = start;
    trace.moveTo(x[at]!, y[at]!);
    for (;;) {
      const a = first[at]!;
      const b = second[at]!;
      first[at] = -1;
      second[at] = -1;
      const next = a !== -1 && a !== previous ? a : b;
      if (next === -1 || next === previous || (first[next] === -1 && second[next] === -1)) break;
      previous = at;
      at = next;
      trace.lineTo(x[at]!, y[at]!);
    }
    if (closed) trace.closePath();
  };
  // Lines that leave the grid first, from their ends. What is left are loops.
  for (let i = 0; i < first.length; i++) if (first[i] !== -1 && second[i] === -1) walk(i, false);
  for (let i = 0; i < first.length; i++) if (first[i] !== -1) walk(i, true);
}
