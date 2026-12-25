import { chance, intRange, lerp, line, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

export const flowFieldBackground = defineBackground({
  name: 'flow-field',
  label: 'Flow Field',
  description: 'Short quills combed by a drifting current.',
  family: 'field',
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const gap = lerp(64, 36, o.density);
    const quills: { x: number; y: number; length: number; hot: boolean; skew: number }[] = [];
    for (let y = -gap / 2; y < o.height + gap; y += gap) {
      for (let x = -gap / 2; x < o.width + gap; x += gap) {
        quills.push({
          x,
          y,
          length: gap * range(rng, 0.55, 0.95),
          hot: chance(rng, 0.07 + o.density * 0.08),
          skew: range(rng, -0.12, 0.12),
        });
      }
    }
    return { quills, seed: intRange(rng, 1, 9999), a: range(rng, 2.4, 3.6), b: range(rng, 1.4, 2.2) };
  },
  draw: (pen, { quills, seed, a, b }, t, o) => {
    const ox = 0.35 * Math.cos(t * TAU);
    const oy = 0.35 * Math.sin(t * TAU);
    for (const q of quills) {
      const nx = (q.x / o.width) * a + ox;
      const ny = (q.y / o.height) * b + oy;
      const angle =
        (noise(nx, ny, seed) * 2 - 1) * TAU * 0.75 + (noise(nx * 2.7, ny * 2.7, seed + 31) * 2 - 1) * 0.55 + q.skew;
      const strength = noise(nx * 0.6 + 11, ny * 0.6 - 7, seed + 97);
      const half = (q.length * (0.45 + 1.15 * strength)) / 2;
      const dx = Math.cos(angle) * half;
      const dy = Math.sin(angle) * half;
      line(
        pen.stroke(strength, q.hot ? 0.95 : 0.16 + 0.42 * strength, o.strokeWidth * (q.hot ? 1.8 : 0.85), 'round'),
        q.x - dx,
        q.y - dy,
        q.x + dx,
        q.y + dy,
      );
    }
  },
});
