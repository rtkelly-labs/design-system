import { describe, expect, it, vi } from 'vitest';

import { budgetFor, type Budget, Stage, type StageMessage, type StageReport } from './stage';
import { defineBackground, sceneOptions } from './types';

const sample = vi.fn(() => null);
const seen: number[] = [];
const plain = defineBackground({
  name: 'plain',
  label: 'Plain',
  description: '',
  family: 'field',
  weight: { backdrop: { dark: 1, light: 1 }, art: { dark: 1, light: 1 } },
  sample,
  draw: (_pen, _scene, t) => void seen.push(t),
});

function setUp(budget: Budget = { framesPerSecond: 20, pixels: 1000 * 1000 }) {
  sample.mockClear();
  seen.length = 0;
  let next: ((now: number) => void) | null = null;
  const reports: StageReport[] = [];
  const stage = new Stage([plain], budget, (report) => reports.push(report), (tick) => void (next = tick));
  const canvas = () => {
    const element = { width: 0, height: 0 };
    const context = { canvas: element, setTransform() {}, clearRect() {}, beginPath() {}, stroke() {}, fill() {} };
    return Object.assign(element, { getContext: () => context }) as unknown as HTMLCanvasElement;
  };
  const show = { name: 'plain', options: sceneOptions(plain), roles: { from: 'a', to: 'a', ground: 'b', ceiling: 1 }, duration: 1000 };
  return {
    stage,
    show,
    canvas,
    reports,
    waiting: () => next !== null,
    frame: (now: number) => {
      const tick = next;
      next = null;
      tick?.(now);
    },
    send: (...messages: StageMessage[]) => messages.forEach((message) => stage.handle(message)),
  };
}

describe('Stage', () => {
  it('draws the first frame as soon as it has a size, and says so once', () => {
    const { send, canvas, show, reports, waiting } = setUp();
    send({ type: 'open', id: 1, canvas: canvas(), show });
    expect(seen).toEqual([]);
    expect(waiting()).toBe(false);
    send({ type: 'size', id: 1, width: 400, height: 200 });
    expect(seen).toEqual([0]);
    send({ type: 'size', id: 1, width: 500, height: 200 });
    expect(reports).toEqual([{ id: 1, news: 'drawn' }]);
  });

  it('draws at its own rate and not at the screen’s', () => {
    const { send, canvas, show, frame } = setUp();
    send({ type: 'open', id: 1, canvas: canvas(), show }, { type: 'size', id: 1, width: 400, height: 200 });
    for (let now = 1000; now < 2000; now += 1000 / 60) frame(now);
    expect(seen.length).toBeGreaterThanOrEqual(20);
    expect(seen.length).toBeLessThanOrEqual(22);
  });

  it('holds a paused frame, stops asking for more, and carries on from it', () => {
    const { send, canvas, show, frame, waiting } = setUp();
    send({ type: 'open', id: 1, canvas: canvas(), show }, { type: 'size', id: 1, width: 400, height: 200 });
    frame(1000);
    const held = seen.at(-1)!;
    send({ type: 'play', id: 1, playing: false });
    frame(1050);
    expect(waiting()).toBe(false);
    send({ type: 'play', id: 1, playing: true });
    frame(90_000);
    expect(seen.at(-1)! - held).toBeCloseTo(0.1);
  });

  it('keeps the scene when only the colours change', () => {
    const { send, canvas, show } = setUp();
    send({ type: 'open', id: 1, canvas: canvas(), show }, { type: 'size', id: 1, width: 400, height: 200 });
    send({ type: 'show', id: 1, show: { ...show, roles: { ...show.roles, from: 'c' } } });
    expect(sample).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(2);
    send({ type: 'show', id: 1, show: { ...show, options: { ...show.options, seed: 9 } } });
    expect(sample).toHaveBeenCalledTimes(2);
  });

  it('shares its pixels between canvases, and gives them back', () => {
    const { send, canvas, show } = setUp({ framesPerSecond: 20, pixels: 400 * 400 });
    const [one, two] = [canvas(), canvas()];
    send({ type: 'open', id: 1, canvas: one, show }, { type: 'size', id: 1, width: 400, height: 400 });
    expect(one.width).toBe(400);
    send({ type: 'open', id: 2, canvas: two, show }, { type: 'size', id: 2, width: 400, height: 400 });
    expect([one.width, two.width]).toEqual([283, 283]);
    send({ type: 'close', id: 2 });
    expect(one.width).toBe(400);
  });
});

describe('a background the stage does not know', () => {
  it('is refused, whether it is opened or changed to', () => {
    const { send, canvas, show, reports, frame } = setUp();
    send({ type: 'open', id: 1, canvas: canvas(), show: { ...show, name: 'mine' } });
    send({ type: 'open', id: 2, canvas: canvas(), show }, { type: 'size', id: 2, width: 400, height: 200 });
    send({ type: 'show', id: 2, show: { ...show, name: 'mine' } });
    expect(reports).toEqual([{ id: 1, news: 'refused' }, { id: 2, news: 'drawn' }, { id: 2, news: 'refused' }]);
    seen.length = 0;
    frame(1000);
    expect(seen).toEqual([]);
  });
});

describe('budgetFor', () => {
  const probe = (renderer: string | null) =>
    ({
      getContext: () => (renderer === null ? null : { RENDERER: 1, getExtension: () => null, getParameter: () => renderer }),
    }) as unknown as HTMLCanvasElement;

  it('spends less where a processor does the drawing', () => {
    const gpu = budgetFor(probe('Apple M2'));
    for (const software of [null, 'ANGLE (Google, Vulkan (SwiftShader Device))', 'llvmpipe (LLVM 15)']) {
      expect(budgetFor(probe(software)).pixels).toBeLessThan(gpu.pixels);
    }
  });
});
