import { chance, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const SECTIONS = 7;
const MAX_STEPS = 90;

export const flowLinesBackground = defineBackground({
  name: 'flow-lines',
  label: 'Flow Lines',
  description: 'Long streamlines with a pulse running along each.',
  family: 'field',
  weight: { backdrop: { dark: 0.85, light: 0.85 }, art: { dark: 1, light: 1 } },
  /** Traces each line once, stopping where it would crowd another. Only the pulse moves. */
  sample: (o) => {
    const rng = seeded(o.seed);
    const a = range(rng, 1.1, 2.2);
    const b = range(rng, 1.1, 2.2);
    const step = Math.min(o.width, o.height) * 0.014;
    const separation = lerp(46, 22, o.density);
    const cols = Math.ceil(o.width / separation) + 4;
    const rows = Math.ceil(o.height / separation) + 4;
    const grid = Array.from({ length: cols * rows }, (): [number, number][] => []);
    const cellOf = (v: number): number => Math.floor(v / separation + 2);
    const crowded = (x: number, y: number, limit: number): boolean => {
      for (let j = cellOf(y) - 1; j <= cellOf(y) + 1; j++) {
        for (let i = cellOf(x) - 1; i <= cellOf(x) + 1; i++) {
          if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
          for (const [px, py] of grid[j * cols + i]!) if ((px - x) ** 2 + (py - y) ** 2 < limit * limit) return true;
        }
      }
      return false;
    };
    const trace = (sx: number, sy: number, direction: number): [number, number][] => {
      const points: [number, number][] = [];
      let x = sx;
      let y = sy;
      for (let k = 0; k < MAX_STEPS; k++) {
        const angle = Math.sin((x / o.width) * a * TAU) * 1.35 + Math.cos((y / o.height) * b * TAU) * 1.35;
        x += Math.cos(angle) * step * direction;
        y += Math.sin(angle) * step * direction;
        if (x < -separation || y < -separation || x > o.width + separation || y > o.height + separation) break;
        if (crowded(x, y, separation * 0.5)) break;
        points.push([x, y]);
      }
      return points;
    };
    const lines: { points: [number, number][]; hot: boolean; phase: number }[] = [];
    const gap = separation * 1.6;
    for (let sy = gap / 2; sy < o.height; sy += gap) {
      for (let sx = gap / 2; sx < o.width; sx += gap) {
        const x = sx + range(rng, -gap / 3, gap / 3);
        const y = sy + range(rng, -gap / 3, gap / 3);
        const hot = chance(rng, 0.12);
        rng();
        const phase = range(rng, 0, TAU);
        if (crowded(x, y, separation)) continue;
        const points: [number, number][] = [...trace(x, y, -1).reverse(), [x, y], ...trace(x, y, 1)];
        if (points.length < SECTIONS + 1) continue;
        for (const p of points) grid[cellOf(p[1]) * cols + cellOf(p[0])]?.push(p);
        lines.push({ points, hot, phase });
      }
    }
    return lines;
  },
  draw: (pen, lines, t, o) => {
    for (const { points, hot, phase } of lines) {
      const per = (points.length - 1) / SECTIONS;
      const steps = Math.max(2, Math.round(per));
      for (let s = 0; s < SECTIONS; s++) {
        const extent = 0.25 + 0.75 * ((Math.sin(s * 1.1 - t * TAU * 2 + phase) + 1) / 2);
        const trace = pen.stroke(
          s / (SECTIONS - 1),
          (hot ? 0.4 : 0.18) + extent * (hot ? 0.55 : 0.4),
          o.strokeWidth * (hot ? 1.7 : 0.9) * (0.45 + 0.55 * extent),
          'round',
        );
        for (let i = 0; i <= steps; i++) {
          const f = Math.min(points.length - 1, s * per + (i / steps) * per * extent);
          const from = points[Math.floor(f)]!;
          const to = points[Math.min(points.length - 1, Math.floor(f) + 1)]!;
          const x = lerp(from[0], to[0], f % 1);
          const y = lerp(from[1], to[1], f % 1);
          if (i === 0) trace.moveTo(x, y);
          else trace.lineTo(x, y);
        }
      }
    }
  },
});
