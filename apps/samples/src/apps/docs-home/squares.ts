/** The letters in a map, in the order of `PLACES`. */
export const LETTERS = ['d', 'c', 'e'] as const;

/** Reads a map: a letter is part of that link, a dot is a square, and a space is left bare for the title. */
export function readMap(map: readonly string[]) {
  const cells = map.flatMap((row, y) => [...row].map((mark, x) => ({ mark, x, y })));
  const cellsTo = (letter: string, x: number, y: number) =>
    Math.min(...cells.filter(({ mark }) => mark === letter).map((cell) => Math.hypot(cell.x - x, cell.y - y)));
  return {
    columns: map[0]!.length,
    rows: map.length,
    /** The same map, for `grid-template-areas`. */
    areas: map.map((row) => `"${[...row.replaceAll(' ', '.')].join(' ')}"`).join(' '),
    /** Each square, and how many cells it stands from each link. */
    squares: cells.filter(({ mark }) => mark === '.').map(({ x, y }) => ({ x, y, far: LETTERS.map((letter) => cellsTo(letter, x, y)) })),
  };
}

export type Field = ReturnType<typeof readMap>;

/** Twice as wide as most windows need: a wide, short one shows more of the left. */
export const WIDE = readMap([
  '                   .ddd.....',
  '                   .ddd.....',
  '                   .........',
  '                   ....ccccc',
  '.......................ccccc',
  '...................eeee.....',
  '...................eeee.....',
  '............................',
  '............................',
]);

export const NARROW = readMap([
  'ddd...',
  'ddd...',
  '......',
  '.ccccc',
  '.ccccc',
  '......',
  'eeee..',
  'eeee..',
  '......',
]);

/**
 * How a square is drawn: which link's colour it wears, its share of a cell, and how many cells the
 * change has to travel to it. The nearer a link, the larger the square. Choosing a link brings
 * every square nearer to it, and sends the other two away.
 */
export function swell(far: readonly number[], chosen: number | null) {
  const reach = chosen === null ? far : far.map((cells, place) => (place === chosen ? cells * 0.36 : cells * 1.9 + 1));
  const nearest = Math.min(...reach);
  // 0.94 leaves the same gap round a square as there is round a link.
  const size = Math.min(0.94, Math.max(0.1, 1.1 - 0.36 * nearest));
  return { place: reach.indexOf(nearest), size: Math.round(size * 100) / 100, travel: chosen === null ? nearest : far[chosen]! };
}
