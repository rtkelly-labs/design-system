import { centre, dot, lerp, line, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 4;

export const radialSpokesBackground = defineBackground({
  name: 'radial-spokes',
  label: 'Radial Spokes',
  description: 'A corona of fine spokes about an open middle, flaring as it turns.',
  family: 'radial',
  pace: 0.4,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    return { count: Math.round(lerp(90, 270, o.density)), seed: Math.floor(range(rng, 1, 9999)), from: range(rng, 0, 9) };
  },
  draw: (pen, { count, seed, from }, t, o) => {
    const [cx, cy] = centre(o);
    const inner = Math.min(o.width, o.height) * 0.2;
    const reach = Math.hypot(o.width, o.height) * 0.5 - inner;
    for (const share of [0.99, 1.9, 2.8]) dot(pen.stroke(0, 0.2, o.strokeWidth * 0.6), cx, cy, inner * share);
    const levels: number[][] = Array.from({ length: LEVELS }, () => []);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      // Read on a circle both round the ring and through the loop, so it has no seam in either.
      const turn = a + t * TAU;
      const x = from + 1.5 * Math.cos(turn);
      const y = 1.5 * Math.sin(turn);
      const broad = noise(x + 0.5 * Math.cos(t * TAU), y, seed);
      const fine = noise(x * 6 + 0.8 * Math.sin(t * TAU), y * 6, seed + 5);
      const flare = Math.max(0, broad * 0.75 + fine * 0.45 - 0.18);
      const long = Math.min(1, flare ** 1.5);
      levels[Math.min(LEVELS - 1, Math.floor(long * LEVELS))]!.push(a, inner * 1.06 + reach * (0.04 + 0.96 * long));
    }
    levels.forEach((spokes, i) => {
      const u = i / (LEVELS - 1);
      const trace = pen.stroke(u, 0.32 + 0.45 * u, o.strokeWidth * (0.6 + 0.4 * u));
      for (let k = 0; k < spokes.length; k += 2) {
        const ux = Math.cos(spokes[k]!);
        const uy = Math.sin(spokes[k]!);
        line(trace, cx + ux * inner * 1.06, cy + uy * inner * 1.06, cx + ux * spokes[k + 1]!, cy + uy * spokes[k + 1]!);
      }
    });
  },
});
