import { centre, chance, cycles, dot, intRange, lerp, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const orbitRingsBackground = defineBackground({
  name: 'orbit-rings',
  label: 'Orbit Rings',
  description: 'Rings of beads that gather to one side and spread out again.',
  family: 'radial',
  pace: 0.5,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.7, light: 0.7 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const rings = Math.round(lerp(4, 10, o.density));
    return Array.from({ length: rings }, (_, i) => {
      const count = Math.round(lerp(10, 30, o.density)) + intRange(rng, 0, 6);
      const beads = Array.from({ length: count }, (_, j) => ({
        angle: (j / count) * TAU,
        radius: range(rng, 2.6, 5.6),
        hot: chance(rng, 0.12),
      }));
      const focus = range(rng, 0, TAU);
      const beat = cycles(rng(), 3);
      const phase = range(rng, 0, TAU);
      rng();
      return { r: 0.2 + (i / Math.max(1, rings - 1)) * 0.76, beads, focus, beat, phase, spin: i % 2 ? -1 : 1 };
    });
  },
  draw: (pen, rings, t, o) => {
    const [cx, cy] = centre(o);
    const reach = Math.min(o.width, o.height) * 0.46;
    const band = reach / rings.length;
    for (const ring of rings) dot(pen.stroke(ring.r, 0.12, o.strokeWidth * 0.6), cx, cy, ring.r * reach);
    for (const ring of rings) {
      const gather = 0.42 * swing(t, ring.beat, ring.phase);
      for (const bead of ring.beads) {
        const off = Math.atan2(Math.sin(ring.focus - bead.angle), Math.cos(ring.focus - bead.angle));
        const a = bead.angle + off * gather + t * TAU * ring.spin;
        const r = ring.r * reach + band * 0.2 * swing(t, ring.beat, bead.angle * 3 + ring.phase);
        dot(pen.fill(ring.r, bead.hot ? 0.98 : 0.68), cx + Math.cos(a) * r, cy + Math.sin(a) * r, bead.radius);
      }
    }
  },
});
