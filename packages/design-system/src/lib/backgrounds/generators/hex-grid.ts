import { lerp, seeded, wave } from '../kit';
import { hexagons, scaledCell } from '../tilings';
import { defineBackground } from '../types';

export const hexGridBackground = defineBackground({
  name: 'hex-grid',
  label: 'Hex Grid',
  description: 'A honeycomb lit by a wave crossing it.',
  family: 'lattice',
  weight: { backdrop: { dark: 1, light: 0.45 }, art: { dark: 1, light: 0.45 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    return hexagons(o.width, o.height, lerp(78, 30, o.density)).map((cell) => ({ cell, weight: 1 - rng() }));
  },
  draw: (pen, cells, t, o) => {
    const energyAt = (x: number, y: number): number =>
      (wave(x / o.width, t, 2, 1) + wave((x + y) / (o.width + o.height), t, 3, 2)) / 2;
    // Cells never touch, so all the fills can go before all the edges.
    for (const { cell, weight } of cells) {
      const energy = energyAt(cell.x, cell.y);
      scaledCell(pen.fill(cell.x / o.width, 0.02 + weight * energy * 0.6), cell, 0.72 + energy * 0.26);
    }
    for (const { cell } of cells) {
      scaledCell(pen.stroke(cell.x / o.width, 0.3, o.strokeWidth), cell, 0.72 + energyAt(cell.x, cell.y) * 0.26);
    }
  },
});
