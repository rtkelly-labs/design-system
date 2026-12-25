import { lerp } from '../kit';
import { cornerArcs, tileAngle, tileField } from '../truchet';
import { defineBackground } from '../types';

const tileSize = (density: number): number => lerp(170, 72, density);
const RINGS = [0.22, 0.53, 0.84];

export const truchetMirrorBackground = defineBackground({
  name: 'truchet-mirror',
  label: 'Truchet Mirror',
  description: 'Mirrored tiles, so arcs meet as butterflies and not as ribbons.',
  family: 'lattice',
  pace: 0.85,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  // A butterfly needs both of its tiles, so fewer are left out than in `truchet-arcs`.
  sample: (o) =>
    tileField(o, tileSize(o.density), { salt: 1409, showChance: 0.94, hotChance: 0.06 + o.density * 0.07 }),
  draw: (pen, tiles, t, o) => {
    const size = tileSize(o.density);
    const span = o.width + o.height;
    for (const tile of tiles) {
      const angle = tileAngle(tile, t, span);
      const tone = ((tile.mirrored ? 1 : 0) + (tile.x + tile.y) / span) / 2;
      const trace = pen.stroke(tone, tile.hot ? 0.95 : 0.4, o.strokeWidth * (tile.hot ? 1.7 : 0.85));
      for (const ring of RINGS) cornerArcs(trace, tile, size, size * ring, angle, tile.mirrored);
    }
  },
});
