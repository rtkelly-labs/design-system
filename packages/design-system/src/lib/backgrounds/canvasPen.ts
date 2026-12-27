/** The pen that draws: straight onto a 2D context, in a worker or on the page. */

import type { Clearing } from './clearing';
import { ALPHA_STEPS, faceColour, type InkRoles, quieten, rampColour, step, TONE_STEPS } from './ink';
import type { Background, Pen, SceneOptions, Trace } from './types';
import { type Warp, warpedPen } from './warpPen';

export type DrawingContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const NONE = 0;
const STROKE = 1;
const FILL = 2;

export class CanvasPen implements Pen {
  private kind = NONE;
  private colour = '';
  private alpha = 1;
  private width = 0;
  private cap: CanvasLineCap = 'butt';
  /** Mixing a colour is CSS parsing, so each step of the ramp is asked for once. */
  private readonly ramp: string[] = [];
  private readonly faces = new Map<number, string>();

  constructor(
    private readonly context: DrawingContext,
    private readonly roles: InkRoles,
    private readonly clearing: Clearing | null = null,
  ) {}

  room(x: number, y: number): number {
    return this.clearing?.room(x, y) ?? Infinity;
  }

  private open(kind: number, colour: string, alpha: number, width: number, cap: CanvasLineCap): Trace {
    if (
      kind !== this.kind ||
      colour !== this.colour ||
      alpha !== this.alpha ||
      width !== this.width ||
      cap !== this.cap
    ) {
      this.flush();
      this.kind = kind;
      this.colour = colour;
      this.alpha = alpha;
      this.width = width;
      this.cap = cap;
      this.context.beginPath();
    }
    return this.context;
  }

  private rampAt(tone: number): string {
    const i = Math.round(step(tone, TONE_STEPS) * TONE_STEPS);
    return (this.ramp[i] ??= rampColour(this.roles, i / TONE_STEPS));
  }

  private strength(alpha: number): number {
    return step(quieten(alpha, this.roles.ceiling), ALPHA_STEPS);
  }

  stroke(tone: number, alpha: number, width: number, cap: 'butt' | 'round' = 'butt'): Trace {
    return this.open(STROKE, this.rampAt(tone), this.strength(alpha), Math.round(width * 10) / 10, cap);
  }

  fill(tone: number, alpha: number): Trace {
    return this.open(FILL, this.rampAt(tone), this.strength(alpha), 0, 'butt');
  }

  face(tone: number, tint: number): Trace {
    const toneStep = step(tone, TONE_STEPS);
    const tintStep = this.strength(tint);
    const key = toneStep * 10_000 + tintStep;
    let colour = this.faces.get(key);
    if (colour === undefined) {
      colour = faceColour(this.roles, toneStep, tintStep);
      this.faces.set(key, colour);
    }
    return this.open(FILL, colour, 1, 0, 'butt');
  }

  flush(): void {
    const { context } = this;
    if (this.kind === STROKE) {
      context.globalAlpha = this.alpha;
      context.strokeStyle = this.colour;
      context.lineWidth = this.width;
      context.lineCap = this.cap;
      context.stroke();
    } else if (this.kind === FILL) {
      context.globalAlpha = this.alpha;
      context.fillStyle = this.colour;
      context.fill();
    }
    this.kind = NONE;
  }
}

export interface FrameExtras {
  warp?: Warp | null;
  /** What to stay out of, on top of the drawing. */
  clearing?: Clearing | null;
  /** How much of each edge of the scene is past the edge of the frame, in frame units. */
  bleed?: number;
}

/** Draws one frame to cover the canvas, cropping whichever way the ratios differ. */
export function paintFrame(
  context: DrawingContext,
  background: Background,
  scene: unknown,
  options: SceneOptions,
  roles: InkRoles,
  t: number,
  { warp = null, clearing = null, bleed = 0 }: FrameExtras = {},
): void {
  const { width, height } = context.canvas;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width, height);
  const scale = Math.max(width / (options.width - 2 * bleed), height / (options.height - 2 * bleed));
  context.setTransform(scale, 0, 0, scale, (width - options.width * scale) / 2, (height - options.height * scale) / 2);
  // SVG's default. A canvas starts at 10, which draws spikes on tight angles that the still does not have.
  context.miterLimit = 4;
  const pen = new CanvasPen(context, roles, clearing);
  background.draw(warp ? warpedPen(pen, warp) : pen, scene, t, options);
  pen.flush();
  if (!clearing) return;
  // Taken out of the picture and not painted over, so that any ground shows through.
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'destination-out';
  context.beginPath();
  clearing.outline(context);
  context.fill();
  context.globalCompositeOperation = 'source-over';
}
