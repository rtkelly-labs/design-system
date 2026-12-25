import { chance, clamp, cycles, lerp, polygon, range, type Rng, seeded, swing, TAU } from '../kit';
import { defineBackground, type Trace } from '../types';

const pitch = (density: number): number => lerp(128, 54, density);

/** A box whose corners are each rounded by their own amount. */
function roundedBox(trace: Trace, x0: number, y0: number, x1: number, y1: number, r: readonly number[]): void {
  const [tl, tr, br, bl] = r as [number, number, number, number];
  trace.moveTo(x0 + tl, y0);
  trace.lineTo(x1 - tr, y0);
  trace.arc(x1 - tr, y0 + tr, tr, -Math.PI / 2, 0);
  trace.lineTo(x1, y1 - br);
  trace.arc(x1 - br, y1 - br, br, 0, Math.PI / 2);
  trace.lineTo(x0 + bl, y1);
  trace.arc(x0 + bl, y1 - bl, bl, Math.PI / 2, Math.PI);
  trace.lineTo(x0, y0 + tl);
  trace.arc(x0 + tl, y0 + tl, tl, Math.PI, Math.PI * 1.5);
  trace.closePath();
}

export const cellMaskBackground = defineBackground({
  name: 'cell-mask',
  label: 'Cell Mask',
  description: 'A grid of windows, each on part of a disc or square too big for it.',
  family: 'lattice',
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const spacing = pitch(o.density);
    const side = spacing * 0.86;
    const reveal = (r: Rng): number => (chance(r, 0.12) ? range(r, 0.7, 1) : range(r, 0.3, 0.68));
    const marks: { x: number; y: number; mx: number; my: number; size: number; round: boolean; roll: number }[] = [];
    for (let y = 0; y < o.height; y += spacing) {
      for (let x = 0; x < o.width; x += spacing) {
        const size = side * range(rng, 1.15, 1.9);
        const revealX = reveal(rng);
        const revealY = reveal(rng);
        const fromLeft = chance(rng, 0.5);
        const fromTop = chance(rng, 0.5);
        marks.push({
          x,
          y,
          mx: fromLeft ? x + side * revealX - size : x + side * (1 - revealX),
          my: fromTop ? y + side * revealY - size : y + side * (1 - revealY),
          size,
          // Mostly discs. A cut square is only a smaller square; a cut disc
          // keeps its curve, and the eye finishes the circle.
          round: chance(rng, 0.8),
          roll: rng(),
        });
      }
    }
    return { side, marks };
  },
  draw: (pen, { side, marks }, t, o) => {
    const drift = pitch(o.density) * 0.3;
    const toneOf = (m: (typeof marks)[number]): number => (m.x + m.y) / (o.width + o.height);
    for (const m of marks) {
      polygon(pen.stroke(toneOf(m), 0.1, 1), [m.x, m.y, m.x + side, m.y, m.x + side, m.y + side, m.x, m.y + side]);
    }
    for (const m of marks) {
      const k = cycles(m.size, 3);
      const phase = m.roll * TAU;
      const mx = m.mx + drift * swing(t, k, phase);
      const my = m.my + drift * swing(t, k, phase + Math.PI / 2);
      const x0 = clamp(mx, m.x, m.x + side);
      const x1 = clamp(mx + m.size, m.x, m.x + side);
      const y0 = clamp(my, m.y, m.y + side);
      const y1 = clamp(my + m.size, m.y, m.y + side);
      if (x1 - x0 < 0.5 || y1 - y0 < 0.5) continue;
      const cut = { l: x0 - mx, r: mx + m.size - x1, t: y0 - my, b: my + m.size - y1 };
      const full = m.round ? m.size / 2 : 0;
      const most = Math.min(x1 - x0, y1 - y0) / 2;
      const corner = (a: number, b: number): number => clamp(full - Math.max(a, b), 0, most);
      const tone = toneOf(m);
      const trace =
        m.roll < 0.09
          ? pen.fill(tone, 0.55)
          : m.roll < 0.62
            ? pen.fill(tone, 0.16)
            : pen.stroke(tone, 0.32, o.strokeWidth);
      roundedBox(trace, x0, y0, x1, y1, [
        corner(cut.l, cut.t),
        corner(cut.r, cut.t),
        corner(cut.r, cut.b),
        corner(cut.l, cut.b),
      ]);
    }
  },
});
