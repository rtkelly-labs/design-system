import { readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { quieten } from './ink';
import { TAU } from './kit';
import { backdropCeiling } from './legibility';
import { flowLinesBackground } from './generators/flow-lines';
import { interferenceBackground } from './generators/interference';
import { polarMeshBackground } from './generators/polar-mesh';
import { resonanceBackground } from './generators/resonance';
import { spiralWarpBackground } from './generators/spiral-warp';
import { BACKGROUNDS } from './registry';
import { stillMarks } from './still';
import { svgMarks } from './svgPen';
import { type Background, defineBackground, type Pen, type SceneOptions, sceneOptions, type Trace } from './types';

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
    room: () => Infinity,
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
      // The weights alone do not compare: behind text a mark is also held under the ceiling.
      const strongest = quieten(1, backdropCeiling('sunken', false)) * backdrop[polarity];
      expect(strongest).toBeLessThan(quieten(1, 1) * art[polarity]);
      expect(art[polarity]).toBeLessThanOrEqual(1);
    }
  });
});

/** Every line a background draws, a list of points for each, with the strength it is drawn at. */
function lines(background: Background, options: SceneOptions, t: number) {
  const drawn: { alpha: number; points: [number, number][] }[] = [];
  const pen = {
    stroke: (_tone: number, alpha: number) => ({
      moveTo: (x: number, y: number) => void drawn.push({ alpha, points: [[x, y]] }),
      lineTo: (x: number, y: number) => void drawn.at(-1)!.points.push([x, y]),
      arc: (x: number, y: number, r: number) => void (drawn.at(-1)!.points = [[x, y], [r, r]]),
      closePath: () => {},
    }),
    room: () => Infinity,
  } as unknown as Pen;
  background.draw(pen, background.sample(options), t, options);
  return drawn;
}

describe('faults that were found once', () => {
  it('interference: a new ring starts from nothing', () => {
    const options = sceneOptions(interferenceBackground);
    const smallest = (t: number) => {
      const radii = new Map<number, number>();
      for (const { points: [centre, [r] = [0]] } of lines(interferenceBackground, options, t)) {
        radii.set(centre![0], Math.min(radii.get(centre![0]) ?? Infinity, r));
      }
      return [...radii.values()];
    };
    // Just after each source has let one go: 1/8 of a loop apart, and half a step from each other.
    expect(Math.min(...smallest(0.1251))).toBeLessThan(0.1);
    expect(Math.min(...smallest(0.0626))).toBeLessThan(0.1);
  });

  it.each([0, 0.5, 1])('resonance: no rule crosses the one above it, at density %s', (density) => {
    for (const t of [0, 0.21, 0.6]) {
      const rules = lines(resonanceBackground, sceneOptions(resonanceBackground, { density }), t);
      for (let k = 1; k < rules.length; k++) {
        rules[k]!.points.forEach(([, y], i) => expect(y).toBeGreaterThan(rules[k - 1]!.points[i]![1]));
      }
    }
  });

  it('polar-mesh: the ring that is dropped is off the frame', () => {
    for (const [seed, density] of [[9285, 0], [1, 0.5], [7, 1]] as const) {
      const options = sceneOptions(polarMeshBackground, { seed, density });
      for (let k = 0; k < 30; k++) {
        const outermost = lines(polarMeshBackground, options, k / 30).at(-1)!.points;
        const inside = outermost.filter(([x, y]) => x > 0 && y > 0 && x < options.width && y < options.height);
        expect(inside).toEqual([]);
      }
    }
  });

  it('spiral-warp: reaches every edge from a centre at the side', () => {
    const options = sceneOptions(spiralWarpBackground, { originX: 1 });
    const points = lines(spiralWarpBackground, options, 0).flatMap((line) => line.points);
    for (let y = 0; y < options.height; y += 60) {
      expect(points.some(([px, py]) => px < 60 && py >= y - 30 && py < y + 90)).toBe(true);
    }
  });

  it('flow-lines: the faint line does not run under its pulse', () => {
    const options = sceneOptions(flowLinesBackground);
    const drawn = lines(flowLinesBackground, options, 0.3);
    const inner = (pulse: boolean) =>
      drawn.filter(({ alpha }) => alpha > 0.3 === pulse).flatMap(({ points }) => points.slice(1, -1).map((point) => point.join()));
    const faint = new Set(inner(false));
    expect(inner(true).length).toBeGreaterThan(50);
    expect(inner(true).filter((point) => faint.has(point))).toEqual([]);
  });
});

describe('the SVG pen', () => {
  const pathOf = (draw: (trace: Trace) => void) => {
    const background = defineBackground({ ...interferenceBackground, sample: () => null, draw: (pen) => draw(pen.stroke(0, 1, 1)) });
    return /d="([^"]*)"/.exec(svgMarks(background, sceneOptions(background), ROLES))?.[1];
  };

  it('starts and joins subpaths as a canvas does', () => {
    expect(pathOf((p) => p.arc(100, 100, 20, 0, TAU))).toMatch(/^M120 100a/);
    expect(pathOf((p) => p.lineTo(5, 6))).toBe('M5 6');
    expect(pathOf((p) => p.closePath())).toBeUndefined();
    expect(pathOf((p) => (p.moveTo(0, 0), p.arc(100, 100, 20, 0, 1)))).toMatch(/^M0 0L120 100A/);
    expect(pathOf((p) => (p.moveTo(120, 100), p.arc(100, 100, 20, 0, 1)))).toMatch(/^M120 100A/);
  });

  it('keeps the direction of a whole circle, which is what cuts a hole', () => {
    expect(pathOf((p) => p.arc(0, 0, 9, 0, TAU))).toContain('0 1 1 ');
    expect(pathOf((p) => p.arc(0, 0, 9, 0, -TAU, true))).not.toContain('0 1 1 ');
  });
});

describe('stillMarks', () => {
  it('does not give one definition the drawing of another with its name', () => {
    const options = sceneOptions(flowLinesBackground);
    const other = { ...spiralWarpBackground, name: flowLinesBackground.name };
    expect(stillMarks(other, options, ROLES)).not.toBe(stillMarks(flowLinesBackground, options, ROLES));
  });
});
