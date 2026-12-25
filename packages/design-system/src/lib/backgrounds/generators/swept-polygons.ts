import { centre, lerp, line, polygon, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const SIDES = 7;
const SWEEPS = 120;

/** A point `s` of the way round a turned polygon, about the origin. */
function rim(s: number, turn: number, r: number): [number, number] {
  const u = s * SIDES;
  const side = Math.floor(u);
  const a0 = turn + (side * TAU) / SIDES;
  const a1 = a0 + TAU / SIDES;
  return [lerp(Math.cos(a0), Math.cos(a1), u - side) * r, lerp(Math.sin(a0), Math.sin(a1), u - side) * r];
}

export const sweptPolygonsBackground = defineBackground({
  name: 'swept-polygons',
  label: 'Swept Polygons',
  description: 'Nested heptagons joined by fine lines that twist into moire.',
  family: 'radial',
  pace: 0.4,
  density: 0.55,
  strokeWidth: 1,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(4, 7, o.density));
    return Array.from({ length: count }, (_, i) => {
      rng();
      return {
        radius: lerp(0.22, 1, (i / (count - 1)) ** 0.85),
        phase: range(rng, 0, TAU),
        spin: i % 2 ? -1 : 1,
      };
    });
  },
  draw: (pen, rings, t, o) => {
    const [cx, cy] = centre(o);
    const reach = Math.min(o.width, o.height) * 0.6;
    const last = Math.max(1, rings.length - 1);
    const turns = rings.map((ring) => ring.phase + t * TAU * ring.spin);
    rings.forEach((ring, i) => {
      const r = ring.radius * reach;
      const corners: number[] = [];
      for (let v = 0; v < SIDES; v++) {
        const a = turns[i]! + (v * TAU) / SIDES;
        corners.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      polygon(pen.stroke(i / last, 0.55, o.strokeWidth), corners);
      const outer = rings[i + 1];
      if (!outer) return;
      const sweep = pen.stroke((i + 0.5) / last, 0.18, o.strokeWidth * 0.6);
      for (let k = 0; k < SWEEPS; k++) {
        const [ax, ay] = rim(k / SWEEPS, turns[i]!, r);
        const [bx, by] = rim(k / SWEEPS, turns[i + 1]!, outer.radius * reach);
        line(sweep, cx + ax, cy + ay, cx + bx, cy + by);
      }
    });
  },
});
