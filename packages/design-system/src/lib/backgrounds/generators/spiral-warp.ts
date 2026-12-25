import { cycles, disorderAt, intRange, lerp, line, range, scramble, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

export const spiralWarpBackground = defineBackground({
  name: 'spiral-warp',
  label: 'Spiral Warp',
  description: 'A lattice of dashes dragged into a spiral near the centre.',
  family: 'lattice',
  strokeWidth: 1.6,
  weight: { backdrop: { dark: 0.75, light: 0.75 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const spacing = lerp(78, 38, o.density);
    const marks: { x: number; y: number; half: number; alpha: number }[] = [];
    for (let y = spacing / 2; y < o.height + spacing / 2; y += spacing) {
      for (let x = spacing / 2; x < o.width + spacing / 2; x += spacing) {
        const chaos = disorderAt(o, y);
        marks.push({
          x: x + chaos * spacing * 0.5 * scramble(x, y, 5),
          y: y + chaos * spacing * 0.5 * scramble(x, y, 6),
          half: range(rng, 0.24, 0.4) * spacing,
          alpha: range(rng, 0.3, 0.72),
        });
      }
    }
    return { marks, arms: intRange(rng, 2, 4), spin: cycles(rng(), 2) };
  },
  // The arms turn as a phase inside the field and the dashes stay put, so what
  // moves is the warp and not the frame.
  draw: (pen, { marks, arms, spin }, t, o) => {
    const cx = o.width / 2;
    const cy = o.height / 2;
    const reach = Math.hypot(o.width, o.height) * 0.46;
    const twist = (TAU * 2.2) / reach;
    for (const m of marks) {
      const r = Math.hypot(m.x - cx, m.y - cy);
      const theta = Math.atan2(m.y - cy, m.x - cx);
      const grip = Math.max(0, 1 - r / reach) ** 3;
      const pull = Math.sin(arms * (theta - TAU * spin * t) - twist * r);
      const spun = theta - (grip * 2.4 * pull) / arms;
      const radius = r + grip * pull * m.half * 3;
      const x = cx + radius * Math.cos(spun);
      const y = cy + radius * Math.sin(spun);
      const angle = (spun + Math.atan2((radius * twist) / arms, 1)) * grip;
      const hx = m.half * Math.cos(angle);
      const hy = m.half * Math.sin(angle);
      line(pen.stroke(grip, m.alpha, o.strokeWidth, 'round'), x - hx, y - hy, x + hx, y + hy);
    }
  },
});
