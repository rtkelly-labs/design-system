import { lerp } from '../kit';
import { cornerArcs, tileAngle, tileField, tilesWithin } from '../truchet';
import { defineBackground } from '../types';

const tileSize = (density: number): number => lerp(150, 58, density);
/** Close enough to the middle that the two corners' arcs never cross. */
const RIBBON = [0.36, 0.5, 0.64];

export const truchetArcsBackground = defineBackground({
  name: 'truchet-arcs',
  label: 'Truchet Arcs',
  description: 'Triple-line ribbons looping across the frame, rerouted as tiles turn.',
  family: 'lattice',
  pace: 0.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => tileField(o, tileSize(o.density), 0, 0.05 + o.density * 0.06),
  draw: (pen, all, t, o) => {
    const size = tileSize(o.density);
    const tiles = tilesWithin(pen, all, size);
    const span = o.width + o.height;
    for (const hot of [false, true]) {
      for (const tile of tiles) {
        if (tile.hot !== hot) continue;
        const trace = pen.stroke((tile.x + tile.y) / span, hot ? 0.95 : 0.45, o.strokeWidth * (hot ? 1.6 : 0.8));
        cornerArcs(trace, tile, size, RIBBON, tileAngle(tile, t));
      }
    }
  },
});
