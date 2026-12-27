import { clamp, fits, lerp, polygon, range, seeded, wave } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 6;

export const ribbonGridBackground = defineBackground({
  name: 'ribbon-grid',
  label: 'Ribbon Grid',
  description: 'Ribbons folded into zigzags, light sliding down each and catching on the folds.',
  family: 'isometric',
  pace: 0.5,
  strokeWidth: 1,
  weight: { backdrop: { dark: 0.55, light: 0.55 }, art: { dark: 1, light: 0.8 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const width = lerp(110, 48, o.density);
    const thick = width * 0.62;
    const rise = width * 0.58;
    const cols = Math.ceil(o.width / width) + 1;
    const ribbons = Math.ceil((o.height + rise) / (thick * 1.18)) + 2;
    return {
      width,
      thick,
      rise,
      cols,
      ribbons: Array.from({ length: ribbons }, () => ({
        phase: range(rng, 0, 1),
        way: rng() < 0.5 ? 1 : -1,
        grain: Array.from({ length: cols }, () => range(rng, -0.07, 0.07)),
      })),
    };
  },
  draw: (pen, { width, thick, rise, cols, ribbons }, t, o) => {
    const levels: number[][] = Array.from({ length: LEVELS }, () => []);
    ribbons.forEach((ribbon, i) => {
      const y = (i - 1) * thick * 1.18;
      for (let c = 0; c < cols; c++) {
        const x = c * width;
        const up = c % 2 === 0;
        // Two folds to a zigzag, one turned to the light and one from it.
        const light = wave((x / o.width) * 1.2 + ribbon.phase, t, 1, ribbon.way) * (up ? 1 : 0.5) + ribbon.grain[c]!;
        const from = up ? y : y - rise;
        const to = up ? y - rise : y;
        const slat = [x, from, x + width, to, x + width, to + thick, x, from + thick];
        if (fits(pen, slat)) levels[Math.floor(clamp(light, 0, 0.999) ** 1.5 * LEVELS)]!.push(...slat);
      }
    });
    levels.forEach((points, i) => {
      const u = i / (LEVELS - 1);
      const trace = pen.fill(u, 0.05 + 0.5 * u);
      for (let k = 0; k < points.length; k += 8) polygon(trace, points.slice(k, k + 8));
    });
  },
});
