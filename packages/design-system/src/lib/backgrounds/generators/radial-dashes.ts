import { centre, farCorner, lerp, line, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 6;

export const radialDashesBackground = defineBackground({
  name: 'radial-dashes',
  label: 'Radial Dashes',
  description: 'Rings of short ticks with a beam going round them, like a radar screen.',
  family: 'radial',
  pace: 0.8,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const inner = Math.min(o.width, o.height) * 0.2;
    const gap = lerp(52, 28, o.density);
    const ticks: { angle: number; r: number; half: number; echo: number }[] = [];
    for (let ring = 0, r = inner; r < farCorner(cx, cy, o.width, o.height) + gap; r += gap, ring++) {
      const count = Math.round((TAU * r) / lerp(34, 22, o.density));
      for (let k = 0; k < count; k++) {
        const angle = ((k + (ring % 2) * 0.5) / count) * TAU;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (x < -gap || y < -gap || x > o.width + gap || y > o.height + gap) continue;
        // Some ticks hold the light for longer, as things on a radar do.
        ticks.push({ angle, r, half: gap * 0.26, echo: rng() < 0.08 ? range(rng, 2, 3) : 1 });
      }
    }
    return { ticks, start: range(rng, 0, TAU), far: farCorner(cx, cy, o.width, o.height) };
  },
  // Every tick stays where it is. The beam is only how lately each was lit.
  draw: (pen, { ticks, start, far }, t, o) => {
    const [cx, cy] = centre(o);
    const beam = start + t * TAU;
    const levels: (typeof ticks)[] = Array.from({ length: LEVELS }, () => []);
    for (const tick of ticks) {
      const since = ((((beam - tick.angle) % TAU) + TAU) % TAU) / TAU;
      levels[Math.min(LEVELS - 1, Math.floor(Math.exp((-since * 5.5) / tick.echo) * LEVELS))]!.push(tick);
    }
    levels.forEach((lit, i) => {
      const u = i / (LEVELS - 1);
      const trace = pen.stroke(1 - u, 0.24 + 0.66 * u, o.strokeWidth * (0.7 + 0.7 * u));
      for (const { angle, r, half } of lit) {
        const ux = Math.cos(angle);
        const uy = Math.sin(angle);
        const long = half * (1 + (0.4 * r) / far);
        if (pen.room(cx + ux * r, cy + uy * r) < long) continue;
        line(trace, cx + ux * (r - long), cy + uy * (r - long), cx + ux * (r + long), cy + uy * (r + long));
      }
    });
  },
});
