/** Where a link's block stands, in cells of the grid. */
export interface Block {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Grid {
  /** Columns that hold the blocks. */
  columns: number;
  rows: number;
  /** More columns to the left of those, for a window that is wide and short. */
  spare: number;
  blocks: readonly Block[];
  /** Kept bare for the title, however many spare columns there are. */
  bare?: { columns: number; rows: number };
}

export interface Square {
  x: number;
  y: number;
  /** How many cells it stands from each block. */
  far: readonly number[];
}

const block = (x: number, y: number, width: number, height: number): Block => ({ x, y, width, height });

export const WIDE: Grid = {
  columns: 14,
  rows: 9,
  spare: 14,
  blocks: [block(6, 0, 3, 2), block(9, 3, 5, 2), block(5, 5, 4, 2)],
  bare: { columns: 5, rows: 4 },
};

export const NARROW: Grid = {
  columns: 6,
  rows: 9,
  spare: 0,
  blocks: [block(0, 0, 3, 2), block(1, 3, 5, 2), block(0, 6, 4, 2)],
};

/** Every cell with neither a block nor the title in it. */
export function planSquares({ columns, rows, spare, blocks, bare }: Grid): Square[] {
  const squares: Square[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = -spare; x < columns; x++) {
      if (bare && x < bare.columns && y < bare.rows) continue;
      const far = blocks.map((b) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.width + 1), Math.max(b.y - y, 0, y - b.y - b.height + 1)));
      if (!far.includes(0)) squares.push({ x, y, far });
    }
  }
  return squares;
}

/** Shares of a cell. The largest leaves the same gap as there is round a block. */
const SMALLEST = 0.1;
const LARGEST = 0.94;

/**
 * Which block a square belongs to, and how much of its cell it fills: more, the nearer it stands.
 * Pointing at a block brings the whole page nearer to it, and sends the other two away.
 */
export function swell({ far }: Square, chosen: number | null): { place: number; size: number } {
  const reach = chosen === null ? far : far.map((cells, place) => (place === chosen ? cells * 0.36 : cells * 1.9 + 1));
  const nearest = Math.min(...reach);
  const size = Math.min(LARGEST, Math.max(SMALLEST, 1.1 - 0.36 * nearest));
  return { place: reach.indexOf(nearest), size: Math.round(size * 100) / 100 };
}
