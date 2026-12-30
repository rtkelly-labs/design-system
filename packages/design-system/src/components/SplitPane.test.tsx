import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SplitPane, type SplitPaneProps } from './SplitPane';

const view = (props: Partial<SplitPaneProps> = {}) => <SplitPane label="Files" start="one" end="two" {...props} />;
const divider = () => screen.getByRole('separator', { name: 'Files' });
const now = () => Number(divider().getAttribute('aria-valuenow'));
const press = (key: string, shiftKey = false) => fireEvent.keyDown(divider(), { key, shiftKey });
/** The mouse, which is pointer 1. A pointer that does not exist cannot be captured. */
const pointerDown = () => fireEvent.pointerDown(divider(), { button: 0, pointerId: 1 });
/** jsdom lays nothing out. */
const layOut = (width: number, height: number) => {
  divider().parentElement!.getBoundingClientRect = () => ({ left: 100, top: 0, width, height }) as DOMRect;
};

describe('SplitPane', () => {
  it('names the divider, and says which pane it sizes', () => {
    render(view({ defaultSize: 30 }));
    expect(document.getElementById(divider().getAttribute('aria-controls')!)!.textContent).toBe('one');
    expect(divider().getAttribute('aria-orientation')).toBe('vertical');
    expect(now()).toBe(30);
  });

  it('moves with the arrow keys of its orientation and stops at its ends', () => {
    const { rerender } = render(view({ minSize: 20, maxSize: 70 }));
    press('ArrowRight');
    press('ArrowLeft', true);
    press('ArrowDown');
    expect(now()).toBe(42);
    press('Home');
    press('ArrowLeft');
    expect(now()).toBe(20);
    press('End');
    expect(now()).toBe(70);
    rerender(view({ orientation: 'vertical' }));
    press('ArrowUp');
    expect(now()).toBe(68);
  });

  it('follows the pointer while it is down, and no longer', () => {
    const onSizeChange = vi.fn();
    render(view({ onSizeChange }));
    layOut(400, 100);
    fireEvent.pointerMove(divider(), { clientX: 200 });
    expect(now()).toBe(50);
    pointerDown();
    fireEvent.pointerMove(divider(), { clientX: 200 });
    fireEvent.pointerMove(divider(), { clientX: 9000 });
    fireEvent.pointerUp(divider());
    fireEvent.pointerMove(divider(), { clientX: 200 });
    expect(onSizeChange.mock.calls).toEqual([[25], [85]]);
    fireEvent.doubleClick(divider());
    expect(now()).toBe(50);
  });

  it('stays at the size the caller gives', () => {
    const onSizeChange = vi.fn();
    render(view({ size: 40, onSizeChange }));
    press('ArrowRight');
    expect(onSizeChange.mock.calls).toEqual([[42]]);
    expect(now()).toBe(40);
  });

  it('measures from the right where the text runs right to left', () => {
    render(<div dir="rtl">{view({ defaultSize: 30 })}</div>);
    // jsdom does not take `direction` from `dir`.
    divider().parentElement!.style.direction = 'rtl';
    layOut(400, 100);
    press('ArrowLeft');
    expect(now()).toBe(32);
    pointerDown();
    fireEvent.pointerMove(divider(), { clientX: 400 });
    expect(now()).toBe(25);
  });

  it('leaves an arrow with Alt, Control or Meta to the browser', () => {
    render(view());
    for (const held of ['altKey', 'ctrlKey', 'metaKey']) expect(fireEvent.keyDown(divider(), { key: 'ArrowLeft', [held]: true })).toBe(true);
    expect(now()).toBe(50);
  });

  it('makes a pane a named stop for the keyboard while it scrolls, and only then', () => {
    const measure: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { measure.push(callback); }
      observe() {}
      disconnect() {}
    });
    try {
      const { container } = render(view({ endLabel: 'Code' }));
      const height = (pane: string, value: number) => Object.defineProperty(container.querySelector(`[data-slot="split-pane-${pane}"]`)!, 'scrollHeight', { configurable: true, value });
      const regions = () => {
        act(() => measure.forEach((callback) => callback()));
        return screen.queryAllByRole('region').map((region) => `${region.getAttribute('aria-label')} ${region.tabIndex}`);
      };
      expect(regions()).toEqual([]);
      height('start', 900);
      height('end', 900);
      expect(regions()).toEqual(['Files 0', 'Code 0']);
      height('start', 0);
      expect(regions()).toEqual(['Code 0']);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
