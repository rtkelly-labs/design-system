import { intRange, lerp, noise, range, seeded, TAU } from '../kit';
import { type HeightGrid, isoline, linksFor } from '../isolines';
import { defineBackground } from '../types';

const STEP = 18;

export const contourBackground = defineBackground({
  name: 'contour',
  label: 'Contour',
  description: 'The contour lines of a slowly shifting map, every fourth one heavy.',
  family: 'terrain',
  pace: 0.35,
  density: 0.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cols = Math.ceil(o.width / STEP) + 2;
    const rows = Math.ceil(o.height / STEP) + 2;
    const grid: HeightGrid = { heights: new Float32Array(cols * rows), cols, rows, step: STEP };
    return {
      grid,
      links: linksFor(grid),
      levels: Math.round(lerp(10, 26, o.density)),
      seed: intRange(rng, 1, 9999),
      ox: range(rng, -40, 40),
      oy: range(rng, -40, 40),
    };
  },
  draw: (pen, { grid, links, levels, seed, ox, oy }, t, o) => {
    const { heights, cols, rows } = grid;
    // Two layers of ground read round two circles, in opposite directions: hills
    // that rise and sink, where one circle would only slide the map about.
    const dx = 0.42 * Math.cos(t * TAU);
    const dy = 0.42 * Math.sin(t * TAU);
    const scale = (STEP / o.width) * 3.4;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = ox + col * scale;
        const y = oy + row * scale;
        heights[row * cols + col] = noise(x + dx, y + dy, seed) * 0.62 + noise(x * 1.7 - dx, y * 1.7 + dy, seed + 31) * 0.38;
      }
    }
    for (const heavy of [false, true]) {
      for (let i = 0; i < levels; i++) {
        if ((i % 4 === 2) !== heavy) continue;
        const u = (i + 0.5) / levels;
        isoline(pen.stroke(u, heavy ? 0.85 : 0.36, o.strokeWidth * (heavy ? 1.1 : 0.6)), grid, links, lerp(0.12, 0.88, u));
      }
    }
  },
});
