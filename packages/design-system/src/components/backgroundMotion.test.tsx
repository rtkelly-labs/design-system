import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import * as connectStage from '../lib/backgrounds/connectStage';
import { dotGridBackground } from '../lib/backgrounds/generators/dot-grid';
import { GeneratedBackground, type GeneratedBackgroundProps } from './GeneratedBackground';

const playing = { show: vi.fn(), size: vi.fn(), play: vi.fn(), point: vi.fn(), close: vi.fn() };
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

  it('tells the stage where the pointer is on it, and when it is held', async () => {
    const { container } = render(scene({ animated: false, fluid: { strength: 0.8 } }));
    await see(true);
    expect(openShow.mock.calls[0]![1]).toMatchObject({ loops: false, fluid: { strength: 0.8, reach: 240, settle: 5 } });
    const box = container.querySelector('canvas')!.parentElement!;
    box.getBoundingClientRect = () => new DOMRect(100, 100, 200, 100);
    fireEvent(window, new MouseEvent('pointermove', { clientX: 20, clientY: 20 }));
    expect(playing.point).not.toHaveBeenCalled();
    fireEvent(window, new MouseEvent('pointermove', { clientX: 150, clientY: 150 }));
    expect(playing.point).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5 }, false);
    fireEvent(document.body, new MouseEvent('pointerdown', { clientX: 200, clientY: 150, bubbles: true }));
    expect(playing.point).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5 }, true);
    fireEvent(window, new MouseEvent('pointermove', { clientX: 400, clientY: 150 }));
    expect(playing.point).toHaveBeenLastCalledWith(null, true);
  });

  it.each(['button', 'p'])('leaves a press on a %s to do what it always does', async (tag) => {
    const { container } = render(<div><button type="button">Go</button><p>Words</p>{scene({ fluid: true })}</div>);
    await see(true);
    container.querySelector('canvas')!.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
    fireEvent(container.querySelector(tag)!, new MouseEvent('pointerdown', { clientX: 50, clientY: 50, bubbles: true }));
    expect(playing.point).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5 }, false);
    expect(fireEvent(document, new Event('selectstart', { cancelable: true }))).toBe(true);
  });

  it('is held through a landmark, which is not a control', async () => {
    const { container } = render(<div role="region" aria-label="Top">{scene({ fluid: true })}</div>);
    await see(true);
    container.querySelector('canvas')!.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
    fireEvent(container.querySelector('[role=region]')!, new MouseEvent('pointerdown', { clientX: 50, clientY: 50, bubbles: true }));
    expect(playing.point).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5 }, true);
  });

  it('selects nothing while the drawing is held', async () => {
    const { container } = render(scene({ fluid: true }));
    await see(true);
    container.querySelector('canvas')!.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
    fireEvent(document.body, new MouseEvent('pointerdown', { clientX: 50, clientY: 50, bubbles: true }));
    expect(fireEvent(document, new Event('selectstart', { cancelable: true }))).toBe(false);
    fireEvent(window, new MouseEvent('pointerup', { clientX: 50, clientY: 50 }));
    expect(fireEvent(document, new Event('selectstart', { cancelable: true }))).toBe(true);
  });

  it.each(['paused', 'reduced'])('leaves selecting text alone when it is %s', async (why) => {
    reduced = why === 'reduced';
    const { container } = render(scene({ fluid: true, paused: why === 'paused' }));
    await see(true);
    (container.querySelector('svg')!.nextElementSibling as HTMLElement).getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
    fireEvent(document.body, new MouseEvent('pointerdown', { clientX: 50, clientY: 50, bubbles: true }));
    expect(fireEvent(document, new Event('selectstart', { cancelable: true }))).toBe(true);
  });

  describe('with clear space', () => {
    /** 640×360 on screen, for a frame of 1280×720, with a button at 100, 60. */
    const page = (props: Partial<GeneratedBackgroundProps> = {}) => (
      <section>
        {scene({ animated: false, clearSpace: true, ...props })}
        <button type="button" data-clear>Go</button>
        <p>Not marked</p>
      </section>
    );
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(360);
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return this.tagName === 'BUTTON' ? new DOMRect(100, 60, 80, 40) : new DOMRect(0, 0, 640, 360);
      });
    });
    afterEach(() => vi.restoreAllMocks());

    it('tells the stage where what is marked is, in the units of the frame, and nothing else', async () => {
      render(page());
      await see(true);
      expect(openShow.mock.calls[0]![1].clear).toEqual([[172, 106, 388, 106, 388, 214, 172, 214]]);
    });

    it('allows for the part of the frame that is past the edge', async () => {
      render(page({ fluid: true }));
      await see(true);
      expect(openShow.mock.calls[0]![1].clear![0]!.slice(0, 2)).toEqual([172 + 72, 106 + 72]);
    });

    it('takes a number as a share of the usual space, and hears when it is turned off', async () => {
      const { rerender } = render(page({ clearSpace: 0 }));
      await see(true);
      expect(openShow.mock.calls[0]![1].clear![0]!.slice(0, 2)).toEqual([200, 120]);
      rerender(page({ clearSpace: false, animated: true }));
      expect(playing.show.mock.lastCall![0].clear).toBeNull();
    });

    it('is drawn once, and does not move, for a reader who asked for less motion', async () => {
      reduced = true;
      render(page({ animated: true, fluid: true }));
      await see(true);
      expect(openShow.mock.calls[0]![1]).toMatchObject({ loops: false });
      fireEvent(window, new MouseEvent('pointermove', { clientX: 150, clientY: 150 }));
      expect(playing.point).not.toHaveBeenCalled();
    });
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
