/** Point sources whose rings overlap, shared by the interference family. */

import { TAU } from './kit';

export interface Source {
  x: number;
  y: number;
  /** Radians per frame unit. */
  freq: number;
  amp: number;
  orbit: number;
  orbitPhase: number;
  /** Whole turns a loop. */
  orbitCycles: number;
}

const FALLOFF = 0.004;

/** The sources at `t`, as flat `x, y, freq, amp` so the inner loops stay in one array. */
export function placeSources(sources: readonly Source[], t: number): Float64Array {
  const out = new Float64Array(sources.length * 4);
  sources.forEach((s, i) => {
    const a = s.orbitPhase + t * TAU * s.orbitCycles;
    out[i * 4] = s.x + Math.cos(a) * s.orbit;
    out[i * 4 + 1] = s.y + Math.sin(a) * s.orbit;
    out[i * 4 + 2] = s.freq;
    out[i * 4 + 3] = s.amp;
  });
  return out;
}

/** The summed height of every source's rings at a point. */
export function heightAt(placed: Float64Array, x: number, y: number): number {
  let sum = 0;
  for (let i = 0; i < placed.length; i += 4) {
    const dx = x - placed[i]!;
    const dy = y - placed[i + 1]!;
    const d = Math.sqrt(dx * dx + dy * dy);
    sum += (placed[i + 3]! * Math.sin(d * placed[i + 2]!)) / (1 + d * FALLOFF);
  }
  return sum;
}
