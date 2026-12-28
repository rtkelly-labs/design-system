/**
 * A liquid the drawing floats on, for a pointer to stir.
 *
 * Each step carries the flow along itself and then takes out any squeezing,
 * which is what makes it curl (Stam, "Stable Fluids", 1999). It cannot blow up
 * at any step, so a dropped frame is safe. The flow carries a grid of markers
 * and a spring brings each one home, so at rest the drawing is exactly itself.
 */

import type { Clearing } from './clearing';
import type { SceneOptions } from './types';
import type { Warp } from './warpPen';

export interface FluidOptions {
  /** How much of the pointer's speed the drawing takes, 0 to 1 (default 0.2). */
  strength: number;
  /** How far round the pointer it is felt, in frame units (default 240). */
  reach: number;
  /** Seconds until it is about back where it was (default 5). */
  settle: number;
}

/**
 * Broad, slight and slow: felt more than seen, so it can sit behind someone talking.
 * For something to play with, about `{ strength: 0.5, reach: 150, settle: 3 }`.
 */
export const FLUID: FluidOptions = { strength: 0.2, reach: 240, settle: 5 };

/** Markers across the frame. Swirls smaller than a cell or two of this are not worth their cost. */
const COLS = 72;
const SOLVES = 18;
/** Fastest the pointer counts as going, in frame units a second. A flick is far faster, and only tears. */
const FASTEST = 2600;
/** How quickly the drawing follows a pointer passing over it, and one that has hold of it. */
const PASSING = 0.45;
const HOLDING = 0.85;
/** Rate at which neighbours pulled apart are evened out. Without it a hard drag crumples a line. */
const EVENING = 6;
/** Furthest anything is dragged at full strength, as a share of the reach. Past it a drawing is not recognisable. */
const FURTHEST = 1.5;
/** Under this, in frame units, a marker is home. */
const HOME = 0.25;

/** Cells from the words over which the flow comes to a stop. */
const BANK = 2.5;
/** Share of its room a marker may be carried. Under one, so nothing folds over itself against the words or reaches them. */
const LEASH = 0.6;

/**
 * How far past each edge of the frame to draw, in frame units: as far as anything can be carried,
 * so that a pull inwards brings in more of the drawing and not bare ground.
 */
export const bleedFor = ({ strength, reach }: FluidOptions): number => Math.ceil(reach * strength * FURTHEST);

/** The same scene with room past each edge, and its centre where it was. */
export const withBleed = (options: SceneOptions, bleed: number): SceneOptions => {
  if (bleed === 0) return options;
  const [width, height] = [options.width + 2 * bleed, options.height + 2 * bleed];
  return {
    ...options,
    width,
    height,
    originX: (options.originX * options.width + bleed) / width,
    originY: (options.originY * options.height + bleed) / height,
  };
};

export class Fluid implements Warp {
  private readonly cell: number;
  private readonly rows: number;
  /** The flow. */
  private vx: Float32Array;
  private vy: Float32Array;
  private nextX: Float32Array;
  private nextY: Float32Array;
  private readonly pressure: Float32Array;
  private readonly squeeze: Float32Array;
  /** How far each marker is from home. */
  private readonly offX: Float32Array;
  private readonly offY: Float32Array;
  /** The part of the frame that is out of place. */
  private left = Infinity;
  private top = Infinity;
  private right = -Infinity;
  private bottom = -Infinity;
  /** How freely it runs at each marker, 0 at the words. They stand in it like stones. */
  private readonly freely: Float32Array | null;
  /** Furthest each marker may be carried, in frame units. */
  private readonly leash: Float32Array | null;

  constructor(width: number, height: number, clearing: Clearing | null = null) {
    this.cell = width / (COLS - 1);
    this.rows = Math.ceil(height / this.cell) + 1;
    const field = () => new Float32Array(COLS * this.rows);
    [this.vx, this.vy, this.nextX, this.nextY] = [field(), field(), field(), field()];
    [this.pressure, this.squeeze, this.offX, this.offY] = [field(), field(), field(), field()];
    const rooms = clearing && field().map((_, k) => clearing.room((k % COLS) * this.cell, Math.floor(k / COLS) * this.cell));
    this.freely = rooms && rooms.map((room) => Math.min(1, room / (this.cell * BANK)));
    // Less a cell, because what is between two markers goes with the further one too.
    this.leash = rooms && rooms.map((room) => Math.max(0, room - this.cell * 1.2) * LEASH);
  }

  /** Brings the flow around a point towards the speed of the pointer there. */
  push(x: number, y: number, vx: number, vy: number, held: boolean, { strength, reach }: FluidOptions): void {
    const taken = (v: number): number => Math.min(FASTEST, Math.max(-FASTEST, v)) * strength;
    const near = reach * 0.6;
    if (!(near > 0)) return;
    for (let j = 0, k = 0; j < this.rows; j++) {
      for (let i = 0; i < COLS; i++, k++) {
        const far = (i * this.cell - x) ** 2 + (j * this.cell - y) ** 2;
        if (far > near * near * 6) continue;
        const grip = (held ? HOLDING : PASSING) * Math.exp(-far / (near * near));
        this.vx[k]! += (taken(vx) - this.vx[k]!) * grip;
        this.vy[k]! += (taken(vy) - this.vy[k]!) * grip;
      }
    }
  }

