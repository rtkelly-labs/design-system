/**
 * The contract a generated background satisfies.
 *
 * A generator is two pure functions. `sample` turns a seed into a scene and
 * consumes all the randomness; `draw` puts that scene on a `Pen` at a loop
 * position and consumes none. The split is what makes motion coherent: a
 * renderer that varies only `t` is drawing one scene moving, where re-sampling
 * each frame would re-roll the composition.
 *
 * A generator never names a colour. It says how far along the background's ramp
 * a mark sits (`tone`) and how strong it is (`alpha`); the pen owns the Roles.
 */

/** What a scene is sampled from. Changing any of these re-rolls or re-lays the scene. */
export interface SceneOptions {
  /** Frame the scene is composed in. It covers its container, so only the ratio shows. */
  width: number;
  height: number;
  /** Same seed and options, same scene. */
  seed: number;
  /** How busy the scene is, 0 to 1. */
  density: number;
  /** Base stroke width, in frame units. */
  strokeWidth: number;
  /** How far a lattice comes apart towards the bottom of the frame, 0 to 1. */
  disorder: number;
  /** Where a centred scene puts its centre, as a fraction of the frame. */
  originX: number;
  originY: number;
}

/** The part of a path a generator draws with. A subset of `CanvasPath`, so a context is one. */
export interface Trace {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, radius: number, start: number, end: number, counterclockwise?: boolean): void;
  closePath(): void;
}

/**
 * Where marks go.
 *
 * Each call returns the path to draw into. Consecutive calls that ask for the
 * same style return the same open path, so a generator that draws its marks in
 * runs of one style gets one stroke or fill for the run. A tone or alpha outside
 * 0 to 1 is brought inside it, so a mark just off the frame needs no guard.
 */
export interface Pen {
  /** A line. `tone` is 0 to 1 along the ramp; `width` is in frame units. */
  stroke(tone: number, alpha: number, width: number, cap?: 'butt' | 'round'): Trace;
  /** A filled area. */
  fill(tone: number, alpha: number): Trace;
  /** An opaque area in the ground colour, tinted towards the ramp, which hides what is behind it. */
  face(tone: number, tint: number): Trace;
  /**
   * How much room there is at a place before the drawing must stop for the words on top of it, in
   * frame units. `Infinity` when there is nothing to leave room for.
   *
   * Ask it about anything a reader sees as one thing, such as a tile or a dot, and leave the thing
   * out, or make it smaller, when it does not fit. What is drawn regardless is cut at the edge, which
   * suits a line that runs on and nothing else.
   */
  room(x: number, y: number): number;
}

/** What a generator is of, for grouping a gallery. */
export const BACKGROUND_FAMILIES = ['lattice', 'field', 'radial', 'terrain', 'isometric'] as const;
export type BackgroundFamily = (typeof BACKGROUND_FAMILIES)[number];

/** Opacity on a dark and on a light Level. The same alpha is far heavier as ink on paper. */
export interface PolarityWeight {
  dark: number;
  light: number;
}

export interface BackgroundWeights {
  /**
   * Behind text. Measured and not chosen: from how far the marks stand off the
   * bare ground and how much of the frame they cover, so that a full field and a
   * few fine lines come out as loud as each other. `pnpm backgrounds:calibrate` writes it.
   */
  backdrop: PolarityWeight;
  /** Shown for its own sake, with nothing to read on top. */
  art: PolarityWeight;
}

/** One background: its metadata and the two functions that draw it. */
export interface Background {
  /**
   * Kebab-case id, and the name of its file. The worker finds a background by it, so one
   * defined elsewhere needs a name of its own; it is then shown still, and not played.
   */
  name: string;
  label: string;
  /** What it looks like, in one line. */
  description: string;
  family: BackgroundFamily;
  /**
   * Multiplier on how fast the loop runs. Applied to the duration and never to
   * `t`, because every generator closes only when `t` runs exactly 0 to 1.
   */
  pace: number;
  density: number;
  strokeWidth: number;
  weight: BackgroundWeights;
  sample(options: SceneOptions): unknown;
  draw(pen: Pen, scene: unknown, t: number, options: SceneOptions): void;
}

interface Definition<S> extends Omit<Background, 'sample' | 'draw' | 'pace' | 'density' | 'strokeWidth'> {
  pace?: number;
  density?: number;
  strokeWidth?: number;
  sample(options: SceneOptions): S;
  draw(pen: Pen, scene: S, t: number, options: SceneOptions): void;
}

/** Checks `sample` and `draw` against each other, then forgets the scene's type. */
export function defineBackground<S>(definition: Definition<S>): Background {
  return { pace: 1, density: 0.5, strokeWidth: 2, ...definition } as Background;
}

/** A background's options with its own defaults filled in. An `undefined` override is ignored. */
export function sceneOptions(background: Background, overrides: Partial<SceneOptions> = {}): SceneOptions {
  return {
    width: overrides.width ?? 1280,
    height: overrides.height ?? 720,
    seed: overrides.seed ?? 1,
    density: overrides.density ?? background.density,
    strokeWidth: overrides.strokeWidth ?? background.strokeWidth,
    disorder: overrides.disorder ?? 0,
    originX: overrides.originX ?? 0.5,
    originY: overrides.originY ?? 0.5,
  };
}
