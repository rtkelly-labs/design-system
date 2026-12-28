import { chance, disorderAt, fits, intRange, lerp, line, polygon, range, scramble, seeded } from '../kit';
import { defineBackground } from '../types';

export const isoGridBackground = defineBackground({
  name: 'iso-grid',
  label: 'Iso Grid',
  description: 'An isometric floor with packets running along its lanes, a tile at a time.',
  family: 'isometric',
  pace: 0.5,
  weight: { backdrop: { dark: 0.95, light: 1 }, art: { dark: 1, light: 0.9 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const width = lerp(112, 48, o.density);
    const cols = Math.ceil(o.width / width) + Math.ceil(o.height / (width * 0.58)) + 2;
    // One in three lanes carries something, so a packet has empty floor either side.
    const lanes: { lane: number; way: 1 | -1; packets: { at: number; length: number }[]; along: boolean }[] = [];
    for (const along of [true, false]) {
      for (let lane = -cols; lane < cols; lane++) {
        if (!chance(rng, 0.3)) continue;
        lanes.push({
          lane,
          along,
          way: chance(rng, 0.5) ? 1 : -1,
          packets: Array.from({ length: intRange(rng, 1, 3) }, () => ({ at: range(rng, 0, 1), length: intRange(rng, 1, 4) })),
        });
      }
    }
    return { width, cols, lanes };
  },
  draw: (pen, { width, cols, lanes }, t, o) => {
    const w = width / 2;
    const h = width * 0.29;
    const place = (col: number, row: number): [number, number] => [o.width / 2 + (col - row) * w, o.height / 2 + (col + row) * h];
    // The floor is two sets of lines, not a diamond a tile.
    const floor = pen.stroke(0, 0.26, o.strokeWidth * 0.5);
    const run = o.height / 2 + h;
    const spread = Math.ceil((o.width / 2 + (run * w) / h) / width) + 1;
    for (let i = -spread; i <= spread; i++) {
      const x = o.width / 2 + i * width;
      line(floor, x - (run * w) / h, -h, x + (run * w) / h, o.height + h);
      line(floor, x + (run * w) / h, -h, x - (run * w) / h, o.height + h);
    }
    for (const bright of [false, true]) {
      for (const { lane, along, way, packets } of lanes) {
        for (const packet of packets) {
          // Lands on whole tiles only: it is there, and then it is on the next.
          const head = Math.floor((packet.at + way * t) * cols * 2);
          for (let k = 0; k < packet.length; k++) {
            if ((k === 0) !== bright) continue;
            const at = ((((head - way * k) % (cols * 2)) + cols * 2) % (cols * 2)) - cols;
            const [x, y] = along ? place(at, lane) : place(lane, at);
            if (x < -width || y < -width || x > o.width + width || y > o.height + width) continue;
            const chaos = disorderAt(o, y) * w;
            const cx = x + chaos * scramble(at, lane, 3);
            const cy = y + chaos * scramble(at, lane, 4);
            const tile = [cx, cy - h, cx + w, cy, cx, cy + h, cx - w, cy];
            if (fits(pen, tile)) polygon(pen.fill(x / o.width, bright ? 0.85 : 0.34 - 0.07 * k), tile);
          }
        }
      }
    }
  },
});
