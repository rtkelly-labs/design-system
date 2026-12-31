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

/** The edge from a sample to the next one along its row. */
const across = (cols: number, col: number, row: number): number => (row * cols + col) * 2;
/** The edge from a sample to the one under it. */
const down = (cols: number, col: number, row: number): number => (row * cols + col) * 2 + 1;

/** Where the level crosses each edge of the grid. */
function findCrossings({ heights, cols, rows, step }: HeightGrid, { x, y }: Links, level: number): void {
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const here = heights[row * cols + col]! - level;
      if (col + 1 < cols) {
        const next = heights[row * cols + col + 1]! - level;
        if (here > 0 !== next > 0) {
          x[across(cols, col, row)] = (col + here / (here - next)) * step;
          y[across(cols, col, row)] = row * step;
        }
      }
      if (row + 1 < rows) {
        const next = heights[(row + 1) * cols + col]! - level;
        if (here > 0 !== next > 0) {
          x[down(cols, col, row)] = col * step;
          y[down(cols, col, row)] = (row + here / (here - next)) * step;
        }
      }
    }
  }
}

function join({ first, second }: Links, a: number, b: number): void {
  if (first[a] === -1) first[a] = b;
  else second[a] = b;
  if (first[b] === -1) first[b] = a;
  else second[b] = a;
}

/** Joins the edges one cell's line passes through. `corners` has a bit for each corner over the level, clockwise from the top left. */
function joinCell(links: Links, corners: number, top: number, right: number, bottom: number, left: number): void {
  switch (corners > 7 ? 15 - corners : corners) {
    case 0: return;
    case 1: join(links, left, top); return;
    case 2: join(links, top, right); return;
    case 3: join(links, left, right); return;
    case 4: join(links, right, bottom); return;
    case 6: join(links, top, bottom); return;
    case 7: join(links, left, bottom); return;
    default:
      // A saddle: two lines pass through one cell, and must not cross.
      join(links, left, corners === 5 ? top : bottom);
      join(links, right, corners === 5 ? bottom : top);
  }
}

function joinCells({ heights, cols, rows }: HeightGrid, links: Links, level: number): void {
  for (let row = 0; row + 1 < rows; row++) {
    for (let col = 0; col + 1 < cols; col++) {
      const i = row * cols + col;
      const corners =
        (heights[i]! > level ? 1 : 0) |
        (heights[i + 1]! > level ? 2 : 0) |
        (heights[i + cols + 1]! > level ? 4 : 0) |
        (heights[i + cols]! > level ? 8 : 0);
      joinCell(links, corners, across(cols, col, row), down(cols, col + 1, row), across(cols, col, row + 1), down(cols, col, row));
    }
  }
}

/** Draws one line from an edge on it, and takes its joins away so that it is drawn once. */
function walk(trace: Trace, { first, second, x, y }: Links, start: number, closed: boolean): void {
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
}

/** Marching squares, then a walk along the joins. An edge borders two cells, so it never has more than two. */
export function isoline(trace: Trace, grid: HeightGrid, links: Links, level: number): void {
  const { first, second } = links;
  first.fill(-1);
  second.fill(-1);
  findCrossings(grid, links, level);
  joinCells(grid, links, level);
  // Lines that leave the grid first, from their ends. What is left are loops.
  for (let i = 0; i < first.length; i++) if (first[i] !== -1 && second[i] === -1) walk(trace, links, i, false);
  for (let i = 0; i < first.length; i++) if (first[i] !== -1) walk(trace, links, i, true);
}
