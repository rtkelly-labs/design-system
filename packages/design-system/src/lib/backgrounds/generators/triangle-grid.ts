import { lerp, seeded, wave } from '../kit';
import { scaledCell, triangles } from '../tilings';
import { defineBackground } from '../types';

export const triangleGridBackground = defineBackground({
  name: 'triangle-grid',
  label: 'Triangle Grid',
  description: 'Interlocking triangles, the two orientations lit in turn.',
  family: 'lattice',
  weight: { backdrop: { dark: 1, light: 0.5 }, art: { dark: 1, light: 0.5 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    return triangles(o.width, o.height, lerp(150, 62, o.density)).map((cell) => ({
      cell,
      weight: 1 - rng(),
      u: (cell.x / o.width + cell.y / o.height) / 2,
    }));
  },
  draw: (pen, cells, t, o) => {
    const energyOf = (c: (typeof cells)[number]): number => wave(c.u + (c.cell.flipped ? 0.5 : 0), t, 2, 1);
    for (const c of cells) {
      const energy = energyOf(c);
      scaledCell(pen.fill(c.u, 0.02 + c.weight * energy * 0.62), c.cell, 0.62 + energy * 0.34);
    }
    for (const c of cells) scaledCell(pen.stroke(c.u, 0.26, o.strokeWidth), c.cell, 0.62 + energyOf(c) * 0.34);
  },
});
