import { centre, chance, dot, lerp, line, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const radialSpokesBackground = defineBackground({
  name: 'radial-spokes',
  label: 'Radial Spokes',
  description: 'Spokes and rings about a centre, with a middle to sit behind something.',
  family: 'radial',
  pace: 0.75,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const reach = Math.hypot(o.width, o.height) / 2;
    const count = Math.round(lerp(24, 120, o.density));
    const spokes = Array.from({ length: count }, (_, i) => {
      const hot = chance(rng, 0.08 + o.density * 0.1);
      return {
        angle: (i / count) * TAU,
        inner: reach * range(rng, 0.08, 0.34),
        outer: reach * range(rng, 0.55, 1),
        hot,
      };
    });
    const ringCount = Math.round(lerp(3, 9, o.density));
    const rings = Array.from({ length: ringCount }, (_, i) => ({
      r: (reach * (i + 1)) / (ringCount + 1),
      hot: chance(rng, 0.25),
    }));
    return { spokes, rings, reach };
  },
  draw: (pen, { spokes, rings, reach }, t, o) => {
    const [cx, cy] = centre(o);
    for (const s of spokes) {
      const a = s.angle + ((0.2 * reach) / s.outer) * swing(t, 1, 0);
      const outer = s.outer * (1 + 0.16 * Math.sin(s.angle * 3 + t * TAU * 2));
      line(
        pen.stroke((s.outer / reach - 0.55) / 0.45, s.hot ? 0.95 : 0.3, o.strokeWidth * (s.hot ? 2.2 : 1)),
        cx + Math.cos(a) * s.inner,
        cy + Math.sin(a) * s.inner,
        cx + Math.cos(a) * outer,
        cy + Math.sin(a) * outer,
      );
    }
    for (const ring of rings) {
      const r = ring.r * (1 + 0.06 * Math.sin(t * TAU * 2 + ring.r * 0.02));
      dot(pen.stroke(ring.r / reach, ring.hot ? 0.95 : 0.4, o.strokeWidth), cx, cy, r);
    }
  },
});
