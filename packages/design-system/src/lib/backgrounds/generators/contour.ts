import { chance, cycles, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const STEPS = 48;

export const contourBackground = defineBackground({
  name: 'contour',
  label: 'Contour',
  description: 'Stacked waves like the lines on a map, a few of them heavy.',
  family: 'terrain',
  density: 0.6,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(6, 26, o.density));
    return Array.from({ length: count }, (_, i) => ({
      base: ((i + 0.5) * o.height) / count,
      amp: range(rng, 6, 30),
      freq: range(rng, 1.2, 3.2),
      phase: range(rng, 0, TAU),
      hot: chance(rng, 0.15),
    }));
  },
  draw: (pen, bands, t, o) => {
    bands.forEach((b, i) => {
      const phase = b.phase + t * TAU * cycles(b.freq);
      const trace = pen.stroke(
        bands.length === 1 ? 1 : i / (bands.length - 1),
        b.hot ? 0.9 : 0.32,
        b.hot ? o.strokeWidth * 1.8 : o.strokeWidth,
      );
      for (let s = 0; s <= STEPS; s++) {
        const u = s / STEPS;
        const y = b.base + Math.sin(u * TAU * b.freq + phase) * b.amp;
        if (s === 0) trace.moveTo(0, y);
        else trace.lineTo(u * o.width, y);
      }
    });
  },
});
