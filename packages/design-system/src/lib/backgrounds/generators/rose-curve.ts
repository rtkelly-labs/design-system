import { centre, chance, cycles, intRange, lerp, pick, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const SAMPLES = 288;

export const roseCurveBackground = defineBackground({
  name: 'rose-curve',
  label: 'Rose Curve',
  description: 'Nested petal curves turning against each other.',
  family: 'radial',
  pace: 0.5,
  density: 0.55,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.5, light: 0.5 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(3, 8, o.density));
    return Array.from({ length: count }, (_, i) => ({
      petals: pick(rng, [2, 3, 4, 5, 6, 7]),
      scale: lerp(0.42, 1, (i + 1) / count),
      // The two outermost never turn twice: at that reach it is a blur.
      turn: cycles(rng(), i < count - 2 ? 2 : 1) * (i % 2 ? 1 : -1),
      travel: cycles(rng(), 3),
      lobes: intRange(rng, 2, 5),
      phase: range(rng, 0, TAU),
      hot: chance(rng, 0.28),
    }));
  },
  draw: (pen, roses, t, o) => {
    const [cx, cy] = centre(o);
    const reach = (Math.hypot(o.width, o.height) / 2) * 0.62;
    roses.forEach((rose, n) => {
      const trace = pen.stroke(
        roses.length === 1 ? 1 : n / (roses.length - 1),
        rose.hot ? 0.95 : 0.3,
        o.strokeWidth * (rose.hot ? 1.5 : 0.9),
      );
      for (let i = 0; i < SAMPLES; i++) {
        const theta = (i / SAMPLES) * TAU;
        const pulse = 1 + 0.14 * Math.sin(rose.lobes * theta + rose.phase - t * TAU * rose.travel);
        const r = reach * rose.scale * Math.cos(rose.petals * theta) * pulse;
        const a = theta + t * TAU * rose.turn;
        if (i === 0) trace.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        else trace.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      trace.closePath();
    });
  },
});
