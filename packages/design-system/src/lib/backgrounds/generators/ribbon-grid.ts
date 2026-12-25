import { cycles, lerp, polygon, seeded, wave } from '../kit';
import { triangles } from '../tilings';
import { defineBackground } from '../types';

export const ribbonGridBackground = defineBackground({
  name: 'ribbon-grid',
  label: 'Ribbon Grid',
  description: 'Slats on a triangular lattice, tilting to catch a light that crosses them.',
  family: 'isometric',
  strokeWidth: 1,
  weight: { backdrop: { dark: 1, light: 0.5 }, art: { dark: 1, light: 0.5 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cells = triangles(o.width, o.height, lerp(140, 62, o.density)).map((cell) => ({ cell, roll: rng() }));
    return { cells, tempo: cycles(rng(), 2) };
  },
  draw: (pen, { cells, tempo }, t, o) => {
    for (const { cell, roll } of cells) {
      const [x0, y0, x1, y1, ax, ay] = cell.points as [number, number, number, number, number, number];
      const u = cell.x / o.width + (cell.y / o.height) * 0.7 + roll * 0.05 + (cell.flipped ? 0.25 : 0);
      const lit = wave(u, t, 2, tempo);
      const tilt = lit * 2 - 1;
      const ex = x1 - x0;
      const nx = ax - (x0 + x1) / 2;
      const ny = ay - (y0 + y1) / 2;
      const far = 0.4 + Math.abs(tilt) * 0.34;
      const shear = tilt * 0.44;
      const at = (x: number, y: number, f: number, s: number): [number, number] => [x + nx * f + ex * s, y + ny * f];
      const slat = [
        ...at(x0, y0, -0.02, 0.17),
        ...at(x1, y1, -0.02, -0.17),
        ...at(x1, y1, far, shear - 0.17),
        ...at(x0, y0, far, shear + 0.17),
      ];
      polygon(pen.fill(lit, 0.015 + lit ** 3 * (0.55 + roll * 0.45) * 0.34), slat);
      polygon(pen.stroke(lit, 0.13, o.strokeWidth), slat);
    }
  },
});
