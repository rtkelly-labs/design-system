import { lerp, noise, range, run, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

/** Rows of ground before it repeats. The loop is one pass over all of them. */
const LAP = 40;

export const terrainMeshBackground = defineBackground({
  name: 'terrain-mesh',
  label: 'Terrain Mesh',
  description: 'Flying low over a wireframe landscape, towards a horizon.',
  family: 'terrain',
  pace: 0.35,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cols = Math.round(lerp(34, 62, o.density));
    const seed = Math.floor(range(rng, 1, 9999));
    const ox = range(rng, -40, 40);
    // Height by row and column of ground, sampled once. A frame only looks some of it up.
    // Rows go round a circle in the noise, so the last runs on into the first.
    const ground = Array.from({ length: LAP }, (_, row) => {
      const a = (row / LAP) * TAU;
      return Array.from({ length: cols }, (_, col) => {
        const x = ox + (col / cols) * 7 + 2.4 * Math.cos(a);
        const y = 2.4 * Math.sin(a);
        const h = noise(x, y, seed) * 0.7 + noise(x * 2.1, y * 2.1, seed + 31) * 0.3;
        // Low down the middle and high at the sides: a valley to fly along.
        return h * lerp(0.45, 1.25, Math.min(1, Math.abs(col / (cols - 1) - 0.5) * 2.4));
      });
    });
    return { ground, cols, rows: Math.round(lerp(14, 26, o.density)) };
  },
  draw: (pen, { ground, cols, rows }, t, o) => {
    const horizon = o.height * 0.36;
    const travelled = t * LAP;
    const first = Math.floor(travelled);
    let behind: number[] = [];
    for (let j = 0; j < rows; j++) {
      // 0 at the horizon and 1 under the viewer's feet.
      const depth = (j + (travelled - first)) / rows;
      const near = depth ** 2.1;
      const heights = ground[(((first - j) % LAP) + LAP) % LAP]!;
      const spread = lerp(1.25, 3.4, near) * o.width;
      const relief = lerp(0.05, 0.36, near) * o.height;
      const base = horizon + near * o.height * 0.9;
      const row: number[] = [];
      heights.forEach((h, i) => row.push(o.width / 2 + (i / (cols - 1) - 0.5) * spread, base - h * relief));
      // New rows come up out of nothing at the horizon.
      const seen = Math.min(1, depth * 5);
      if (behind.length) {
        const ties = pen.stroke(depth, 0.34 * seen, o.strokeWidth * 0.5);
        for (let i = 0; i < row.length; i += 2) {
          ties.moveTo(behind[i]!, behind[i + 1]!);
          ties.lineTo(row[i]!, row[i + 1]!);
        }
      }
      const body = pen.face(depth, 0.02 + 0.07 * depth);
      body.moveTo(row[0]!, o.height * 1.4);
      for (let i = 0; i < row.length; i += 2) body.lineTo(row[i]!, row[i + 1]!);
      body.lineTo(row[row.length - 2]!, o.height * 1.4);
      body.closePath();
      run(pen.stroke(depth, (0.25 + 0.5 * depth) * seen, o.strokeWidth * lerp(0.5, 1.1, depth)), row);
      behind = row;
    }
  },
});
