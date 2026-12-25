import { centre, chance, cycles, dot, lerp, line, range, seeded, swing } from '../kit';
import { defineBackground } from '../types';

export const nodeNetworkBackground = defineBackground({
  name: 'node-network',
  label: 'Node Network',
  description: 'Drifting nodes, each wired to its nearest neighbours.',
  family: 'field',
  weight: { backdrop: { dark: 0.5, light: 0.5 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const places = Array.from({ length: Math.round(lerp(12, 64, o.density)) }, () => ({
      x: range(rng, 0, o.width),
      y: range(rng, 0, o.height),
    }));
    const edges: [number, number][] = [];
    places.forEach((from, i) => {
      const nearest = places
        .map((to, j) => ({ j, d: (to.x - from.x) ** 2 + (to.y - from.y) ** 2 }))
        .filter(({ j }) => j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      for (const { j } of nearest) if (j > i) edges.push([i, j]);
    });
    const nodes = places.map((p) => ({ ...p, radius: chance(rng, 0.2) ? range(rng, 4, 7) : range(rng, 2, 3.5) }));
    return { nodes, edges };
  },
  draw: (pen, { nodes, edges }, t, o) => {
    const [ox, oy] = centre(o);
    const far = Math.hypot(o.width, o.height) / 2;
    const toneAt = (x: number, y: number): number => Math.hypot(x - ox, y - oy) / far;
    const drift = Math.min(o.width, o.height) * 0.035;
    const at = nodes.map((n) => {
      const phase = (n.x + n.y) * 0.01;
      const k = cycles(n.radius, 2);
      return {
        x: n.x + drift * swing(t, k, phase),
        y: n.y + drift * swing(t, k, phase + Math.PI / 2),
        radius: n.radius,
      };
    });
    for (const [i, j] of edges) {
      const a = at[i]!;
      const b = at[j]!;
      line(pen.stroke(toneAt((a.x + b.x) / 2, (a.y + b.y) / 2), 0.35, o.strokeWidth), a.x, a.y, b.x, b.y);
    }
    for (const n of at) dot(pen.fill(toneAt(n.x, n.y), 0.95), n.x, n.y, n.radius);
  },
});