  /** Runs for `dt` seconds. Says whether anything is still out of place. */
  step(dt: number, held: boolean, { strength, reach, settle }: FluidOptions): boolean {
    // Four and not three time constants, because the flow goes on carrying things off for a while.
    const pace = Math.max(0.05, settle) / 4;
    this.carryFlow(dt, Math.exp(-dt / (pace * 0.6)));
    this.takeOutSqueezing();
    this.even(this.offX, dt);
    this.even(this.offY, dt);
    if (this.freely) for (const field of [this.vx, this.vy]) for (let k = 0; k < field.length; k++) field[k]! *= this.freely[k]!;
    return this.carryMarkers(dt, Math.exp(-dt / (held ? pace * 4 : pace)), reach * strength * FURTHEST);
  }

  /** Puts every marker home and stops the flow. */
  still(): void {
    for (const field of [this.vx, this.vy, this.pressure, this.offX, this.offY]) field.fill(0);
    this.left = this.top = Infinity;
    this.right = this.bottom = -Infinity;
  }

  move(x: number, y: number): [number, number] {
    return [x + this.at(this.offX, x, y), y + this.at(this.offY, x, y)];
  }

  touches(x0: number, y0: number, x1: number, y1: number): boolean {
    return Math.max(x0, x1) > this.left && Math.min(x0, x1) < this.right && Math.max(y0, y1) > this.top && Math.min(y0, y1) < this.bottom;
  }

  private at(field: Float32Array, x: number, y: number): number {
    const gx = Math.min(COLS - 1.001, Math.max(0, x / this.cell));
    const gy = Math.min(this.rows - 1.001, Math.max(0, y / this.cell));
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const k = j * COLS + i;
    const above = field[k]! + (field[k + 1]! - field[k]!) * (gx - i);
    const below = field[k + COLS]! + (field[k + COLS + 1]! - field[k + COLS]!) * (gx - i);
    return above + (below - above) * (gy - j);
  }

  private carryFlow(dt: number, kept: number): void {
    for (let j = 0, k = 0; j < this.rows; j++) {
      for (let i = 0; i < COLS; i++, k++) {
        const x = i * this.cell - this.vx[k]! * dt;
        const y = j * this.cell - this.vy[k]! * dt;
        this.nextX[k] = this.at(this.vx, x, y) * kept;
        this.nextY[k] = this.at(this.vy, x, y) * kept;
      }
    }
    [this.vx, this.nextX] = [this.nextX, this.vx];
    [this.vy, this.nextY] = [this.nextY, this.vy];
  }

  private inside(visit: (k: number) => void): void {
    for (let j = 1; j < this.rows - 1; j++) for (let i = 1; i < COLS - 1; i++) visit(j * COLS + i);
  }

  private takeOutSqueezing(): void {
    const { vx, vy, pressure, squeeze } = this;
    this.inside((k) => {
      squeeze[k] = (vx[k + 1]! - vx[k - 1]! + vy[k + COLS]! - vy[k - COLS]!) / 2;
      // Starting from the last answer gets closer in the same number of passes.
      pressure[k]! *= 0.8;
    });
    for (let pass = 0; pass < SOLVES; pass++) {
      this.inside((k) => {
        pressure[k] = (pressure[k - 1]! + pressure[k + 1]! + pressure[k - COLS]! + pressure[k + COLS]! - squeeze[k]!) / 4;
      });
    }
    this.inside((k) => {
      vx[k]! -= (pressure[k + 1]! - pressure[k - 1]!) / 2;
      vy[k]! -= (pressure[k + COLS]! - pressure[k - COLS]!) / 2;
    });
  }

  private even(field: Float32Array, dt: number): void {
    const share = 1 - Math.exp(-dt * EVENING);
    this.inside((k) => {
      field[k]! += ((field[k - 1]! + field[k + 1]! + field[k - COLS]! + field[k + COLS]!) / 4 - field[k]!) * share;
    });
  }

  private carryMarkers(dt: number, away: number, furthest: number): boolean {
    const { cell, offX, offY } = this;
    let moving = false;
    this.left = this.top = Infinity;
    this.right = this.bottom = -Infinity;
    for (let j = 0, k = 0; j < this.rows; j++) {
      for (let i = 0; i < COLS; i++, k++) {
        const x = i * cell;
        const y = j * cell;
        const nowX = x + offX[k]!;
        const nowY = y + offY[k]!;
        const toX = (offX[k]! + this.at(this.vx, nowX, nowY) * dt) * away;
        const toY = (offY[k]! + this.at(this.vy, nowX, nowY) * dt) * away;
        const long = Math.hypot(toX, toY);
        const most = this.leash ? Math.min(furthest, this.leash[k]!) : furthest;
        const within = long > most ? most / long : 1;
        offX[k] = toX * within;
        offY[k] = toY * within;
        if (Math.abs(offX[k]!) + Math.abs(offY[k]!) < HOME) continue;
        moving = true;
        this.left = Math.min(this.left, x - cell);
        this.right = Math.max(this.right, x + cell);
        this.top = Math.min(this.top, y - cell);
        this.bottom = Math.max(this.bottom, y + cell);
      }
    }
    return moving;
  }
}
