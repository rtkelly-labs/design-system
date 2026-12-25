import { clamp, cycles, intRange, lerp, line, noise, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

const TIERS = [0.6, 0.95, 1.5];
/** How far apart two cavities start to melt into one. */
const MELT = 110;
/** How far from a cavity's edge the marks brighten. */
const RIM = 72;

const smoothMin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export const voidFieldBackground = defineBackground({
  name: 'void-field',
  label: 'Void Field',
  description: 'A quiet vertical grain with cavities melted out of it, drifting and merging.',
  family: 'lattice',
  pace: 0.3,
  weight: { backdrop: { dark: 0.7, light: 0.7 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = intRange(rng, 2, 3);
    // One to a slot across the frame and staggered in height: placed freely
    // they clump, and level with each other they merge into a trench.
    const cavities = Array.from({ length: count }, (_, i) => ({
      x: o.width * ((i + 0.5) / count) + range(rng, -0.09, 0.09) * o.width,
      y: o.height * (0.5 + (i % 2 === 0 ? -1 : 1) * range(rng, 0.08, 0.24)),
      r: Math.min(o.width, o.height) * range(rng, 0.24, 0.38),
      ax: range(rng, 62, 130),
      ay: range(rng, 60, 130),
      px: range(rng, 0, TAU),
      py: range(rng, 0, TAU),
      pr: range(rng, 0, TAU),
    }));
    const pitch = lerp(24, 17, o.density);
    const row = pitch * 4.3;
    const tiers: { x: number; y: number; half: number; alpha: number; column: number }[][] = TIERS.map(() => []);
    const phases: number[] = [];
    for (let x = pitch * 0.5; x < o.width + pitch; x += pitch) {
      const column = phases.push(range(rng, 0, TAU)) - 1;
      const start = range(rng, 0, 1);
      for (let y = -row * start; y < o.height + row; y += row) {
        const mx = x + range(rng, -0.16, 0.16) * pitch;
        const my = y + range(rng, -0.05, 0.05) * row;
        const grain = 0.66 * noise(mx / 300, my / 300, o.seed) + 0.34 * noise(mx / 118, my / 118, o.seed + 31);
        const roll = grain + range(rng, -0.11, 0.11);
        tiers[roll < 0.4 ? 0 : roll < 0.7 ? 1 : 2]!.push({
          x: mx,
          y: my,
          half: row * lerp(0.49, 0.6, grain),
          alpha: lerp(0.3, 0.68, grain),
          column,
        });
      }
    }
    return { cavities, tiers, phases, drift: row * 0.45 };
  },
  draw: (pen, { cavities, tiers, phases, drift }, t, o) => {
    const holes = cavities.map((c) => ({
      x: c.x + c.ax * swing(t, cycles(c.ax, 2), c.px),
      y: c.y + c.ay * swing(t, cycles(c.ay, 2), c.py),
      r: c.r * (1 + 0.13 * swing(t, cycles(c.r, 2), c.pr)),
    }));
    const distance = (x: number, y: number): number => {
      let d = Infinity;
      for (const h of holes) {
        const edge = Math.hypot(x - h.x, y - h.y) - h.r;
        d = d === Infinity ? edge : smoothMin(d, edge, MELT);
      }
      return d;
    };
    const shifts = phases.map((phase) => drift * swing(t, cycles(drift, 2), phase));
    tiers.forEach((marks, tier) => {
      for (const m of marks) {
        const y = m.y + shifts[m.column]!;
        const above = distance(m.x, y - m.half);
        const below = distance(m.x, y + m.half);
        // Each end stops at the cavity's edge, a little short so none pokes in.
        const up = clamp(m.half + above - 2.5, 0, m.half);
        const down = clamp(m.half + below - 2.5, 0, m.half);
        if (up + down < 0.5) continue;
        const rim = clamp(1 - Math.min(above, below) / RIM, 0, 1);
        const alpha = m.alpha + rim * rim * (0.7 - m.alpha);
        line(pen.stroke(rim, alpha, o.strokeWidth * TIERS[tier]!), m.x, y - up, m.x, y + down);
      }
    });
  },
});
