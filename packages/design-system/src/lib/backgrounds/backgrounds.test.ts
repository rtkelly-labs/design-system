import { readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { TAU } from './kit';
import { BACKGROUNDS } from './registry';
import { svgMarks } from './svgPen';
import { type Background, type Pen, type SceneOptions, sceneOptions, type Trace } from './types';

const ROLES = { from: 'currentColor', to: 'red', ground: 'black', ceiling: 1 };
const each = BACKGROUNDS.map((background) => [background.name, background] as const);

/** Draws onto nothing, and keeps where everything went. */
function record(background: Background, options: SceneOptions, t: number) {
  const points: [number, number][] = [];
  const inks: number[] = [];
  let runs = 0;
  let style = '';
  const trace: Trace = {
    moveTo: (x, y) => points.push([x, y]),
    lineTo: (x, y) => points.push([x, y]),
    arc: (x, y, r, from, to) => {
      const whole = Math.abs(to - from) >= TAU - 1e-9;
      for (const a of whole ? [0, 1, 2, 3].map((q) => (q * TAU) / 4) : [from, (from + to) / 2, to]) {
        points.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
      }
    },
    closePath: () => {},
  };
  const open = (...parts: (string | number)[]): Trace => {
    inks.push(...parts.filter((part) => typeof part === 'number'));
    const next = parts.join();
    if (next !== style) runs++;
    style = next;
    return trace;
  };
  const pen: Pen = {
    stroke: (tone, alpha, width, cap = 'butt') => open('stroke', tone, alpha, width, cap),
    fill: (tone, alpha) => open('fill', tone, alpha),
    face: (tone, tint) => open('face', tone, tint),
  };
  background.draw(pen, background.sample(options), t, options);
  return { points, inks, runs };
}

describe('the registry', () => {
  it('holds every generator, under the name of its file', () => {
    const files = readdirSync(path.join(import.meta.dirname, 'generators')).map((file) => file.replace(/\.ts$/, ''));
    expect(BACKGROUNDS.map((background) => background.name).sort()).toEqual(files.sort());
  });
});

describe.each(each)('%s', (_name, background) => {
  const options = sceneOptions(background, { seed: 7 });

  it('draws the same scene for the same seed, and another for another', () => {
    const still = svgMarks(background, options, ROLES);
    expect(svgMarks(background, options, ROLES)).toBe(still);
    expect(svgMarks(background, { ...options, seed: 8 }, ROLES)).not.toBe(still);
  });

  it('moves, and ends its loop where it began', () => {
    expect(svgMarks(background, options, ROLES, 0.3)).not.toBe(svgMarks(background, options, ROLES, 0));
    // Marks may have changed places with each other, so what is asked is that
    // every point in the last frame lies on one in the first.
    const cell = 4;
    const key = (x: number, y: number) => `${Math.round(x / cell)},${Math.round(y / cell)}`;
    const first = new Set<string>();
    for (const [x, y] of record(background, options, 0).points) {
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) first.add(key(x + dx * cell, y + dy * cell));
    }
    const strays = record(background, options, 1).points.filter(
      ([x, y]) => x > 0 && y > 0 && x < options.width && y < options.height && !first.has(key(x, y)),
    );
    expect(strays).toEqual([]);
  });

  it.each([
    ['sparse', { density: 0 }],
    ['dense', { density: 1 }],
    ['portrait', { width: 720, height: 1280 }],
    ['off-centre and disordered', { originX: 0.85, originY: 0.2, disorder: 1 }],
  ])('gives real numbers when %s', (_case, overrides) => {
    const { points, inks } = record(background, { ...options, ...overrides }, 0.4);
    expect(points.length).toBeGreaterThan(20);
    expect(points.flat().every(Number.isFinite)).toBe(true);
    expect(inks.every(Number.isFinite)).toBe(true);
  });

  it('stays within what a frame can afford', () => {
    // Style changes and points are what drawing costs, at any size.
    const { points, runs } = record(background, options, 0.2);
    expect(runs).toBeLessThanOrEqual(900);
    expect(points.length).toBeLessThanOrEqual(16_000);
  });

  it('is no brighter behind text than it is as art', () => {
    const { art, backdrop } = background.weight;
    for (const polarity of ['dark', 'light'] as const) {
      expect(backdrop[polarity]).toBeGreaterThan(0);
      expect(art[polarity]).toBeLessThanOrEqual(1);
    }
  });
});
