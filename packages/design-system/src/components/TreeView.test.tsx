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
