import { chance, cycles, lerp, line, range, type Rng, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

/** Threads to a band. */
const THREADS = 5;

interface Band {
  at: number;
  phase: number;
  /** Which thread is picked out, or -1. */
  hot: number;
}

export const weaveBackground = defineBackground({
  name: 'weave',
  label: 'Weave',
  description: 'Bands of thread passing over and under each other, easing from side to side.',
  family: 'lattice',
  pace: 0.6,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.9, light: 0.9 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const pitch = lerp(132, 60, o.density);
    const bands = (r: Rng, length: number): Band[] =>
      Array.from({ length: Math.ceil(length / pitch) + 2 }, (_, i) => ({
        at: (i - 0.5) * pitch,
        phase: range(r, 0, TAU),
        hot: chance(r, 0.22) ? Math.floor(range(r, 0, THREADS)) : -1,
      }));
    return { pitch, rows: bands(rng, o.height), cols: bands(rng, o.width) };
  },
  // Nothing is painted over. A band that goes under is left out where the other
  // crosses it, so the ground shows through and there is no fill to match.
  draw: (pen, { pitch, rows, cols }, t, o) => {
    const half = pitch * 0.33;
    const clear = half + pitch * 0.07;
    const place = (b: Band): number => b.at + pitch * 0.09 * swing(t, cycles(b.phase, 2), b.phase);
    const rowAt = rows.map(place);
    const colAt = cols.map(place);
    for (const hot of [false, true]) {
      for (const upright of [false, true]) {
        const bands = upright ? cols : rows;
        const at = upright ? colAt : rowAt;
        const crossing = upright ? rowAt : colAt;
        const end = upright ? o.height : o.width;
        const trace = pen.stroke(upright ? 1 : 0, hot ? 0.9 : upright ? 0.34 : 0.5, o.strokeWidth * (hot ? 1.3 : 0.7));
        bands.forEach((band, i) => {
          for (let k = 0; k < THREADS; k++) {
            if ((band.hot === k) !== hot) continue;
            const across = at[i]! + half * ((2 * k) / (THREADS - 1) - 1);
            let from = 0;
            crossing.forEach((c, j) => {
              if (((i + j) % 2 === 0) === upright) return;
              if (c - clear > from) {
                if (upright) line(trace, across, from, across, c - clear);
                else line(trace, from, across, c - clear, across);
              }
              from = c + clear;
            });
            if (from < end) {
              if (upright) line(trace, across, from, across, end);
              else line(trace, from, across, end, across);
            }
          }
        });
      }
    }
  },
});
