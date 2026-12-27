/**
 * Finds the words and controls on top of a background, and gives their shapes for it to stay out of.
 *
 * Letters big enough to be shapes themselves are set a second time, out of sight, and traced, so
 * the drawing can come between them. Smaller text and controls are cleared as the boxes they stand in.
 */

import type { Clear } from './clearing';
import { isoline, linksFor } from './isolines';

/** What marks something to be cleared: `data-clear` on text, `data-clear="box"` on anything else. */
export const CLEAR_ATTRIBUTE = 'data-clear';

/** Type size in pixels from which each letter is cleared by its own outline. */
const LARGE = 64;
/** Clear ground round a large letter, as a share of its size. */
const LETTER_GAP = 0.028;
/** Clear ground beside small text and controls, and above and below them, in pixels. */
const BOX_GAP = [14, 7] as const;
/** Between two boxes, a strip thinner than this would only hold crumbs of a drawing. */
const THIN = 22;
/** Pixels between samples when tracing letters. */
const STEP = 2;
/** How far a traced outline may stray from the letter, in pixels, to save points. */
const STRAY = 0.35;
/** Letters that join to their neighbours, or stack, are not shapes one at a time. */
const JOINED = /[\u0300-\u036f\u0590-\u109f\u1780-\u18af]/;

const CONTROLS = 'button, input, select, textarea, a[role="button"]';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Letter {
  text: string;
  x: number;
  /** Of the baseline. */
  y: number;
  width: number;
}

const ring = ({ x, y, width, height }: Box): number[] => [x, y, x + width, y, x + width, y + height, x, y + height];

function cased(text: string, transform: string): string {
  return transform === 'uppercase' ? text.toUpperCase() : transform === 'lowercase' ? text.toLowerCase() : text;
}

/** Every character of an element that shows, with the box it stands in. */
function* characters(element: Element): Generator<{ text: string; box: DOMRect }> {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    let at = 0;
    for (const text of node.nodeValue ?? '') {
      const from = at;
      at += text.length;
      if (!text.trim()) continue;
      range.setStart(node, from);
      range.setEnd(node, at);
      const box = range.getBoundingClientRect();
      if (box.width > 0) yield { text, box };
    }
  }
}

/** Drops the points of a closed outline that it hardly needs (Douglas and Peucker, 1973). */
function simplified(points: readonly number[]): number[] {
  const count = points.length / 2;
  const kept = new Uint8Array(count);
  const keep = (from: number, to: number): void => {
    const [ax, ay, bx, by] = [points[from * 2]!, points[from * 2 + 1]!, points[to * 2]!, points[to * 2 + 1]!];
    const long = Math.hypot(bx - ax, by - ay);
    let far = STRAY;
    let furthest = -1;
    for (let i = from + 1; i < to; i++) {
      const [x, y] = [points[i * 2]!, points[i * 2 + 1]!];
      const off = long > 0 ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long : Math.hypot(x - ax, y - ay);
      if (off > far) [far, furthest] = [off, i];
    }
    if (furthest < 0) return;
    kept[furthest] = 1;
    keep(from, furthest);
    keep(furthest, to);
  };
  const half = count >> 1;
  kept[0] = kept[half] = kept[count - 1] = 1;
  keep(0, half);
  keep(half, count - 1);
  return points.filter((_, i) => kept[i >> 1]);
}

/** The outlines of some letters with clear ground round them. Middles are wound the other way. */
function traced(letters: readonly Letter[], font: string, size: number, gap: number): number[][] {
  const margin = gap + STEP * 3;
  const left = Math.min(...letters.map((l) => l.x)) - margin;
  const top = Math.min(...letters.map((l) => l.y)) - size * 1.2 - margin;
  const cols = Math.ceil((Math.max(...letters.map((l) => l.x + l.width)) + margin - left) / STEP) + 1;
  const rows = Math.ceil((Math.max(...letters.map((l) => l.y)) + size * 0.4 + margin - top) / STEP) + 1;
  const context = Object.assign(document.createElement('canvas'), { width: cols, height: rows }).getContext('2d', { willReadFrequently: true });
  if (!context) return [];
  context.setTransform(1 / STEP, 0, 0, 1 / STEP, -left / STEP, -top / STEP);
  Object.assign(context, { font, lineWidth: gap * 2, lineJoin: 'miter', miterLimit: 3 });
  for (const { text, x, y } of letters) {
    context.strokeText(text, x, y);
    context.fillText(text, x, y);
  }
  const { data } = context.getImageData(0, 0, cols, rows);
  const heights = Float32Array.from({ length: cols * rows }, (_, i) => data[i * 4 + 3]!);
  const grid = { heights, cols, rows, step: STEP };
  const loops: number[][] = [];
  const point = (x: number, y: number): void => void loops.at(-1)!.push(x, y);
  isoline(
    { moveTo: (x, y) => (loops.push([]), point(x, y)), lineTo: point, arc: () => {}, closePath: () => {} },
    grid,
    linksFor(grid),
    127,
  );
  return loops.flatMap((loop) => {
    if (loop.length < 6) return [];
    // A walk may go either way round. Turned so that the letter is always on the same side.
    const [dx, dy] = [loop[2]! - loop[0]!, loop[3]! - loop[1]!];
    const long = Math.hypot(dx, dy) || 1;
    const col = Math.round(((loop[0]! + loop[2]!) / 2 - (dy / long) * STEP) / STEP);
    const row = Math.round(((loop[1]! + loop[3]!) / 2 + (dx / long) * STEP) / STEP);
    const placed = simplified(loop).map((v, i) => v + (i % 2 ? top : left));
    if ((heights[row * cols + col] ?? 0) > 127) return [placed];
    return [Array.from({ length: placed.length }, (_, i) => placed[placed.length - 2 - (i & ~1) + (i & 1)]!)];
  });
}

