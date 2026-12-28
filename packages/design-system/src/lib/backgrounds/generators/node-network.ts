import { centre, chance, cycles, dot, fitsLine, lerp, line, range, seeded, swing } from '../kit';
import { defineBackground } from '../types';

export const nodeNetworkBackground = defineBackground({
  name: 'node-network',
  label: 'Node Network',
  description: 'One connected network, every node reachable, with signals passing along it.',
  family: 'field',
  pace: 0.6,
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const pitch = lerp(210, 88, o.density);
    // One to a cell of a loose grid, running past the edges: placed freely they clump and leave holes.
    const nodes: { x: number; y: number; radius: number; phase: number }[] = [];
    for (let y = -pitch / 2; y < o.height + pitch; y += pitch) {
      for (let x = -pitch / 2; x < o.width + pitch; x += pitch) {
        nodes.push({
          x: x + range(rng, -0.42, 0.42) * pitch,
          y: y + range(rng, -0.42, 0.42) * pitch,
          radius: chance(rng, 0.14) ? range(rng, 5, 7) : range(rng, 2, 3),
          phase: range(rng, 0, 6),
        });
      }
    }
    // Joined unless some third node is nearer to both. That is always one
    // network, with no crossings and nothing left out.
    const edges: { a: number; b: number; signal: number; start: number }[] = [];
    nodes.forEach((p, a) => {
      for (let b = a + 1; b < nodes.length; b++) {
        const q = nodes[b]!;
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d > pitch * 2.2) continue;
        const between = nodes.some(
          (n, i) =>
            i !== a && i !== b && Math.hypot(n.x - p.x, n.y - p.y) < d && Math.hypot(n.x - q.x, n.y - q.y) < d,
        );
        if (!between) edges.push({ a, b, signal: chance(rng, 0.3) ? (chance(rng, 0.5) ? 1 : -1) : 0, start: rng() });
      }
    });
    return { nodes, edges, pitch };
  },
  draw: (pen, { nodes, edges: all, pitch }, t, o) => {
    // By where they are at rest, so that a line does not come and go as its ends drift.
    const shown = nodes.map((n) => pen.room(n.x, n.y) > n.radius + pitch * 0.06);
    const edges = all.filter(
      ({ a, b }) => shown[a] && shown[b] && fitsLine(pen, nodes[a]!.x, nodes[a]!.y, nodes[b]!.x, nodes[b]!.y),
    );
    const [ox, oy] = centre(o);
    const far = Math.hypot(o.width, o.height) / 2;
    const toneAt = (x: number, y: number): number => Math.hypot(x - ox, y - oy) / far;
    const at = nodes.map((n) => {
      const k = cycles(n.phase, 2);
      return { x: n.x + pitch * 0.06 * swing(t, k, n.phase), y: n.y + pitch * 0.06 * swing(t, k, n.phase + 1.6) };
    });
    for (const e of edges) {
      const a = at[e.a]!;
      const b = at[e.b]!;
      line(pen.stroke(toneAt((a.x + b.x) / 2, (a.y + b.y) / 2), 0.32, o.strokeWidth * 0.8), a.x, a.y, b.x, b.y);
    }
    // A signal crosses its edge in the middle third of its turn, twice a loop.
    for (const e of edges) {
      if (!e.signal) continue;
      const u = ((t * 2 + e.start) % 1) * 3 - 1;
      const head = Math.min(1, u + 0.3);
      const tail = Math.max(0, u);
      if (head <= tail) continue;
      const [from, to] = e.signal > 0 ? [at[e.a]!, at[e.b]!] : [at[e.b]!, at[e.a]!];
      line(
        pen.stroke(toneAt(from.x, from.y), 0.95, o.strokeWidth * 1.4),
        lerp(from.x, to.x, tail),
        lerp(from.y, to.y, tail),
        lerp(from.x, to.x, head),
        lerp(from.y, to.y, head),
      );
    }
    nodes.forEach((n, i) => {
      const p = at[i]!;
      if (shown[i]) dot(pen.fill(toneAt(p.x, p.y), 0.85), p.x, p.y, n.radius);
    });
  },
});
