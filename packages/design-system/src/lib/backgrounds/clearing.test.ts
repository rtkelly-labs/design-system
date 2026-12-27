import { describe, expect, it } from 'vitest';

import { type Clear, Clearing } from './clearing';
import { bleedFor, FLUID, Fluid, withBleed } from './fluid';
import { fits } from './kit';
import { BACKGROUNDS } from './registry';
import { svgMarks } from './svgPen';
import { type Background, type Pen, type SceneOptions, sceneOptions, type Trace } from './types';

const box = (x: number, y: number, width: number, height: number): number[] => [x, y, x + width, y, x + width, y + height, x, y + height];
const reversed = (shape: number[]): number[] => shape.map((_, i) => shape[shape.length - 2 - (i & ~1) + (i & 1)]!);

/** A line of type, a paragraph and a letter with a middle. */
const WORDS: Clear = [box(120, 200, 520, 130), box(120, 370, 420, 60), box(720, 200, 130, 130), reversed(box(760, 240, 50, 50))];

/** What is one thing to a reader is never sliced in these. The rest are lines, and are cut. */
const WHOLE = new Set([
  ...['dot-grid', 'hex-grid', 'triangle-grid', 'scatter-blocks', 'cell-mask', 'ribbon-grid', 'truchet-arcs', 'truchet-single', 'truchet-mirror', 'weave'],
  ...['iso-cubes', 'iso-terrain', 'iso-blocks', 'node-network', 'flow-field', 'radial-dashes', 'line-circles'],
  ...['kaleidoscope', 'phyllotaxis', 'ripple', 'broken-ring', 'brockmann-arcs'],
]);

/** Every line and edge drawn, looked at every few units along it. */
function places(background: Background, options: SceneOptions, t: number, clearing: Clearing | null): [number, number][] {
  const seen: [number, number][] = [];
  let at: [number, number] = [0, 0];
  let start = at;
  const to = (x: number, y: number): void => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x - at[0], y - at[1]) / 5));
    for (let i = 1; i <= steps; i++) seen.push([at[0] + ((x - at[0]) * i) / steps, at[1] + ((y - at[1]) * i) / steps]);
    at = [x, y];
  };
  const trace: Trace = {
    moveTo: (x, y) => {
      at = start = [x, y];
      seen.push(at);
    },
    lineTo: to,
    arc: (x, y, r, from, until) => {
      at = [x + Math.cos(from) * r, y + Math.sin(from) * r];
      const steps = Math.max(2, Math.ceil((Math.abs(until - from) * r) / 5));
      for (let i = 0; i <= steps; i++) to(x + Math.cos(from + ((until - from) * i) / steps) * r, y + Math.sin(from + ((until - from) * i) / steps) * r);
    },
    closePath: () => to(...start),
  };
  const pen: Pen = { stroke: () => trace, fill: () => trace, face: () => trace, room: (x, y) => clearing?.room(x, y) ?? Infinity };
  background.draw(pen, background.sample(options), t, options);
  return seen;
}

const within = (x: number, y: number): boolean =>
  (x > 120 && x < 640 && y > 200 && y < 330) ||
  (x > 120 && x < 540 && y > 370 && y < 430) ||
  (x > 720 && x < 850 && y > 200 && y < 330 && !(x > 760 && x < 810 && y > 240 && y < 290));

describe('Clearing', () => {
  const clearing = new Clearing(WORDS, 1280, 720);

  it('has no room on the words, and says how much there is elsewhere without saying too much', () => {
    for (const [x, y] of [[300, 260], [121, 201], [639, 329], [740, 220]] as const) expect(clearing.room(x, y)).toBe(0);
    for (const [x, y, away] of [[300, 100, 100], [20, 260, 100], [1280, 260, 430]] as const) {
      expect(clearing.room(x, y)).toBeLessThanOrEqual(away);
      expect(clearing.room(x, y)).toBeGreaterThan(away - 12);
    }
  });

  it('has room in the middle of a letter', () => {
    expect(clearing.room(785, 265)).toBeGreaterThan(5);
  });

  it('answers for places outside the frame', () => {
    expect(clearing.room(-500, -500)).toBeGreaterThan(100);
    expect(clearing.room(5000, 260)).toBeGreaterThan(100);
  });

  it('has room everywhere when there is nothing to clear', () => {
    expect(new Clearing([], 1280, 720).room(5, 5)).toBeGreaterThan(1280);
  });

  it('finds something small inside a large shape', () => {
    const pen = { room: (x: number, y: number) => new Clearing([box(600, 340, 40, 40)], 1280, 720).room(x, y) } as Pen;
    expect(fits(pen, box(540, 280, 160, 160))).toBe(false);
    expect(fits(pen, box(100, 100, 160, 160))).toBe(true);
  });
});

