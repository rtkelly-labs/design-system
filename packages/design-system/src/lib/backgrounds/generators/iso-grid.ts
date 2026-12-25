import { chance, cycles, disorderAt, lerp, polygon, scramble, seeded, swing } from '../kit';
import { defineBackground } from '../types';

export const isoGridBackground = defineBackground({
  name: 'iso-grid',
  label: 'Iso Grid',
  description: 'A lattice of diamonds that breathe, some of them filled.',
  family: 'isometric',
  weight: { backdrop: { dark: 1, light: 0.5 }, art: { dark: 1, light: 0.5 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const width = lerp(120, 68, o.density);
    const height = width * 0.58;
    const cells: { x: number; y: number; flare: boolean; filled: boolean }[] = [];
    for (let row = -1; row * height * 0.5 < o.height + height; row++) {
      for (let col = -1; col * width < o.width + width; col++) {
        const flare = chance(rng, 0.05 + o.density * 0.1);
        const filled = flare ? false : chance(rng, 0.12);
        const x = col * width + (row % 2 ? width / 2 : 0);
        const y = (row * height) / 2;
        const chaos = disorderAt(o, y);
        cells.push({
          x: x + chaos * width * 0.5 * scramble(x, y, 3),
          y: y + chaos * height * 0.5 * scramble(x, y, 4),
          flare,
          filled,
        });
      }
    }
    return cells;
  },
  draw: (pen, cells, t, o) => {
    const width = lerp(120, 52, o.density);
    for (const c of cells) {
      const s = 1 + 0.3 * swing(t, cycles(c.x + c.y, 2), (c.x - c.y) * 0.01);
      const w = (width / 2) * s;
      const h = ((width * 0.58) / 2) * s;
      const diamond = [c.x, c.y - h, c.x + w, c.y, c.x, c.y + h, c.x - w, c.y];
      const tone = (c.x / o.width + c.y / o.height) / 2;
      if (c.flare || c.filled) polygon(pen.fill(tone, c.flare ? 0.85 : 0.22), diamond);
      polygon(pen.stroke(tone, 0.36, o.strokeWidth), diamond);
    }
  },
});
