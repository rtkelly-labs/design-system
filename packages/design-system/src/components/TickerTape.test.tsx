import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TickerTape } from './TickerTape';

const HOLD = 4800;
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const shown = () =>
  [...document.querySelectorAll('[data-slot="ticker-tape-item"]')].filter((n) => !n.classList.contains('invisible')).map((n) => n.textContent);

function preferReducedMotion() {
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: media.includes('reduce'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('TickerTape', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows one item, holds it, then replaces it and comes back round', () => {
    render(<TickerTape items={['One', 'Two']} />);
    expect(shown()).toEqual(['One']);
    wait(HOLD - 1);
    expect(shown()).toEqual(['One']);
    wait(1);
    expect(shown()).toEqual(['Two']);
    wait(HOLD);
    expect(shown()).toEqual(['One']);
  });

  it('pauses, steps while paused, and plays again with the button still focused', () => {
    render(<TickerTape items={['One', 'Two', 'Three']} />);
    const pause = screen.getByRole('button', { name: 'Pause' });
    act(() => pause.focus());
    fireEvent.click(pause);
    wait(HOLD * 2);
    expect(shown()).toEqual(['One']);
    fireEvent.click(screen.getByRole('button', { name: 'Next item' }));
    expect(shown()).toEqual(['Two']);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    wait(HOLD);
    expect(shown()).toEqual(['Three']);
  });

  it('goes on when the item that had focus is taken away, with or without a blur', () => {
    const { rerender } = render(<TickerTape items={[<a key="a" href="/a">One</a>, 'Two']} />);
    const link = screen.getByRole('link', { name: 'One' });
    act(() => link.focus());
    // Firefox and Safari fire nothing when a focused element is removed.
    const stop = (event: Event) => event.stopImmediatePropagation();
    window.addEventListener('focusout', stop, true);
    rerender(<TickerTape items={['Three', 'Four']} />);
    window.removeEventListener('focusout', stop, true);
    wait(HOLD);
    expect(shown()).toEqual(['Four']);
  });

  it('does not submit a form it is in', () => {
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(<form onSubmit={submit}><TickerTape items={['One', 'Two']} /></form>);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next item' }));
    expect(submit).not.toHaveBeenCalled();
  });

  it('counts in figures where squares would push the controls out', () => {
    const position = () => document.querySelector('[data-slot="ticker-tape-position"]')!;
    const many = (count: number) => Array.from({ length: count }, (_, i) => `Item ${i}`);
    const { rerender } = render(<TickerTape items={many(8)} />);
    expect([position().children.length, position().textContent]).toEqual([8, '']);
    rerender(<TickerTape items={many(100)} />);
    expect([position().children.length, position().textContent]).toEqual([0, '1 of 100']);
  });

  it('waits while the pointer or focus is on the item', () => {
    render(<TickerTape items={[<a key="a" href="/a">One</a>, 'Two']} />);
    const cell = document.querySelector('[data-slot="ticker-tape-items"]')!;
    fireEvent.mouseEnter(cell);
    wait(HOLD * 2);
    expect(shown()).toEqual(['One']);
    fireEvent.mouseLeave(cell);
    const link = screen.getByRole('link', { name: 'One' });
    act(() => link.focus());
    wait(HOLD * 2);
    expect(shown()).toEqual(['One']);
    act(() => link.blur());
    wait(HOLD);
    expect(shown()).toEqual(['Two']);
  });

  it('starts paused under prefers-reduced-motion, and plays if asked', () => {
    preferReducedMotion();
    render(<TickerTape items={['One', 'Two']} />);
    wait(HOLD * 2);
    expect(shown()).toEqual(['One']);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    wait(HOLD);
    expect(shown()).toEqual(['Two']);
  });

  it('starts paused when defaultPaused', () => {
    render(<TickerTape items={['One', 'Two']} defaultPaused />);
    wait(HOLD * 2);
    expect(shown()).toEqual(['One']);
  });

  it('has nothing to control with one item, and keeps an item when the list shrinks', () => {
    const { rerender } = render(<TickerTape items={['One', 'Two', 'Three']} />);
    wait(HOLD);
    wait(HOLD);
    expect(shown()).toEqual(['Three']);
    rerender(<TickerTape items={['One']} />);
    expect(shown()).toEqual(['One']);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is a region named by its title, with the addon docked', () => {
    render(<TickerTape title="Service news" items={['One']} endAddon={<span>Dock</span>} />);
    expect(screen.getByRole('region', { name: 'Service news' }).textContent).toContain('Dock');
  });

  it('is fixed to the top when sticky', () => {
    const { container } = render(<TickerTape items={['One']} sticky />);
    expect(container.firstElementChild?.className).toContain('fixed');
  });

  it('renders on the server', () => {
    expect(renderToString(<TickerTape items={['One', 'Two']} />)).toContain('One');
  });

  it('emits no palette-pinned class', () => {
    const FORBIDDEN = /brutalist-|--color-white|--border-color|zinc-|-red-\d|bg-black|text-white|border-white/;
    const { container } = render(<TickerTape title="Audit" items={['One', 'Two']} endAddon={<span>End</span>} />);
    for (const node of container.querySelectorAll<HTMLElement>('*')) {
      expect(node.getAttribute('class') ?? '', `${node.tagName} pins a palette entry`).not.toMatch(FORBIDDEN);
    }
  });
});
