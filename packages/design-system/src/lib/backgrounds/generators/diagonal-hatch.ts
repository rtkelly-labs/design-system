import { intRange, lerp, line, range, seeded } from '../kit';
import { defineBackground } from '../types';

/** Rules in one repeat. Longer than any screen shows two of at once. */
const REPEAT = 29;

export const diagonalHatchBackground = defineBackground({
  name: 'diagonal-hatch',
  label: 'Diagonal Hatch',
  description: 'Fine 45 degree rules drifting one way, a few of them heavy.',
  family: 'lattice',
  pace: 0.4,
  density: 0.55,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    // Heavy rules keep their distance: two side by side read as a stripe.
    const heavy = new Set<number>();
    for (let at = intRange(rng, 1, 5); at < REPEAT - 3; at += intRange(rng, 5, 12)) heavy.add(at);
    return Array.from({ length: REPEAT }, (_, i) => ({ heavy: heavy.has(i), weight: range(rng, 0.45, 1) }));
  },
  // The set repeats, so it can drift one way and still close. It used to slide
  // out and back, and the turn was the only thing you saw.
  draw: (pen, rules, t, o) => {
    const gap = lerp(70, 20, o.density);
    const span = o.width + o.height;
    const count = Math.ceil(span / gap) + 1;
    const first = -Math.floor(t * REPEAT);
    const offset = (t * REPEAT) % 1;
    for (const pass of [false, true]) {
      for (let i = 0; i < count; i++) {
        const rule = rules[(((first + i) % REPEAT) + REPEAT) % REPEAT]!;
        if (rule.heavy !== pass) continue;
        const x = (i - 1 + offset) * gap - o.height;
        const trace = pass
          ? pen.stroke((x + o.height) / span, 0.85, o.strokeWidth * 1.9)
          : pen.stroke((x + o.height) / span, 0.2 + 0.25 * rule.weight, o.strokeWidth * 0.7);
        line(trace, x, 0, x + o.height, o.height);
      }
    }
  },
});
