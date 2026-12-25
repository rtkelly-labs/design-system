import { centre, cycles, lerp, line, range, seeded, swing, TAU } from '../kit';
import { farCorner, seedHead } from '../sunflower';
import { defineBackground } from '../types';

export const spiralDotsBackground = defineBackground({
  name: 'spiral-dots',
  label: 'Spiral Dots',
  description: 'Fat marks on the golden angle, strung along spiral arms.',
  family: 'radial',
  pace: 0.35,
  weight: { backdrop: { dark: 0.75, light: 0.75 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const reach = farCorner(cx, cy, o.width, o.height);
    const phase = range(rng, 0, TAU);
    const dots = seedHead(Math.round(lerp(320, 760, o.density)), reach, phase).map((seed) => ({
      ...seed,
      u: seed.r / reach,
      // The outer marks are several times the size, so they fade to keep the head even.
      alpha: lerp(0.92, 0.46, seed.r / reach) * range(rng, 0.82, 1),
    }));
    return { dots, travel: cycles(rng(), 3), breath: cycles(rng(), 2) };
  },
  draw: (pen, { dots, travel, breath }, t, o) => {
    const [cx, cy] = centre(o);
    for (const d of dots) {
      const a = d.angle + t * TAU;
      const r = d.r * (1 + 0.045 * swing(t, breath, d.u * TAU));
      const length =
        d.pitch * lerp(0.52, 0.98, d.u ** 0.8) * (1 + 0.16 * Math.sin(d.u * TAU * 2 - t * TAU * travel));
      const half = Math.max(0.01, length / 4);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      const dx = Math.cos(d.heading + t * TAU) * half;
      const dy = Math.sin(d.heading + t * TAU) * half;
      line(pen.stroke(d.u, d.alpha, length / 2, 'round'), x - dx, y - dy, x + dx, y + dy);
    }
  },
});
