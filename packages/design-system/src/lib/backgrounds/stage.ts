/**
 * Plays backgrounds onto canvases.
 *
 * One stage plays every background on a page from one clock. It runs in a
 * worker where the browser allows it and on the page where it does not, and is
 * the same code in both.
 */

import { type DrawingContext, paintFrame } from './canvasPen';
import type { InkRoles } from './ink';
import type { Background, SceneOptions } from './types';

export interface Show {
  /** The background's name. A function cannot be posted to a worker. */
  name: string;
  options: SceneOptions;
  roles: InkRoles;
  /** Length of one loop, in milliseconds, with the background's pace applied. */
  duration: number;
}

export type StageMessage =
  | { type: 'open'; id: number; canvas: HTMLCanvasElement | OffscreenCanvas; show: Show }
  | { type: 'show'; id: number; show: Show }
  /** Size on screen, in device pixels. Nothing is drawn until it is known. */
  | { type: 'size'; id: number; width: number; height: number }
  | { type: 'play'; id: number; playing: boolean }
  | { type: 'close'; id: number };

/** Sent back once a canvas holds its first frame and can replace the still. */
export interface StageReport {
  drawn: number;
}

export interface Budget {
  framesPerSecond: number;
  /** Most pixels a canvas is given. A larger element is drawn softer and not slower. */
  pixels: number;
}

/** Slow drift reads the same at 30 as at 60, for half the work. */
const GPU_BUDGET: Budget = { framesPerSecond: 30, pixels: 2560 * 1440 };

/**
 * With no GPU the processor copies every pixel of every frame, and at a device
 * pixel ratio of 2 that costs several times what drawing the marks does.
 */
const CPU_BUDGET: Budget = { framesPerSecond: 20, pixels: 1280 * 720 };

/** Renderers that are a processor pretending. Chromium does not report its own as a caveat. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** What this machine can afford, from a canvas that is not used for anything else. */
export function budgetFor(probe: HTMLCanvasElement | OffscreenCanvas): Budget {
  const gl = probe.getContext('webgl', { failIfMajorPerformanceCaveat: true }) as WebGLRenderingContext | null;
  if (!gl) return CPU_BUDGET;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  // A page is allowed only a few of these at once.
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return SOFTWARE.test(renderer) ? CPU_BUDGET : GPU_BUDGET;
}

/** Refreshes do not land exactly on time; without this a 60Hz screen would skip one too many. */
const JITTER_MS = 4;
/** Longest step the clock takes, so a tab that comes back carries on where it stopped. */
const LONGEST_STEP_MS = 100;

interface Player {
  context: DrawingContext;
  show: Show;
  background: Background;
  scene: unknown;
  sceneKey: string;
  elapsed: number;
  playing: boolean;
  sized: boolean;
  drawn: boolean;
}

export class Stage {
  private readonly players = new Map<number, Player>();
  private last = 0;
  private waiting = false;

  constructor(
    private readonly backgrounds: readonly Background[],
    private readonly budget: Budget,
    private readonly report: (report: StageReport) => void,
    private readonly nextFrame: (tick: (now: number) => void) => void,
  ) {}

  handle(message: StageMessage): void {
    if (message.type === 'open') {
      const context = message.canvas.getContext('2d') as DrawingContext | null;
      const background = this.find(message.show.name);
      if (!context || !background) return;
      this.players.set(message.id, {
        context,
        show: message.show,
        background,
        scene: background.sample(message.show.options),
        sceneKey: JSON.stringify(message.show.options),
        elapsed: 0,
        playing: true,
        sized: false,
        drawn: false,
      });
      return;
    }
    const player = this.players.get(message.id);
    if (!player) return;
    switch (message.type) {
      case 'show': {
        const background = this.find(message.show.name);
        if (!background) return;
        const sceneKey = JSON.stringify(message.show.options);
        // A change of colour keeps the scene, and its place in the loop.
        if (background !== player.background || sceneKey !== player.sceneKey) {
          player.scene = background.sample(message.show.options);
          player.background = background;
          player.sceneKey = sceneKey;
        }
        player.show = message.show;
        this.paint(message.id, player);
        return;
      }
      case 'size':
        if (message.width < 1 || message.height < 1) return;
        this.resize(player.context.canvas, message.width, message.height);
        player.sized = true;
        // Resizing clears a canvas, so it is redrawn at once and does not blink.
        this.paint(message.id, player);
        this.wake();
        return;
      case 'play':
        player.playing = message.playing;
        this.wake();
        return;
      case 'close':
        this.players.delete(message.id);
    }
  }

  private find(name: string): Background | undefined {
    return this.backgrounds.find((background) => background.name === name);
  }

  private resize(canvas: DrawingContext['canvas'], width: number, height: number): void {
    const scale = Math.min(1, Math.sqrt(this.budget.pixels / (width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
  }

  private paint(id: number, player: Player): void {
    if (!player.sized) return;
    const { duration, options, roles } = player.show;
    paintFrame(
      player.context,
      player.background,
      player.scene,
      options,
      roles,
      (player.elapsed % duration) / duration,
    );
    if (!player.drawn) {
      player.drawn = true;
      this.report({ drawn: id });
    }
  }

  private wake(): void {
    if (this.waiting || ![...this.players.values()].some((player) => player.playing && player.sized)) return;
    this.waiting = true;
    this.nextFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.waiting = false;
    const step = now - this.last;
    if (step >= 1000 / this.budget.framesPerSecond - JITTER_MS) {
      this.last = now;
      for (const [id, player] of this.players) {
        if (!player.playing || !player.sized) continue;
        player.elapsed += Math.min(step, LONGEST_STEP_MS);
        this.paint(id, player);
      }
    }
    this.wake();
  };
}
