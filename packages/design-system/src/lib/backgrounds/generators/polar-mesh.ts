import { centre, farCorner, lerp, noise, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

/** Rings of tunnel before it repeats. */
const LAP = 30;
/** How far a dent moves the wire, as a share of the ring's radius from the deepest to the highest. */
const DENT = 0.55;
/** A ring is dropped once it is off the frame, and its deepest dent has to be off it too, with some to spare. */
const OVERSCAN = 1.02 / (1 - DENT / 2);

export const polarMeshBackground = defineBackground({
  name: 'polar-mesh',
  label: 'Polar Mesh',
  description: 'Down a dented tunnel of wire, its rings coming out of the dark.',
  family: 'radial',
  pace: 0.3,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const spokes = Math.round(lerp(28, 64, o.density));
    const seed = Math.floor(range(rng, 1, 9999));
    const ox = range(rng, -40, 40);
    // Sampled round the ring and round the lap, so neither has a seam.
    const dents = Array.from({ length: LAP }, (_, ring) => {
      const lap = (ring / LAP) * TAU;
      return Array.from({ length: spokes }, (_, i) => {
        const a = (i / spokes) * TAU;
        return noise(ox + 1.3 * Math.cos(a) + 1.7 * Math.cos(lap), 1.3 * Math.sin(a) + 1.7 * Math.sin(lap), seed) - 0.5;
      });
    });
    return { dents, spokes, turn: range(rng, 0, TAU), rings: Math.round(lerp(12, 24, o.density)) };
  },
  draw: (pen, { dents, spokes, turn, rings }, t, o) => {
    const [cx, cy] = centre(o);
    const inner = Math.min(o.width, o.height) * 0.07;
    // Each ring is a fixed ratio larger than the last, which is what depth looks like head on.
    const ratio = (farCorner(cx, cy, o.width, o.height) * OVERSCAN) / inner;
    const travelled = t * LAP;
    const first = Math.floor(travelled);
    let behind: number[] = [];
    for (let j = 0; j <= rings; j++) {
      const depth = (j + travelled - first) / rings;
      const base = inner * ratio ** depth;
      const ring = dents[(((first - j) % LAP) + LAP) % LAP]!;
      const points: number[] = [];
      ring.forEach((dent, i) => {
        const a = turn + (i / spokes) * TAU;
        const r = base * (1 + dent * DENT);
        points.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      });
      const seen = Math.min(1, depth * 4);
      if (behind.length) {
        const ties = pen.stroke(depth, 0.3 * seen, o.strokeWidth * 0.5);
        for (let i = 0; i < points.length; i += 2) {
          ties.moveTo(behind[i]!, behind[i + 1]!);
          ties.lineTo(points[i]!, points[i + 1]!);
        }
      }
      const trace = pen.stroke(depth, (0.35 + 0.35 * depth) * seen, o.strokeWidth * lerp(0.5, 1.1, depth));
      trace.moveTo(points[0]!, points[1]!);
      for (let i = 2; i < points.length; i += 2) trace.lineTo(points[i]!, points[i + 1]!);
      trace.closePath();
      behind = points;
    }
  },
});
