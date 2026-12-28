import type { PostFrameSize } from '../formats';
import type { Pile } from './pile';

/** Where everything in the countdown stands in one format. Lengths are layout pixels. */
export interface Stage {
  board: { left: number; top: number; width: number; scale: number; middle: { x: number; y: number } };
  /** The address, under the board. It keeps a size of its own, because the board's would be too small to read. */
  sign: { top: number; large: boolean };
  /** A square of the grid that covers the frame. */
  cell: number;
  /** The middle of the spiral, and pixels to one of its units. */
  spiral: { x: number; y: number; scale: number };
  pile: Pile;
  /** How far in the camera is when the top cube's top face is the whole frame. */
  fill: number;
}

/** The board as it is drawn, before `scale`. */
const WIDTH = 262;
const HEIGHT = 268;

interface Plan {
  left: number;
  top: number;
  scale: number;
  spiral: readonly [x: number, y: number];
  pile: readonly [x: number, y: number, size: number];
}

function plan({ shape, width, height }: PostFrameSize): Plan {
  // A story keeps its words clear of what the apps draw at the top, the bottom and the right. The picture runs under it.
  if (shape === 'tall') return { left: 32, top: 92, scale: 1, spiral: [180, 455], pile: [180, 424, 58] };
  // Beside the board where the frame is wide, and past its lower corner where it is not.
  if (width >= 900) return { left: 56, top: 36, scale: 1.42, spiral: [690, 290], pile: [700, 96, 84] };
  if (shape === 'wide') return { left: 32, top: 22, scale: 0.79, spiral: [430, 175], pile: [430, 62, 50] };
  if (height >= 400) return { left: 24, top: 24, scale: 0.86, spiral: [215, 325], pile: [226, 306, 46] };
  return { left: 24, top: 24, scale: 0.72, spiral: [245, 235], pile: [262, 196, 44] };
}

export function stageFor(size: PostFrameSize): Stage {
  const { left, top, scale, spiral, pile } = plan(size);
  const { width, height } = size;
  const [x, y, cube] = pile;
  const middle = { x, y: y + cube / 2 };
  // The face is a diamond, wider than tall. The furthest corner of the frame has to be inside it.
  const across = Math.max(middle.x, width - middle.x) / (cube * (Math.sqrt(3) / 2));
  const down = Math.max(middle.y, height - middle.y) / (cube / 2);
  return {
    board: { left, top, width: WIDTH, scale, middle: { x: left + (WIDTH * scale) / 2, y: top + (HEIGHT * scale) / 2 } },
    sign: { top: Math.round(top + HEIGHT * scale + 14 * Math.max(1, scale)), large: width >= 900 },
    cell: (40 * Math.max(width, height)) / 640,
    spiral: { x: spiral[0], y: spiral[1], scale: (3.6 * Math.max(width, height)) / 640 },
    pile: { x, y, size: cube, tiers: Math.ceil((height - y) / cube) + 2 },
    fill: (across + down) * 1.05,
  };
}
