import { centre, chance, cycles, lerp, line, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const lineCirclesBackground = defineBackground({
  name: 'line-circles',
  label: 'Line Circles',
  description: 'Rings taken apart into loose straight segments.',
  family: 'radial',
  pace: 0.4,
  strokeWidth: 1.6,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const rings = Math.round(lerp(5, 11, o.density));
    return Array.from({ length: rings }, (_, i) => {
      const r = 0.18 + (i / Math.max(1, rings - 1)) * 0.78;
      const count = Math.max(4, Math.round(lerp(7, 17, o.density) * (0.35 + r)));
      const slot = Math.PI / count;
      const segments = Array.from({ length: count }, (_, j) => ({
        angle: (j / count) * TAU + range(rng, -0.28, 0.28) * slot,
        span: slot * range(rng, 0.4, 0.82),
        off: range(rng, -1, 1) * 0.3,
        tilt: range(rng, -0.2, 0.2),
        phase: range(rng, 0, TAU),
        hot: chance(rng, 0.16),
      }));
      rng();
      return { r, spin: i % 2 ? -1 : 1, beat: cycles(rng(), 3), segments };
    });
  },
  draw: (pen, rings, t, o) => {
    const [cx, cy] = centre(o);
    const reach = Math.min(o.width, o.height) * 0.46;
    const gap = reach / rings.length;
    for (const ring of rings) {
      for (const s of ring.segments) {
        const a = s.angle + t * TAU * ring.spin + s.span * 0.85 * swing(t, ring.beat, s.phase);
        const r = ring.r * reach + gap * s.off + gap * 0.15 * swing(t, ring.beat, s.phase + 1.7);
        const heading = a + Math.PI / 2 + s.tilt + 0.09 * swing(t, ring.beat, s.phase + 2.4);
        // A chord, so the segment sits where the arc it stands for would.
        const x = cx + Math.cos(a) * r * Math.cos(s.span);
        const y = cy + Math.sin(a) * r * Math.cos(s.span);
        const dx = Math.cos(heading) * r * Math.sin(s.span);
        const dy = Math.sin(heading) * r * Math.sin(s.span);
        line(
          pen.stroke(ring.r, s.hot ? 0.92 : 0.34, o.strokeWidth * (s.hot ? 1.5 : 0.9), 'round'),
          x - dx,
          y - dy,
          x + dx,
          y + dy,
        );
      }
    }
  },
});
