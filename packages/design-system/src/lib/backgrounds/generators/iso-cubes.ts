import { cube, isoCell } from '../iso';
import { chance, cycles, lerp, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const isoCubesBackground = defineBackground({
  name: 'iso-cubes',
  label: 'Iso Cubes',
  description: 'A block of cubes at uneven heights, rising and falling.',
  family: 'isometric',
  density: 0.4,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.9, light: 0.5 }, art: { dark: 1, light: 0.55 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cols = Math.round(lerp(7, 12, o.density));
    const rows = Math.round(lerp(9, 15, o.density));
    const cubes: { col: number; row: number; height: number; lit: boolean; phase: number }[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        cubes.push({ col, row, height: range(rng, 0.15, 1), lit: chance(rng, 0.14), phase: range(rng, 0, TAU) });
      }
    }
    return cubes.sort((a, b) => a.row + a.col - (b.row + b.col));
  },
  draw: (pen, cubes, t, o) => {
    const cell = isoCell(lerp(74, 38, o.density));
    for (const c of cubes) {
      const tone = (c.height - 0.15) / 0.85;
      const lift = 1 + 0.45 * swing(t, cycles(c.height, 2), c.phase + (c.col - c.row) * 0.5);
      cube(
        pen,
        cell,
        o.width / 2 + (c.col - c.row) * cell.halfWidth,
        o.height * 0.16 + (c.col + c.row) * cell.halfHeight,
        c.height * cell.unit * lift,
        {
          faceTone: 0,
          faceTint: 0,
          capTone: tone,
          capAlpha: c.lit ? 0.9 : 0.16,
          edgeTone: tone,
          edgeAlpha: 0.55,
          edgeWidth: o.strokeWidth,
        },
      );
    }
  },
});
