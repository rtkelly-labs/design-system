import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DependencyGraph } from '../../lib/dependencyGraph';
import { DependencyNeighbours } from './DependencyNeighbours';

const graph: DependencyGraph = {
  groups: [{ id: 'ui', label: 'Interface' }],
  nodes: [{ id: 'page', group: 'ui' }, { id: 'form', group: 'ui' }, { id: 'store' }, { id: 'db', label: 'Database' }],
  edges: [{ from: 'page', to: 'form' }, { from: 'form', to: 'page' }, { from: 'page', to: 'store', weight: 8 }, { from: 'store', to: 'db', inferred: true }],
};
const names = (list: string) => within(screen.getByRole('list', { name: list })).getAllByRole('listitem').map((item) => item.textContent);

describe('DependencyNeighbours', () => {
  it('puts what uses the centre on one side and what it uses on the other, the most used first', () => {
    render(<DependencyNeighbours graph={graph} />);
    expect(screen.getByRole('group', { name: 'page, uses 2, used by 1' }).textContent).toBe('pageIn Interface');
    expect(names('Uses page')).toEqual(['store', 'form, use each other']);
    expect(names('Used by page')).toEqual(['form, use each other']);
    expect(names('Key')).toEqual(['Use each other']);
  });

  it('moves to a neighbour, and focus goes to the new centre', () => {
    const onCentreChange = vi.fn();
    render(<DependencyNeighbours graph={graph} onCentreChange={onCentreChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'store' }));
    expect(onCentreChange.mock.calls).toEqual([['store']]);
    expect(document.activeElement).toBe(screen.getByRole('group', { name: 'store, uses 1, used by 1' }));
    expect(names('Uses store')).toEqual(['Databasenot confirmed']);
    expect(names('Key')).toEqual(['Not confirmed']);
  });

  it('stays where the caller puts it', () => {
    render(<DependencyNeighbours graph={graph} centreId="page" />);
    fireEvent.click(screen.getByRole('button', { name: 'store' }));
    expect(screen.getByRole('group', { name: /^page/ })).toBeTruthy();
  });

  it('asks for the lines behind a link, from the one that uses to the one that is used', () => {
    const onLinkSelect = vi.fn();
    render(<DependencyNeighbours graph={graph} defaultCentreId="store" onLinkSelect={onLinkSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Lines where page uses store' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lines where store uses Database' }));
    expect(onLinkSelect.mock.calls).toEqual([[{ from: 'page', to: 'store' }], [{ from: 'store', to: 'db' }]]);
  });

  it('says when a side is empty, and when there is nothing to show', () => {
    const { rerender } = render(<DependencyNeighbours graph={graph} centreId="db" />);
    expect(screen.getByText('Nothing.')).toBeTruthy();
    rerender(<DependencyNeighbours graph={graph} centreId="gone" />);
    expect(screen.getByText('Nothing here is called gone.')).toBeTruthy();
    rerender(<DependencyNeighbours graph={{ nodes: [], edges: [] }} />);
    expect(screen.getByText('No dependencies to draw.')).toBeTruthy();
  });

  it('starts at the first node of a graph that arrives later', () => {
    const { rerender } = render(<DependencyNeighbours graph={{ nodes: [], edges: [] }} />);
    rerender(<DependencyNeighbours graph={graph} />);
    expect(screen.getByRole('group', { name: 'page, uses 2, used by 1' })).toBeTruthy();
  });
});
