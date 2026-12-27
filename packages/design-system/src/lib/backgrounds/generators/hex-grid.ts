import { clamp, fits, lerp, range, seeded, wave } from '../kit';
import { hexagons, scaledCell } from '../tilings';
import { defineBackground } from '../types';

export const hexGridBackground = defineBackground({
  name: 'hex-grid',
  label: 'Hex Grid',
  description: 'A honeycomb with light passing through it, cells opening as it comes.',
  family: 'lattice',
  pace: 0.7,
  weight: { backdrop: { dark: 0.6, light: 0.55 }, art: { dark: 1, light: 0.7 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const phases = [rng(), rng()] as const;
    const cells = hexagons(o.width, o.height, lerp(78, 30, o.density)).map((cell) => ({
      cell,
      // A little unevenness, so the light has grain. More and the wave is lost in it.
      weight: range(rng, 0.62, 1),
    }));
    return { cells, phases };
  },
  draw: (pen, { cells: all, phases }, t, o) => {
    const cells = all.filter(({ cell }) => fits(pen, cell.points));
    const lightAt = (x: number, y: number): number => {
      const a = wave(x / o.width + phases[0], t, 1.4, -1);
      const b = wave((x * 0.5 + y) / o.width + phases[1], t, 1.9, 1);
      // Dark for more than half of it, so the lit cells have something to be lit against.
      return clamp((a * 0.55 + b * 0.45 - 0.42) / 0.5, 0, 1);
    };
    const lit = cells.map((c) => lightAt(c.cell.x, c.cell.y) * c.weight);
    // Cells never touch, so all the fills can go before all the edges.
    cells.forEach(({ cell }, i) => {
      if (lit[i]! > 0.03) scaledCell(pen.fill(cell.x / o.width, lit[i]! * 0.6), cell, 0.8 + lit[i]! * 0.15);
    });
    for (const [i, { cell }] of cells.entries()) {
      scaledCell(pen.stroke(cell.x / o.width, 0.24, o.strokeWidth * 0.75), cell, 0.8 + lit[i]! * 0.15);
    }
  },
});
