import { chance, fits, lerp, pick, polygon, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const DISC = Array.from({ length: 44 }, (_, i): [number, number] => [
  Math.cos((i / 44) * TAU),
  Math.sin((i / 44) * TAU),
]);

/** A disc cut to a box: the outline clipped against each side in turn. */
function discInBox(cx: number, cy: number, r: number, x0: number, y0: number, side: number): number[] {
  let shape = DISC.map(([x, y]): [number, number] => [cx + x * r, cy + y * r]);
  for (const [axis, limit, sign] of [
    [0, x0, 1],
    [0, x0 + side, -1],
    [1, y0, 1],
    [1, y0 + side, -1],
  ] as const) {
    const kept: [number, number][] = [];
    shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length]!;
      const inP = (p[axis] - limit) * sign >= 0;
      const inQ = (q[axis] - limit) * sign >= 0;
      if (inP) kept.push(p);
      if (inP !== inQ) {
        const f = (limit - p[axis]) / (q[axis] - p[axis]);
        kept.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      }
    });
    shape = kept;
  }
  return shape.flat();
}

export const cellMaskBackground = defineBackground({
  name: 'cell-mask',
  label: 'Cell Mask',
  description: 'A wall of windows, a disc passing behind each like the phases of a moon.',
  family: 'lattice',
  pace: 0.5,
  weight: { backdrop: { dark: 0.85, light: 0.8 }, art: { dark: 1, light: 0.9 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const pitch = lerp(150, 64, o.density);
    const cols = Math.ceil(o.width / pitch);
    const rows = Math.ceil(o.height / pitch);
    // Centred, so the margins match.
    const left = (o.width - cols * pitch) / 2;
    const top = (o.height - rows * pitch) / 2;
    return {
      side: pitch * 0.86,
      cells: Array.from({ length: cols * rows }, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const roll = rng();
        return {
          x: left + (col + 0.07) * pitch,
          y: top + (row + 0.07) * pitch,
          tone: (col / cols + row / rows) / 2,
          // A quarter turn at a time, so every edge the disc crosses is a window's.
          heading: pick(rng, [0, 1, 2, 3]),
          // Neighbours are close in phase, so the light moves over the wall as one.
          phase: (col * 0.6 + row) / (cols * 0.6 + rows) + range(rng, -0.09, 0.09),
          kind: roll < 0.12 ? 2 : chance(rng, 0.5) ? 1 : 0,
        };
      }),
    };
  },
  draw: (pen, { side, cells: all }, t, o) => {
    const window = (c: { x: number; y: number }): number[] => [c.x, c.y, c.x + side, c.y, c.x + side, c.y + side, c.x, c.y + side];
    const cells = all.filter((c) => fits(pen, window(c)));
    for (const c of cells) polygon(pen.stroke(c.tone, 0.16, 1), window(c));
    for (const kind of [0, 1, 2]) {
      for (const c of cells) {
        if (c.kind !== kind) continue;
        // Swings between half out of the window and nearly filling it, and never leaves it empty.
        const off = side * (0.42 + 0.3 * Math.sin((c.phase - t) * TAU));
        const [ux, uy] = [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ][c.heading] as [number, number];
        const shape = discInBox(c.x + side / 2 + ux * off, c.y + side / 2 + uy * off, side * 0.5, c.x, c.y, side);
        if (shape.length < 6) continue;
        const trace =
          kind === 2
            ? pen.fill(c.tone, 0.8)
            : kind === 1
              ? pen.fill(c.tone, 0.24)
              : pen.stroke(c.tone, 0.42, o.strokeWidth * 0.7);
        polygon(trace, shape);
      }
    }
  },
});
