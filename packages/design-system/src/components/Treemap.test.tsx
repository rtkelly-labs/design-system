import { fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Treemap } from './Treemap';

const readout = (container: HTMLElement) => container.querySelector('[data-part=readout]')!.textContent;

describe('Treemap', () => {
  it('stays left to right, and keeps each name apart from the words of the sentence', () => {
    const { container } = render(<div dir="rtl"><Treemap label="Bill" items={[{ label: 'Postgres', value: 60, group: 'Data' }, { label: 'Web', value: 30, group: 'Compute' }]} /></div>);
    expect(container.querySelector<HTMLElement>('[data-slot]')!.dir).toBe('ltr');
    const line = container.querySelector<HTMLElement>('[data-part=readout]')!;
    expect(line.dir).toBe('auto');
    expect([...line.querySelectorAll('bdi')].map((each) => each.textContent)).toEqual(['Postgres', 'Data']);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    expect(readout(container)).toMatch(/^Web/);
  });
  it('reads out each box with its group and its share', () => {
    render(<Treemap label="Bill" items={[{ label: 'Cache', value: 10, group: 'Data' }, { label: 'Postgres', value: 60, group: 'Data' }, { label: 'Web', value: 30, group: 'Compute' }]} />);
    screen.getByRole('grid', { name: 'Bill', description: '3 boxes. The largest: Postgres, Data: 60, 60% of all' });
    for (const name of ['Web, Compute: 30, 30% of all', 'Cache, Data: 10, 10% of all']) screen.getByRole('gridcell', { name });
    screen.getByText('Compute');
  });
  it('keeps two of one name in different groups apart', () => {
    render(<Treemap label="Bill" items={[{ label: 'Backups', value: 60, group: 'Data' }, { label: 'Backups', value: 30, group: 'Files' }]} />);
    expect(screen.getAllByRole('gridcell')).toHaveLength(2);
  });
  it('goes through them by size, and to the one beside', () => {
    const { container } = render(<Treemap label="Bill" items={[{ label: 'A', value: 60 }, { label: 'B', value: 40 }, { label: 'C', value: 1 }]} />);
    const grid = screen.getByRole('grid');
    fireEvent.focus(grid);
    fireEvent.keyDown(grid, { key: 'End' });
    expect(readout(container)).toMatch(/^C:/);
    fireEvent.keyDown(grid, { key: 'PageUp' });
    expect(readout(container)).toMatch(/^B:/);
    fireEvent.keyDown(grid, { key: 'ArrowLeft' });
    expect(readout(container)).toMatch(/^A:/);
  });
  it('writes a large number short, and not so short that two read the same', () => {
    const { container } = render(<Treemap label="Cost" items={[['Compute', 18_200], ['Queues', 1800], ['Cache', 1500]].map(([name, value]) => ({ label: String(name), value: Number(value) }))} />);
    for (const said of ['18.2k', '1.8k', '1.5k']) expect(container.querySelector('svg')!.textContent).toContain(said);
  });
  it('reads out each of two with one name', () => {
    const { container } = render(<Treemap label="Cost" items={[{ label: 'Backups', value: 3 }, { label: 'Backups', value: 2 }, { label: 'Backups', value: 1, group: '' }]} />);
    const boxes = container.querySelectorAll('[role=gridcell]');
    const said = [...boxes].map((box) => {
      fireEvent.mouseEnter(box.parentElement!);
      return container.querySelector('[data-part=readout]')!.textContent;
    });
    expect(said).toEqual(['Backups: 3, 50% of all', 'Backups: 2, 33.3% of all', 'Backups: 1, 16.7% of all']);
  });
  it('draws groups that are too small as one, inside the chart', () => {
    const { container } = render(<Treemap label="Cost" items={[{ label: 'a', value: 1e6, group: 'Large' }, { label: 'b', value: 1, group: 'Small' }, { label: 'c', value: 1, group: 'Tiny' }]} />);
    screen.getByRole('gridcell', { name: /^2 others: 2, / });
    const [, , width, height] = container.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number);
    for (const box of container.querySelectorAll('[role=gridcell]')) {
      const at = (name: string) => Number(box.getAttribute(name));
      expect(at('x') + at('width')).toBeLessThanOrEqual(width!);
      expect(at('y') + at('height')).toBeLessThanOrEqual(height!);
    }
  });
  it('says when nothing is over zero', () => {
    render(<Treemap label="Bill" items={[{ label: 'A', value: 0 }, { label: 'B', value: -3 }]} />);
    screen.getByText('No data to show.');
  });
  it('has a box for each, or one for those too small to draw, and its shares add up, whatever they are', async () => {
    const item = fc.record({ value: fc.oneof(fc.nat(5), fc.nat(100_000)), group: fc.constantFrom(undefined, 'x', 'y') });
    await fc.assert(fc.property(fc.array(item, { minLength: 1, maxLength: 30 }), (given) => {
      const { container, unmount } = render(<Treemap label="Any" formatValue={String} items={given.map((each, i) => ({ label: `n${i}`, ...each }))} />);
      const boxes = [...container.querySelectorAll('[role=gridcell]')].map((box) => box.getAttribute('aria-label')!);
      expect(boxes.reduce((sum, name) => sum + Number(/: ([\d.]+),/.exec(name)![1]), 0)).toBe(given.reduce((sum, { value }) => sum + value, 0));
      expect(container.innerHTML).not.toContain('NaN');
      unmount();
    }), { numRuns: 60 });
  });
});
