/**
 * Plays backgrounds onto canvases.
 *
 * One stage plays every background on a page from one clock. It runs in a
 * worker where the browser allows it and on the page where it does not, and is
 * the same code in both.
 */

import { type DrawingContext, paintFrame } from './canvasPen';
import { type Clear, Clearing } from './clearing';
import { bleedFor, Fluid, type FluidOptions } from './fluid';
import type { InkRoles } from './ink';
import type { Background, SceneOptions } from './types';

export interface Show {
  /** The background's name. A function cannot be posted to a worker. */
  name: string;
  options: SceneOptions;
  roles: InkRoles;
  /** Length of one loop, in milliseconds, with the background's pace applied. */
  duration: number;
  /** Whether the loop runs. A background can answer the pointer without it. */
  loops: boolean;
  /** How it answers the pointer, if it does. */
  fluid: FluidOptions | null;
  /** What it stays out of, in frame units. */
  clear: Clear | null;
}

export type StageMessage =
  | { type: 'open'; id: number; canvas: HTMLCanvasElement | OffscreenCanvas; show: Show }
  | { type: 'show'; id: number; show: Show }
  /** Size on screen, in device pixels. Nothing is drawn until it is known. */
  | { type: 'size'; id: number; width: number; height: number }
  | { type: 'play'; id: number; playing: boolean }
  /** `at` is a fraction of the box each way, and `null` once the pointer has gone. */
  | { type: 'point'; id: number; at: { x: number; y: number } | null; held: boolean }
  | { type: 'close'; id: number };

/** `drawn` once a canvas holds its first frame and can replace the still; `refused` when it cannot be played here. */
export interface StageReport {
  id: number;
  news: 'drawn' | 'refused';
}

export interface Budget {
  framesPerSecond: number;
  /** The rate while a pointer stirs one. Something that follows a hand shows its lag. */
  stirredFramesPerSecond: number;
  /** Most pixels for every canvas together. Past it they are drawn softer and not slower. */
  pixels: number;
}

/** Slow drift reads the same at 30 as at 60, for half the work. */
const GPU_BUDGET: Budget = { framesPerSecond: 30, stirredFramesPerSecond: 60, pixels: 2560 * 1440 };

/**
 * With no GPU the processor copies every pixel of every frame, and at a device
 * pixel ratio of 2 that costs several times what drawing the marks does.
 */
const CPU_BUDGET: Budget = { framesPerSecond: 20, stirredFramesPerSecond: 30, pixels: 1280 * 720 };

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

/** Time the drawing takes to catch the pointer up, in milliseconds. */
const FOLLOW_MS = 60;

interface Stir {
  fluid: Fluid;
  /** Where the pointer is, in frame units, or `null` once it has gone. */
  to: { x: number; y: number } | null;
  /** Where the drawing feels it to be, which trails behind. */
  x: number;
  y: number;
  held: boolean;
  /** Whether anything is out of place, or about to be. */
  moving: boolean;
}

interface Player {
  context: DrawingContext;
  show: Show;
  background: Background;
  scene: unknown;
  sceneKey: string;
  clearing: Clearing | null;
  clearKey: string;
  stir: Stir | null;
  elapsed: number;
  /** When it was last given a frame. */
  last: number;
  playing: boolean;
  /** Size asked for. Zero until it is known. */
  width: number;
  height: number;
  drawn: boolean;
}

const moves = (player: Player): boolean => player.playing && player.width > 0 && (player.show.loops || !!player.stir?.moving);

const clearingFor = ({ clear, options }: Show): Clearing | null => clear && new Clearing(clear, options.width, options.height);

const bleedOf = ({ fluid }: Show): number => (fluid ? bleedFor(fluid) : 0);

const stirFor = ({ fluid, options }: Show, clearing: Clearing | null): Stir | null =>
  fluid && { fluid: new Fluid(options.width, options.height, clearing), to: null, x: 0, y: 0, held: false, moving: false };

/** Takes a place on the box to a place in the frame, which covers the box and is cropped by it. */
function point(player: Player, at: { x: number; y: number } | null, held: boolean): void {
  const { stir: state, width, height, playing } = player;
  if (!state || !width || !playing) return;
  state.held = held && at !== null;
  if (!at) {
    state.to = null;
    return;
  }
  const { options } = player.show;
  const bleed = bleedOf(player.show);
  const scale = Math.max(width / (options.width - 2 * bleed), height / (options.height - 2 * bleed));
  const to = { x: options.width / 2 + ((at.x - 0.5) * width) / scale, y: options.height / 2 + ((at.y - 0.5) * height) / scale };
  // It arrives without having come from anywhere, so arriving pushes nothing.
  if (!state.to) Object.assign(state, to);
  state.to = to;
  state.moving = true;
}

