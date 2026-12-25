import { lerp } from '../kit';
import { cornerArcs, tileAngle, tileField } from '../truchet';
import { defineBackground } from '../types';

const tileSize = (density: number): number => lerp(120, 46, density);
const RINGS = [0.16, 0.53, 0.9];

export const truchetArcsBackground = defineBackground({
  name: 'truchet-arcs',
  label: 'Truchet Arcs',
  description: 'Tiles of nested quarter arcs that turn, so long ribbons form and break.',
  family: 'lattice',
  weight: { backdrop: { dark: 0.8, light: 0.8 }, art: { dark: 1, light: 1 } },
  sample: (o) => tileField(o, tileSize(o.density), { showChance: 0.9, hotChance: 0.07 + o.density * 0.08 }),
  draw: (pen, tiles, t, o) => {
    const size = tileSize(o.density);
    const span = o.width + o.height;
    for (const tile of tiles) {
      const angle = tileAngle(tile, t, span);
      const trace = pen.stroke((tile.x + tile.y) / span, tile.hot ? 0.98 : 0.62, o.strokeWidth * (tile.hot ? 2.2 : 1.05));
      for (const ring of RINGS) cornerArcs(trace, tile, size, size * ring, angle);
    }
  },
});
