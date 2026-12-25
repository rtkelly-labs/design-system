import { centre, cycles, lerp, pick, range, seeded, swing, TAU } from '../kit';
import { farCorner } from '../sunflower';
import { defineBackground } from '../types';

const SAMPLES = 200;

export const roseCurveBackground = defineBackground({
  name: 'rose-curve',
  label: 'Rose Curve',
  description: 'One petalled curve drawn over and over with a small shift, like the engraving on a banknote.',
  family: 'radial',
  pace: 0.35,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const petals = pick(rng, [5, 6, 7, 8]);
    return {
      petals,
      inner: petals + pick(rng, [-2, 2, 3]),
      count: Math.round(lerp(14, 34, o.density)),
      phase: range(rng, 0, TAU),
      shear: range(rng, 1.5, 2.6) * (rng() < 0.5 ? -1 : 1),
      beat: cycles(rng(), 2),
    };
  },
  draw: (pen, { petals, inner, count, phase, shear, beat }, t, o) => {
    const [cx, cy] = centre(o);
    const near = Math.min(o.width, o.height) * 0.1;
    const far = farCorner(cx, cy, o.width, o.height) * 1.05;
    const lean = shear * (1 + 0.25 * swing(t, beat, phase));
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const base = lerp(near, far, u ** 1.15);
      const hot = i % 8 === 4;
      const trace = pen.stroke(u, hot ? 0.85 : 0.4, o.strokeWidth * (hot ? 1.1 : 0.65));
      // The petals open towards the middle ring and close again at either end.
      const depth = 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.08));
      for (let s = 0; s < SAMPLES; s++) {
        const a = (s / SAMPLES) * TAU;
        const r =
          base *
          (1 +
            depth * Math.cos(petals * a + phase + lean * u * 2 + t * TAU) +
            depth * 0.4 * Math.cos(inner * a - lean * u * 3 - t * TAU));
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (s === 0) trace.moveTo(x, y);
        else trace.lineTo(x, y);
      }
      trace.closePath();
    }
  },
});
