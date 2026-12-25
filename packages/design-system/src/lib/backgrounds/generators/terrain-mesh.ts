import { cycles, lerp, noise, range, run, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const terrainMeshBackground = defineBackground({
  name: 'terrain-mesh',
  label: 'Terrain Mesh',
  description: 'A landscape drawn as a wireframe, near ground hiding far.',
  family: 'terrain',
  weight: { backdrop: { dark: 0.8, light: 0.8 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cols = Math.round(lerp(30, 54, o.density));
    const rows = Math.round(lerp(12, 20, o.density));
    const ox = range(rng, -40, 40);
    const oy = range(rng, -40, 40);
    const seed = Math.floor(range(rng, 1, 9999));
    const spanRoll = rng();
    const driftRoll = rng();
    return {
      cols,
      ox,
      oy,
      seed,
      span: lerp(1, 1.6, spanRoll),
      drift: cycles(driftRoll, 2),
      swayCycles: cycles(spanRoll, 2),
      sway: Array.from({ length: rows }, () => range(rng, 0, TAU)),
    };
  },
  draw: (pen, m, t, o) => {
    const rows = m.sway.length;
    let behind: number[] = [];
    m.sway.forEach((phase, j) => {
      const depth = rows === 1 ? 1 : j / (rows - 1);
      const base = o.height * (0.3 + 0.66 * depth ** 1.55);
      const halfWidth = o.width * lerp(0.42, 0.72, depth);
      const relief = o.height * lerp(0.07, 0.26, depth);
      const shift = 14 * swing(t, m.swayCycles, phase);
      const row: number[] = [];
      for (let i = 0; i < m.cols; i++) {
        const u = i / (m.cols - 1);
        const angle = (u / m.span) * TAU + t * TAU * m.drift;
        const nx = m.ox + 0.92 * Math.cos(angle);
        const ny = m.oy + 0.92 * Math.sin(angle) + j * 0.3;
        const h = noise(nx, ny, m.seed) * 0.68 + noise(nx * 2, ny * 2, m.seed + 31) * 0.32;
        row.push(o.width * 0.5 + (u - 0.5) * 2 * halfWidth + shift, base - h * relief);
      }
      if (j > 0) {
        const ties = pen.stroke(depth, lerp(0.12, 0.42, depth), o.strokeWidth * 0.35);
        for (let i = 0; i < row.length; i += 2) {
          ties.moveTo(behind[i]!, behind[i + 1]!);
          ties.lineTo(row[i]!, row[i + 1]!);
        }
      }
      // Filling each row down to the edge, back row first, hides what is behind it.
      const body = pen.face(depth, lerp(0.02, 0.12, depth));
      body.moveTo(-o.width * 0.2, o.height);
      body.lineTo(-o.width * 0.2, row[1]!);
      for (let i = 0; i < row.length; i += 2) body.lineTo(row[i]!, row[i + 1]!);
      body.lineTo(o.width * 1.2, row[row.length - 1]!);
      body.lineTo(o.width * 1.2, o.height);
      body.closePath();
      run(pen.stroke(depth, lerp(0.2, 0.9, depth), o.strokeWidth * lerp(0.4, 1.15, depth)), row);
      behind = row;
    });
  },
});
