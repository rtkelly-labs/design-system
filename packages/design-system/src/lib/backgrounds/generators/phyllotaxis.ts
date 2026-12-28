import { centre, dotWithin, farCorner, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 5;
const GOLDEN_ANGLE = (137.507 * Math.PI) / 180;
/** Seeds grown in a loop. A Fibonacci number, so the head hardly has to turn to meet itself again. */
const GROWN = 144;
/** What is left over when that many golden angles are laid end to end, as a small turn either way. */
const LEFT_OVER = ((((GROWN * GOLDEN_ANGLE) % TAU) + TAU + Math.PI) % TAU) - Math.PI;

export const phyllotaxisBackground = defineBackground({
  name: 'phyllotaxis',
  label: 'Phyllotaxis',
  description: 'A seed head growing outwards, each seed a golden angle on from the last.',
  family: 'radial',
  pace: 0.35,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const scale = lerp(21, 11, o.density);
    return {
      scale,
      count: Math.ceil((farCorner(cx, cy, o.width, o.height) / scale + 2) ** 2),
      turn: range(rng, 0, TAU),
      crest: range(rng, 0, TAU),
    };
  },
  // Seed i at the end of a loop is where seed i + 144 was at the start, so the
  // head grows without end and nothing has to go back.
  draw: (pen, { scale, count, turn, crest }, t, o) => {
    const [cx, cy] = centre(o);
    const margin = scale;
    const levels: number[][] = Array.from({ length: LEVELS }, () => []);
    // The seeds still to come are the ones before the first, which appear at the centre in turn.
    for (let i = -GROWN; i < count; i++) {
      const n = i + t * GROWN;
      if (n <= 0) continue;
      const r = scale * Math.sqrt(n);
      const a = turn + i * GOLDEN_ANGLE + t * LEFT_OVER;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (x < -margin || y < -margin || x > o.width + margin || y > o.height + margin) continue;
      const swell = 0.5 + 0.5 * Math.sin(r / 62 - t * TAU * 3 + crest);
      const size = scale * lerp(0.13, 0.52, swell) * Math.min(1, n / 30);
      levels[Math.min(LEVELS - 1, Math.floor(swell * LEVELS))]!.push(x, y, size);
    }
    levels.forEach((seeds, i) => {
      const u = i / (LEVELS - 1);
      const trace = pen.fill(u, 0.26 + 0.5 * u);
      for (let k = 0; k < seeds.length; k += 3) dotWithin(pen, trace, seeds[k]!, seeds[k + 1]!, seeds[k + 2]!);
    });
  },
});
