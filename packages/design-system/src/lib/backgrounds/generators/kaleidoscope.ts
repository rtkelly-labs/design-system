import { centre, chance, cycles, lerp, polygon, range, seeded, swing, TAU } from '../kit';
import { farCorner } from '../sunflower';
import { defineBackground } from '../types';

/** Mirrors, and so twice as many copies. */
const FOLDS = 6;

export const kaleidoscopeBackground = defineBackground({
  name: 'kaleidoscope',
  label: 'Kaleidoscope',
  description: 'Loose slivers tumbling between mirrors, so every accident is a pattern.',
  family: 'radial',
  pace: 0.35,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.65, light: 0.7 }, art: { dark: 1, light: 0.85 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const far = farCorner(cx, cy, o.width, o.height);
    // Only one wedge is ever sampled. The rest is reflection.
    const count = Math.round(lerp(9, 22, o.density));
    const pieces = Array.from({ length: count }, (_, i) => {
      const u = (i + range(rng, 0.2, 0.8)) / count;
      const size = far * lerp(0.07, 0.2, u) * range(rng, 0.7, 1.3);
      return {
        r: far * u ** 0.7,
        angle: range(rng, 0, TAU / (FOLDS * 2)),
        // Slivers more often than squat triangles.
        corners: [0, range(rng, 0.25, 1), range(rng, 1.8, 3.6)].map((a) => ({ a, r: size * range(rng, 0.6, 1.2) })),
        turn: range(rng, 0, TAU),
        phase: range(rng, 0, TAU),
        spin: chance(rng, 0.5) ? 1 : -1,
        kind: i % 5 === 2 ? 2 : chance(rng, 0.45) ? 1 : 0,
      };
    });
    return { pieces, far, turn: range(rng, 0, TAU) };
  },
  draw: (pen, { pieces, far, turn }, t, o) => {
    const [cx, cy] = centre(o);
    const shapes = pieces.map((p) => {
      const k = cycles(p.phase, 2);
      const r = p.r * (1 + 0.1 * swing(t, k, p.phase));
      const angle = p.angle + 0.13 * swing(t, k, p.phase + 1.3);
      const spin = p.turn + p.spin * t * TAU;
      return p.corners.map(({ a, r: size }): [number, number] => [
        r * Math.cos(angle) + size * Math.cos(a + spin),
        r * Math.sin(angle) + size * Math.sin(a + spin),
      ]);
    });
    for (let kind = 0; kind < 3; kind++) {
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i]!;
        const tone = p.r / far;
        if (p.kind !== kind) continue;
        const trace = kind === 0 ? pen.stroke(tone, 0.5, o.strokeWidth * 0.8) : pen.fill(tone, kind === 1 ? 0.16 : 0.5);
        for (let fold = 0; fold < FOLDS; fold++) {
          const c = Math.cos(turn + (fold * TAU) / FOLDS);
          const s = Math.sin(turn + (fold * TAU) / FOLDS);
          for (const mirror of [1, -1]) {
            polygon(
              trace,
              shapes[i]!.flatMap(([x, y]) => [cx + x * c - y * mirror * s, cy + x * s + y * mirror * c]),
            );
          }
        }
      }
    }
  },
});
