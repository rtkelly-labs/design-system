import { clamp, intRange, lerp, line, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

export const flowFieldBackground = defineBackground({
  name: 'flow-field',
  label: 'Flow Field',
  description: 'Short quills combed by a drifting current, bright where it runs strongest.',
  family: 'field',
  pace: 0.7,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const gap = lerp(56, 24, o.density);
    const quills: { x: number; y: number; length: number; skew: number }[] = [];
    // Every other row is offset, or the eye finds the columns before it finds the current.
    for (let row = 0, y = 0; y < o.height + gap; y += gap * 0.87, row++) {
      for (let x = row % 2 ? gap / 2 : 0; x < o.width + gap; x += gap) {
        quills.push({ x, y, length: gap * range(rng, 0.85, 1.1), skew: range(rng, -0.08, 0.08) });
      }
    }
    return { quills, seed: intRange(rng, 1, 9999), lean: range(rng, -0.6, 0.6) };
  },
  draw: (pen, { quills, seed, lean }, t, o) => {
    const ox = 0.45 * Math.cos(t * TAU);
    const oy = 0.45 * Math.sin(t * TAU);
    for (const q of quills) {
      if (pen.room(q.x, q.y) < q.length / 2) continue;
      // One scale both ways, so the eddies are round.
      const nx = (q.x / o.width) * 2.6 + ox;
      const ny = (q.y / o.width) * 2.6 + oy;
      const angle = lean + (noise(nx, ny, seed) - 0.5) * TAU * 0.95 + (noise(nx * 2.3, ny * 2.3, seed + 31) - 0.5) * 0.7 + q.skew;
      const strength = clamp((noise(nx * 1.5 + 11, ny * 1.5 - 7, seed + 97) - 0.25) / 0.5, 0, 1);
      const half = (q.length * (0.35 + 0.65 * strength)) / 2;
      const dx = Math.cos(angle) * half;
      const dy = Math.sin(angle) * half;
      // Four strengths, in steps, so quills side by side in the current share one.
      const level = Math.round(strength * strength * 4) / 4;
      line(
        pen.stroke(strength, 0.22 + 0.68 * level, o.strokeWidth * (0.6 + 0.7 * level), 'round'),
        q.x - dx,
        q.y - dy,
        q.x + dx,
        q.y + dy,
      );
    }
  },
});