it.each(BACKGROUNDS.filter(({ name }) => WHOLE.has(name)).map((each) => [each.name, each] as const))('%s slices nothing', (_name, background) => {
  const options = sceneOptions(background, { seed: 7 });
  const clearing = new Clearing(WORDS, options.width, options.height);
  for (const t of [0, 0.2, 0.55]) {
    const drawn = places(background, options, t, clearing);
    expect(drawn.length).toBeGreaterThan(100);
    expect(drawn.filter(([x, y]) => within(x, y))).toEqual([]);
  }
});

describe.each(BACKGROUNDS.map((each) => [each.name, each] as const))('%s with words on it', (name, background) => {
  const options = sceneOptions(background, { seed: 7 });
  const clearing = new Clearing(WORDS, options.width, options.height);

  it('is the same drawing away from them', () => {
    const key = ([x, y]: [number, number]): string => `${Math.round(x)},${Math.round(y)}`;
    // Further from the words than the largest thing that could have been left out.
    const far = ([x, y]: [number, number]): boolean => x > 1150 && x < 1280 && y > 500 && y < 720;
    const bare = new Set(places(background, options, 0.2, null).filter(far).map(key));
    const drawn = new Set(places(background, options, 0.2, clearing).filter(far).map(key));
    if (name === 'broken-ring' || name === 'brockmann-arcs') return; // Drawn in stretches, so its points are not the same ones.
    expect([...drawn].filter((place) => !bare.has(place))).toEqual([]);
    expect(drawn.size).toBeGreaterThanOrEqual(bare.size * 0.9);
  });

  it('is masked in the SVG, under a name of its own', () => {
    const roles = { from: 'a', to: 'b', ground: 'c', ceiling: 1 };
    const marks = svgMarks(background, options, roles, 0, clearing);
    const id = /<mask id="([^"]+)"/.exec(marks)![1]!;
    expect(marks).toContain(`mask="url(#${id})"`);
    const other = svgMarks(background, options, roles, 0, new Clearing([box(0, 0, 90, 90)], options.width, options.height));
    expect(other).not.toContain(id);
  });
});

describe('words in the liquid', () => {
  it('stand still while it goes round them', () => {
    const fluid = new Fluid(1280, 720, new Clearing(WORDS, 1280, 720));
    for (let i = 0; i < 40; i++) {
      fluid.push(100 + i * 18, 265, 1500, 200, true, { strength: 0.6, reach: 200, settle: 5 });
      fluid.step(1 / 60, true, { strength: 0.6, reach: 200, settle: 5 });
    }
    for (const [x, y] of [[300, 265], [500, 300], [200, 400]] as const) {
      expect(fluid.move(x, y)[0]).toBeCloseTo(x, 0);
      expect(fluid.move(x, y)[1]).toBeCloseTo(y, 0);
    }
    const [x, y] = fluid.move(400, 130);
    expect(Math.hypot(x - 400, y - 130)).toBeGreaterThan(2);
    // Nothing that had room at rest is carried onto them.
    const clearing = new Clearing(WORDS, 1280, 720);
    const carried: [number, number][] = [];
    for (let i = 0; i < 1280; i += 5) for (let j = 0; j < 720; j += 5) if (clearing.room(i, j) > 0) carried.push(fluid.move(i, j));
    expect(carried.filter(([i, j]) => within(i, j))).toEqual([]);
  });
});

describe('withBleed', () => {
  it('adds as much as anything can be carried, and leaves the centre where it was', () => {
    const bleed = bleedFor(FLUID);
    expect(bleed).toBe(72);
    const options = sceneOptions(BACKGROUNDS[0]!, { originX: 0.82, originY: 0.3 });
    const wide = withBleed(options, bleed);
    expect([wide.width, wide.height]).toEqual([1280 + 144, 720 + 144]);
    expect(wide.originX * wide.width - bleed).toBeCloseTo(0.82 * 1280);
    expect(wide.originY * wide.height - bleed).toBeCloseTo(0.3 * 720);
    expect(withBleed(options, 0)).toBe(options);
  });

  it.each(BACKGROUNDS.map((each) => [each.name, each] as const))('%s fills the room it is given', (name, background) => {
    const options = withBleed(sceneOptions(background, { seed: 7 }), 72);
    const drawn = places(background, options, 0, null);
    const edges: Record<string, (place: [number, number]) => boolean> = {
      top: ([, y]) => y < 72,
      bottom: ([, y]) => y > options.height - 72,
      left: ([x]) => x < 72,
      right: ([x]) => x > options.width - 72,
    };
    // Two have a sky, one crosses the frame in a band, and one is a single flare that never reached the edges.
    const open: Record<string, string[]> = {
      ridgeline: ['top'],
      'terrain-mesh': ['top'],
      'cube-helix': ['top', 'bottom'],
      'radial-spokes': Object.keys(edges),
    };
    for (const [side, edge] of Object.entries(edges)) {
      if (open[name]?.includes(side)) continue;
      expect(drawn.filter(([x, y]) => x >= 0 && y >= 0 && x <= options.width && y <= options.height && edge([x, y])).length).toBeGreaterThan(3);
    }
  });
});

