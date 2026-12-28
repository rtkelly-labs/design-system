import { drawCubes, headroom, isoCell, isoField, type Cube } from '../iso';
import { chance, cycles, lerp, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const isoBlocksBackground = defineBackground({
  name: 'iso-blocks',
  label: 'Iso Blocks',
  description: 'A city plan: separate blocks with streets between, a few of them towers.',
  family: 'isometric',
  pace: 0.4,
  strokeWidth: 1.2,
  weight: { backdrop: { dark: 0.75, light: 0.65 }, art: { dark: 1, light: 0.85 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cell = isoCell(lerp(100, 54, o.density));
    const unit = cell.halfWidth * 1.1;
    const field = isoField(o.width, o.height, cell.halfWidth * 1.5, cell.halfHeight * 1.5, unit * 3.5);
    return {
      cell,
      rows: field.map((plots) =>
        plots.flatMap((plot) => {
          const roll = rng();
          const height = range(rng, 0.5, 1.1);
          const phase = range(rng, 0, TAU);
          // Whole blocks left out here and there, as a square or a park is.
          if (chance(rng, 0.14)) return [];
          const tower = roll < 0.09;
          return [{ x: plot.x, y: plot.y, height: (tower ? height + 1.7 : height) * unit, phase, level: tower ? 2 : roll < 0.3 ? 1 : 0 }];
        }),
      ),
    };
  },
  draw: (pen, { cell, rows }, t, o) => {
    const inks = [
      { tone: 0, left: 0.08, right: 0.03, cap: 0.13, edge: 0.26, edgeWidth: o.strokeWidth * 0.7 },
      { tone: 0.4, left: 0.12, right: 0.05, cap: 0.26, edge: 0.36, edgeWidth: o.strokeWidth * 0.8 },
      { tone: 1, left: 0.22, right: 0.09, cap: 0.7, edge: 0.6, edgeWidth: o.strokeWidth },
    ];
    for (const row of rows) {
      const cubes: Cube[] = row.flatMap((b) => {
        const height = headroom(pen, cell, b.x, b.y, b.height * (1 + (b.level === 2 ? 0.12 : 0.2) * swing(t, cycles(b.phase, 2), b.phase)));
        return height > 0 ? [{ x: b.x, y: b.y, level: b.level, height }] : [];
      });
      drawCubes(pen, cell, cubes, inks);
    }
  },
});
