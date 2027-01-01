import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TreeView } from './TreeView';
import type { TreeViewItem, TreeViewProps } from './TreeView';

const ITEMS: TreeViewItem[] = [
  { id: 'src', label: 'src', children: [{ id: 'lib', label: 'lib', children: [{ id: 'deep', label: 'deep.ts' }] }, { id: 'index', label: 'index.ts' }] },
  { id: 'docs', label: 'docs', children: [] },
  { id: 'readme', label: 'readme.md' },
  { id: 'lock', label: 'lockfile', disabled: true },
];

const Files = (props: Partial<TreeViewProps>) => <TreeView label="Files" items={ITEMS} {...props} />;
const names = () => screen.getAllByRole('treeitem').map((row) => row.textContent);
const row = (name: string) => screen.getByRole('treeitem', { name });
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const focused = () => document.activeElement?.textContent;

describe('TreeView', () => {
  it('is a named tree that says where each item is in it', () => {
    render(<Files defaultExpandedIds={['src']} />);
    expect(screen.getByRole('tree', { name: 'Files' })).toBeDefined();
    expect(names()).toEqual(['src', 'lib', 'index.ts', 'docs', 'readme.md', 'lockfile']);
    const at = (name: string) => ['aria-level', 'aria-posinset', 'aria-setsize', 'aria-expanded'].map((a) => row(name).getAttribute(a));
    expect(at('src')).toEqual(['1', '1', '4', 'true']);
    expect(at('index.ts')).toEqual(['2', '2', '2', null]);
    expect(at('docs')).toEqual(['1', '2', '4', 'false']);
  });

  it('opens towards the end of the line, which right to left is the left arrow', () => {
    render(<Files />);
    // jsdom does not take `direction` from `dir`.
    screen.getByRole('tree').style.direction = 'rtl';
    row('src').focus();
    press('ArrowLeft');
    expect(row('src').getAttribute('aria-expanded')).toBe('true');
    press('ArrowLeft');
    expect(focused()).toBe('lib');
    press('ArrowRight');
    expect(focused()).toBe('src');
    press('ArrowRight');
    expect(row('src').getAttribute('aria-expanded')).toBe('false');
  });

  it('is one tab stop, on the chosen item or the branch it is folded in', () => {
    render(<Files defaultSelectedId="deep" />);
    expect(screen.getAllByRole('treeitem').filter((item) => item.tabIndex === 0)).toEqual([row('src')]);
  });

  it('opens, enters, leaves and closes with the arrows', () => {
    const onExpandedChange = vi.fn();
    render(<Files onExpandedChange={onExpandedChange} />);
    row('src').focus();
    press('ArrowRight');
    expect(onExpandedChange).toHaveBeenLastCalledWith(['src']);
    press('ArrowRight');
    expect(focused()).toBe('lib');
    press('ArrowLeft');
    expect(focused()).toBe('src');
    press('ArrowLeft');
    expect(names()).toHaveLength(4);
    press('End');
    expect(focused()).toBe('lockfile');
    press('Home');
    expect(focused()).toBe('src');
  });

  it('chooses with Enter, Space and a click, and never a disabled item', () => {
    const onSelectedChange = vi.fn();
    render(<Files onSelectedChange={onSelectedChange} />);
    row('readme.md').focus();
    press('Enter');
    expect(row('readme.md').getAttribute('aria-selected')).toBe('true');
    press('ArrowUp');
    press(' ');
    fireEvent.click(row('lockfile'));
    expect(onSelectedChange.mock.calls).toEqual([['readme'], ['docs']]);
  });

  it('opens a branch from its chevron without choosing it', () => {
    const onSelectedChange = vi.fn();
    render(<Files onSelectedChange={onSelectedChange} />);
    fireEvent.click(row('src').querySelector('[data-slot="tree-view-toggle"]')!);
    expect(row('src').getAttribute('aria-expanded')).toBe('true');
    expect(onSelectedChange).not.toHaveBeenCalled();
  });

  it('goes to what is typed, and round again for the same letter', () => {
    render(<Files defaultExpandedIds={['src']} />);
    row('src').focus();
    press('l');
    expect(focused()).toBe('lib');
    press('o');
    expect(focused()).toBe('lockfile');
  });

  it('takes Space as a press once another key has ended the name', () => {
    const onSelectedChange = vi.fn();
    render(<Files onSelectedChange={onSelectedChange} />);
    row('src').focus();
    press('d');
    press('ArrowDown');
    press(' ');
    expect(onSelectedChange).toHaveBeenCalledWith('readme');
  });

  it('goes round every item that starts with one letter pressed over and over', () => {
    render(<Files defaultExpandedIds={['src']} />);
    row('src').focus();
    press('l');
    press('l');
    expect(focused()).toBe('lockfile');
    press('l');
    expect(focused()).toBe('lib');
  });

  it('is controlled by its ids', () => {
    render(<Files expandedIds={[]} selectedId="readme" />);
    fireEvent.click(row('src'));
    expect(names()).toHaveLength(4);
    expect(row('readme.md').getAttribute('aria-selected')).toBe('true');
  });
});

