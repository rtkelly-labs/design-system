import { cube } from '../iso';
import { chance, cycles, intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const WIRE_STEPS = 96;

export const cubeHelixBackground = defineBackground({
  name: 'cube-helix',
  label: 'Cube Helix',
  description: 'Cubes threaded along a turning helix, growing across the frame.',
  family: 'isometric',
  pace: 0.6,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 0.8, light: 0.8 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const count = Math.round(lerp(14, 26, o.density));
    const cubes = Array.from({ length: count }, (_, i) => ({
      u: (i + 0.5) / count,
      lean: range(rng, -0.14, 0.14),
      lit: chance(rng, 0.22),
    }));
    return { cubes, coils: intRange(rng, 4, 5), spin: cycles(rng(), 2) };
  },
  draw: (pen, { cubes, coils, spin }, t, o) => {
    const margin = -o.width * 0.14;
    const orbit = o.height * 0.2;
    const at = (u: number, lean: number): [number, number] => {
      const phase = u * TAU * coils + TAU * spin * t + lean;
      return [
        lerp(margin, o.width - margin, u) + Math.cos(phase) * orbit * 0.62,
        o.height * (0.5 + Math.sin(u * TAU * 0.75 - 0.6) * 0.14) + Math.sin(phase) * orbit,
      ];
    };
    const wire = pen.stroke(0.5, 0.22, o.strokeWidth);
    for (let i = 0; i <= WIRE_STEPS; i++) {
      const [x, y] = at(i / WIRE_STEPS, 0);
      if (i === 0) wire.moveTo(x, y);
      else wire.lineTo(x, y);
    }
    for (const c of cubes) {
      const [x, y] = at(c.u, c.lean);
      const width = lerp(0.6, 1.2, c.u) * lerp(46, 38, o.density);
      const height = width * 0.72;
      cube(pen, { halfWidth: width / 2, halfHeight: width * 0.29, unit: height }, x, y + height / 2, height, {
        faceTone: 0,
        faceTint: 0,
        capTone: c.u,
        capAlpha: c.lit ? 0.9 : 0.18,
        edgeTone: c.u,
        edgeAlpha: 0.6,
        edgeWidth: o.strokeWidth,
      });
    }
  },
});
