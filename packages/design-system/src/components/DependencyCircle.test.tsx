import { fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { DependencyGraph } from '../lib/dependencyGraph';
import * as stories from '../stories/DependencyCircle.stories';
import { A11yProvider } from './A11yProvider';
import { A11Y_DEFAULT, type A11yState } from './a11yInitScript';
import { DependencyCircle } from './DependencyCircle';

const graph: DependencyGraph = {
  groups: [{ id: 'ui' }, { id: 'data', label: 'Data' }],
  nodes: [{ id: 'page', group: 'ui' }, { id: 'form', group: 'ui' }, { id: 'store', group: 'data' }, { id: 'db', group: 'data' }],
  edges: [
    { from: 'page', to: 'form' },
    { from: 'form', to: 'page' },
    { from: 'page', to: 'store', weight: 8 },
    { from: 'form', to: 'store' },
    { from: 'store', to: 'db', inferred: true },
  ],
};
const item = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) });
const link = (from: string, to: string) => document.querySelector(`[data-slot="dependency-circle-link"][data-from="${from}"][data-to="${to}"]`)!;
const keyWords = () => within(screen.getByRole('list', { name: 'Key' })).getAllByRole('listitem').map((entry) => entry.textContent);

describe('DependencyCircle', () => {
  it('scrolls and does not shrink again when the reader asks for larger text, however small the drawing', () => {
    const drawn = (text: A11yState['text']) => {
      const { container, unmount } = render(<A11yProvider storage={{ read: () => ({ ...A11Y_DEFAULT, text }), write: () => {} }}><DependencyCircle graph={graph} /></A11yProvider>);
      const canvas = container.querySelector('[data-slot="dependency-circle-canvas"]')!;
      const found = [Number(canvas.getAttribute('width')), canvas.classList.contains('max-w-full'), canvas.classList.contains('max-w-none')] as const;
      unmount();
      return found;
    };
    const [width, ...standard] = drawn('standard');
    const [larger, ...enlarged] = drawn('larger');
    expect(width).toBeLessThanOrEqual(672);
    expect(larger).toBeGreaterThan(width);
    expect([standard, enlarged]).toEqual([[true, false], [false, true]]);
  });

  it('says what it draws, forwards its ref, and names every item', () => {
    const ref = createRef<HTMLDivElement>();
    render(<DependencyCircle ref={ref} graph={graph} title="Modules" data-testid="circle" />);
    expect(screen.getByTestId('circle')).toBe(ref.current);
    const canvas = screen.getByRole('group', { name: 'Modules' });
    expect(canvas.getAttribute('aria-describedby')).toBe(screen.getByText('4 items in 2 groups, 5 links. Use each other: form and page.').id);
    expect(within(canvas).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'ui, group of 2, uses 1, used by 0',
      'page, in ui, uses 2, used by 1',
      'form, in ui, uses 2, used by 1',
      'Data, group of 2, uses 0, used by 1',
      'store, in Data, uses 1, used by 2',
      'db, in Data, uses 0, used by 1',
    ]);
  });

  it('dashes a link only when it is not confirmed', () => {
    render(<DependencyCircle graph={graph} defaultSelectedId="page" />);
    expect([...document.querySelectorAll('[data-slot="dependency-circle-link"] [stroke-dasharray]')].map((path) => path.parentElement)).toEqual([link('store', 'db')]);
    expect(document.querySelector('[data-part="labels"] [stroke-dasharray], [data-part="arcs"] [stroke-dasharray]')).toBeNull();
  });

  it('keeps a key to what is on screen', () => {
    const { rerender } = render(<DependencyCircle graph={graph} />);
    expect(keyWords()).toEqual(['Uses. Select a name to see which way', 'Use each other', 'Not confirmed', 'One group']);
    rerender(<DependencyCircle graph={{ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] }} selectedId="a" />);
    expect(keyWords()).toEqual(['Uses', 'To or from the selection']);
  });

  it('puts arrowheads on links that use each other, and on the selection', () => {
    render(<DependencyCircle graph={graph} />);
    const arrows = () => [...document.querySelectorAll('[data-slot="dependency-circle-link"]')].filter((g) => g.children.length === 2);
    expect(arrows()).toHaveLength(2);
    fireEvent.click(item('store'));
    expect(arrows()).toEqual(expect.arrayContaining([link('page', 'store'), link('form', 'store'), link('store', 'db')]));
    expect(arrows()).toHaveLength(3);
  });

  it('selects a node: dims the rest and lists both directions as buttons', () => {
    const onSelectedChange = vi.fn();
    render(<DependencyCircle graph={graph} onSelectedChange={onSelectedChange} />);
    fireEvent.click(item('db'));
    expect(onSelectedChange).toHaveBeenLastCalledWith('db');
    expect(item('db').getAttribute('aria-pressed')).toBe('true');
    expect(item('page').getAttribute('opacity')).toBe('0.25');
    expect(item('store').getAttribute('opacity')).toBeNull();
    // Its own group's heading stays with it.
    expect(item('Data').getAttribute('opacity')).toBeNull();
    expect(link('page', 'store').getAttribute('opacity')).toBe('0.25');
    const details = screen.getByRole('region', { name: 'db details' });
    expect(within(details).getByText('In Data')).toBeTruthy();
    expect(within(details).getByText('Nothing.')).toBeTruthy();
    fireEvent.click(within(details).getByRole('button', { name: /store.*inferred/ }));
    expect(onSelectedChange).toHaveBeenLastCalledWith('store');
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onSelectedChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('selects a group: its neighbours are groups, with how many links each stands for', () => {
    render(<DependencyCircle graph={graph} defaultSelectedId="ui" />);
    const details = screen.getByRole('region', { name: 'ui details' });
    expect(within(details).getByText('Group of 2')).toBeTruthy();
    expect(within(details).getByRole('button', { name: /^Data/ }).textContent).toBe('Data2 links');
    expect(within(details).getByText('Nothing outside the group.')).toBeTruthy();
    expect(item('db').getAttribute('opacity')).toBe('0.25');
  });

  it('honours a controlled selection, and ignores one that is not in the graph', () => {
    const onSelectedChange = vi.fn();
    const { rerender } = render(<DependencyCircle graph={graph} selectedId="page" onSelectedChange={onSelectedChange} />);
    fireEvent.click(item('db'));
    expect(onSelectedChange).toHaveBeenLastCalledWith('db');
    expect(item('page').getAttribute('aria-pressed')).toBe('true');
    rerender(<DependencyCircle graph={graph} selectedId="gone" />);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('is one tab stop: arrows go round and past the ends, Enter selects, Escape clears', () => {
    const onSelectedChange = vi.fn();
    render(<DependencyCircle graph={graph} onSelectedChange={onSelectedChange} />);
    const stops = () => screen.getAllByRole('button').filter((button) => button.getAttribute('tabindex') === '0');
    expect(stops()).toEqual([item('ui')]);
    item('ui').focus();
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    press('ArrowLeft');
    expect(document.activeElement).toBe(item('db'));
    press('ArrowRight');
    expect(document.activeElement).toBe(item('ui'));
    press('ArrowDown');
    press('ArrowDown');
    press('ArrowUp');
    expect(document.activeElement).toBe(item('page'));
    press('End');
    expect(document.activeElement).toBe(item('db'));
    press('Enter');
    expect(onSelectedChange).toHaveBeenLastCalledWith('db');
    press('Home');
    press(' ');
    expect(onSelectedChange).toHaveBeenLastCalledWith('ui');
    press('Escape');
    expect(onSelectedChange).toHaveBeenLastCalledWith(null);
    onSelectedChange.mockClear();
    press('Escape');
    expect(onSelectedChange).not.toHaveBeenCalled();
    expect(stops()).toEqual([item('ui')]);
  });

  it('draws in full without client script', () => {
    const html = renderToStaticMarkup(<DependencyCircle graph={graph} defaultSelectedId="page" />);
    expect(html).toContain('data-slot="dependency-circle-details"');
    expect(html.match(/data-slot="dependency-circle-link"/g)).toHaveLength(5);
  });

  it('renders every story', () => {
    for (const { args } of [stories.Files, stories.Selected, stories.GroupSelected, stories.Inferred, stories.Empty]) {
      const view = render(<DependencyCircle graph={args!.graph!} {...args} />);
      expect(view.container.querySelector('[data-slot="dependency-circle"]')).toBeTruthy();
      view.unmount();
    }
    render(<DependencyCircle graph={{ nodes: [], edges: [] }} />);
    expect(screen.getByText('No dependencies to draw.')).toBeTruthy();
  });

  it('asks for the lines behind a link, from the one that uses to the one that is used', () => {
    const onLinkSelect = vi.fn();
    const { rerender } = render(<DependencyCircle graph={graph} defaultSelectedId="store" onLinkSelect={onLinkSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Lines where store uses db' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lines where page uses store' }));
    expect(onLinkSelect.mock.calls).toEqual([[{ from: 'store', to: 'db' }], [{ from: 'page', to: 'store' }]]);
    rerender(<DependencyCircle graph={graph} defaultSelectedId="store" />);
    expect(screen.queryByRole('button', { name: /^Lines where/ })).toBeNull();
  });

  it('keeps focus in the details from one item to the next, and gives it to the item when they close', () => {
    render(<DependencyCircle graph={graph} defaultSelectedId="page" />);
    const link = document.querySelector<HTMLElement>('[data-slot="dependency-circle-details-link"]')!;
    const went = link.textContent!.trim();
    link.focus();
    fireEvent.click(link);
    const details = document.querySelector<HTMLElement>('[data-slot="dependency-circle-details"]')!;
    expect(document.activeElement).toBe(details);
    expect(went).not.toContain('page');
    expect(details.getAttribute('aria-label')).toContain(went);

    const clear = screen.getByRole('button', { name: /clear/i });
    clear.focus();
    fireEvent.click(clear);
    expect(document.activeElement?.getAttribute('data-slot')).toBe('dependency-circle-item');
    expect(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent).toContain(went);
  });
});
