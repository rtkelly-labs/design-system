/**
 * Which points of a chart lie in a heap, and which are on their own. Pure, so every point is accounted for on data
 * nobody picked.
 */
export interface Square {
  /** Its left edge and its top, on the chart. */
  x: number;
  y: number;
  /** Which points are in it, by their place in the list. */
  members: readonly number[];
}

/** Fewer than this in one square can still be told apart. */
export const HEAP = 3;

/** The chart is cut into squares of `size`. One with three points or more in it is a heap, and the rest stay points. */
export function heaps(points: readonly { x: number; y: number }[], size: number): { squares: Square[]; alone: number[] } {
  const cells = new Map<string, number[]>();
  for (const [i, { x, y }] of points.entries()) {
    const key = `${Math.floor(x / size)} ${Math.floor(y / size)}`;
    const members = cells.get(key);
    if (members) members.push(i);
    else cells.set(key, [i]);
  }
  const squares: Square[] = [];
  const alone: number[] = [];
  for (const members of cells.values()) {
    if (members.length < HEAP) { alone.push(...members); continue; }
    const first = points[members[0]!]!;
    squares.push({ x: Math.floor(first.x / size) * size, y: Math.floor(first.y / size) * size, members });
  }
  return { squares, alone };
}
