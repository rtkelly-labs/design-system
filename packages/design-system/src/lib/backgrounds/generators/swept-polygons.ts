import { centre, lerp, line, polygon, range, seeded, swing, TAU } from '../kit';
import { farCorner } from '../sunflower';
import { defineBackground } from '../types';

const SIDES = 7;
/** A multiple of the sides, so a seventh of a turn lands every line on another. */
const SWEEPS = 119;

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
  description: 'Nested heptagons joined by fine lines, twisting against each other into moire.',
  family: 'radial',
  pace: 0.35,
  density: 0.55,
  strokeWidth: 1,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(5, 9, o.density));
    const way = rng() < 0.5 ? -1 : 1;
    return Array.from({ length: count }, (_, i) => ({
      radius: 0.14 * (1.12 / 0.14) ** (i / (count - 1)),
      // Each is turned from the last by less than half a side. Turned right round,
      // the lines between two would all cross at one bright point.
      twist: way * (i % 2 ? 1 : -1) * range(rng, 0.25, 0.5),
      phase: range(rng, 0, TAU),
    }));
  },
  draw: (pen, rings, t, o) => {
    const [cx, cy] = centre(o);
    const reach = farCorner(cx, cy, o.width, o.height);
    const last = Math.max(1, rings.length - 1);
    const turns = rings.map((ring) => (t * TAU) / SIDES + ring.twist + 0.3 * swing(t, 1, ring.phase));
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