describe('TreeView, with any number ticked', () => {
  const tick = (name: string) => row(name).getAttribute('aria-checked');
  const Tree = (props: Partial<TreeViewProps>) => <Files checkable defaultExpandedIds={['src', 'lib']} {...props} />;

  it('ticks a branch with everything in it, and says when only some is', () => {
    const onCheckedChange = vi.fn();
    render(<Tree onCheckedChange={onCheckedChange} />);
    expect(screen.getByRole('tree').getAttribute('aria-multiselectable')).toBe('true');
    fireEvent.click(row('deep.ts'));
    expect(['src', 'lib', 'deep.ts', 'index.ts'].map(tick)).toEqual(['mixed', 'true', 'true', 'false']);
    fireEvent.click(row('src'));
    expect(['src', 'index.ts'].map(tick)).toEqual(['true', 'true']);
    fireEvent.click(row('src'));
    expect(['src', 'lib', 'index.ts'].map(tick)).toEqual(['false', 'false', 'false']);
    expect(onCheckedChange.mock.calls).toEqual([[['deep']], [['deep', 'index']], [[]]]);
  });

  it('ticks with Space, opens with the arrows and the chevron, and chooses nothing', () => {
    const onSelectedChange = vi.fn();
    render(<Tree defaultExpandedIds={[]} onSelectedChange={onSelectedChange} />);
    row('src').focus();
    press(' ');
    expect(tick('src')).toBe('true');
    expect(row('src').getAttribute('aria-expanded')).toBe('false');
    expect(row('src').getAttribute('aria-selected')).toBeNull();
    press('ArrowRight');
    expect(tick('lib')).toBe('true');
    fireEvent.click(row('src').querySelector('[data-slot="tree-view-toggle"]')!);
    expect(row('src').getAttribute('aria-expanded')).toBe('false');
    expect(tick('src')).toBe('true');
    expect(onSelectedChange).not.toHaveBeenCalled();
  });

  it('leaves a disabled item as it was', () => {
    const items = [{ id: 'all', label: 'all', children: [{ id: 'a', label: 'a' }, { id: 'b', label: 'b', disabled: true }] }];
    render(<Files checkable items={items} defaultExpandedIds={['all']} />);
    fireEvent.click(row('b'));
    expect(tick('b')).toBe('false');
    fireEvent.click(row('all'));
    expect(['all', 'a', 'b'].map(tick)).toEqual(['mixed', 'true', 'false']);
    fireEvent.click(row('all'));
    expect(tick('a')).toBe('false');
  });

  it('leaves everything in a disabled branch as it was', () => {
    const onCheckedChange = vi.fn();
    const items = [{ id: 'all', label: 'all', children: [{ id: 'free', label: 'free' }, { id: 'held', label: 'held', disabled: true, children: [{ id: 'in', label: 'in' }] }] }];
    render(<Files items={items} checkable defaultExpandedIds={['all', 'held']} onCheckedChange={onCheckedChange} />);
    fireEvent.click(row('all'));
    expect(onCheckedChange).toHaveBeenLastCalledWith(['free']);
    fireEvent.click(row('in'));
    expect(onCheckedChange).toHaveBeenLastCalledWith(['free', 'in']);
  });

  it('reads the id of a branch as all of it, and keeps an id it has not got', () => {
    const onCheckedChange = vi.fn();
    render(<Tree checkedIds={['src', 'elsewhere']} onCheckedChange={onCheckedChange} />);
    expect(['src', 'deep.ts', 'index.ts', 'docs'].map(tick)).toEqual(['true', 'true', 'true', 'false']);
    fireEvent.click(row('index.ts'));
    expect(onCheckedChange.mock.calls).toEqual([[['elsewhere', 'deep']]]);
  });
});

