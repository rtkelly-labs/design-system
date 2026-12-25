import { centre, chance, lerp, polygon, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

export const brokenRingBackground = defineBackground({
  name: 'broken-ring',
  label: 'Broken Ring',
  description: 'Bands of plates turning against each other, most of them missing.',
  family: 'radial',
  pace: 0.5,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const bands = Math.round(lerp(4, 9, o.density));
    const plates = Math.round(lerp(14, 30, o.density));
    return Array.from({ length: bands }, (_, i) => {
      const inner = 0.16 + (i / bands) * 0.78;
      const cells = Array.from({ length: plates }, () => ({ filled: chance(rng, 0.34), hot: chance(rng, 0.08) }));
      rng();
      return {
        inner,
        outer: inner + (0.78 / bands) * 0.78,
        cells,
        // Neighbours turn opposite ways, so the gaps shear past each other.
        spin: i % 2 ? -1 : 1,
        phase: range(rng, 0, TAU),
      };
    });
  },
  draw: (pen, bands, t, o) => {
    const [cx, cy] = centre(o);
    const reach = Math.min(o.width, o.height) * 0.62;
    for (const band of bands) {
      const tone = ((band.inner + band.outer) / 2 - 0.16) / 0.78;
      const step = TAU / band.cells.length;
      const plate = (i: number): number[] => {
        const a0 = band.phase + t * TAU * band.spin + i * step;
        const a1 = a0 + step * 0.86;
        const r0 = band.inner * reach;
        const r1 = band.outer * reach;
        return [
          cx + Math.cos(a0) * r0,
          cy + Math.sin(a0) * r0,
          cx + Math.cos(a1) * r0,
          cy + Math.sin(a1) * r0,
          cx + Math.cos(a1) * r1,
          cy + Math.sin(a1) * r1,
          cx + Math.cos(a0) * r1,
          cy + Math.sin(a0) * r1,
        ];
      };
      band.cells.forEach((c, i) => {
        if (c.hot || c.filled) polygon(pen.fill(tone, c.hot ? 0.9 : 0.22), plate(i));
      });
      band.cells.forEach((c, i) => {
        if (c.hot || c.filled) polygon(pen.stroke(tone, 0.34, o.strokeWidth), plate(i));
      });
    }
  },
});
