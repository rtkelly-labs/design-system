import { drawCubes, headroom, isoCell, isoField, type Cube } from '../iso';
import { clamp, intRange, lerp, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 6;

export const isoTerrainBackground = defineBackground({
  name: 'iso-terrain',
  label: 'Iso Terrain',
  description: 'Rolling ground built of columns, from edge to edge, the high ones catching the light.',
  family: 'isometric',
  pace: 0.35,
  strokeWidth: 1,
  weight: { backdrop: { dark: 0.45, light: 0.4 }, art: { dark: 1, light: 0.85 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cell = isoCell(lerp(108, 58, o.density));
    const tall = cell.halfWidth * 4.6;
    return {
      cell,
      tall,
      field: isoField(o.width, o.height, cell.halfWidth, cell.halfHeight, tall),
      seed: intRange(rng, 1, 9999),
      ox: range(rng, -60, 60),
      oy: range(rng, -60, 60),
    };
  },
  // The ground is read round a circle in the noise, so it rolls without repeating and still closes.
  draw: (pen, { cell, tall, field, seed, ox, oy }, t, o) => {
    const dx = ox + 0.9 * Math.cos(t * TAU);
    const dy = oy + 0.9 * Math.sin(t * TAU);
    const inks = Array.from({ length: LEVELS }, (_, i) => {
      const u = i / (LEVELS - 1);
      return { tone: u, left: 0.05 + 0.1 * u, right: 0.02 + 0.03 * u, cap: 0.08 + 0.5 * u ** 1.6, edge: 0.18 + 0.25 * u, edgeWidth: o.strokeWidth };
    });
    const heights = field.map((plots) =>
      plots.map(({ x, y, col, row }) => {
        const n = noise(dx + col * 0.2, dy + row * 0.2, seed) * 0.75 + noise(dx + col * 0.48, dy - row * 0.48, seed + 31) * 0.25;
        return headroom(pen, cell, x, y, clamp((n - 0.18) / 0.62, 0, 0.999) * tall);
      }),
    );
    field.forEach((plots, d) => {
      const front = heights[d + 1];
      const cubes: Cube[] = [];
      plots.forEach(({ x, y }, i) => {
        const height = heights[d]![i]!;
        // No height is level ground, unless it is where the words are.
        if (height === 0 && pen.room(x, y - cell.halfHeight) <= cell.halfWidth) return;
        if (y - height - 2 * cell.halfHeight > o.height || x + cell.halfWidth < 0 || x - cell.halfWidth > o.width) return;
        // The two plots in front stand half a step down, and hide this one's sides up to their own height.
        const shows = (at: number): number => height - (front?.[at] ?? 0);
        cubes.push({
          x,
          y,
          height,
          level: Math.floor((height / tall) * LEVELS),
          leftShows: shows(d % 2 ? i : i - 1),
          rightShows: shows(d % 2 ? i + 1 : i),
        });
      });
      drawCubes(pen, cell, cubes, inks);
    });
  },
});
