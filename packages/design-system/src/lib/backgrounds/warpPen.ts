/** A pen that moves what it is asked to draw, so that every background can be bent without knowing it. */

import { TAU } from './kit';
import type { Pen, Trace } from './types';

export interface Warp {
  /** Where a point goes. */
  move(x: number, y: number): [number, number];
  /** Whether anything between two corners is moved at all. */
  touches(x0: number, y0: number, x1: number, y1: number): boolean;
}

/** Longest straight piece that is moved whole, in frame units. */
const PIECE = 14;
/** A circle under this is a dot. It is moved, and stays round. */
const DOT = 7;

/** How far an arc runs, with its sign, as a canvas reads the two angles. */
function sweepOf(start: number, end: number, counterclockwise: boolean): number {
  const asked = end - start;
  if (Math.abs(asked) >= TAU - 1e-9) return counterclockwise ? -TAU : TAU;
  const turn = (((counterclockwise ? -asked : asked) % TAU) + TAU) % TAU;
  return counterclockwise ? -turn : turn;
}

class WarpedTrace implements Trace {
  private x = 0;
  private y = 0;
  private startX = 0;
  private startY = 0;

  constructor(
    private readonly trace: Trace,
    private readonly warp: Warp,
  ) {}

  moveTo(x: number, y: number): void {
    this.trace.moveTo(...this.warp.move(x, y));
    this.x = this.startX = x;
    this.y = this.startY = y;
  }

  lineTo(x: number, y: number): void {
    const { x: x0, y: y0, warp } = this;
    // Cut up, or a long line would only move at its ends.
    const pieces = warp.touches(x0, y0, x, y) ? Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / PIECE)) : 1;
    for (let i = 1; i <= pieces; i++) this.trace.lineTo(...warp.move(x0 + ((x - x0) * i) / pieces, y0 + ((y - y0) * i) / pieces));
    this.x = x;
    this.y = y;
  }

  arc(x: number, y: number, radius: number, start: number, end: number, counterclockwise = false): void {
    if (!this.warp.touches(x - radius, y - radius, x + radius, y + radius)) {
      this.trace.arc(x, y, radius, start, end, counterclockwise);
    } else if (radius < DOT) {
      const [cx, cy] = this.warp.move(x, y);
      this.trace.moveTo(cx + Math.cos(start) * radius, cy + Math.sin(start) * radius);
      this.trace.arc(cx, cy, radius, start, end, counterclockwise);
    } else {
      const sweep = sweepOf(start, end, counterclockwise);
      const pieces = Math.max(6, Math.ceil((Math.abs(sweep) * radius) / PIECE));
      for (let i = 0; i <= pieces; i++) {
        const a = start + (sweep * i) / pieces;
        this.trace.lineTo(...this.warp.move(x + Math.cos(a) * radius, y + Math.sin(a) * radius));
      }
    }
    this.x = x + Math.cos(end) * radius;
    this.y = y + Math.sin(end) * radius;
  }

  closePath(): void {
    this.lineTo(this.startX, this.startY);
    this.trace.closePath();
  }
}

export function warpedPen(pen: Pen, warp: Warp): Pen {
  let trace: WarpedTrace | null = null;
  let style = '';
  // The same style twice running is the same open path, so the wrapper has to be the same one too.
  const open = (inner: Trace, next: string): Trace => {
    if (!trace || next !== style) trace = new WarpedTrace(inner, warp);
    style = next;
    return trace;
  };
  return {
    stroke: (tone, alpha, width, cap = 'butt') => open(pen.stroke(tone, alpha, width, cap), `stroke ${tone} ${alpha} ${width} ${cap}`),
    fill: (tone, alpha) => open(pen.fill(tone, alpha), `fill ${tone} ${alpha}`),
    face: (tone, tint) => open(pen.face(tone, tint), `face ${tone} ${tint}`),
    // Asked of where a thing rests, so that it does not come and go as it floats. Nothing is carried as far as the words.
    room: (x, y) => pen.room(x, y),
  };
}
