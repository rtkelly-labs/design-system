import { intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';
import { heightAt, placeSources } from '../waves';

/** Nearest two rules come, as a share of the gap between them at rest. */
const CLOSEST = 0.2;

export const resonanceBackground = defineBackground({
  name: 'resonance',
  label: 'Resonance',
  description: 'Level rules shaken by a dozen sources at once, hardest across the middle.',
  family: 'field',
  pace: 0.6,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const sources = Array.from({ length: Math.round(lerp(7, 11, o.density)) }, () => ({
      x: range(rng, o.width * 0.1, o.width * 0.9),
      y: range(rng, o.height * 0.2, o.height * 0.8),
      freq: range(rng, 0.02, 0.07),
      amp: range(rng, 5, 11),
      orbit: range(rng, 30, 95),
      orbitPhase: range(rng, 0, TAU),
      orbitCycles: intRange(rng, 1, 2),
    }));
    const middle = o.height * range(rng, 0.4, 0.6);
    const gap = lerp(28, 13, o.density);
    const rules: { y: number; shake: number }[] = [];
    for (let y = gap / 2; y < o.height; y += gap) {
      rules.push({ y, shake: Math.max(0, Math.cos((Math.min(1, Math.abs(y - middle) / (o.height * 0.62)) * Math.PI) / 2)) ** 1.5 });
    }
    return { sources, rules, gap, step: Math.round(lerp(15, 11, o.density)) };
  },
  // Each rule stops short of the one above it, so they crowd and part but never tangle.
  draw: (pen, { sources, rules, gap, step }, t, o) => {
    const placed = placeSources(sources, t);
    const reach = sources.reduce((sum, s) => sum + s.amp, 0) * 0.22;
    const above: number[] = [];
    for (const { y, shake } of rules) {
      const level = Math.round(shake * 8) / 8;
      const trace = pen.stroke(1 - level, 0.22 + 0.5 * level, o.strokeWidth * (0.55 + 0.6 * level));
      for (let x = 0, i = 0; x < o.width + step; x += step, i++) {
        const shaken = y + Math.tanh(heightAt(placed, x, y) / reach) * gap * 1.5 * shake;
        const at = Math.max(shaken, (above[i] ?? -Infinity) + gap * CLOSEST);
        above[i] = at;
        if (x === 0) trace.moveTo(x, at);
        else trace.lineTo(x, at);
      }
    }
  },
});
