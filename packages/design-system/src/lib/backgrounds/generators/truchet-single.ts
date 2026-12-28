import { lerp } from '../kit';
import { cornerArcs, tileAngle, tileField, tilesWithin } from '../truchet';
import { defineBackground } from '../types';

const tileSize = (density: number): number => lerp(120, 48, density);

export const truchetSingleBackground = defineBackground({
  name: 'truchet-single',
  label: 'Truchet Single',
  description: 'The classic Truchet: one line, wandering and closing into loops.',
  family: 'lattice',
  pace: 0.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => tileField(o, tileSize(o.density), 617, 0.04 + o.density * 0.05),
  draw: (pen, all, t, o) => {
    const size = tileSize(o.density);
    const tiles = tilesWithin(pen, all, size);
    const span = o.width + o.height;
    for (const hot of [false, true]) {
      for (const tile of tiles) {
        if (tile.hot !== hot) continue;
        const trace = pen.stroke((tile.x + tile.y) / span, hot ? 0.95 : 0.5, o.strokeWidth * (hot ? 2.2 : 1.1));
        cornerArcs(trace, tile, size, [0.5], tileAngle(tile, t));
      }
    }
  },
});
