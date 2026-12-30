import { chance, intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground, type Trace } from '../types';

/** Shortest line worth keeping, in steps. */
const SHORTEST = 9;
const MAX_STEPS = 90;

/** Draws a line's points from one place along it to another. Places are indices, and may fall between two points. */
function stretch(trace: Trace, points: [number, number][], from: number, to: number): void {
  if (to - from < 1e-6) return;
  const at = (f: number): [number, number] => {
    const p = points[Math.floor(f)]!;
    const q = points[Math.min(points.length - 1, Math.floor(f) + 1)]!;
    return [lerp(p[0], q[0], f % 1), lerp(p[1], q[1], f % 1)];
  };
  trace.moveTo(...at(from));
  // Every other point, and always the same ones, so the curve does not shift as the ends move along it.
  for (let i = 2 * Math.floor(from / 2) + 2; i < to; i += 2) trace.lineTo(points[i]![0], points[i]![1]);
  trace.lineTo(...at(to));
}

export const flowLinesBackground = defineBackground({
  name: 'flow-lines',
  label: 'Flow Lines',
  description: 'Long streamlines with a pulse running along each.',
  family: 'field',
  pace: 0.6,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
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
    const lines: { points: [number, number][]; hot: boolean; phase: number; beats: number }[] = [];
    const gap = separation * 1.6;
    for (let sy = gap / 2; sy < o.height; sy += gap) {
      for (let sx = gap / 2; sx < o.width; sx += gap) {
        const x = sx + range(rng, -gap / 3, gap / 3);
        const y = sy + range(rng, -gap / 3, gap / 3);
        const hot = chance(rng, 0.12);
        const phase = rng();
        const beats = intRange(rng, 1, 2);
        if (crowded(x, y, separation)) continue;
        const points: [number, number][] = [...trace(x, y, -1).reverse(), [x, y], ...trace(x, y, 1)];
        if (points.length < SHORTEST) continue;
        for (const p of points) grid[cellOf(p[1]) * cols + cellOf(p[0])]?.push(p);
        lines.push({ points, hot, phase, beats });
      }
    }
    return lines;
  },
  // The line is faint except for one stretch, the pulse. The faint part stops where the
  // pulse is and does not run under it: two marks on one spot are stronger than either is allowed to be.
  draw: (pen, lines, t, o) => {
    const pulses = lines.map(({ points, phase, beats }) => {
      const last = points.length - 1;
      // Runs on past the end by its own length, so it leaves the line and does not blink out.
      const length = Math.min(last * 0.45, 26);
      const head = ((t * beats + phase) % 1) * (last + length);
      const from = Math.max(0, head - length);
      const to = Math.min(last, head);
      return to - from < 0.5 ? null : { from, to };
    });
    const bed = pen.stroke(0, 0.26, o.strokeWidth * 0.55, 'round');
    lines.forEach(({ points }, i) => {
      const last = points.length - 1;
      const pulse = pulses[i];
      stretch(bed, points, 0, pulse ? pulse.from : last);
      if (pulse) stretch(bed, points, pulse.to, last);
    });
    for (const bright of [false, true]) {
      const trace = pen.stroke(1, bright ? 0.95 : 0.6, o.strokeWidth * (bright ? 1.5 : 0.95), 'round');
      lines.forEach(({ points, hot }, i) => {
        const pulse = pulses[i];
        if (pulse && hot === bright) stretch(trace, points, pulse.from, pulse.to);
      });
    }
  },
});
