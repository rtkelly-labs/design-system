/**
 * What the generators share: a seeded random stream, noise, motion that closes
 * its loop, and the shapes they draw.
 */

import type { SceneOptions, Trace } from './types';

export const TAU = Math.PI * 2;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const clamp = (v: number, low: number, high: number): number => Math.min(Math.max(v, low), high);

/* Randomness: only `sample` may use it. */

export type Rng = () => number;

/** mulberry32: small, fast, and the same everywhere, so a server and a worker sample one scene. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng: Rng, min: number, max: number): number => min + rng() * (max - min);
export const intRange = (rng: Rng, min: number, max: number): number => Math.floor(range(rng, min, max + 1));
export const chance = (rng: Rng, p: number): boolean => rng() < p;
export const pick = <T>(rng: Rng, items: readonly T[]): T =>
  items[Math.min(items.length - 1, Math.floor(rng() * items.length))] as T;

/* Motion: every term must return to its start at t = 1. */

/** Whole cycles per loop, 1 to `max`, from a value already sampled. Whole is what closes the loop. */
export const cycles = (v: number, max = 3): number => 1 + (Math.floor(Math.abs(v) * 1000) % max);

/** A swing that is zero at both ends of the loop, so `t = 0` is the still picture. */
export const swing = (t: number, k: number, phase: number): number => Math.sin(t * TAU * k + phase) - Math.sin(phase);

/** A wave crossing the frame: `k` crests across `u`, `m` whole cycles a loop. 0 to 1. */
export const wave = (u: number, t: number, k: number, m: number): number =>
  (Math.sin(u * TAU * k + t * TAU * m) + 1) / 2;

/* Noise. Walk it round a circle and it closes the loop without repeating across the frame. */

/** Whole-number arithmetic only: `Math.sin` may differ in its last digits between engines, and a hash magnifies that. */
const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

const ease = (v: number): number => v * v * (3 - 2 * v);

export function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = ease(x - xi);
  const yf = ease(y - yi);
  return lerp(
    lerp(hash(xi, yi, seed), hash(xi + 1, yi, seed), xf),
    lerp(hash(xi, yi + 1, seed), hash(xi + 1, yi + 1, seed), xf),
    yf,
  );
}

/* Disorder: hashed from position, so asking for none does not shift the random stream. */

/** -1 to 1. */
export const scramble = (x: number, y: number, salt: number): number =>
  hash(Math.round(x), Math.round(y), salt) * 2 - 1;

/** Order at the top of the frame, giving way towards the bottom. */
export const disorderAt = (o: SceneOptions, y: number): number =>
  o.disorder <= 0 ? 0 : o.disorder * clamp(y / o.height, 0, 1) ** 2;

export const centre = (o: SceneOptions): [number, number] => [o.width * o.originX, o.height * o.originY];

/** Distance from a centre to the farthest corner, so a scene placed off-centre still fills the frame. */
export const farCorner = (cx: number, cy: number, width: number, height: number): number =>
  Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));

/* Shapes. */

export function line(trace: Trace, x0: number, y0: number, x1: number, y1: number): void {
  trace.moveTo(x0, y0);
  trace.lineTo(x1, y1);
}

export function dot(trace: Trace, x: number, y: number, radius: number): void {
  trace.moveTo(x + radius, y);
  trace.arc(x, y, radius, 0, TAU);
}

/** An open run through flat `x, y` pairs. */
export function run(trace: Trace, points: ArrayLike<number>): void {
  trace.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2) trace.lineTo(points[i]!, points[i + 1]!);
}

export function polygon(trace: Trace, points: ArrayLike<number>): void {
  run(trace, points);
  trace.closePath();
}
