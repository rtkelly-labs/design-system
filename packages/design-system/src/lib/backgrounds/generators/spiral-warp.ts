import { centre, farCorner, lerp, range, seeded, swing, TAU } from '../kit';
import { defineBackground } from '../types';

/** How far outside the frame a rule is still drawn. */
const MARGIN = 20;

export const spiralWarpBackground = defineBackground({
  name: 'spiral-warp',
  label: 'Spiral Warp',
  description: 'Straight rules wound into a whirlpool, tightening and letting go.',
  family: 'lattice',
  pace: 0.6,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const gap = lerp(44, 18, o.density);
    // Rules start far enough out that winding them never uncovers a corner.
    const reach = farCorner(...centre(o), o.width, o.height) * 1.5;
    const rules: { y: number; hot: boolean }[] = [];
    for (let i = -Math.ceil(reach / gap); i * gap <= reach; i++) rules.push({ y: i * gap, hot: rng() < 0.1 });
    return {
      rules,
      reach,
      turns: range(rng, 1.5, 2) * (rng() < 0.5 ? -1 : 1),
      tilt: range(rng, -0.35, 0.35),
      phase: range(rng, 0, TAU),
    };
  },
  draw: (pen, { rules, reach, turns, tilt, phase }, t, o) => {
    const [cx, cy] = centre(o);
    const width = Math.min(o.width, o.height) * 0.4;
    const wind = turns * TAU * 0.5 * (1 + 0.16 * swing(t, 1, phase));
    const near = (x: number, y: number): boolean =>
      x > -MARGIN && y > -MARGIN && x < o.width + MARGIN && y < o.height + MARGIN;
    for (const hot of [false, true]) {
      for (const rule of rules) {
        if (rule.hot !== hot) continue;
        const tone = 1 - Math.min(1, Math.abs(rule.y) / reach);
        const trace = pen.stroke(tone, hot ? 0.85 : 0.2 + 0.25 * tone, o.strokeWidth * (hot ? 1.4 : 0.8));
        let lastX = 0;
        let lastY = 0;
        let lastNear = false;
        let drawing = false;
        for (let x = -reach; x <= reach; ) {
          const r = Math.hypot(x, rule.y);
          const a = tilt + wind * Math.exp((-r * r) / (2 * width * width));
          const px = cx + x * Math.cos(a) - rule.y * Math.sin(a);
          const py = cy + x * Math.sin(a) + rule.y * Math.cos(a);
          const isNear = near(px, py);
          if (isNear || lastNear) {
            if (!drawing) trace.moveTo(x > -reach ? lastX : px, x > -reach ? lastY : py);
            trace.lineTo(px, py);
            drawing = true;
          } else drawing = false;
          lastX = px;
          lastY = py;
          lastNear = isNear;
          // Small steps where it bends, and long ones out where it is nearly straight.
          x += r < width * 3.2 ? 13 : 13 + (r - width * 3.2) * 0.5;
        }
      }
    }
  },
});
