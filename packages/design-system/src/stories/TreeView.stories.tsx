import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileIcon, FolderIcon } from '../icons';
import { TreeView } from '../components/TreeView';
import type { TreeViewItem, TreeViewProps } from '../components/TreeView';

const file = (id: string): TreeViewItem => ({ id, label: id.split('/').at(-1)!, icon: <FileIcon size="sm" /> });
const folder = (id: string, children: TreeViewItem[]): TreeViewItem => ({
  id,
  label: id.split('/').at(-1)!,
  icon: <FolderIcon size="sm" />,
  children,
});

const FILES: TreeViewItem[] = [
  folder('src', [
    folder('src/components', [file('src/components/Button.tsx'), file('src/components/Select.tsx')]),
    folder('src/hooks', [file('src/hooks/useRovingFocus.ts')]),
    file('src/index.ts'),
  ]),
  folder('docs', [file('docs/readme.md')]),
  file('package.json'),
];

const meta: Meta<typeof TreeView> = {
  title: 'Components/Data/TreeView',
  component: TreeView,
  tags: ['autodocs', 'preview'],
  args: {
    label: 'Files',
    items: FILES,
  },
  render: (args: TreeViewProps) => (
    <div className="max-w-sm">
      <TreeView {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof TreeView>;

/** Two branches open and one file chosen. A rule for each level says how deep a row is. */
export const Default: Story = {
  args: { defaultExpandedIds: ['src', 'src/components'], defaultSelectedId: 'src/components/Select.tsx' },
};

/** Closed, which is how a tree starts when nothing is said. */
export const Closed: Story = {};

/** `detail` is a short note at the end of a row, and a `disabled` item cannot be chosen. */
export const WithDetails: Story = {
  args: {
    label: 'Teams',
    defaultExpandedIds: ['platform'],
    items: [
      {
        id: 'platform',
        label: 'Platform',
        detail: 9,
        children: [
          { id: 'infra', label: 'Infrastructure', detail: 5 },
          { id: 'tools', label: 'Developer tools', detail: 4 },
          { id: 'labs', label: 'Labs', detail: 'closed', disabled: true },
        ],
      },
      { id: 'product', label: 'Product', detail: 14, children: [] },
    ],
  },
};

/** `checkable` puts a box on each item for choosing any number. A branch is ticked with everything in it, and mixed when only some is. */
export const Checkable: Story = {
  args: { checkable: true, defaultExpandedIds: ['src', 'src/components', 'src/hooks'], defaultCheckedIds: ['src/components', 'package.json'] },
};

/** A branch with `hasChildren` fetches what is in it when it opens. The server here is a timer, and `archive` always fails. */
export const FetchedOnOpening: Story = {
  render: function Fetched(args) {
    const [items, setItems] = useState<TreeViewItem[]>([
      { id: 'reports', label: 'reports', icon: <FolderIcon size="sm" />, hasChildren: true },
      { id: 'archive', label: 'archive', icon: <FolderIcon size="sm" />, hasChildren: true },
    ]);
    const change = (id: string, next: Partial<TreeViewItem>) => setItems((now) => now.map((item) => (item.id === id ? { ...item, ...next } : item)));
    const load = (id: string) => {
      change(id, { loadError: undefined });
      setTimeout(() => change(id, id === 'archive' ? { loadError: 'The server did not answer' } : { children: [file('reports/march.csv'), file('reports/april.csv')] }), 800);
    };
    return (
      <div className="max-w-sm">
        <TreeView {...args} label="Shared files" items={items} onLoadChildren={load} />
      </div>
    );
  },
};

/** What an open branch says while its children come, and once they could not. */
export const LoadingAndFailed: Story = {
  args: {
    defaultExpandedIds: ['reports', 'archive'],
    items: [
      { id: 'reports', label: 'reports', icon: <FolderIcon size="sm" />, hasChildren: true },
      { id: 'archive', label: 'archive', icon: <FolderIcon size="sm" />, hasChildren: true, loadError: 'The server did not answer' },
    ],
  },
};