function stir(state: Stir, options: FluidOptions, ms: number): void {
  const dt = ms / 1000;
  const { to } = state;
  if (to) {
    const share = 1 - Math.exp(-ms / FOLLOW_MS);
    const dx = (to.x - state.x) * share;
    const dy = (to.y - state.y) * share;
    state.x += dx;
    state.y += dy;
    state.fluid.push(state.x, state.y, dx / dt, dy / dt, state.held, options);
  }
  const catchingUp = to !== null && Math.hypot(to.x - state.x, to.y - state.y) > 0.5;
  state.moving = state.fluid.step(dt, state.held, options) || catchingUp;
  // The last fraction goes at once, so that at rest the canvas is the still again.
  if (!state.moving) state.fluid.still();
}

export class Stage {
  private readonly players = new Map<number, Player>();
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
      if (!context || !background) {
        this.report({ id: message.id, news: 'refused' });
        return;
      }
      const clearing = clearingFor(message.show);
      this.players.set(message.id, {
        context,
        show: message.show,
        background,
        scene: background.sample(message.show.options),
        sceneKey: JSON.stringify(message.show.options),
        clearing,
        clearKey: JSON.stringify(message.show.clear),
        stir: stirFor(message.show, clearing),
        elapsed: 0,
        last: 0,
        playing: true,
        width: 0,
        height: 0,
        drawn: false,
      });
      return;
    }
    const player = this.players.get(message.id);
    if (!player) return;
    switch (message.type) {
      case 'show': {
        const background = this.find(message.show.name);
        if (!background) {
          this.players.delete(message.id);
          this.fit();
          this.report({ id: message.id, news: 'refused' });
          return;
        }
        const sceneKey = JSON.stringify(message.show.options);
        // A change of colour keeps the scene, and its place in the loop.
        if (background !== player.background || sceneKey !== player.sceneKey) {
          player.scene = background.sample(message.show.options);
          player.background = background;
          player.sceneKey = sceneKey;
        }
        const resized = player.show.options.width !== message.show.options.width || player.show.options.height !== message.show.options.height;
        const clearKey = JSON.stringify(message.show.clear);
        const cleared = resized || clearKey !== player.clearKey;
        if (cleared) {
          player.clearing = clearingFor(message.show);
          player.clearKey = clearKey;
        }
        if (!message.show.fluid || !player.stir || cleared) player.stir = stirFor(message.show, player.clearing);
        player.show = message.show;
        this.paint(message.id, player);
        this.wake();
        return;
      }
      case 'size':
        if (message.width < 1 || message.height < 1) return;
        player.width = message.width;
        player.height = message.height;
        this.fit();
        this.wake();
        return;
      case 'play':
        player.playing = message.playing;
        // Where the pointer goes while it is paused is not heard, so it is let go of here.
        if (!message.playing && player.stir) Object.assign(player.stir, { to: null, held: false });
        this.wake();
        return;
      case 'point':
        point(player, message.at, message.held);
        this.wake();
        return;
      case 'close':
        this.players.delete(message.id);
        this.fit();
    }
  }

  private find(name: string): Background | undefined {
    return this.backgrounds.find((background) => background.name === name);
  }

  /** Shares the pixels out, and redraws what changed at once, because resizing clears a canvas. */
  private fit(): void {
    let wanted = 0;
    for (const player of this.players.values()) wanted += player.width * player.height;
    const scale = Math.min(1, Math.sqrt(this.budget.pixels / Math.max(1, wanted)));
    for (const [id, player] of this.players) {
      const width = Math.round(player.width * scale);
      const height = Math.round(player.height * scale);
      const { canvas } = player.context;
      if (width < 1 || height < 1 || (player.drawn && canvas.width === width && canvas.height === height)) continue;
      canvas.width = width;
      canvas.height = height;
      this.paint(id, player);
    }
  }

  private paint(id: number, player: Player): void {
    if (!player.width) return;
    const { duration, options, roles } = player.show;
    paintFrame(
      player.context,
      player.background,
      player.scene,
      options,
      roles,
      (player.elapsed % duration) / duration,
      { warp: player.stir?.moving ? player.stir.fluid : null, clearing: player.clearing, bleed: bleedOf(player.show) },
    );
    if (!player.drawn) {
      player.drawn = true;
      this.report({ id, news: 'drawn' });
    }
  }

  private wake(): void {
    if (this.waiting || ![...this.players.values()].some(moves)) return;
    this.waiting = true;
    this.nextFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.waiting = false;
    for (const [id, player] of this.players) {
      if (!moves(player)) continue;
      const rate = player.stir?.moving ? this.budget.stirredFramesPerSecond : this.budget.framesPerSecond;
      const step = now - player.last;
      if (step < 1000 / rate - JITTER_MS) continue;
      player.last = now;
      const ms = Math.min(step, LONGEST_STEP_MS);
      if (player.show.loops) player.elapsed += ms;
      if (player.stir?.moving && player.show.fluid) stir(player.stir, player.show.fluid, ms);
      this.paint(id, player);
    }
    this.wake();
  };
}
