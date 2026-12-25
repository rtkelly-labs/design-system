import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dotGridBackground } from '../lib/backgrounds/generators/dot-grid';
import { GeneratedBackground, type GeneratedBackgroundProps } from './GeneratedBackground';

const playing = { show: vi.fn(), size: vi.fn(), play: vi.fn(), close: vi.fn() };
const openShow = vi.hoisted(() => vi.fn());
vi.mock('../lib/backgrounds/connectStage', () => ({ openShow }));

let see: (isIntersecting: boolean) => Promise<void>;
let reduced = false;

beforeEach(() => {
  vi.clearAllMocks();
  reduced = false;
  openShow.mockImplementation(async (_canvas, _show, onDrawn: () => void) => {
    onDrawn();
    return playing;
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      see = (isIntersecting) => act(async () => callback([{ isIntersecting }]));
    }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => vi.unstubAllGlobals());

const scene = (props: Partial<GeneratedBackgroundProps> = {}) => (
  <GeneratedBackground background={dotGridBackground} animated {...props} />
);

describe('an animated background', () => {
  it('opens nothing until it is seen, then hides the still', async () => {
    const { container } = render(scene());
    expect(openShow).not.toHaveBeenCalled();
    await see(true);
    expect(openShow).toHaveBeenCalledTimes(1);
    expect(openShow.mock.calls[0]![1]).toMatchObject({ name: 'dot-grid', duration: 12_000 });
    expect(container.firstElementChild).toHaveProperty('dataset.live', '');
  });

  it('stops off screen and while paused, and starts again', async () => {
    const { rerender } = render(scene());
    await see(true);
    await see(false);
    expect(playing.play).toHaveBeenLastCalledWith(false);
    await see(true);
    expect(playing.play).toHaveBeenLastCalledWith(true);
    rerender(scene({ paused: true }));
    expect(playing.play).toHaveBeenLastCalledWith(false);
  });

  it('is told of new options without being opened again', async () => {
    const { rerender } = render(scene());
    await see(true);
    rerender(scene({ scene: { seed: 5 } }));
    expect(playing.show.mock.lastCall![0].options.seed).toBe(5);
    expect(openShow).toHaveBeenCalledTimes(1);
  });

  it('never moves for a reader who asked for less motion', async () => {
    reduced = true;
    const { container } = render(scene());
    await see(true);
    expect(openShow).not.toHaveBeenCalled();
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('closes when it goes, even if it was still opening', async () => {
    let finish = (_: typeof playing) => {};
    openShow.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { unmount } = render(scene());
    await see(true);
    unmount();
    await act(async () => finish(playing));
    expect(playing.close).toHaveBeenCalledTimes(1);
  });
});
