import { intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';
import { heightAt, placeSources } from '../waves';

export const interferenceBackground = defineBackground({
  name: 'interference',
  label: 'Interference',
  description: 'Rules displaced by two or three wave sources, the fringes only in the sum.',
  family: 'field',
  density: 0.55,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const sources = Array.from({ length: intRange(rng, 2, 3) }, () => ({
      x: range(rng, o.width * 0.15, o.width * 0.85),
      y: range(rng, o.height * 0.15, o.height * 0.85),
      freq: range(rng, 0.012, 0.028),
      amp: range(rng, 10, 22),
      orbit: range(rng, 40, 130),
      orbitPhase: range(rng, 0, TAU),
      orbitCycles: intRange(rng, 1, 2),
    }));
    const gap = lerp(34, 12, o.density);
    const rows: number[] = [];
    for (let y = gap / 2; y < o.height; y += gap) rows.push(y);
    return { sources, rows, step: Math.max(6, Math.round(lerp(16, 7, o.density))) };
  },
  draw: (pen, { sources, rows, step }, t, o) => {
    const placed = placeSources(sources, t);
    rows.forEach((y, i) => {
      const hot = i % 7 === 3;
      const trace = pen.stroke(i / Math.max(1, rows.length - 1), hot ? 0.9 : 0.34, o.strokeWidth * (hot ? 1.8 : 0.9));
      for (let x = 0; x <= o.width; x += step) {
        const at = y + heightAt(placed, x, y);
        if (x === 0) trace.moveTo(x, at);
        else trace.lineTo(x, at);
      }
    });
  },
});
