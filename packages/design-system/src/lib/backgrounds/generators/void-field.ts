import { clamp, cycles, intRange, lerp, noise, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

/** How far apart two cavities start to melt into one. */
const MELT = 120;
/** How far out from an edge the grain thickens. */
const RIM = 90;
const STEP = 14;
/** Strength and width from open grain to the lip of a cavity. */
const TIERS = [
  [0.26, 0.55],
  [0.42, 0.85],
  [0.66, 1.2],
  [0.92, 1.6],
] as const;

const smoothMin = (a: number, b: number): number => {
  const h = Math.max(MELT - Math.abs(a - b), 0) / MELT;
  return Math.min(a, b) - h * h * MELT * 0.25;
};

export const voidFieldBackground = defineBackground({
  name: 'void-field',
  label: 'Void Field',
  description: 'A fine vertical grain with cavities cut clean out of it, drifting and merging.',
  family: 'lattice',
  pace: 0.3,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = intRange(rng, 2, 3);
    // One to a slot across the frame and staggered in height: placed freely
    // they clump, and level with each other they merge into a trench.
    const cavities = Array.from({ length: count }, (_, i) => ({
      x: o.width * ((i + 0.5) / count) + range(rng, -0.09, 0.09) * o.width,
      y: o.height * (0.5 + (i % 2 === 0 ? -1 : 1) * range(rng, 0.08, 0.24)),
      r: Math.min(o.width, o.height) * range(rng, 0.2, 0.32),
      ax: range(rng, 62, 130),
      ay: range(rng, 60, 130),
      px: range(rng, 0, TAU),
      py: range(rng, 0, TAU),
      pr: range(rng, 0, TAU),
    }));
    const pitch = lerp(18, 9, o.density);
    const columns: { x: number; grain: number }[] = [];
    for (let x = pitch / 2; x < o.width; x += pitch) columns.push({ x, grain: noise(x / 90, 3, o.seed) * 40 });
    return { cavities, columns };
  },
  draw: (pen, { cavities, columns }, t, o) => {
    const holes = cavities.map((c) => ({
      x: c.x + c.ax * swing(t, cycles(c.ax, 2), c.px),
      y: c.y + c.ay * swing(t, cycles(c.ay, 2), c.py),
      r: c.r * (1 + 0.13 * swing(t, cycles(c.r, 2), c.pr)),
    }));
    const distance = (x: number, y: number): number => {
      let d = 1e6;
      for (const h of holes) d = smoothMin(d, Math.hypot(x - h.x, y - h.y) - h.r);
      return d;
    };
    const runs: [number, number, number][][] = TIERS.map(() => []);
    for (const { x, grain } of columns) {
      let start = 0;
      let tier = -1;
      let before = distance(x, 0);
      for (let y = 0; y <= o.height + STEP; y += STEP) {
        const d = distance(x, y);
        const next = d <= 0 ? -1 : TIERS.length - 1 - Math.floor(clamp((d + grain) / RIM, 0, 0.999) * TIERS.length);
        if (next !== tier) {
          // Where the edge falls between two samples, so a cavity's outline is smooth and not stepped.
          const edge = y > 0 && d > 0 !== before > 0 ? y - (STEP * d) / (d - before) : y;
          if (tier >= 0) runs[tier]!.push([x, start, edge]);
          start = edge;
          tier = next;
        }
        before = d;
      }
      if (tier >= 0) runs[tier]!.push([x, start, o.height]);
    }
    runs.forEach((lines, i) => {
      const [alpha, width] = TIERS[i]!;
      const trace = pen.stroke(i / (TIERS.length - 1), alpha, o.strokeWidth * width);
      for (const [x, from, to] of lines) {
        trace.moveTo(x, from);
        trace.lineTo(x, to);
      }
    });
  },
});
