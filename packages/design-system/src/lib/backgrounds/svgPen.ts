/**
 * The pen that writes markup: a still that renders on a server, needs no
 * script, and takes its colours from the Level around it.
 */

import type { Clearing } from './clearing';
import { TAU } from './kit';
import { ALPHA_STEPS, TONE_STEPS, type InkRoles, faceColour, quieten, rampColour, step } from './ink';
import type { Background, Pen, SceneOptions, Trace } from './types';

/** A tenth of a frame unit is under a device pixel at any size a background is shown. */
const n = (v: number): number => Math.round(v * 10) / 10;

/** Path data that follows a canvas's rules, so one generator draws the same on both. */
class PathData implements Trace {
  d = '';
  /** Where the pen is, and where the open subpath began. A canvas starts one by itself; SVG draws nothing without an `M`. */
  private at: string | null = null;
  private began = '';
  moveTo(x: number, y: number): void {
    this.at = this.began = `${n(x)} ${n(y)}`;
    this.d += `M${this.at}`;
  }
  lineTo(x: number, y: number): void {
    if (this.at === null) {
      this.moveTo(x, y);
      return;
    }
    this.at = `${n(x)} ${n(y)}`;
    this.d += `L${this.at}`;
  }
  arc(x: number, y: number, radius: number, start: number, end: number, counterclockwise = false): void {
    const startX = x + Math.cos(start) * radius;
    const startY = y + Math.sin(start) * radius;
    if (this.at !== `${n(startX)} ${n(startY)}`) this.lineTo(startX, startY);
    const sweep = counterclockwise ? 0 : 1;
    if (Math.abs(end - start) >= TAU - 1e-9) {
      // Two halves, there and back. The radius is left far too small on purpose:
      // SVG scales it up to fit, which puts the centre exactly half way. Given
      // the true one, a chord a rounding short of it moves the centre by several units.
      const dx = n(-2 * Math.cos(start) * radius);
      const dy = n(-2 * Math.sin(start) * radius);
      this.d += `a.1 .1 0 1 ${sweep} ${dx} ${dy}a.1 .1 0 1 ${sweep} ${-dx || 0} ${-dy || 0}`;
      return;
    }
    const swept = (((counterclockwise ? start - end : end - start) % TAU) + TAU) % TAU;
    // A quarter turn at most to a piece, for the same reason: rounding is worst near a half.
    const pieces = Math.max(1, Math.ceil(swept / (Math.PI / 2) - 1e-9));
    const r = n(radius);
    for (let i = 1; i <= pieces; i++) {
      const a = start + ((counterclockwise ? -swept : swept) * i) / pieces;
      this.at = `${n(x + Math.cos(a) * radius)} ${n(y + Math.sin(a) * radius)}`;
      this.d += `A${r} ${r} 0 0 ${sweep} ${this.at}`;
    }
  }
  closePath(): void {
    if (this.at === null) return;
    this.d += 'Z';
    this.at = this.began;
  }
}

class SvgPen implements Pen {
  private out = '';
  private style = '';
  private path = new PathData();

  constructor(
    private readonly roles: InkRoles,
    private readonly clearing: Clearing | null,
  ) {}

  room(x: number, y: number): number {
    return this.clearing?.room(x, y) ?? Infinity;
  }

  private strength(alpha: number): number {
    return Math.round(step(quieten(alpha, this.roles.ceiling), ALPHA_STEPS) * 1000) / 1000;
  }

  private open(style: string): Trace {
    if (style !== this.style) {
      this.flush();
      this.style = style;
    }
    return this.path;
  }

  private flush(): void {
    if (this.path.d) this.out += `<path ${this.style} d="${this.path.d}"/>`;
    this.path = new PathData();
  }

  stroke(tone: number, alpha: number, width: number, cap: 'butt' | 'round' = 'butt'): Trace {
    const colour = rampColour(this.roles, step(tone, TONE_STEPS));
    return this.open(
      `fill="none" stroke="${colour}" stroke-opacity="${this.strength(alpha)}" stroke-width="${n(width)}"${cap === 'round' ? ' stroke-linecap="round"' : ''}`,
    );
  }

  fill(tone: number, alpha: number): Trace {
    return this.open(`fill="${rampColour(this.roles, step(tone, TONE_STEPS))}" fill-opacity="${this.strength(alpha)}"`);
  }

  face(tone: number, tint: number): Trace {
    return this.open(`fill="${faceColour(this.roles, step(tone, TONE_STEPS), this.strength(tint))}"`);
  }

  finish(): string {
    this.flush();
    return this.out;
  }
}

/** A name for a mask that two drawings share only when it is the same mask. */
function nameOf(d: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < d.length; i++) hash = Math.imul(hash ^ d.charCodeAt(i), 0x01000193);
  return `background-clear-${(hash >>> 0).toString(36)}`;
}

/** The marks of one frame, as the inside of an `<svg>`. */
export function svgMarks(background: Background, options: SceneOptions, roles: InkRoles, t = 0, clearing: Clearing | null = null): string {
  const pen = new SvgPen(roles, clearing);
  background.draw(pen, background.sample(options), t, options);
  const marks = pen.finish();
  if (!clearing) return marks;
  const path = new PathData();
  clearing.outline(path);
  const frame = `width="${n(options.width)}" height="${n(options.height)}"`;
  const name = nameOf(`${frame}${path.d}`);
  return (
    `<mask id="${name}" maskUnits="userSpaceOnUse" x="0" y="0" ${frame}>` +
    `<rect ${frame} fill="white"/><path fill="black" d="${path.d}"/></mask><g mask="url(#${name})">${marks}</g>`
  );
}
