import { chance, intRange, lerp, seeded } from '../kit';
import { cornerArcs, LATEST, type Tile, tileAngle, tilesWithin } from '../truchet';
import { defineBackground } from '../types';

const tileSize = (density: number): number => lerp(128, 52, density);
/** Tiles along one side of the block that is mirrored to make the whole. */
const BLOCK = 4;
const RIBBON = [0.36, 0.5, 0.64];

export const truchetMirrorBackground = defineBackground({
  name: 'truchet-mirror',
  label: 'Truchet Mirror',
  description: 'One small block of arcs mirrored both ways, so the lines close into ornaments.',
  family: 'lattice',
  pace: 0.4,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed + 1409);
    const block = Array.from({ length: BLOCK * BLOCK }, () => ({
      quarter: intRange(rng, 0, 1),
      hot: chance(rng, 0.13),
      at: rng() * LATEST,
    }));
    const size = tileSize(o.density);
    // Outwards from the middle, so a mirror line runs through the centre of the frame.
    const cols = Math.ceil(o.width / 2 / size);
    const rows = Math.ceil(o.height / 2 / size);
    const tiles: (Tile & { mirrored: boolean })[] = [];
    const fold = (i: number): [number, boolean] => {
      const at = i < 0 ? -i - 1 : i;
      const odd = Math.floor(at / BLOCK) % 2 === 1;
      return [odd ? BLOCK - 1 - (at % BLOCK) : at % BLOCK, odd !== i < 0];
    };
    for (let row = -rows; row < rows; row++) {
      for (let col = -cols; col < cols; col++) {
        const [c, flipX] = fold(col);
        const [r, flipY] = fold(row);
        const source = block[r * BLOCK + c]!;
        const mirrored = flipX !== flipY;
        tiles.push({
          x: o.width / 2 + col * size,
          y: o.height / 2 + row * size,
          // A mirror image lies the other way.
          quarter: mirrored ? 1 - source.quarter : source.quarter,
          hot: source.hot,
          at: source.at,
          mirrored,
        });
      }
    }
    return tiles;
  },
  draw: (pen, all, t, o) => {
    const size = tileSize(o.density);
    const tiles = tilesWithin(pen, all, size);
    for (const hot of [false, true]) {
      const trace = pen.stroke(hot ? 1 : 0, hot ? 0.9 : 0.42, o.strokeWidth * (hot ? 1.4 : 0.8));
      for (const tile of tiles) {
        if (tile.hot !== hot) continue;
        const angle = tileAngle(tile, t);
        // And turns the other way, so the symmetry holds while it moves.
        const rest = (tile.quarter * Math.PI) / 2;
        cornerArcs(trace, tile, size, RIBBON, tile.mirrored ? 2 * rest - angle : angle);
      }
    }
  },
});
