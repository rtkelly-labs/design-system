import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DependencyGraph } from '../../lib/dependencyGraph';
import { DependencyLayers } from './DependencyLayers';

const graph: DependencyGraph = {
  groups: [{ id: 'top', label: 'Top' }, { id: 'mid', label: 'Middle' }, { id: 'low', label: 'Low' }],
  nodes: [{ id: 'a', group: 'top' }, { id: 'b', group: 'mid' }, { id: 'c', group: 'low' }, { id: 'd', group: 'low' }, { id: 'loose' }],
  edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }, { from: 'c', to: 'd' }, { from: 'c', to: 'a' }, { from: 'loose', to: 'a' }],
};
const layers = () => within(screen.getByRole('list', { name: 'Layers, the top one first' })).getAllByRole('listitem').map((item) => item.textContent);
const lines = (container: HTMLElement) => [...container.querySelectorAll('[data-part="breaks"] g')].map((line) => `${line.getAttribute('data-from')} ${line.getAttribute('data-to')}`);

describe('DependencyLayers', () => {
  it('counts the links down across each line, and draws only the ones that go up', () => {
    const { container } = render(<DependencyLayers graph={graph} />);
    expect(layers()).toEqual(['Top1 item2 links down', 'Middle1 item1 link down', 'Low2 items']);
    expect(screen.getByText('1 link breaks it.')).toBeTruthy();
    expect(lines(container)).toEqual(['low top']);
    expect(screen.getByRole('list', { name: 'Links from Low to Top' }).textContent).toBe('c uses a');
  });

  it('can hold a layer to the one right under it', () => {
    const { container } = render(<DependencyLayers graph={graph} rule="next" />);
    expect(screen.getByText('2 links break it.')).toBeTruthy();
    expect(lines(container).sort()).toEqual(['low top', 'top low']);
  });

  it('takes the layers in the order given, and says what it did not check', () => {
    render(<DependencyLayers graph={graph} layers={['low', 'top']} noun={['file', 'files']} />);
    expect(layers()).toEqual(['Low2 files1 link down', 'Top1 file']);
    expect(screen.getByRole('list', { name: 'Links from Top to Low' })).toBeTruthy();
    expect(screen.getByText('2 files in no layer here, and not checked.')).toBeTruthy();
  });

  it('asks for the lines behind a link', () => {
    const onLinkSelect = vi.fn();
    render(<DependencyLayers graph={graph} onLinkSelect={onLinkSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Lines where c uses a' }));
    expect(onLinkSelect.mock.calls).toEqual([[{ from: 'c', to: 'a' }]]);
  });

  it('says when nothing breaks the rule, and when there are no layers', () => {
    const { rerender } = render(<DependencyLayers graph={{ ...graph, edges: [] }} />);
    expect(screen.getByText(/Nothing breaks it\.$/)).toBeTruthy();
    rerender(<DependencyLayers graph={{ nodes: [], edges: [] }} />);
    expect(screen.getByText('No layers to draw.')).toBeTruthy();
  });

  it('keeps a layer that is empty, so what goes past it still breaks the stricter rule', () => {
    render(<DependencyLayers rule="next" graph={{ groups: graph.groups, nodes: [{ id: 'a', group: 'top' }, { id: 'c', group: 'low' }], edges: [{ from: 'a', to: 'c' }] }} />);
    expect(layers()).toEqual(['Top1 item1 link down', 'Middle0 items1 link down', 'Low1 item']);
    expect(screen.getByText('1 link breaks it.')).toBeTruthy();
  });

  it('measures its drawings in rem, as the boxes are, and leaves the boxes room beside many pairs', () => {
    const ids = Array.from({ length: 8 }, (_, index) => `l${index}`);
    const { container } = render(<DependencyLayers graph={{
      groups: ids.map((id) => ({ id })),
      nodes: ids.map((id) => ({ id: `in-${id}`, group: id })),
      edges: ids.flatMap((from, index) => ids.slice(0, index).map((to) => ({ from: `in-${from}`, to: `in-${to}` }))),
    }} />);
    const drawing = container.querySelector('[data-part="breaks"]')!;
    expect(drawing.querySelectorAll('g')).toHaveLength(28);
    // Eight boxes of 3rem with 2.25rem between them.
    expect([drawing.getAttribute('width'), drawing.getAttribute('height')]).toEqual(['7.75rem', '39.75rem']);
  });
});
