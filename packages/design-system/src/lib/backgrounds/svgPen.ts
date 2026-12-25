/**
 * The pen that writes markup: a still that renders on a server, needs no
 * script, and takes its colours from the Level around it.
 */

import { TAU } from './kit';
import { ALPHA_STEPS, TONE_STEPS, type InkRoles, faceColour, quieten, rampColour, step } from './ink';
import type { Background, Pen, SceneOptions, Trace } from './types';

/** A tenth of a frame unit is under a device pixel at any size a background is shown. */
const n = (v: number): number => Math.round(v * 10) / 10;

class PathData implements Trace {
  d = '';
  moveTo(x: number, y: number): void {
    this.d += `M${n(x)} ${n(y)}`;
  }
  lineTo(x: number, y: number): void {
    this.d += `L${n(x)} ${n(y)}`;
  }
  arc(x: number, y: number, radius: number, start: number, end: number, counterclockwise = false): void {
    if (Math.abs(end - start) >= TAU - 1e-9) {
      // Two halves, there and back. The radius is left far too small on purpose:
      // SVG scales it up to fit, which puts the centre exactly half way. Given
      // the true one, a chord a rounding short of it moves the centre by several units.
      const dx = n(-2 * Math.cos(start) * radius);
      const dy = n(-2 * Math.sin(start) * radius);
      this.d += `a.1 .1 0 1 1 ${dx} ${dy}a.1 .1 0 1 1 ${-dx || 0} ${-dy || 0}`;
      return;
    }
    const swept = (((counterclockwise ? start - end : end - start) % TAU) + TAU) % TAU;
    // A quarter turn at most to a piece, for the same reason: rounding is worst near a half.
    const pieces = Math.max(1, Math.ceil(swept / (Math.PI / 2) - 1e-9));
    const r = n(radius);
    for (let i = 1; i <= pieces; i++) {
      const a = start + ((counterclockwise ? -swept : swept) * i) / pieces;
      this.d += `A${r} ${r} 0 0 ${counterclockwise ? 0 : 1} ${n(x + Math.cos(a) * radius)} ${n(y + Math.sin(a) * radius)}`;
    }
  }
  closePath(): void {
    this.d += 'Z';
  }
}

class SvgPen implements Pen {
  private out = '';
  private style = '';
  private path = new PathData();

  constructor(private readonly roles: InkRoles) {}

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

/** The marks of one frame, as the inside of an `<svg>`. */
export function svgMarks(background: Background, options: SceneOptions, roles: InkRoles, t = 0): string {
  const pen = new SvgPen(roles);
  background.draw(pen, background.sample(options), t, options);
  return pen.finish();
}
