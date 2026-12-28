import { clamp, fits, lerp, range, seeded, wave } from '../kit';
import { scaledCell, triangles } from '../tilings';
import { defineBackground } from '../types';

export const triangleGridBackground = defineBackground({
  name: 'triangle-grid',
  label: 'Triangle Grid',
  description: 'Interlocking triangles, the two orientations lit in turn like facets.',
  family: 'lattice',
  pace: 0.6,
  weight: { backdrop: { dark: 0.6, light: 0.55 }, art: { dark: 1, light: 0.7 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const phase = rng();
    const cells = triangles(o.width, o.height, lerp(150, 62, o.density)).map((cell) => ({
      cell,
      weight: range(rng, 0.68, 1),
      u: (cell.x + cell.y * 1.2) / o.width + phase,
      tone: (cell.x / o.width + cell.y / o.height) / 2,
    }));
    return cells;
  },
  // One wave for each way a triangle points, out of step, so the plane turns its
  // facets to the light one set at a time.
  draw: (pen, all, t, o) => {
    const cells = all.filter(({ cell }) => fits(pen, cell.points));
    const light = cells.map((c) =>
      clamp((wave(c.u + (c.cell.flipped ? 0.3 : 0), t, 1.3, -1) * c.weight - 0.3) / 0.7, 0, 1),
    );
    cells.forEach((c, i) => {
      if (light[i]! > 0.03) scaledCell(pen.fill(c.tone, light[i]! * 0.62), c.cell, 0.9);
    });
    for (const c of cells) scaledCell(pen.stroke(c.tone, 0.2, o.strokeWidth * 0.6), c.cell, 0.9);
  },
});
