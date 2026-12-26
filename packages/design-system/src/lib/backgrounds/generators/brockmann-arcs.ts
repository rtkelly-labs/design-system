import { centre, intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

/** Every arc begins and ends on one of these, so ends line up across bands. */
const STOPS = 32;
/** Turns made in a loop, each a quarter, with a rest after it. */
const MOVES = 4;

export const brockmannArcsBackground = defineBackground({
  name: 'brockmann-arcs',
  label: 'Brockmann Arcs',
  description: 'A few great arcs, each band twice the last, set off-centre like the concert posters.',
  family: 'radial',
  pace: 0.35,
  weight: { backdrop: { dark: 0.45, light: 0.4 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const bands = Math.round(lerp(4, 6, o.density));
    let edge = 0.13;
    let width = 0.022;
    return Array.from({ length: bands }, (_, i) => {
      const band = { r: edge + width / 2, width, arcs: [] as { from: number; to: number; alpha: number }[] };
      edge += width * 1.35;
      width *= 1.85;
      let at = intRange(rng, 0, STOPS - 1);
      for (let left = STOPS; left > 6; ) {
        const long = Math.min(left - 3, intRange(rng, 5, 13));
        // Three flat strengths: a poster's hierarchy is stepped.
        band.arcs.push({ from: at, to: at + long, alpha: [0.95, 0.5, 0.2][(band.arcs.length + i) % 3]! });
        const gap = intRange(rng, 2, 6);
        at += long + gap;
        left -= long + gap;
      }
      return { ...band, way: i % 2 ? -1 : 1, delay: range(rng, 0, 0.35) };
    });
  },
  draw: (pen, bands, t, o) => {
    const [mx, my] = centre(o);
    const cx = mx - o.width * 0.13;
    const cy = my + o.height * 0.1;
    const reach = Math.max(o.width, o.height);
    for (const band of bands) {
      // Turns a quarter at a time and rests between, each band a moment after the last.
      const move = t * MOVES;
      const f = Math.min(1, Math.max(0, ((move % 1) - band.delay) / 0.5));
      const turn = (band.way * TAU * (Math.floor(move) + f * f * (3 - 2 * f))) / MOVES;
      for (const arc of band.arcs) {
        const from = (arc.from / STOPS) * TAU + turn;
        const trace = pen.stroke(band.r / 1.1, arc.alpha, band.width * reach);
        trace.moveTo(cx + Math.cos(from) * band.r * reach, cy + Math.sin(from) * band.r * reach);
        trace.arc(cx, cy, band.r * reach, from, (arc.to / STOPS) * TAU + turn);
      }
    }
  },
});
