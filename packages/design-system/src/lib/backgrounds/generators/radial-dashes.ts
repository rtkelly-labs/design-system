import { centre, chance, lerp, line, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const radialDashesBackground = defineBackground({
  name: 'radial-dashes',
  label: 'Radial Dashes',
  description: 'A dense band of short radial ticks, with the middle left open.',
  family: 'radial',
  pace: 0.7,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const reach = Math.min(o.width, o.height) * 0.62;
    const rings = Math.round(lerp(5, 10, o.density));
    const dashes: { angle: number; r: number; half: number; tone: number; phase: number; hot: boolean }[] = [];
    for (let i = 0; i < rings; i++) {
      const at = lerp(0.42, 1.12, (i / (rings - 1)) ** 0.6);
      const phase = range(rng, 0, TAU);
      const offset = range(rng, 0, TAU);
      const count = Math.max(6, Math.round((TAU * at * reach) / lerp(34, 28, o.density)));
      for (let k = 0; k < count; k++) {
        dashes.push({
          angle: offset + (k / count) * TAU,
          r: at * reach,
          half: reach * range(rng, 0.028, 0.05),
          tone: (at - 0.42) / 0.7,
          phase,
          hot: chance(rng, 0.07 + o.density * 0.08),
        });
      }
    }
    return { dashes, reach };
  },
  draw: (pen, { dashes, reach }, t, o) => {
    const [cx, cy] = centre(o);
    for (const d of dashes) {
      const a = d.angle + ((0.11 * reach) / d.r) * swing(t, 1, d.phase);
      const r = d.r * (1 + 0.045 * Math.sin(d.angle * 4 + t * TAU * 2));
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      line(
        pen.stroke(d.tone, d.hot ? 0.92 : 0.34, o.strokeWidth * (d.hot ? 2.4 : 1)),
        cx + ux * (r - d.half),
        cy + uy * (r - d.half),
        cx + ux * (r + d.half),
        cy + uy * (r + d.half),
      );
    }
  },
});
