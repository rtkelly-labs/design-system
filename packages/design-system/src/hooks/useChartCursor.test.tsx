import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { type Cell, stepAlong, stepInGrid, useChartCursor } from './useChartCursor';

const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
const grids = fc.tuple(fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 30 })).chain(([rows, columns]) => fc.record({
  size: fc.constant<Cell>([rows, columns]),
  from: fc.tuple(fc.nat(rows - 1), fc.nat(columns - 1)),
}));

describe('stepInGrid', () => {
  it('never leaves the grid, and always goes somewhere', async () => {
    await fc.assert(fc.property(grids, fc.array(fc.constantFrom(...KEYS)), ({ size, from }, keys) => {
      const [row, column] = keys.reduce<Cell>((at, key) => stepInGrid(key, at, size)!, from);
      expect(row >= 0 && row < size[0] && column >= 0 && column < size[1]).toBe(true);
    }));
  });
  it('comes back with the opposite arrow, except from an edge', async () => {
    await fc.assert(fc.property(grids, fc.constantFrom(['ArrowLeft', 'ArrowRight'], ['ArrowRight', 'ArrowLeft'], ['ArrowUp', 'ArrowDown'], ['ArrowDown', 'ArrowUp']), ({ size, from }, [out, back]) => {
      const there = stepInGrid(out!, from, size)!;
      if (there.join() !== from.join()) expect(stepInGrid(back!, there, size)).toEqual(from);
    }));
  });
  it('reaches every cell from any other', async () => {
    await fc.assert(fc.property(grids, ({ size, from }) => {
      let at = stepInGrid('Home', stepInGrid('PageUp', from, size)!, size)!;
      expect(at).toEqual([0, 0]);
      for (let i = 1; i < size[0]; i++) at = stepInGrid('ArrowDown', at, size)!;
      for (let i = 1; i < size[1]; i++) at = stepInGrid('ArrowRight', at, size)!;
      expect(at).toEqual([size[0] - 1, size[1] - 1]);
    }));
  });
  it('leaves every other key to the page', () => {
    expect(stepInGrid('Tab', [0, 0], [3, 3])).toBeUndefined();
    expect(stepAlong('ArrowDown', 0, 3, 'x')).toBeUndefined();
  });
});

/** What a flow leads to: marks that are in no grid, and go to each other by name. */
const LEADS: Record<string, string> = { visits: 'trials', trials: 'paid' };
function Flow({ names, onPick }: { names: readonly string[]; onPick?: (name: string) => void }) {
  const cursor = useChartCursor<string>();
  const { shown, grid } = cursor.among({
    find: (name) => names.find((one) => one === name),
    rest: names[0]!,
    idOf: (name) => `flow-${name}`,
    go: (key, from) => (key === 'ArrowRight' ? LEADS[from] : undefined),
    select: onPick,
  });
  return (
    <>
      <svg role="grid" {...grid} aria-label="Flow">{names.map((name) => <rect key={name} id={`flow-${name}`} role="gridcell" aria-label={name} onMouseEnter={() => cursor.point(name)} />)}</svg>
      <output>{shown ?? 'nothing'}</output>
    </>
  );
}

describe('useChartCursor', () => {
  const flow = () => screen.getByRole('grid');

  it('goes the way the chart runs: the next mark is at the left where it follows a right-to-left page', () => {
    render(<div style={{ direction: 'rtl' }}><Flow names={['visits', 'trials', 'paid']} /></div>);
    fireEvent.focus(flow());
    fireEvent.keyDown(flow(), { key: 'ArrowRight' });
    expect(screen.getByText('visits')).toBeTruthy();
    fireEvent.keyDown(flow(), { key: 'ArrowLeft' });
    expect(screen.getByText('trials')).toBeTruthy();
  });
  const read = () => screen.getByRole('status').textContent;
  const reached = () => flow().getAttribute('aria-activedescendant');

  it('starts where the chart says, goes where the chart says, and stays where there is nowhere to go', () => {
    render(<Flow names={['visits', 'trials', 'paid']} />);
    expect([read(), reached()]).toEqual(['nothing', null]);
    fireEvent.focus(flow());
    expect([read(), reached()]).toEqual(['visits', 'flow-visits']);
    for (const _ of [1, 2, 3, 4]) fireEvent.keyDown(flow(), { key: 'ArrowRight' });
    expect([read(), reached()]).toEqual(['paid', 'flow-paid']);
    fireEvent.blur(flow());
    expect([read(), reached()]).toEqual(['nothing', null]);
  });
  it('reads out what the pointer is at, until a key is pressed', () => {
    render(<Flow names={['visits', 'trials', 'paid']} />);
    fireEvent.focus(flow());
    fireEvent.mouseEnter(screen.getByRole('gridcell', { name: 'paid' }));
    expect([read(), reached()]).toEqual(['paid', 'flow-visits']);
    fireEvent.keyDown(flow(), { key: 'ArrowRight' });
    expect(read()).toBe('trials');
  });
  it('stays with a mark when the others change, and goes back to the start when it is gone', () => {
    const { rerender } = render(<Flow names={['visits', 'trials', 'paid']} />);
    fireEvent.focus(flow());
    fireEvent.keyDown(flow(), { key: 'ArrowRight' });
    rerender(<Flow names={['paid', 'trials']} />);
    expect(read()).toBe('trials');
    rerender(<Flow names={['paid']} />);
    expect(read()).toBe('paid');
    // It has settled there, so neither a new start nor the old mark moves it.
    rerender(<Flow names={['trials', 'paid']} />);
    expect(read()).toBe('paid');
  });
  it('stays where focus put it when something else comes to matter most', () => {
    const { rerender } = render(<Flow names={['visits', 'trials']} />);
    fireEvent.focus(flow());
    rerender(<Flow names={['trials', 'visits']} />);
    expect([read(), reached()]).toEqual(['visits', 'flow-visits']);
  });
  it('keeps the page from scrolling only for a key it has a use for', () => {
    const onPick = vi.fn();
    const { rerender } = render(<Flow names={['visits', 'trials']} />);
    // `fireEvent` is false when the page is kept from it.
    expect(fireEvent.keyDown(flow(), { key: ' ' })).toBe(true);
    expect(fireEvent.keyDown(flow(), { key: 'ArrowDown' })).toBe(true);
    rerender(<Flow names={['visits', 'trials']} onPick={onPick} />);
    expect(fireEvent.keyDown(flow(), { key: 'Enter' })).toBe(false);
    expect(onPick).toHaveBeenCalledWith('visits');
  });
});
