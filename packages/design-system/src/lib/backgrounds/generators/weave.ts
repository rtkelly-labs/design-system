import { cycles, lerp, range, run, seeded, TAU } from '../kit';
import { defineBackground, type Trace } from '../types';

interface Band {
  offset: number;
  phase: number;
  alpha: number;
}

export const weaveBackground = defineBackground({
  name: 'weave',
  label: 'Weave',
  description: 'Interlaced bands passing over and under each other.',
  family: 'lattice',
  strokeWidth: 1.5,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const pitch = lerp(164, 88, o.density);
    // Half a wave between neighbours, so the crests meet at the crossings.
    const bands = (length: number): Band[] => {
      const out: Band[] = [];
      for (let at = -pitch, i = 0; at < length + pitch; at += pitch, i++) {
        out.push({ offset: at, phase: i * Math.PI + range(rng, -0.22, 0.22), alpha: range(rng, 0.35, 1) * 0.18 });
      }
      return out;
    };
    const rows = bands(o.height);
    const cols = bands(o.width);
    // Plain weave with one crossing in nine wrong, which is what makes it cloth.
    const over = rows.map((_, r) => cols.map((_, c) => (rng() < 0.11) !== ((r + c) % 2 === 0)));
    return { pitch, rows, cols, over, travel: cycles(rng(), 2) };
  },
  draw: (pen, { pitch, rows, cols, over, travel }, t, o) => {
    const half = pitch * 0.21;
    const amp = pitch * 0.12;
    const k = Math.PI / pitch;
    const centreOf = (b: Band, s: number): number => b.offset + amp * Math.sin(s * k + b.phase + t * TAU * travel);
    const edges = (b: Band, from: number, to: number, step: number, vertical: boolean): [number[], number[]] => {
      const near: number[] = [];
      const far: number[] = [];
      for (let s = from; s <= to + step * 0.5; s += step) {
        const c = centreOf(b, s);
        if (vertical) {
          near.push(c - half, s);
          far.push(c + half, s);
        } else {
          near.push(s, c - half);
          far.push(s, c + half);
        }
      }
      return [near, far];
    };
    const body = (trace: Trace, [near, far]: [number[], number[]]): void => {
      run(trace, near);
      for (let i = far.length - 2; i >= 0; i -= 2) trace.lineTo(far[i]!, far[i + 1]!);
      trace.closePath();
    };
    const band = (b: Band, length: number, vertical: boolean): void => {
      const shape = edges(b, -pitch, length + pitch, pitch / 4, vertical);
      const tone = vertical ? 0 : 1;
      body(pen.face(0, 0), shape);
      body(pen.fill(tone, (vertical ? 0.1 : 0.34) + b.alpha), shape);
      const line = pen.stroke(tone, 0.5, o.strokeWidth);
      run(line, shape[0]);
      run(line, shape[1]);
    };
    for (const row of rows) band(row, o.width, false);
    for (const col of cols) band(col, o.height, true);
    // Then the rows again, only where they pass over.
    const reach = half + o.strokeWidth;
    rows.forEach((row, r) => {
      cols.forEach((col, c) => {
        if (!over[r]![c]) return;
        const x = centreOf(col, centreOf(row, col.offset));
        const shape = edges(row, x - reach, x + reach, reach / 2, false);
        body(pen.face(0, 0), shape);
        body(pen.fill(1, 0.34 + row.alpha), shape);
        const line = pen.stroke(1, 0.5, o.strokeWidth);
        run(line, shape[0]);
        run(line, shape[1]);
      });
    });
  },
});
