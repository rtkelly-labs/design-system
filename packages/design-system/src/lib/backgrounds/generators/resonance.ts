import { intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';
import { heightAt, placeSources } from '../waves';

export const resonanceBackground = defineBackground({
  name: 'resonance',
  label: 'Resonance',
  description: 'A dozen wave sources at once, so the fringes cannot be traced to any of them.',
  family: 'field',
  pace: 0.9,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.9, light: 0.9 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const sources = Array.from({ length: Math.round(lerp(9, 14, o.density)) }, () => ({
      x: range(rng, o.width * 0.1, o.width * 0.9),
      y: range(rng, o.height * 0.1, o.height * 0.9),
      freq: range(rng, 0.02, 0.085),
      amp: range(rng, 5, 12),
      orbit: range(rng, 30, 95),
      orbitPhase: range(rng, 0, TAU),
      orbitCycles: intRange(rng, 1, 3),
    }));
    const middle = sources.reduce((sum, s) => sum + s.y, 0) / sources.length;
    const gap = lerp(28, 16, o.density);
    const rules: { y: number; tone: number }[] = [];
    for (let y = gap / 2; y < o.height; y += gap) {
      rules.push({ y, tone: Math.min(1, Math.abs(y - middle) / (o.height * 0.55)) });
    }
    return { sources, rules, step: Math.max(7, Math.round(lerp(14, 8, o.density))) };
  },
  draw: (pen, { sources, rules, step }, t, o) => {
    const placed = placeSources(sources, t);
    for (const { y, tone } of rules) {
      const trace = pen.stroke(tone, lerp(0.62, 0.14, tone), o.strokeWidth * lerp(1.1, 0.6, tone));
      for (let x = 0; x <= o.width; x += step) {
        const at = y + heightAt(placed, x, y);
        if (x === 0) trace.moveTo(x, at);
        else trace.lineTo(x, at);
      }
    }
  },
});
