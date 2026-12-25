import { cube, isoCell } from '../iso';
import { intRange, lerp, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const elevation = (x: number, y: number, seed: number): number =>
  noise(x, y, seed) * 0.68 + noise(x * 2.1 + 11.3, y * 2.1 + 7.7, seed) * 0.32;

export const isoTerrainBackground = defineBackground({
  name: 'iso-terrain',
  label: 'Iso Terrain',
  description: 'Cubes on rolling ground, high ones bright.',
  family: 'isometric',
  pace: 0.8,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.9, light: 0.45 }, art: { dark: 1, light: 0.5 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cols = Math.round(lerp(8, 12, o.density));
    const rows = Math.round(lerp(10, 15, o.density));
    const ox = range(rng, -60, 60);
    const oy = range(rng, -60, 60);
    const seed = intRange(rng, 1, 9999);
    const turns = intRange(rng, 1, 2);
    const columns: { col: number; row: number; x: number; y: number; rest: number }[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = ox + col * 0.4;
        const y = oy + row * 0.4;
        columns.push({ col, row, x, y, rest: elevation(x, y, seed) });
      }
    }
    return { columns: columns.sort((a, b) => a.row + a.col - (b.row + b.col)), seed, turns };
  },
  // The ground is read round a circle in the noise, so it rolls without repeating and still closes.
  draw: (pen, { columns, seed, turns }, t, o) => {
    const cell = isoCell(lerp(78, 42, o.density));
    const ox = 0.9 * Math.cos(t * TAU * turns) - 0.9;
    const oy = 0.9 * Math.sin(t * TAU * turns);
    for (const c of columns) {
      const n = elevation(c.x + ox, c.y + oy, seed);
      cube(
        pen,
        cell,
        o.width / 2 + (c.col - c.row) * cell.halfWidth,
        o.height * 0.2 + (c.col + c.row) * cell.halfHeight,
        lerp(0.08, 1.95, n) * cell.unit,
        {
          faceTone: c.rest,
          faceTint: 0.04 + 0.11 * c.rest,
          capTone: n,
          capAlpha: 0.12 + 0.72 * n * n,
          edgeTone: n,
          edgeAlpha: 0.3 + 0.4 * n,
          edgeWidth: o.strokeWidth,
        },
      );
    }
  },
});
