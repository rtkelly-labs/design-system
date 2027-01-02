import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ItemList, ItemListGroup, ItemListItem } from './ItemList';

describe('ItemList', () => {
  it('is one list of its groups, and each group is a list named by its title without the count', () => {
    render(
      <ItemList aria-label="Jobs">
        <ItemListGroup title="Failing" count={2}>
          <ItemListItem name="backup" />
          <ItemListItem name="prune" />
        </ItemListGroup>
        <ItemListGroup title="Passing" count={1} headingLevel={3}>
          <ItemListItem name="sync" />
        </ItemListGroup>
      </ItemList>,
    );
    expect(screen.getByRole('list', { name: 'Jobs' }).children).toHaveLength(2);
    expect(within(screen.getByRole('list', { name: 'Failing' })).getAllByRole('listitem')).toHaveLength(2);
    // The space is part of the text, or a screen reader says "Failing2".
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Failing 2');
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Passing 1');
  });

  it('takes its name from a heading over it, on the list and not on the box round it', () => {
    const { container } = render(
      <>
        <h2 id="keys">Keys</h2>
        <ItemList aria-labelledby="keys" id="box" className="mt-4"><ItemListItem name="Web" /></ItemList>
      </>,
    );
    expect(screen.getByRole('list', { name: 'Keys' })).toBeTruthy();
    const box = container.querySelector('[data-slot="item-list"]');
    expect(box?.hasAttribute('aria-labelledby')).toBe(false);
    expect(box?.id).toBe('box');
    expect(box?.className).toContain('mt-4');
  });

  it('reads an item as its name, its state, what it is, its facts and then its actions', () => {
    render(
      <ItemList>
        <ItemListItem name="backup" intent="danger" status="Exited with code 1" description="Copy it." facts={['Daily', '5h ago']} actions={<button type="button">Run</button>} />
      </ItemList>,
    );
    const item = screen.getByRole('listitem');
    expect([...item.querySelectorAll('[data-slot^="item-list-"]')].map((part) => part.textContent)).toEqual(['backup', 'Exited with code 1', 'Copy it.', 'Daily', '5h ago', 'Run']);
    expect(within(item).getByText('Exited with code 1').className).toContain('text-intent-danger');
    expect(item.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws nothing for what an item leaves out, and keeps the second fact in its column without the first', () => {
    render(<ItemList><ItemListItem name="sync" facts={[null, '7m ago']} /></ItemList>);
    const item = screen.getByRole('listitem');
    expect([...item.querySelectorAll('[data-slot]')].map((part) => part.getAttribute('data-slot'))).toEqual(['item-list-name', 'item-list-fact']);
    expect(screen.getByText('7m ago').className).toContain('col-start-4');
  });

  it('gives its actions one control step, which can be changed', () => {
    const { container, rerender } = render(<ItemList><ItemListItem name="sync" /></ItemList>);
    expect(container.querySelector('[data-slot="item-list"]')?.getAttribute('data-control-size')).toBe('sm');
    rerender(<ItemList controlSize="xs"><ItemListItem name="sync" /></ItemList>);
    expect(container.querySelector('[data-slot="item-list"]')?.getAttribute('data-control-size')).toBe('xs');
  });
});
