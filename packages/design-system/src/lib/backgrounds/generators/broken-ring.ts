import { centre, lerp, range, seeded, TAU } from '../kit';
import { farCorner } from '../sunflower';
import { defineBackground } from '../types';

export const brokenRingBackground = defineBackground({
  name: 'broken-ring',
  label: 'Broken Ring',
  description: 'Concentric tracks, each broken into arcs and turning against the next.',
  family: 'radial',
  pace: 0.2,
  weight: { backdrop: { dark: 0.85, light: 0.75 }, art: { dark: 1, light: 0.9 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const [cx, cy] = centre(o);
    const far = farCorner(cx, cy, o.width, o.height);
    const base = lerp(40, 20, o.density);
    const tracks: { r: number; width: number; spin: number; arcs: { from: number; to: number; level: number }[] }[] = [];
    for (let r = Math.min(o.width, o.height) * 0.12; r < far; ) {
      // Three widths of track, as on an instrument dial, and not a width each.
      const width = base * [0.18, 0.45, 1][Math.floor(rng() * 3)]!;
      r += width / 2;
      const arcs: { from: number; to: number; level: number }[] = [];
      const start = range(rng, 0, TAU);
      for (let a = 0; a < TAU - 0.12; ) {
        // Lengths are in frame units, so arcs far out are no longer than those near in.
        const long = Math.min(TAU - a, (range(rng, 0.3, 1) ** 2 * 520) / r + 0.05);
        const roll = rng();
        if (roll < 0.62) arcs.push({ from: start + a, to: start + a + long, level: roll < 0.045 ? 2 : roll < 0.25 ? 1 : 0 });
        a += long + 9 / r;
      }
      tracks.push({ r, width, spin: tracks.length % 2 ? -1 : 1, arcs });
      r += width / 2 + base * 0.32;
    }
    return { tracks, far };
  },
  draw: (pen, { tracks, far }, t, o) => {
    const [cx, cy] = centre(o);
    for (const track of tracks) {
      for (let level = 0; level < 3; level++) {
        const trace = pen.stroke(track.r / far, [0.14, 0.32, 0.9][level]!, track.width);
        for (const arc of track.arcs) {
          if (arc.level !== level) continue;
          const turn = t * TAU * track.spin;
          trace.moveTo(cx + Math.cos(arc.from + turn) * track.r, cy + Math.sin(arc.from + turn) * track.r);
          trace.arc(cx, cy, track.r, arc.from + turn, arc.to + turn);
        }
      }
    }
  },
});
