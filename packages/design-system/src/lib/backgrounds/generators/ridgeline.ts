import { intRange, lerp, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const SAMPLES = 320;
const OCTAVES = 5;

/** Noise folded at its middle, so it comes to sharp crests, with detail gathered on them. */
function ridged(x: number, y: number, seed: number): number {
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let f = 1;
  let weight = 1;
  for (let i = 0; i < OCTAVES; i++) {
    const ridge = (1 - Math.abs(2 * noise(x * f, y * f, seed + i * 17) - 1)) ** 2;
    sum += amp * ridge * weight;
    norm += amp;
    weight = Math.min(1, ridge * 2.4);
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

export const ridgelineBackground = defineBackground({
  name: 'ridgeline',
  label: 'Ridgeline',
  description: 'Ranges of angular mountains sliding past each other.',
  family: 'terrain',
  density: 0.55,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(3, 7, o.density));
    return Array.from({ length: count }, (_, i) => {
      const depth = i / Math.max(1, count - 1);
      return {
        depth,
        base: lerp(0.42, 0.96, depth),
        ox: range(rng, -40, 40),
        oy: range(rng, -40, 40),
        seed: intRange(rng, 1, 9999),
        // Frame widths to one trip round the noise circle. Under 1 the range
        // would repeat on screen; larger is both broader and faster, as near things are.
        period: lerp(1, 1.5, depth),
      };
    });
  },
  draw: (pen, ridges, t, o) => {
    for (const r of ridges) {
      const relief = lerp(0.16, 0.26, r.depth) * o.height;
      const points: number[] = [];
      for (let i = 0; i <= SAMPLES; i++) {
        const u = i / SAMPLES;
        const angle = ((u + t * r.period) / r.period) * TAU;
        const h = ridged(r.ox + 0.62 * Math.cos(angle), r.oy + 0.62 * Math.sin(angle), r.seed);
        points.push(u * o.width, r.base * o.height - h * relief);
      }
      const body = pen.face(r.depth, 0.05 + r.depth * 0.12);
      body.moveTo(0, o.height);
      for (let i = 0; i < points.length; i += 2) body.lineTo(points[i]!, points[i + 1]!);
      body.lineTo(o.width, o.height);
      body.closePath();
      const crest = pen.stroke(r.depth, 0.22 + r.depth * 0.68, o.strokeWidth * (0.6 + r.depth * 1.2));
      crest.moveTo(points[0]!, points[1]!);
      for (let i = 2; i < points.length; i += 2) crest.lineTo(points[i]!, points[i + 1]!);
    }
  },
});
