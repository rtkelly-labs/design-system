import { describe, expect, it } from 'vitest';

import { FLUID, Fluid } from './fluid';
import { BACKGROUNDS } from './registry';
import { sceneOptions, type Trace } from './types';
import { warpedPen } from './warpPen';

/** A pull to the right through the middle, as a hand would make it. */
function pulled(options = FLUID, speed = 900) {
  const fluid = new Fluid(1280, 720);
  for (let i = 0; i < 20; i++) {
    fluid.push(400 + i * 15, 360, speed, 0, true, options);
    fluid.step(1 / 60, true, options);
  }
  return fluid;
}
const offset = (fluid: Fluid, x: number, y: number) => {
  const [mx, my] = fluid.move(x, y);
  return Math.hypot(mx - x, my - y);
};

describe('Fluid', () => {
  it('leaves everything where it is until it is pushed', () => {
    const fluid = new Fluid(1280, 720);
    expect(fluid.move(300, 200)).toEqual([300, 200]);
    expect(fluid.touches(0, 0, 1280, 720)).toBe(false);
  });

  it('is pulled along with the pointer, and by more when it is stronger', () => {
    const at = (strength: number) => pulled({ ...FLUID, strength }).move(640, 360)[0] - 640;
    expect(at(0)).toBe(0);
    expect(at(0.2)).toBeGreaterThan(2);
    expect(at(0.6)).toBeGreaterThan(at(0.2));
  });

  it('is slight by default, even held and pulled hard', () => {
    const fluid = pulled(FLUID, 5000);
    expect(offset(fluid, 640, 360)).toBeGreaterThan(4);
    for (let x = 0; x <= 1280; x += 40) for (let y = 0; y <= 720; y += 40) expect(offset(fluid, x, y)).toBeLessThan(75);
  });

  it('curls: what is beside the pull goes back the other way', () => {
    const fluid = pulled({ strength: 0.5, reach: 150, settle: 3 });
    const beside = [500, 560, 620, 680].flatMap((x) => [140, 180, 540, 580].map((y) => fluid.move(x, y)[0] - x));
    expect(Math.min(...beside)).toBeLessThan(-0.5);
  });

  it('comes home in about the time it is given', () => {
    for (const settle of [1, 4]) {
      const options = { ...FLUID, settle };
      const fluid = pulled(options);
      const from = offset(fluid, 640, 360);
      for (let t = 0; t < settle; t += 1 / 60) fluid.step(1 / 60, false, options);
      expect(offset(fluid, 640, 360)).toBeLessThan(from * 0.25);
    }
  });

  it('is unmoved when it is given no reach', () => {
    const none = { ...FLUID, reach: 0 };
    const fluid = new Fluid(1280, 720);
    fluid.push(0, 0, 900, 900, true, none);
    expect(fluid.step(1 / 60, true, none)).toBe(false);
    expect(fluid.move(0, 0)).toEqual([0, 0]);
  });

  it('never drags anything past its reach, however hard it is thrown and however long a frame takes', () => {
    const wild = { strength: 1, reach: 400, settle: 10 };
    const fluid = new Fluid(1280, 720);
    for (let i = 0; i < 200; i++) {
      fluid.push(640, 360, i % 2 ? 1e6 : -1e6, 1e6, true, wild);
      fluid.step(0.1, true, wild);
    }
    for (let x = 0; x <= 1280; x += 80) expect(offset(fluid, x, 300)).toBeLessThanOrEqual(601);
  });
});

describe('warpedPen', () => {
  function drawn(draw: (trace: Trace) => void, fluid: Fluid) {
    const points: [number, number][] = [];
    let arcs = 0;
    const trace: Trace = {
      moveTo: (x, y) => points.push([x, y]),
      lineTo: (x, y) => points.push([x, y]),
      arc: () => arcs++,
      closePath: () => {},
    };
    const pen = { stroke: () => trace, fill: () => trace, face: () => trace, room: () => Infinity };
    draw(warpedPen(pen, fluid).stroke(0, 1, 1));
    return { points, arcs };
  }

  it('changes nothing while the fluid is at rest', () => {
    const { points, arcs } = drawn((t) => {
      t.moveTo(0, 360);
      t.lineTo(1280, 360);
      t.arc(640, 360, 90, 0, 7);
    }, new Fluid(1280, 720));
    expect(points).toEqual([[0, 360], [1280, 360]]);
    expect(arcs).toBe(1);
  });

  it('bends the middle of a line that has points only at its ends', () => {
    const { points } = drawn((t) => {
      t.moveTo(640, 0);
      t.lineTo(640, 720);
    }, pulled());
    expect(points.length).toBeGreaterThan(20);
    expect(Math.max(...points.map(([x]) => x))).toBeGreaterThan(650);
  });

  it('bends a large circle and only moves a dot', () => {
    const fluid = pulled();
    expect(drawn((t) => t.arc(640, 360, 100, 0, Math.PI * 2), fluid).arcs).toBe(0);
    expect(drawn((t) => t.arc(640, 360, 3, 0, Math.PI * 2), fluid)).toMatchObject({ arcs: 1 });
  });

  it.each(BACKGROUNDS.map((each) => [each.name, each] as const))('gives %s real numbers', (_name, background) => {
    const options = sceneOptions(background);
    let count = 0;
    let real = true;
    const check = (...values: number[]) => {
      count++;
      real &&= values.every(Number.isFinite);
    };
    const trace: Trace = { moveTo: check, lineTo: check, arc: (x, y, r, a, b) => check(x, y, r, a, b), closePath: () => {} };
    const pen = { stroke: () => trace, fill: () => trace, face: () => trace, room: () => Infinity };
    background.draw(warpedPen(pen, pulled()), background.sample(options), 0.3, options);
    expect(real).toBe(true);
    // What a frame can afford, as for the drawings themselves, with room for the cuts.
    expect(count).toBeLessThanOrEqual(40_000);
  });
});