describe('TreeView, with children fetched on opening', () => {
  const far: TreeViewItem = { id: 'far', label: 'far', hasChildren: true };
  const near: TreeViewItem = { id: 'near', label: 'near' };

  it('asks for them each time it opens without them, and says it is loading', () => {
    const onLoadChildren = vi.fn();
    const { rerender } = render(<Files items={[far, near]} onLoadChildren={onLoadChildren} />);
    row('far').focus();
    press('ArrowRight');
    expect(onLoadChildren.mock.calls).toEqual([['far']]);
    expect(names()).toEqual(['far', 'Loading…', 'near']);
    expect(row('far').getAttribute('aria-busy')).toBe('true');

    rerender(<Files items={[{ ...far, loadError: 'The server did not answer' }, near]} onLoadChildren={onLoadChildren} />);
    expect(names()[1]).toBe('The server did not answer');
    expect(row('far').getAttribute('aria-busy')).toBeNull();
    press('ArrowLeft');
    press('ArrowRight');
    expect(onLoadChildren).toHaveBeenCalledTimes(2);
  });

  it('asks, once, for a branch that is open from the start or that the page opens', () => {
    const onLoadChildren = vi.fn();
    const tree = (ids: string[]) => <StrictMode><Files items={[far, near]} expandedIds={ids} onLoadChildren={(id) => onLoadChildren(id)} /></StrictMode>;
    const { rerender } = render(tree(['far']));
    rerender(tree(['far']));
    expect(onLoadChildren.mock.calls).toEqual([['far']]);
    rerender(tree([]));
    expect(onLoadChildren).toHaveBeenCalledTimes(1);
    rerender(tree(['far']));
    expect(onLoadChildren).toHaveBeenCalledTimes(2);
  });

  it('hands focus back to the branch when what it said gives way to them', () => {
    const { rerender } = render(<Files items={[far, near]} />);
    row('far').focus();
    press('ArrowRight');
    press('ArrowRight');
    expect(focused()).toBe('Loading…');
    press('Enter');
    rerender(<Files items={[{ ...far, children: [{ id: 'in', label: 'inside' }] }, near]} />);
    expect(names()).toEqual(['far', 'inside', 'near']);
    expect(focused()).toBe('far');
  });

  it('keeps a branch ticked when what is in it comes', () => {
    const { rerender } = render(<Files checkable items={[far]} defaultExpandedIds={['far']} />);
    fireEvent.click(row('far'));
    expect(row('Loading…').getAttribute('aria-checked')).toBeNull();
    rerender(<Files checkable items={[{ ...far, children: [{ id: 'in', label: 'inside' }] }]} defaultExpandedIds={['far']} />);
    expect(row('inside').getAttribute('aria-checked')).toBe('true');
  });
});
