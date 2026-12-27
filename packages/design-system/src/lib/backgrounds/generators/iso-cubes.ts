import { clamp, fits, lerp, polygon, range, seeded, wave } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 6;

export const isoCubesBackground = defineBackground({
  name: 'iso-cubes',
  label: 'Iso Cubes',
  description: 'Tumbling blocks, the old quilt pattern, with a light that moves over their three sides in turn.',
  family: 'isometric',
  pace: 0.5,
  density: 0.45,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.55, light: 0.5 }, art: { dark: 1, light: 0.8 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const side = lerp(86, 36, o.density);
    const w = (side * Math.sqrt(3)) / 2;
    const blocks: { x: number; y: number; grain: number }[] = [];
    for (let row = -1; (row - 1) * side * 1.5 < o.height; row++) {
      for (let x = row & 1 ? 0 : w; x < o.width + 2 * w; x += 2 * w) {
        blocks.push({ x: x - w, y: row * side * 1.5, grain: range(rng, -0.09, 0.09) });
      }
    }
    return { blocks, side, w, phase: rng() };
  },
  // Three sides of every block tile the plane, so nothing hides anything and
  // the whole wall is a few fills.
  draw: (pen, { blocks: all, side, w, phase }, t, o) => {
    const h = side / 2;
    const blocks = all.filter(({ x, y }) => fits(pen, [x, y - side, x + w, y - h, x + w, y + h, x, y + side, x - w, y + h, x - w, y - h]));
    const levels: number[][] = Array.from({ length: LEVELS }, () => []);
    for (const b of blocks) {
      const u = (b.x + b.y * 0.7) / o.width + phase;
      const { x, y } = b;
      const faces = [
        [x, y, x + w, y - h, x, y - side, x - w, y - h],
        [x, y, x + w, y - h, x + w, y + h, x, y + side],
        [x, y, x - w, y - h, x - w, y + h, x, y + side],
      ];
      faces.forEach((face, k) => {
        const lit = clamp(wave(u + k * 0.31, t, 1.1, -1) * 1.15 - 0.12 + b.grain, 0, 0.999);
        levels[Math.floor(lit * lit * LEVELS)]!.push(...face);
      });
    }
    levels.forEach((points, i) => {
      if (i === 0) return;
      const trace = pen.fill(i / (LEVELS - 1), (0.5 * i) / (LEVELS - 1));
      for (let k = 0; k < points.length; k += 8) polygon(trace, points.slice(k, k + 8));
    });
    const edge = pen.stroke(0.5, 0.3, o.strokeWidth * 0.6);
    for (const { x, y } of blocks) {
      edge.moveTo(x - w, y - h);
      edge.lineTo(x, y);
      edge.lineTo(x + w, y - h);
      edge.moveTo(x, y);
      edge.lineTo(x, y + side);
      edge.moveTo(x - w, y - h);
      edge.lineTo(x, y - side);
      edge.lineTo(x + w, y - h);
    }
  },
});
