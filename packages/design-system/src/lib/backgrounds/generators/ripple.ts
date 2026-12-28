import { dotWithin, lerp, range, seeded, TAU } from '../kit';
import { defineBackground } from '../types';

const LEVELS = 5;

export const rippleBackground = defineBackground({
  name: 'ripple',
  label: 'Ripple',
  description: 'A sheet of dots with rings spreading through it from two drops.',
  family: 'field',
  pace: 0.6,
  strokeWidth: 1,
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample: (o) => {
    const rng = seeded(o.seed);
    const gap = lerp(38, 20, o.density);
    const drops = [
      { x: o.width * range(rng, 0.18, 0.38), y: o.height * range(rng, 0.3, 0.75), length: range(rng, 150, 190), beats: 3 },
      { x: o.width * range(rng, 0.62, 0.85), y: o.height * range(rng, 0.2, 0.7), length: range(rng, 110, 140), beats: 4 },
    ];
    const dots: { x: number; y: number; reach: number[]; ux: number[]; uy: number[] }[] = [];
    for (let row = 0, y = 0; y < o.height + gap; y += gap * 0.87, row++) {
      for (let x = row % 2 ? gap / 2 : 0; x < o.width + gap; x += gap) {
        const away = drops.map((d) => Math.hypot(x - d.x, y - d.y));
        dots.push({
          x,
          y,
          reach: away,
          ux: drops.map((d, i) => (x - d.x) / (away[i]! || 1)),
          uy: drops.map((d, i) => (y - d.y) / (away[i]! || 1)),
        });
      }
    }
    return { drops, dots, gap };
  },
  draw: (pen, { drops, dots, gap }, t, o) => {
    const far = o.width * 0.75;
    const levels: number[][] = Array.from({ length: LEVELS }, () => []);
    for (const d of dots) {
      let height = 0;
      let x = d.x;
      let y = d.y;
      drops.forEach((drop, i) => {
        const away = d.reach[i]!;
        const fade = Math.exp(-away / (far * 0.55));
        const h = Math.cos((away / drop.length - t * drop.beats) * TAU) * fade;
        height += h;
        // Pushed along the ring's own heading, a quarter wave behind its height, as water is.
        const push = Math.sin((away / drop.length - t * drop.beats) * TAU) * fade * gap * 0.32;
        x += d.ux[i]! * push;
        y += d.uy[i]! * push;
      });
      const lift = Math.min(1, Math.max(0, 0.5 + height * 0.62));
      levels[Math.min(LEVELS - 1, Math.floor(lift * LEVELS))]!.push(x, y, gap * (0.035 + 0.145 * lift * lift));
    }
    levels.forEach((marks, i) => {
      const trace = pen.fill(i / (LEVELS - 1), 0.3 + (0.55 * i) / (LEVELS - 1));
      for (let k = 0; k < marks.length; k += 3) dotWithin(pen, trace, marks[k]!, marks[k + 1]!, marks[k + 2]!);
    });
  },
});
