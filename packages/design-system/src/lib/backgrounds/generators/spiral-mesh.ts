import { centre, cycles, lerp, polygon, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const spiralMeshBackground = defineBackground({
  name: 'spiral-mesh',
  label: 'Spiral Mesh',
  description: 'Spiral arms tied across into a net that winds and unwinds.',
  family: 'radial',
  pace: 0.5,
  weight: { backdrop: { dark: 0.9, light: 0.9 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const arms = Math.round(lerp(14, 26, o.density));
    const steps = Math.round(lerp(16, 26, o.density));
    const jitter = Array.from({ length: arms }, () => Array.from({ length: steps }, () => range(rng, -1, 1)));
    const twistRoll = rng();
    const spinRoll = rng();
    return {
      jitter,
      steps,
      twist: lerp(1.6, 3.4, twistRoll),
      wind: lerp(0.5, 1.1, spinRoll),
      windCycles: cycles(twistRoll, 2),
      spin: cycles(spinRoll, 2),
    };
  },
  draw: (pen, { jitter, steps, twist, wind, windCycles, spin }, t, o) => {
    const [cx, cy] = centre(o);
    const reach = Math.hypot(o.width, o.height) * 0.46;
    const twistNow = twist + wind * swing(t, windCycles, 0.6);
    const net = jitter.map((arm, a) => {
      const points: number[] = [];
      arm.forEach((off, k) => {
        const u = (k + 1) / steps;
        const r = reach * u ** 0.88 + off * (reach / steps) * 0.45;
        const angle = (a / jitter.length) * TAU + t * TAU * spin + twistNow * u;
        points.push(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
      });
      return points;
    });
    for (let k = 0; k < steps; k++) {
      const depth = k / Math.max(1, steps - 1);
      const ring = net.flatMap((arm) => [arm[k * 2]!, arm[k * 2 + 1]!]);
      polygon(pen.stroke(depth, lerp(0.5, 0.12, depth), o.strokeWidth * lerp(0.55, 0.3, depth)), ring);
    }
    const arms = pen.stroke(0.5, 0.55, o.strokeWidth * 0.6);
    for (const arm of net) {
      arms.moveTo(cx, cy);
      for (let i = 0; i < arm.length; i += 2) arms.lineTo(arm[i]!, arm[i + 1]!);
    }
  },
});
