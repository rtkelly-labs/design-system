import type { Box } from '../drawing';

/** Quarters of a mark, clockwise from the top left. */
type Quarter = 0 | 1 | 2 | 3;

export interface Mark {
  x: number;
  y: number;
  /** The quarter that is filled. */
  quarter: Quarter;
  /** The place it points to, and whose accent it wears. */
  place: number;
  /** How far it stands from each place. */
  far: readonly number[];
}

export interface Field {
  marks: Mark[];
  /** A mark's side. */
  size: number;
}

/** Space from one mark to the next, and the share of it that the mark fills. */
const PITCH = 46;
const FILLED = 0.7;
/** Bare ground round the words. */
const GAP = 12;

const nearest = (far: readonly number[]) => far.indexOf(Math.min(...far));

/** The quarter that faces a place. */
function facing({ x, y }: { x: number; y: number }, size: number, place: Box): Quarter {
  const right = place.x + place.width / 2 > x + size / 2;
  const below = place.y + place.height / 2 > y + size / 2;
  return below ? (right ? 2 : 3) : right ? 1 : 0;
}

/** A field of the system's quadrant mark. Each points to its nearest place, and none stands on a word. */
export function planField(width: number, height: number, places: readonly Box[], words: readonly Box[]): Field {
  const across = Math.max(8, Math.round(width / PITCH));
  const down = Math.max(1, Math.round(height / (width / across)));
  const [stepX, stepY] = [width / across, height / down];
  const size = Math.round(stepX * FILLED);
  const marks: Mark[] = [];
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const x = Math.round(column * stepX + (stepX - size) / 2);
      const y = Math.round(row * stepY + (stepY - size) / 2);
      const onWord = words.some(
        (w) => x < w.x + w.width + GAP && x + size > w.x - GAP && y < w.y + w.height + GAP && y + size > w.y - GAP,
      );
      if (onWord) continue;
      const [cx, cy] = [x + size / 2, y + size / 2];
      const far = places.map((p) =>
        // Up and down counts for more, so each place holds a band of the field rather than a disc.
        Math.hypot(Math.max(p.x - cx, 0, cx - p.x - p.width), 1.6 * Math.max(p.y - cy, 0, cy - p.y - p.height)),
      );
      const place = nearest(far);
      marks.push({ x, y, far, place, quarter: facing({ x, y }, size, places[place]!) });
    }
  }
  return { marks, size };
}

/**
 * One step towards the whole field pointing to `chosen`, or each mark to its nearest when that is null.
 * A mark joins once `reach` has got to it, then turns a quarter at a time. Returns whether any is still turning.
 */
export function stepField({ marks, size }: Field, places: readonly Box[], chosen: number | null, reach: number): boolean {
  let turning = false;
  for (const mark of marks) {
    const goal = chosen ?? nearest(mark.far);
    if (mark.place !== goal) {
      if (mark.far[goal]! > reach) {
        turning = true;
        continue;
      }
      mark.place = goal;
    }
    const to = facing(mark, size, places[goal]!);
    if (mark.quarter === to) continue;
    mark.quarter = ((mark.quarter + 1) % 4) as Quarter;
    turning ||= mark.quarter !== to;
  }
  return turning;
}

export function drawField(pen: CanvasRenderingContext2D, { marks, size }: Field, inks: readonly string[], hairline: string): void {
  pen.strokeStyle = hairline;
  pen.lineWidth = 1;
  pen.beginPath();
  for (const { x, y } of marks) pen.rect(x + 0.5, y + 0.5, size - 1, size - 1);
  pen.stroke();
  const half = size / 2;
  inks.forEach((ink, place) => {
    pen.fillStyle = ink;
    for (const mark of marks) {
      if (mark.place !== place) continue;
      pen.fillRect(mark.x + (mark.quarter === 1 || mark.quarter === 2 ? half : 0), mark.y + (mark.quarter > 1 ? half : 0), half, half);
    }
  });
}
