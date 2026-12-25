import { lerp, range, type Rng, seeded } from '../kit';
import { defineBackground } from '../types';

/** One range's outline, as heights at even steps round a loop wider than the frame. */
function profile(rng: Rng, peaks: number): number[] {
  // Straight lines between random heights, broken three times over. Curves make hills.
  let points = Array.from({ length: peaks }, (_, i) => (i % 2 ? range(rng, 0.6, 1) : range(rng, 0, 0.4)));
  for (let rough = 0.16; rough > 0.03; rough /= 2) {
    points = points.flatMap((p, i) => {
      const next = points[(i + 1) % points.length]!;
      return [p, lerp(p, next, range(rng, 0.35, 0.65)) + range(rng, -rough, rough)];
    });
  }
  return points;
}

export const ridgelineBackground = defineBackground({
  name: 'ridgeline',
  label: 'Ridgeline',
  description: 'Ranges of angular mountains, the near ones sliding past the far.',
  family: 'terrain',
  pace: 0.15,
  density: 0.55,
  weight: { backdrop: { dark: 0.85, light: 0.85 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(3, 8, o.density));
    return Array.from({ length: count }, (_, i) => {
      const depth = i / Math.max(1, count - 1);
      return {
        depth,
        base: lerp(0.5, 1.02, depth),
        relief: lerp(0.2, 0.34, depth),
        // Near ranges are broader and, over the same loop, travel further.
        length: lerp(1.25, 2.2, depth),
        heights: profile(rng, 2 * Math.round(lerp(5, 4, depth))),
      };
    });
  },
  draw: (pen, ridges, t, o) => {
    for (const r of ridges) {
      const step = (r.length * o.width) / r.heights.length;
      const travelled = t * r.heights.length;
      const first = Math.floor(travelled);
      const points: number[] = [];
      for (let i = 0; (i - 1) * step <= o.width; i++) {
        const h = r.heights[(first + i) % r.heights.length]!;
        points.push((i - (travelled - first)) * step, (r.base - h * r.relief) * o.height);
      }
      const body = pen.face(r.depth, 0.04 + r.depth * 0.13);
      body.moveTo(points[0]!, o.height);
      for (let i = 0; i < points.length; i += 2) body.lineTo(points[i]!, points[i + 1]!);
      body.lineTo(points[points.length - 2]!, o.height);
      body.closePath();
      const crest = pen.stroke(r.depth, 0.3 + r.depth * 0.55, o.strokeWidth * (0.5 + r.depth * 0.7));
      crest.moveTo(points[0]!, points[1]!);
      for (let i = 2; i < points.length; i += 2) crest.lineTo(points[i]!, points[i + 1]!);
    }
  },
});
