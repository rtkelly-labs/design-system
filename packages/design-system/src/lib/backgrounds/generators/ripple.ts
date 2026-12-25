import { clamp, dot, intRange, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';
import { placeSources } from '../waves';

export const rippleBackground = defineBackground({
  name: 'ripple',
  label: 'Ripple',
  description: 'A grid of dots pushed and swollen by rings crossing it.',
  family: 'field',
  pace: 0.9,
  strokeWidth: 1,
  weight: { backdrop: { dark: 0.8, light: 0.8 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const sources = Array.from({ length: intRange(rng, 2, 3) }, () => ({
      x: range(rng, o.width * 0.2, o.width * 0.8),
      y: range(rng, o.height * 0.2, o.height * 0.8),
      // Low, because the grid samples the rings: closer together than a few cells they alias to shimmer.
      freq: range(rng, 0.014, 0.03),
      amp: range(rng, 12, 20),
      orbit: range(rng, 30, 90),
      orbitPhase: range(rng, 0, TAU),
      orbitCycles: intRange(rng, 1, 2),
    }));
    const cx = sources.reduce((sum, s) => sum + s.x, 0) / sources.length;
    const cy = sources.reduce((sum, s) => sum + s.y, 0) / sources.length;
    const far = Math.hypot(o.width, o.height) * 0.6;
    const gap = lerp(46, 36, o.density);
    const dots: { x: number; y: number; radius: number; tone: number }[] = [];
    for (let y = -gap / 2; y < o.height + gap; y += gap) {
      for (let x = -gap / 2; x < o.width + gap; x += gap) {
        dots.push({ x, y, radius: range(rng, 2.6, 5), tone: Math.min(1, Math.hypot(x - cx, y - cy) / far) });
      }
    }
    return { sources, dots, reach: sources.reduce((sum, s) => sum + s.amp * 0.55, 0) };
  },
  draw: (pen, { sources, dots, reach }, t, o) => {
    const placed = placeSources(sources, t);
    const push = lerp(46, 26, o.density) * 0.58;
    for (const d of dots) {
      let height = 0;
      let vx = 0;
      let vy = 0;
      for (let i = 0; i < placed.length; i += 4) {
        const dx = d.x - placed[i]!;
        const dy = d.y - placed[i + 1]!;
        const away = Math.sqrt(dx * dx + dy * dy) || 1e-6;
        const v = (placed[i + 3]! * Math.sin(away * placed[i + 2]!)) / (1 + away * 0.004);
        height += v;
        vx += (dx / away) * v;
        vy += (dy / away) * v;
      }
      const k = clamp(height / reach, -1, 1);
      dot(
        pen.fill(d.tone, 0.2 + 0.65 * (0.5 + 0.5 * k)),
        d.x + (vx / reach) * push,
        d.y + (vy / reach) * push,
        d.radius * (1 + 0.62 * k),
      );
    }
  },
});
