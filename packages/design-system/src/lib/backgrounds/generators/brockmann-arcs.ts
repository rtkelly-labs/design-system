import { centre, intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

export const brockmannArcsBackground = defineBackground({
  name: 'brockmann-arcs',
  label: 'Brockmann Arcs',
  description: 'A handful of very thick arcs about one centre, after the concert posters.',
  family: 'radial',
  pace: 0.45,
  weight: { backdrop: { dark: 0.5, light: 0.5 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const bands = Math.round(lerp(3, 5, o.density));
    const slot = 0.72 / bands;
    return Array.from({ length: bands }, (_, i) => {
      const cells = Array.from({ length: intRange(rng, 3, 4) }, () => ({
        fill: range(rng, 0.66, 0.84),
        // Three flat strengths: a poster's hierarchy is stepped.
        alpha: rng() < 0.28 ? 0.95 : rng() < 0.5 ? 0.55 : 0.24,
      }));
      rng();
      return {
        r: 0.3 + (i + 0.5) * slot,
        width: slot * 0.66,
        tone: (i + 0.5) / bands,
        cells,
        spin: i % 2 ? -1 : 1,
        phase: range(rng, 0, TAU),
      };
    });
  },
  draw: (pen, bands, t, o) => {
    const [cx, cy] = centre(o);
    const reach = Math.min(o.width, o.height) * 0.62;
    for (const band of bands) {
      const step = TAU / band.cells.length;
      const r = band.r * reach;
      band.cells.forEach((cell, i) => {
        const a = band.phase + t * TAU * band.spin + i * step;
        const trace = pen.stroke(band.tone, cell.alpha, band.width * reach);
        trace.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        trace.arc(cx, cy, r, a, a + step * cell.fill);
      });
    }
  },
});
