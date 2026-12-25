import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import * as connectStage from '../lib/backgrounds/connectStage';
import { dotGridBackground } from '../lib/backgrounds/generators/dot-grid';
import { GeneratedBackground, type GeneratedBackgroundProps } from './GeneratedBackground';

const playing = { show: vi.fn(), size: vi.fn(), play: vi.fn(), close: vi.fn() };
// A spy and not `vi.mock`: test files share one module graph, and the component may already be in it.
let openShow: MockInstance<typeof connectStage.openShow>;

let see: (isIntersecting: boolean) => Promise<void>;
let reduced = false;

beforeEach(() => {
  vi.clearAllMocks();
  reduced = false;
  openShow = vi.spyOn(connectStage, 'openShow').mockImplementation(async (_canvas, _show, onNews) => {
    onNews('drawn');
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

afterEach(() => {
  vi.unstubAllGlobals();
  openShow.mockRestore();
});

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

  it('is told when only its colours change', async () => {
    const { rerender } = render(scene());
    await see(true);
    const before = openShow.mock.calls[0]![1].roles;
    rerender(scene({ accent: 'secondary' }));
    expect(playing.show).toHaveBeenCalledTimes(1);
    expect(playing.show.mock.lastCall![0].roles.from).not.toBe(before.from);
    rerender(scene({ accent: 'secondary' }));
    expect(playing.show).toHaveBeenCalledTimes(1);
  });

  it('pauses before it is given a size, so a paused one never takes a step', async () => {
    render(scene({ paused: true }));
    await see(true);
    expect(playing.play).toHaveBeenCalledWith(false);
    expect(playing.play.mock.invocationCallOrder[0]).toBeLessThan(playing.size.mock.invocationCallOrder[0]!);
  });

  it('goes back to the still for a background the stage cannot play, and does not keep asking', async () => {
    const { container, rerender } = render(scene());
    await see(true);
    const mine = { ...dotGridBackground, name: 'mine' };
    rerender(scene({ background: mine }));
    await act(async () => openShow.mock.calls[0]![2]('refused'));
    expect(container.firstElementChild).not.toHaveProperty('dataset.live');
    expect(container.querySelector('canvas')).toBeNull();
    rerender(scene({ background: mine }));
    await see(true);
    expect(openShow).toHaveBeenCalledTimes(1);
    rerender(scene());
    expect(openShow).toHaveBeenCalledTimes(2);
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