/** Boxes over the strips between boxes that are too thin to draw in. */
function bridges(boxes: readonly Box[]): Box[] {
  return boxes.flatMap((a) =>
    boxes.flatMap((b) => {
      const y = a.y + a.height;
      const x = Math.max(a.x, b.x);
      const width = Math.min(a.x + a.width, b.x + b.width) - x;
      return b.y > y && b.y - y < THIN && width > 0 ? [{ x, y: y - 1, width, height: b.y - y + 2 }] : [];
    }),
  );
}

/**
 * The shapes of everything marked in `container`, in CSS pixels from the corner of `frame`.
 * `room` multiplies the clear ground round them.
 */
export function measureClear(container: Element, frame: HTMLElement, room: number): Clear {
  const outer = frame.getBoundingClientRect();
  // A slide is scaled to its screen. The type sizes a style gives are from before that.
  const zoom = outer.width / frame.clientWidth || 1;
  const placed = (box: DOMRect): Box => ({
    x: (box.x - outer.x) / zoom,
    y: (box.y - outer.y) / zoom,
    width: box.width / zoom,
    height: box.height / zoom,
  });
  const boxes: Box[] = [];
  const shapes: number[][] = [];
  const [beside, above] = BOX_GAP;
  const clearBox = (box: Box): void =>
    void boxes.push({
      x: box.x - beside * room,
      y: box.y - above * room,
      width: box.width + 2 * beside * room,
      height: box.height + 2 * above * room,
    });

  for (const element of container.querySelectorAll(`[${CLEAR_ATTRIBUTE}]`)) {
    if (element.getAttribute(CLEAR_ATTRIBUTE) === 'box' || element.matches(CONTROLS)) {
      const box = placed(element.getBoundingClientRect());
      if (box.width > 0) clearBox(box);
      continue;
    }
    const style = getComputedStyle(element);
    const size = parseFloat(style.fontSize);
    const all = [...characters(element)].map(({ text, box }) => ({ text, box: placed(box) }));
    if (size >= LARGE && !all.some(({ text }) => JOINED.test(text))) {
      const font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
      const context = document.createElement('canvas').getContext('2d');
      if (context) context.font = font;
      const ascent = context?.measureText('H').fontBoundingBoxAscent ?? size;
      const letters = all.map(({ text, box }) => ({
        text: cased(text, style.textTransform),
        x: box.x,
        y: box.y + ascent,
        width: box.width,
      }));
      if (letters.length) shapes.push(...traced(letters, font, size, size * LETTER_GAP * room));
      continue;
    }
    // A line at a time, so the space follows a ragged edge.
    const lines: Box[] = [];
    for (const { box } of all) {
      const line = lines.at(-1);
      if (line && Math.abs(line.y - box.y) < box.height / 2) {
        const right = Math.max(line.x + line.width, box.x + box.width);
        line.x = Math.min(line.x, box.x);
        line.width = right - line.x;
      } else lines.push({ ...box });
    }
    lines.forEach(clearBox);
  }
  return [...shapes, ...[...boxes, ...bridges(boxes)].map(ring)];
}

/** Calls `changed`, at most once a frame, whenever what is marked in `container` may have moved or been reworded. */
export function watchClear(container: Element, changed: () => void): () => void {
  let waiting = 0;
  const soon = (): void => {
    waiting ||= requestAnimationFrame(() => {
      waiting = 0;
      changed();
    });
  };
  const resized = new ResizeObserver(soon);
  const observe = (): void => {
    resized.disconnect();
    resized.observe(container);
    for (const element of container.querySelectorAll(`[${CLEAR_ATTRIBUTE}]`)) resized.observe(element);
  };
  const reworded = new MutationObserver(() => {
    observe();
    soon();
  });
  observe();
  reworded.observe(container, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [CLEAR_ATTRIBUTE] });
  // Something that arrives with an animation is not where it will be until that ends.
  container.addEventListener('animationend', soon);
  document.fonts?.addEventListener('loadingdone', soon);
  return () => {
    cancelAnimationFrame(waiting);
    resized.disconnect();
    reworded.disconnect();
    container.removeEventListener('animationend', soon);
    document.fonts?.removeEventListener('loadingdone', soon);
  };
}
