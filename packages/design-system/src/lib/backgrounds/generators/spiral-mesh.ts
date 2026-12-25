import { centre, lerp, range, seeded, swing, TAU } from '../kit';
import { farCorner } from '../sunflower';
import { defineBackground } from '../types';

const STEPS = 34;

export const spiralMeshBackground = defineBackground({
  name: 'spiral-mesh',
  label: 'Spiral Mesh',
  description: 'Two sets of spirals winding opposite ways, crossing in diamonds that grow outwards.',
  family: 'radial',
  pace: 0.3,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const arms = Math.round(lerp(10, 24, o.density));
    return {
      // Unequal, as they are on a pine cone, so the diamonds lean.
      sets: [
        { arms, wind: range(rng, 0.55, 0.75), way: 1 },
        { arms: Math.round(arms * 1.6), wind: range(rng, 0.28, 0.4), way: -1 },
      ],
      phase: range(rng, 0, TAU),
      accent: Math.floor(range(rng, 3, 6)),
    };
  },
  draw: (pen, { sets, phase, accent }, t, o) => {
    const [cx, cy] = centre(o);
    const inner = Math.min(o.width, o.height) * 0.09;
    const grown = Math.log(farCorner(cx, cy, o.width, o.height) / inner);
    const wind = 1 + 0.12 * swing(t, 1, phase);
    for (const hot of [false, true]) {
      sets.forEach((set, k) => {
        const trace = pen.stroke(k, hot ? 0.8 : 0.38, o.strokeWidth * (hot ? 1 : 0.6));
        for (let arm = 0; arm < set.arms; arm++) {
          if ((k === 0 && arm % accent === 0) !== hot) continue;
          // Whole turns, the two sets opposite ways, so the crossings run in and out.
          const start = phase + (arm / set.arms) * TAU + set.way * t * TAU;
          for (let s = 0; s <= STEPS; s++) {
            const u = s / STEPS;
            const r = inner * Math.exp(grown * u);
            const a = start + set.way * set.wind * grown * wind * u;
            const x = cx + Math.cos(a) * r;
            const y = cy + Math.sin(a) * r;
            if (s === 0) trace.moveTo(x, y);
            else trace.lineTo(x, y);
          }
        }
      });
    }
  },
});
