import { LEVELS } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { accentsOf, over } from '../drawing';
import type { Box } from '../drawing';

/** Half a cube's width as a share of its height, when every edge is drawn the same length. */
const HALF = Math.sqrt(3) / 2;
/** Below this width the words take the full measure, and the pile stands under them. */
const NARROW = 900;
/** Bare ground between the words and the pile. */
const GAP = 28;

/** A stepped pyramid that runs off the bottom of the page. */
export interface Pile {
  /** A cube's edge. */
  size: number;
  /** The top cube's highest corner. */
  x: number;
  y: number;
  tiers: number;
}

/**
 * Few large cubes, and one shape. The pile's two upper edges are straight lines, so it is slid down
 * its own axis until those lines clear every line of the words.
 */
export function planPile(width: number, height: number, words: readonly Box[]): Pile {
  const narrow = width < NARROW;
  const size = narrow ? Math.min(width / 6.6, 88) : Math.max(72, Math.min(width / 15, height / 7.6));
  const x = width * (narrow ? 0.5 : 0.775);
  const slope = 0.5 / HALF;
  const y = Math.max(
    GAP,
    ...words.map((word) => {
      const beside = Math.max(0, x - (word.x + word.width), word.x - x);
      return word.y + word.height + GAP - beside * slope;
    }),
  );
  return { size, x, y, tiers: Math.max(4, Math.ceil((height - y) / size) + 1) };
}

/** A cube standing on a terrace, and the way it slides. Tiers count down from the top. */
interface Loose {
  tier: number;
  side: 'left' | 'right';
  /** How far along its side it stands, from the pile's front edge. */
  at: number;
}

const LOOSE: readonly Loose[] = [
  { tier: 2, side: 'left', at: 2 },
  { tier: 3, side: 'right', at: 3 },
  { tier: 4, side: 'left', at: 2 },
  { tier: 4, side: 'left', at: 6 },
  { tier: 5, side: 'right', at: 2 },
  { tier: 5, side: 'right', at: 6 },
  { tier: 6, side: 'left', at: 4 },
  { tier: 6, side: 'left', at: 9 },
];

/** Corners with a cube taken out, so each surface shows all three faces. */
const MISSING = new Set([3, 5]);

export type Face = 'top' | 'left' | 'right';
export interface DrawnFace {
  face: Face;
  /** Four corners, as x and y in turn. */
  points: readonly number[];
}

/**
 * The pile's visible faces, back to front. `line` is where the two surfaces meet: a loose cube
 * is pushed one place along by it, so moving the line redraws the pile as well as its colours.
 */
export function pileFaces({ size, x, y, tiers }: Pile, line: number): DrawnFace[] {
  const across = size * HALF;
  const extra = new Set<string>();
  for (const { tier, side, at } of LOOSE) {
    if (tier >= tiers) continue;
    const along = tier - at;
    // Along the left side, one place on is to the right. Along the right side it is one place back.
    const rest = side === 'left' ? along - tier : tier - along;
    const pushed = line > x + (rest + 0.5) * across;
    const place = side === 'left' ? along + (pushed ? 1 : 0) : along - (pushed ? 1 : 0);
    extra.add(side === 'left' ? `${place},${tier}` : `${tier},${place}`);
  }
  const tall = (i: number, j: number): number => {
    const tier = Math.max(Math.abs(i), Math.abs(j));
    if (tier > tiers) return 0;
    return tiers - tier + (extra.has(`${i},${j}`) ? 1 : 0) - (i === j && i > 0 && MISSING.has(tier) ? 1 : 0);
  };
  const faces: DrawnFace[] = [];
  for (let row = -2 * tiers; row <= 2 * tiers; row++) {
    for (let i = Math.max(-tiers, row - tiers); i <= Math.min(tiers, row + tiers); i++) {
      const j = row - i;
      const height = tall(i, j);
      const cx = x + (i - j) * across;
      // The top face's middle when the column is `level` cubes tall.
      const top = (level: number) => y + size / 2 + (row * size) / 2 + (tiers - level) * size;
      for (let level = tall(i, j + 1) + 1; level <= height; level++) {
        const at = top(level);
        faces.push({ face: 'left', points: [cx - across, at, cx, at + size / 2, cx, at + size * 1.5, cx - across, at + size] });
      }
      for (let level = tall(i + 1, j) + 1; level <= height; level++) {
        const at = top(level);
        faces.push({ face: 'right', points: [cx + across, at, cx, at + size / 2, cx, at + size * 1.5, cx + across, at + size] });
      }
      const at = top(height);
      faces.push({ face: 'top', points: [cx, at - size / 2, cx + across, at, cx, at + size / 2, cx - across, at] });
    }
  }
  return faces;
}

/**
 * Each face is one accent. Chalk is laid at full strength. Ink on paper is stepped, because three
 * dark inks side by side flatten: full on top, then lighter on each side.
 */
function inks(level: ThemeLevel): { fill: Record<Face, string>; edge: string; width: number } {
  const [top, left, right] = accentsOf(level);
  const { surface, text } = LEVELS[level];
  return LEVELS[level].polarity === 'dark'
    ? { fill: { top, left, right }, edge: surface.base, width: 3 }
    : { fill: { top, left: over(left, surface.base, 0.55), right: over(right, surface.base, 0.25) }, edge: text.primary, width: 1.75 };
}

export function drawPile(pen: CanvasRenderingContext2D, faces: readonly DrawnFace[], level: ThemeLevel): void {
  const { fill, edge, width } = inks(level);
  pen.strokeStyle = edge;
  pen.lineWidth = width;
  pen.lineJoin = 'round';
  for (const { face, points } of faces) {
    pen.beginPath();
    for (let k = 0; k < points.length; k += 2) pen.lineTo(points[k]!, points[k + 1]!);
    pen.closePath();
    pen.fillStyle = fill[face];
    pen.fill();
    pen.stroke();
  }
}
