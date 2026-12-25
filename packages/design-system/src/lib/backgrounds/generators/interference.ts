import { dot, lerp, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

export const interferenceBackground = defineBackground({
  name: 'interference',
  label: 'Interference',
  description: 'Rings spreading from two points. The bands between them belong to neither.',
  family: 'field',
  pace: 0.5,
  weight: { backdrop: { dark: 0.9, light: 0.9 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const gap = lerp(34, 13, o.density);
    // Far enough apart to make bands, and close enough that both sets fill the frame.
    const apart = range(rng, 0.13, 0.19) * o.width;
    const lean = range(rng, -0.5, 0.5);
    return { gap, apart, lean, phase: range(rng, 0, TAU) };
  },
  draw: (pen, { gap, apart, lean, phase }, t, o) => {
    const cx = o.width * o.originX;
    const cy = o.height * o.originY;
    const far = Math.hypot(Math.max(cx, o.width - cx), Math.max(cy, o.height - cy)) + apart;
    const angle = lean + 0.12 * swing(t, 1, phase);
    // Rings leave the centre at a whole number a loop, so the last frame meets the first.
    const spread = (t * 8) % 1;
    for (const side of [-1, 1]) {
      const x = cx + side * apart * Math.cos(angle);
      const y = cy + side * apart * Math.sin(angle);
      for (let r = (spread + (side > 0 ? 0.5 : 0)) * gap; r < far; r += gap) {
        // Fades with distance in a few steps, as a ring's energy spreads out.
        const level = Math.round((1 - r / far) * 6) / 6;
        dot(pen.stroke(1 - level, 0.24 + 0.4 * level, o.strokeWidth * 0.75), x, y, r);
      }
    }
  },
});
