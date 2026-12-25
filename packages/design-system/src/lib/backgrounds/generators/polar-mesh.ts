import { centre, cycles, lerp, noise, polygon, range, seeded, TAU, wave } from '../kit';
import { defineBackground } from '../types';

export const polarMeshBackground = defineBackground({
  name: 'polar-mesh',
  label: 'Polar Mesh',
  description: 'A net of rings and spokes, dented and swelling as it turns.',
  family: 'radial',
  pace: 0.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const rings = Math.round(lerp(9, 17, o.density));
    const spokes = Math.round(lerp(30, 54, o.density));
    const ox = range(rng, -40, 40);
    const oy = range(rng, -40, 40);
    const seed = Math.floor(range(rng, 1, 9999));
    const spinRoll = rng();
    const rippleRoll = rng();
    // The dents belong to the net, so they are sampled once and only turned.
    const dents = Array.from({ length: rings }, (_, j) =>
      Array.from({ length: spokes }, (_, i) => {
        const a = (i / spokes) * TAU;
        return noise(ox + 1.15 * Math.cos(a), oy + 1.15 * Math.sin(a) + j * 0.3, seed) - 0.5;
      }),
    );
    return {
      dents,
      spokes,
      spin: cycles(spinRoll, 2),
      ripples: cycles(rippleRoll, 3) + 1,
      travel: cycles(rippleRoll * 7, 2),
    };
  },
  draw: (pen, { dents, spokes, spin, ripples, travel }, t, o) => {
    const [cx, cy] = centre(o);
    const reach = Math.hypot(o.width, o.height) * 0.44;
    const step = reach / dents.length;
    const net = dents.map((ring, j) => {
      const base = step * (j + 1);
      const swell = (wave(base / reach, t, ripples, travel) - 0.5) * 2;
      const amp = step * 0.62 * Math.min(1, (j + 1) / 3);
      const points: number[] = [];
      ring.forEach((dent, i) => {
        const r = base + amp * (dent * 1.9 + swell * 0.8);
        const a = (i / spokes) * TAU + t * TAU * spin;
        points.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
      });
      return points;
    });
    const spines = pen.stroke(0.5, 0.3, o.strokeWidth * 0.5);
    for (let i = 0; i < spokes; i++) {
      spines.moveTo(cx, cy);
      for (const ring of net) spines.lineTo(ring[i * 2]!, ring[i * 2 + 1]!);
    }
    net.forEach((ring, j) => {
      const depth = j / Math.max(1, net.length - 1);
      polygon(pen.stroke(depth, lerp(0.75, 0.32, depth), o.strokeWidth * lerp(0.9, 0.4, depth)), ring);
    });
  },
});
