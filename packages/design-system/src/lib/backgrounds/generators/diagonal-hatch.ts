import { chance, cycles, lerp, line, range, seeded, swing } from '../kit';
import { defineBackground } from '../types';

const pitch = (density: number): number => lerp(70, 20, density);

export const diagonalHatchBackground = defineBackground({
  name: 'diagonal-hatch',
  label: 'Diagonal Hatch',
  description: 'Parallel 45 degree rules, a few of them heavy.',
  family: 'lattice',
  density: 0.55,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const rules: { offset: number; width: number; hot: boolean }[] = [];
    for (let offset = -o.height; offset < o.width; offset += pitch(o.density)) {
      const hot = chance(rng, 0.12);
      rules.push({ offset, width: hot ? o.strokeWidth * 2.5 : o.strokeWidth * range(rng, 0.5, 1.1), hot });
    }
    return rules;
  },
  // The one lattice that can slide whole: every rule is the same endless line,
  // and the set overruns both edges.
  draw: (pen, rules, t, o) => {
    const slide = pitch(o.density) * 0.9 * swing(t, 1, 0);
    for (const rule of rules) {
      const x = rule.offset + slide;
      const width = rule.width * (1 + 0.3 * swing(t, cycles(rule.width, 2), rule.offset * 0.02));
      line(
        pen.stroke((rule.offset + o.height) / (o.width + o.height), rule.hot ? 0.9 : 0.32, width),
        x,
        0,
        x + o.height,
        o.height,
      );
    }
  },
});
