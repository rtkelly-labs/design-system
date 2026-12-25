import { chance, cycles, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const STEPS = 128;

export const signalDecayBackground = defineBackground({
  name: 'signal-decay',
  label: 'Signal Decay',
  description: 'Stacked rules that oscillate in the middle and settle at the edges.',
  family: 'terrain',
  density: 0.55,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(14, 46, o.density));
    return Array.from({ length: count }, (_, i) => {
      const slot = (i + 0.5) / count - 0.5;
      const lens = Math.cos(slot * Math.PI) ** 2;
      const roll = rng();
      return {
        slot,
        lens,
        amp: lerp(2, 46, lens) * range(rng, 0.75, 1.25),
        freq: range(rng, 3.5, 7),
        phase: range(rng, 0, TAU),
        travel: cycles(roll, 3),
        hot: chance(rng, 0.12),
      };
    });
  },
  draw: (pen, rules, t, o) => {
    for (const r of rules) {
      const trace = pen.stroke(r.lens, r.hot ? 0.85 : 0.3, r.hot ? o.strokeWidth * 1.6 : o.strokeWidth);
      let phase = r.phase - t * TAU * r.travel;
      for (let i = 0; i <= STEPS; i++) {
        const u = i / STEPS;
        const envelope = Math.cos((u - 0.5) * Math.PI) ** 4;
        const y =
          o.height / 2 + r.slot * o.height * lerp(0.62, 1.02, envelope) + Math.sin(phase) * r.amp * envelope;
        if (i === 0) trace.moveTo(0, y);
        else trace.lineTo(u * o.width, y);
        phase += (TAU * r.freq * envelope) / STEPS;
      }
    }
  },
});
