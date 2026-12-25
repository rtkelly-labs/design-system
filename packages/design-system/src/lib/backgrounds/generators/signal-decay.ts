import { lerp, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const STEPS = 72;

export const signalDecayBackground = defineBackground({
  name: 'signal-decay',
  label: 'Signal Decay',
  description: 'Traces stacked like a pulsar plot, loud in the middle and still by the edges.',
  family: 'terrain',
  pace: 0.4,
  density: 0.5,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(18, 46, o.density));
    return {
      seed: Math.floor(range(rng, 1, 9999)),
      gap: o.height / (count - 2),
      rows: Array.from({ length: count }, () => ({
        offset: range(rng, 0, 50),
        loud: range(rng, 0.55, 1),
        middle: range(rng, -0.05, 0.05),
        hot: rng() < 0.09,
      })),
    };
  },
  // Each trace hides what is behind it, so the peaks stack and never tangle.
  draw: (pen, { seed, gap, rows }, t, o) => {
    const dx = 0.55 * Math.cos(t * TAU);
    const dy = 0.55 * Math.sin(t * TAU);
    rows.forEach((row, i) => {
      const base = i * gap;
      const points: number[] = [];
      for (let s = 0; s <= STEPS; s++) {
        // Points crowd towards the middle, where the signal is. The edges are nearly straight.
        const side = (2 * s) / STEPS - 1;
        const u = 0.5 + 0.5 * Math.sign(side) * Math.abs(side) ** 1.7;
        const envelope = Math.exp(-(((u - 0.5 - row.middle) / 0.15) ** 2));
        const n =
          noise(u * 13 + row.offset + dx, row.offset + dy, seed) * 0.7 +
          noise(u * 31 + row.offset - dx, row.offset - dy, seed + 7) * 0.3;
        points.push(u * o.width, base - (envelope * n ** 1.6 * 6.5 * row.loud + n * 0.16) * gap);
      }
      const body = pen.face(0, 0);
      body.moveTo(0, base + gap);
      for (let k = 0; k < points.length; k += 2) body.lineTo(points[k]!, points[k + 1]!);
      body.lineTo(o.width, base + gap);
      body.closePath();
      const trace = pen.stroke(i / (rows.length - 1), row.hot ? 0.95 : 0.5, o.strokeWidth * (row.hot ? 1.2 : 0.8));
      trace.moveTo(points[0]!, points[1]!);
      for (let k = 2; k < points.length; k += 2) trace.lineTo(points[k]!, points[k + 1]!);
    });
  },
});
