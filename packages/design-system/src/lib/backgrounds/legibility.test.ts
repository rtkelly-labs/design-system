import { describe, expect, it } from 'vitest';

import { LEVELS } from '../../theme/levels';
import { quieten } from './ink';
import { backdropCeiling } from './legibility';

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const over = (mark: string, ground: string, alpha: number) => {
  const g = channels(ground);
  return luminance(channels(mark).map((v, i) => v * alpha + g[i]! * (1 - alpha)));
};

describe('backdropCeiling', () => {
  const cases = Object.entries(LEVELS).flatMap(([name, level]) =>
    (['base', 'raised', 'sunken'] as const).flatMap((ground) => [
      ...Object.entries({ ...level.accent, ...level.intent }).map(([role, mark]) => ({ name, level, ground, role, mark, inked: false })),
      { name, level, ground, role: 'ink', mark: level.text.primary, inked: true },
    ]),
  );

  it.each(cases)('leaves secondary text readable on $role over $ground, on $name', ({ level, ground, mark, inked }) => {
    const worst = quieten(1, backdropCeiling(ground, inked));
    const text = luminance(channels(level.text.secondary));
    expect(contrast(over(mark, level.surface[ground], worst), text)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('quieten', () => {
  it('keeps the order of strengths, never passes the ceiling, and leaves art alone', () => {
    const quiet = [0.1, 0.3, 0.6, 1].map((alpha) => quieten(alpha, 0.32));
    expect([...quiet].sort((a, b) => a - b)).toEqual(quiet);
    expect(Math.max(...quiet)).toBeLessThan(0.32);
    expect(quieten(0.7, 1)).toBe(0.7);
  });
});
