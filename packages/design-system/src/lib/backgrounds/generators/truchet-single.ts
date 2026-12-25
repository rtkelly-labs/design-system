import { lerp } from '../kit';
import { cornerArcs, tileAngle, tileField } from '../truchet';
import { defineBackground } from '../types';

const tileSize = (density: number): number => lerp(150, 68, density);

export const truchetSingleBackground = defineBackground({
  name: 'truchet-single',
  label: 'Truchet Single',
  description: 'One arc to a corner: the classic thin Truchet, all line.',
  family: 'lattice',
  pace: 0.7,
  weight: { backdrop: { dark: 0.9, light: 0.9 }, art: { dark: 1, light: 1 } },
  sample: (o) =>
    tileField(o, tileSize(o.density), { salt: 617, showChance: 0.96, hotChance: 0.05 + o.density * 0.05 }),
  draw: (pen, tiles, t, o) => {
    const size = tileSize(o.density);
    const span = o.width + o.height;
    for (const tile of tiles) {
      const trace = pen.stroke(
        (tile.x + tile.y) / span,
        tile.hot ? 0.95 : 0.55,
        o.strokeWidth * (tile.hot ? 2.2 : 1.1),
        'round',
      );
      cornerArcs(trace, tile, size, size / 2, tileAngle(tile, t, span));
    }
  },
});
