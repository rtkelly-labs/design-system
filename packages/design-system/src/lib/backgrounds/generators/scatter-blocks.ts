import { clamp, cycles, lerp, polygon, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const scatterBlocksBackground = defineBackground({
  name: 'scatter-blocks',
  label: 'Scatter Blocks',
  description: 'A tight grid of squares that works loose and falls apart across the frame.',
  family: 'lattice',
  pace: 0.6,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.95, light: 0.95 }, art: { dark: 1, light: 1 } },
  /** After Georg Nees' Schotter, 1968: the same square everywhere, and only the disorder changes. */
  sample: (o) => {
    const rng = seeded(o.seed);
    const size = lerp(84, 38, o.density);
    const cols = Math.ceil(o.width / size);
    const rows = Math.ceil(o.height / size);
    const blocks: {
      x: number;
      y: number;
      loose: number;
      dx: number;
      dy: number;
      turn: number;
      phase: number;
      fill: 'solid' | 'tint' | 'none';
    }[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = (col + 0.5) * size;
        const y = (row + 0.5) * size;
        // Order at the top left and none at the bottom right, held well past half way.
        const along = clamp((x / o.width) * 0.45 + (y / o.height) * 0.75, 0, 1.2);
        const roll = rng();
        blocks.push({
          x,
          y,
          loose: clamp((along - 0.28) / 0.8, 0, 1) ** 1.7 * (1 + o.disorder),
          dx: range(rng, -1, 1),
          dy: range(rng, -1, 1),
          turn: range(rng, -1, 1),
          phase: range(rng, 0, TAU),
          fill: roll < 0.045 ? 'solid' : roll < 0.13 ? 'tint' : 'none',
        });
      }
    }
    return { blocks, size };
  },
  draw: (pen, { blocks: all, size }, t, o) => {
    // Room for it wherever it sways to, so that none comes and goes.
    const blocks = all.filter(
      (b) => pen.room(b.x + b.dx * size * 0.75 * b.loose, b.y + b.dy * size * 0.75 * b.loose) >= size * (0.66 + 0.32 * b.loose),
    );
    const square = (b: (typeof blocks)[number]): number[] => {
      const sway = 1 + 0.3 * swing(t, cycles(b.phase, 2), b.phase);
      const x = b.x + b.dx * size * 0.75 * b.loose * sway;
      const y = b.y + b.dy * size * 0.75 * b.loose * sway;
      const angle = b.turn * 1.1 * b.loose * sway;
      const c = Math.cos(angle) * size * 0.46;
      const s = Math.sin(angle) * size * 0.46;
      return [x - c + s, y - s - c, x + c + s, y + s - c, x + c - s, y + s + c, x - c - s, y - s + c];
    };
    const tone = (b: (typeof blocks)[number]): number => Math.min(1, b.loose);
    for (const b of blocks) if (b.fill === 'tint') polygon(pen.fill(tone(b), 0.2), square(b));
    for (const b of blocks) if (b.fill === 'solid') polygon(pen.fill(tone(b), 0.9), square(b));
    for (const b of blocks) if (b.fill !== 'solid') polygon(pen.stroke(tone(b), 0.42, o.strokeWidth), square(b));
  },
});
