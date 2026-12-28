import { LEVELS } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';

/** Marks an element whose words a drawing must leave room for. */
export const CLEAR = 'data-clear';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The three accents of a Level, in order. */
export function accentsOf(level: ThemeLevel): [string, string, string] {
  const { primary, secondary, tertiary } = LEVELS[level].accent;
  return [primary, secondary, tertiary];
}

/** `share` of one colour laid over another, both as `#rrggbb`. */
export function over(colour: string, ground: string, share: number): string {
  const channel = (at: number) => {
    const [top, under] = [colour, ground].map((hex) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number];
    return Math.round(top * share + under * (1 - share)).toString(16).padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** Where the words marked `data-clear` stand in `root`, a line at a time. */
export function clearBoxes(root: HTMLElement): Box[] {
  const from = root.getBoundingClientRect();
  const range = document.createRange();
  return [...root.querySelectorAll(`[${CLEAR}]`)].flatMap((element) => {
    range.selectNodeContents(element);
    // A control is its frame. Words are the lines they are set in.
    const boxes = element.matches('a, button') ? [element.getBoundingClientRect()] : [...range.getClientRects()];
    return boxes
      .filter((box) => box.width > 1)
      .map((box) => ({ x: box.x - from.x, y: box.y - from.y, width: box.width, height: box.height }));
  });
}

/** Sizes a canvas to the box it fills, clears it, and returns its pen in CSS pixels. */
export function penOn(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null {
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  pen.scale(ratio, ratio);
  return pen;
}
