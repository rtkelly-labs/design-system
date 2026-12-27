import { drawCubes, isoCell } from '../iso';
import { centre, clamp, lerp, line, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 5;

export const cubeHelixBackground = defineBackground({
  name: 'cube-helix',
  label: 'Cube Helix',
  description: 'A double helix of cubes turning across the frame, the far side dim.',
  family: 'isometric',
  pace: 0.35,
  strokeWidth: 1.2,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 0.9 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    return { rungs: Math.round(lerp(22, 46, o.density)), coils: range(rng, 1.6, 2.2), slope: range(rng, 0.1, 0.24), phase: range(rng, 0, TAU) };
  },
  draw: (pen, { rungs, coils, slope, phase }, t, o) => {
    const [cx, cy] = centre(o);
    const length = Math.hypot(o.width, o.height) * 1.15;
    const orbit = Math.min(o.width, o.height) * 0.3;
    const c = Math.cos(slope);
    const s = Math.sin(slope);
    const size = (length / rungs) * 1.05;
    const beads = Array.from({ length: rungs * 2 }, (_, i) => {
      const u = (Math.floor(i / 2) + 0.5) / rungs - 0.5;
      const a = u * TAU * coils + (i % 2) * Math.PI + phase + t * TAU;
      const along = u * length;
      const off = Math.sin(a) * orbit;
      return { x: cx + along * c - off * s, y: cy + along * s + off * c, depth: (Math.cos(a) + 1) / 2 };
    });
    const rung = pen.stroke(0.5, 0.2, o.strokeWidth * 0.7);
    for (let i = 0; i < beads.length; i += 2) line(rung, beads[i]!.x, beads[i]!.y, beads[i + 1]!.x, beads[i + 1]!.y);
    const inks = Array.from({ length: LEVELS }, (_, i) => {
      const u = i / (LEVELS - 1);
      return { tone: u, left: 0.06 + 0.2 * u, right: 0.03 + 0.07 * u, cap: 0.1 + 0.65 * u, edge: 0.2 + 0.4 * u, edgeWidth: o.strokeWidth * 0.8 };
    });
    for (const b of beads.sort((p, q) => p.depth - q.depth)) {
      const full = size * lerp(0.6, 1.15, b.depth);
      // They travel, so one shrinks as it nears the words and does not blink out.
      const width = Math.min(full, pen.room(b.x, b.y) * 1.5);
      if (width < full * 0.2) continue;
      const cell = isoCell(width);
      const height = cell.halfWidth * 1.15;
      drawCubes(pen, cell, [{ x: b.x, y: b.y + height / 2 + cell.halfHeight, height, level: Math.floor(clamp(b.depth, 0, 0.999) * LEVELS) }], inks);
    }
  },
});
