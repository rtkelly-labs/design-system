import { centre, chance, farCorner, lerp, line, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const lineCirclesBackground = defineBackground({
  name: 'line-circles',
  label: 'Line Circles',
  description: 'Rings taken apart into straight strokes, each set a little off true.',
  family: 'radial',
  pace: 0.2,
  strokeWidth: 1.6,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const gap = lerp(58, 26, o.density);
    const far = farCorner(cx, cy, o.width, o.height);
    const rings: { r: number; way: number; strokes: { angle: number; half: number; tilt: number; hot: boolean }[] }[] = [];
    for (let r = gap * 1.6; r < far + gap; r += gap) {
      const count = Math.round((TAU * r) / (gap * 2.6));
      rings.push({
        r,
        way: rings.length % 2 ? -1 : 1,
        strokes: Array.from({ length: count }, (_, i) => ({
          angle: (i / count) * TAU,
          half: gap * range(rng, 0.7, 1.1),
          tilt: range(rng, -0.16, 0.16),
          hot: chance(rng, 0.07),
        })),
      });
    }
    return { rings, far };
  },
  draw: (pen, { rings, far }, t, o) => {
    const [cx, cy] = centre(o);
    for (const hot of [false, true]) {
      for (const ring of rings) {
        const trace = pen.stroke(ring.r / far, hot ? 0.9 : 0.38, o.strokeWidth * (hot ? 1.4 : 0.8), 'round');
        for (const s of ring.strokes) {
          if (s.hot !== hot) continue;
          const a = s.angle + ring.way * t * TAU;
          const heading = a + Math.PI / 2 + s.tilt * (1 + 0.5 * swing(t, 2, s.angle));
          const x = cx + Math.cos(a) * ring.r;
          const y = cy + Math.sin(a) * ring.r;
          // They go round, so one shortens as it nears the words and does not blink out.
          const half = Math.min(s.half, pen.room(x, y));
          if (half < s.half * 0.2) continue;
          const dx = Math.cos(heading) * half;
          const dy = Math.sin(heading) * half;
          line(trace, x - dx, y - dy, x + dx, y + dy);
        }
      }
    }
  },
});
