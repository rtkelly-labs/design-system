import { centre, cycles, lerp, line, range, seeded, TAU } from '../kit';
import { farCorner, type Seed, seedHead } from '../sunflower';
import { defineBackground } from '../types';

const BANDS = 5;

export const phyllotaxisBackground = defineBackground({
  name: 'phyllotaxis',
  label: 'Phyllotaxis',
  description: 'Thousands of short marks packed on the golden angle, like a seed head.',
  family: 'radial',
  pace: 0.5,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.6, light: 0.6 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const reach = farCorner(cx, cy, o.width, o.height);
    const count = Math.round(lerp(1600, 3000, o.density));
    const phase = range(rng, 0, TAU);
    // Five strengths and not a strength each, so the whole head is five strokes.
    const bands = Array.from({ length: BANDS }, (_, b) => ({
      level: b / (BANDS - 1),
      phase: range(rng, 0, TAU),
      beat: cycles(rng(), 3),
      tone: 0.5,
      seeds: [] as Seed[],
    }));
    for (const seed of seedHead(count, reach, phase)) {
      bands[Math.min(BANDS - 1, Math.floor(rng() ** 1.9 * BANDS))]!.seeds.push(seed);
    }
    for (const band of bands) {
      if (band.seeds.length) band.tone = band.seeds.reduce((sum, s) => sum + s.r / reach, 0) / band.seeds.length;
    }
    return { bands, reach, travel: cycles(rng(), 3) };
  },
  draw: (pen, { bands, reach, travel }, t, o) => {
    const [cx, cy] = centre(o);
    for (const band of bands) {
      const alpha = lerp(0.3, 0.92, band.level) * (0.82 + 0.18 * Math.sin(band.phase + t * TAU * band.beat));
      const trace = pen.stroke(band.tone, alpha, o.strokeWidth * lerp(0.55, 1, band.level), 'round');
      for (const s of band.seeds) {
        const a = s.angle + t * TAU;
        const half = s.pitch * (0.38 + 0.09 * Math.sin((s.r / reach) * TAU * 2 - t * TAU * travel));
        const x = cx + Math.cos(a) * s.r;
        const y = cy + Math.sin(a) * s.r;
        const dx = Math.cos(s.heading + t * TAU) * half;
        const dy = Math.sin(s.heading + t * TAU) * half;
        line(trace, x - dx, y - dy, x + dx, y + dy);
      }
    }
  },
});
