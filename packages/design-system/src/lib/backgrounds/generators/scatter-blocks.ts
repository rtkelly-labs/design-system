import { cycles, intRange, lerp, polygon, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const scatterBlocksBackground = defineBackground({
  name: 'scatter-blocks',
  label: 'Scatter Blocks',
  description: 'Loose squares at odd angles, outlined to solid.',
  family: 'lattice',
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    return Array.from({ length: Math.round(lerp(14, 76, o.density)) }, () => ({
      x: range(rng, 0, o.width),
      y: range(rng, 0, o.height),
      size: range(rng, 8, 46),
      turn: intRange(rng, 0, 45),
      roll: rng(),
    }));
  },
  draw: (pen, blocks, t, o) => {
    for (const b of blocks) {
      const k = cycles(b.size, 2);
      const phase = b.roll * TAU;
      const reach = 11.2;
      const half = b.size / 2;
      const x = b.x + half + reach * swing(t, k, phase);
      const y = b.y + half + reach * swing(t, k, phase + Math.PI / 2);
      const angle = ((b.turn + (b.roll < 0.5 ? 40 : -40) * swing(t, k, phase)) * Math.PI) / 180;
      const c = Math.cos(angle) * half;
      const s = Math.sin(angle) * half;
      const tone = (b.size - 8) / 38;
      const trace =
        b.roll < 0.18
          ? pen.fill(tone, 0.95)
          : b.roll < 0.5
            ? pen.fill(tone, 0.22)
            : pen.stroke(tone, 0.5, o.strokeWidth);
      polygon(trace, [x - c + s, y - s - c, x + c + s, y + s - c, x + c - s, y + s + c, x - c - s, y - s + c]);
    }
  },
});
