import { cube, isoCell } from '../iso';
import { chance, cycles, lerp, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const isoBlocksBackground = defineBackground({
  name: 'iso-blocks',
  label: 'Iso Blocks',
  description: 'A plan of separate blocks at even height, with a few landmarks.',
  family: 'isometric',
  pace: 0.8,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.9, light: 0.55 }, art: { dark: 1, light: 0.6 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const cols = Math.round(lerp(5, 11, o.density));
    const rows = Math.round(lerp(7, 15, o.density));
    const blocks: { col: number; row: number; height: number; depth: number; phase: number }[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const height = range(rng, 0.74, 1.02);
        const landmark = chance(rng, 0.1);
        const phase = range(rng, 0, TAU);
        if (chance(rng, 0.16)) continue;
        blocks.push({
          col,
          row,
          height: height + (landmark ? 0.55 : 0),
          depth: (col + row) / Math.max(1, cols + rows - 2),
          phase,
        });
      }
    }
    return { blocks: blocks.sort((a, b) => a.row + a.col - (b.row + b.col)), cols, rows };
  },
  draw: (pen, { blocks, cols, rows }, t, o) => {
    const cell = isoCell(lerp(96, 58, o.density));
    const pitchX = cell.halfWidth * 1.65;
    const pitchY = cell.halfHeight * 1.65;
    const left = o.width / 2 - ((cols - rows) / 2) * pitchX;
    const top = o.height * 0.56 - ((cols + rows - 2) / 2) * pitchY;
    for (const b of blocks) {
      const lift = 1 + 0.26 * swing(t, cycles(b.height, 2), b.phase + (b.col + b.row) * 0.4);
      cube(pen, cell, left + (b.col - b.row) * pitchX, top + (b.col + b.row) * pitchY, b.height * cell.unit * lift, {
        faceTone: b.depth,
        faceTint: 0.1 + 0.16 * b.depth,
        capTone: b.depth,
        capAlpha: 0.1 + 0.34 * b.depth,
        edgeTone: b.depth,
        edgeAlpha: 0.28 + 0.42 * b.depth,
        edgeWidth: o.strokeWidth,
      });
    }
  },
});
