/** Boxes that fill a space, each as large as its value, and which is next to which. Pure, so it is tested on values nobody picked. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A box for each value, the largest first, as near to square as they can be. */
export function squarify(values: readonly number[], space: Box): Box[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  const areas = values.map((value) => (value * space.width * space.height) / total);
  const boxes: Box[] = [];
  let left = space;
  for (let start = 0; start < areas.length;) {
    const side = Math.min(left.width, left.height);
    // How far the worst of a row is from square. A box is added while that gets no worse.
    const worst = (row: readonly number[]) => {
      const sum = row.reduce((a, b) => a + b, 0);
      return Math.max((side * side * row[0]!) / (sum * sum), (sum * sum) / (side * side * row.at(-1)!));
    };
    let end = start + 1;
    while (end < areas.length && worst(areas.slice(start, end + 1)) <= worst(areas.slice(start, end))) end += 1;
    const row = areas.slice(start, end);
    const down = left.width >= left.height;
    const deep = side > 0 ? row.reduce((a, b) => a + b, 0) / side : 0;
    let along = 0;
    for (const area of row) {
      const long = deep > 0 ? area / deep : 0;
      boxes.push(down ? { x: left.x, y: left.y + along, width: deep, height: long } : { x: left.x + along, y: left.y, width: long, height: deep });
      along += long;
    }
    left = down
      ? { ...left, x: left.x + deep, width: Math.max(0, left.width - deep) }
      : { ...left, y: left.y + deep, height: Math.max(0, left.height - deep) };
    start = end;
  }
  return boxes;
}

/** The box an arrow key goes to from another: the nearest on that side, and of those the one most beside it. */
export function besideOf(key: string, boxes: readonly Box[], from: number): number | undefined {
  const flat = ({ x, y, width, height }: Box) => ({ ArrowRight: [x, x + width, y, y + height], ArrowLeft: [-x - width, -x, y, y + height], ArrowDown: [y, y + height, x, x + width], ArrowUp: [-y - height, -y, x, x + width] })[key];
  const here = flat(boxes[from]!);
  if (!here) return undefined;
  const [, end, top, bottom] = here as [number, number, number, number];
  let best: { at: number; away: number; off: number } | undefined;
  boxes.forEach((box, at) => {
    const [start, , low, high] = flat(box) as [number, number, number, number];
    if (at === from || start < end - 0.01) return;
    const away = start - end + 2 * Math.max(0, low - bottom, top - high);
    const off = Math.abs((low + high) / 2 - (top + bottom) / 2);
    if (!best || away < best.away - 0.01 || (away < best.away + 0.01 && off < best.off)) best = { at, away, off };
  });
  return best?.at;
}
