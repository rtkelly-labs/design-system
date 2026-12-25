import { centre, chance, dot, intRange, lerp, range, seeded, TAU } from '../kit';
import { farCorner } from '../sunflower';
import { defineBackground } from '../types';

/** Pieces a trail is drawn in, each fainter than the last. */
const TRAIL = 4;

export const orbitRingsBackground = defineBackground({
  name: 'orbit-rings',
  label: 'Orbit Rings',
  description: 'Bodies on wide orbits, each drawing a trail, the inner ones quicker.',
  family: 'radial',
  pace: 0.25,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const far = farCorner(cx, cy, o.width, o.height);
    const gap = lerp(88, 40, o.density);
    const orbits: { r: number; bodies: { angle: number; radius: number; turns: number; trail: number }[] }[] = [];
    for (let r = gap * 1.1; r < far; r += gap * range(rng, 0.8, 1.2)) {
      const count = 1 + Math.floor(r / 260) + (chance(rng, 0.4) ? 1 : 0);
      const start = range(rng, 0, TAU);
      // One way round for every body on a ring, or they would meet.
      const turns = Math.max(1, Math.round(4 * (1 - r / far) ** 1.5)) * (chance(rng, 0.8) ? 1 : -1);
      orbits.push({
        r,
        bodies: Array.from({ length: count }, (_, i) => ({
          angle: start + ((i + range(rng, -0.2, 0.2)) / count) * TAU,
          radius: [2.5, 3.5, 6][intRange(rng, 0, 2)]!,
          turns,
          trail: Math.min(1.4, range(rng, 110, 260) / r),
        })),
      });
    }
    return { orbits, far };
  },
  draw: (pen, { orbits, far }, t, o) => {
    const [cx, cy] = centre(o);
    for (const { r } of orbits) dot(pen.stroke(r / far, 0.2, o.strokeWidth * 0.6), cx, cy, r);
    for (let piece = TRAIL - 1; piece >= 0; piece--) {
      const u = piece / TRAIL;
      for (const { r, bodies } of orbits) {
        const trace = pen.stroke(r / far, lerp(0.75, 0.15, u), o.strokeWidth * lerp(1.4, 0.8, u));
        for (const b of bodies) {
          const head = b.angle + t * TAU * b.turns;
          const back = b.turns > 0 ? -1 : 1;
          const from = head + back * b.trail * u;
          trace.moveTo(cx + Math.cos(from) * r, cy + Math.sin(from) * r);
          trace.arc(cx, cy, r, from, from + (back * b.trail) / TRAIL, back < 0);
        }
      }
    }
    for (const { r, bodies } of orbits) {
      for (const b of bodies) {
        const a = b.angle + t * TAU * b.turns;
        dot(pen.fill(r / far, 0.95), cx + Math.cos(a) * r, cy + Math.sin(a) * r, b.radius);
      }
    }
  },
});
