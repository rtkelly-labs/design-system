import { chance, cycles, disorderAt, dot, lerp, range, scramble, seeded, swing } from '../kit';
import { defineBackground } from '../types';

const pitch = (density: number): number => lerp(96, 34, density);

export const dotGridBackground = defineBackground({
  name: 'dot-grid',
  label: 'Dot Grid',
  description: 'A regular grid of dots, a scatter of them at full strength.',
  family: 'lattice',
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const spacing = pitch(o.density);
    const dots: { x: number; y: number; radius: number; hot: boolean }[] = [];
    for (let y = spacing / 2; y < o.height; y += spacing) {
      for (let x = spacing / 2; x < o.width; x += spacing) {
        const hot = chance(rng, 0.06 + o.density * 0.14);
        const radius = (hot ? range(rng, 2.5, 4.5) : range(rng, 1, 2.4)) * (spacing / 40);
        const chaos = disorderAt(o, y);
        dots.push({
          x: x + chaos * spacing * 0.95 * scramble(x, y, 1),
          y: y + chaos * spacing * 0.6 * scramble(x, y, 2),
          radius,
          hot,
        });
      }
    }
    return dots;
  },
  draw: (pen, dots, t, o) => {
    // Each dot orbits inside its own cell. The lattice cannot slide as a whole:
    // its dots differ, so one cell along is a different picture.
    const orbit = pitch(o.density) * 0.13;
    for (const d of dots) {
      const k = cycles(d.radius, 2);
      const phase = (d.x + d.y) * 0.01;
      dot(
        pen.fill(d.y / o.height, d.hot ? 0.95 : 0.4),
        d.x + orbit * swing(t, k, phase),
        d.y + orbit * swing(t, k, phase + Math.PI / 2),
        d.radius * (1 + 0.4 * swing(t, k, phase)),
      );
    }
  },
});
