import { centre, chance, lerp, line, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

/** Where a line at signed distance `c` from a hexagon's centre enters and leaves it. */
function chord(phi: number, c: number, apothem: number): [number, number] {
  let from = -Infinity;
  let to = Infinity;
  for (let k = 0; k < 6; k++) {
    const m = Math.PI / 6 + (k * Math.PI) / 3;
    const along = Math.sin(m - phi);
    const room = apothem - c * Math.cos(m - phi);
    if (Math.abs(along) < 1e-9) {
      if (room < 0) return [0, 0];
    } else if (along > 0) to = Math.min(to, room / along);
    else from = Math.max(from, room / along);
  }
  return to > from ? [from, to] : [0, 0];
}

export const kaleidoscopeBackground = defineBackground({
  name: 'kaleidoscope',
  label: 'Kaleidoscope',
  description: 'A triangular lattice in a hexagon, with fans of lines turning the other way around it.',
  family: 'radial',
  pace: 0.4,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const reach = Math.hypot(o.width, o.height) / 2;
    const hexagon = Math.min(o.width, o.height) * 0.34;
    const apothem = hexagon * Math.cos(Math.PI / 6);
    const phase = range(rng, 0, TAU);
    const steps = 2 * Math.round(lerp(3, 7, o.density));
    const lattice: { x0: number; y0: number; x1: number; y1: number; hot: boolean }[] = [];
    for (let j = 0; j < 3; j++) {
      const phi = Math.PI / 6 + (j * Math.PI) / 3;
      const nx = Math.cos(phi);
      const ny = Math.sin(phi);
      for (let i = 0; i <= steps; i++) {
        const c = apothem * ((2 * i) / steps - 1);
        const [s0, s1] = chord(phi, c, apothem);
        lattice.push({
          x0: c * nx - s0 * ny,
          y0: c * ny + s0 * nx,
          x1: c * nx - s1 * ny,
          y1: c * ny + s1 * nx,
          hot: chance(rng, 0.12),
        });
      }
    }
    const perFan = Math.round(lerp(12, 26, o.density));
    const near = hexagon * 1.08;
    const fans: { d: number; angle: number; fade: number; hot: boolean }[] = [];
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < perFan; i++) {
        fans.push({
          d: near + (i * (reach - near)) / perFan,
          angle: (k * TAU) / 6,
          fade: 1 - (0.75 * i) / perFan,
          hot: chance(rng, 0.06),
        });
      }
    }
    return { reach, lattice, fans, phase };
  },
  draw: (pen, { reach, lattice, fans, phase }, t, o) => {
    const [cx, cy] = centre(o);
    const c = Math.cos(phase - t * TAU);
    const s = Math.sin(phase - t * TAU);
    for (const l of lattice) {
      const tone = (Math.hypot(l.x0, l.y0) + Math.hypot(l.x1, l.y1)) / 2 / reach;
      line(
        pen.stroke(tone, l.hot ? 0.7 : 0.3, o.strokeWidth * (l.hot ? 1.5 : 0.9)),
        cx + l.x0 * c - l.y0 * s,
        cy + l.x0 * s + l.y0 * c,
        cx + l.x1 * c - l.y1 * s,
        cy + l.x1 * s + l.y1 * c,
      );
    }
    for (const f of fans) {
      const nx = Math.cos(f.angle + phase + t * TAU);
      const ny = Math.sin(f.angle + phase + t * TAU);
      const glow = 0.5 + 0.5 * Math.sin(f.d * 0.02 - t * TAU * 2);
      // Half-length grows with distance, which keeps each fan in its own sixth.
      const half = f.d * 0.63;
      line(
        pen.stroke(f.d / reach, ((f.hot ? 0.34 : 0.1) + 0.3 * glow) * f.fade, o.strokeWidth * (f.hot ? 1.4 : 0.7)),
        cx + nx * f.d - ny * half,
        cy + ny * f.d + nx * half,
        cx + nx * f.d + ny * half,
        cy + ny * f.d - nx * half,
      );
    }
  },
});
