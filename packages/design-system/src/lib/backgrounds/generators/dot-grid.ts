import { chance, disorderAt, dot, lerp, range, scramble, seeded, wave } from '../kit';
import { defineBackground } from '../types';

export const dotGridBackground = defineBackground({
  name: 'dot-grid',
  label: 'Dot Grid',
  description: 'A strict grid of dots that swell as a slow light crosses it.',
  family: 'lattice',
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const spacing = lerp(72, 28, o.density);
    const phases = [rng(), rng()] as const;
    const dots: { x: number; y: number; size: number; hot: boolean; tone: number }[] = [];
    for (let y = spacing / 2; y < o.height; y += spacing) {
      for (let x = spacing / 2; x < o.width; x += spacing) {
        const chaos = disorderAt(o, y);
        dots.push({
          x: x + chaos * spacing * 0.95 * scramble(x, y, 1),
          y: y + chaos * spacing * 0.6 * scramble(x, y, 2),
          size: range(rng, 0.8, 1.2),
          hot: chance(rng, 0.05),
          tone: y / o.height,
        });
      }
    }
    return { dots, spacing, phases };
  },
  // The dots hold still and only swell. A grid whose dots each wander stops being
  // a grid, and light that crosses it draws the eye less than anything that travels.
  draw: (pen, { dots: all, spacing, phases }, t, o) => {
    const dots = all.filter((d) => pen.room(d.x, d.y) > spacing * 0.17);
    const radius = (d: (typeof dots)[number]): number => {
      const u = d.x / o.width;
      const v = d.y / o.width;
      const light =
        wave(u * 0.8 + v * 0.5 + phases[0], t, 1.6, -1) * (0.45 + 0.55 * wave(v * 1.1 - u * 0.4 + phases[1], t, 1.3, 1));
      return spacing * d.size * (0.034 + 0.095 * light * light);
    };
    for (const d of dots) if (!d.hot) dot(pen.fill(d.tone, 0.42), d.x, d.y, radius(d));
    for (const d of dots) if (d.hot) dot(pen.fill(d.tone, 0.95), d.x, d.y, radius(d) * 1.25 + 0.6);
  },
});
