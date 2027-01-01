import type { Meta, StoryObj } from '@storybook/react-vite';
import { Node, TreeDiagram } from '../components/docs/figures/TreeDiagram';
import { FigureFrame } from '../components/docs/figures/FigureFrame';

const meta: Meta<typeof TreeDiagram> = {
  title: 'Docs/Figures/TreeDiagram',
  component: TreeDiagram,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: 'A compact nested tree for files, modules, and systems. Adapted from [mdxcn](https://github.com/keshav-exe/mdxcn), `registry/default/graph-tree/graph-tree.tsx`.' } } },
};

export default meta;
type Story = StoryObj<typeof TreeDiagram>;

/** Nested `<Node>` items are a readable file tree. */
export const Default: Story = { render: () => <FigureFrame title="Files"><TreeDiagram><Node label="src" accent><Node meta="8 KB">FlowDiagram.tsx</Node><Node meta="7 KB">TreeDiagram.tsx</Node></Node></TreeDiagram></FigureFrame> };

/** Typed nodes are useful for generated trees with metadata. */
export const ExplicitNodes: Story = { args: { nodes: [{ label: 'platform', children: [{ label: 'api', meta: 'stable', accent: true }, { label: 'worker', meta: 'preview' }] }] }, render: (args) => <FigureFrame title="Modules"><TreeDiagram {...args} /></FigureFrame> };

/** A nested Markdown list draws the same branches, here on sketch. */
export const SketchTheme: Story = { render: () => <FigureFrame title="Sketch"><TreeDiagram><ul><li>docs<ul><li>index.mdx</li></ul></li></ul></TreeDiagram></FigureFrame>, globals: { level: 'sketch' } };

/** Branches line up at any depth. */
export const Nested: Story = { render: () => <FigureFrame title="Source"><TreeDiagram nodes={[{ label: 'src', children: [{ label: 'components', children: [{ label: 'docs', children: [{ label: 'Prose.tsx' }] }, { label: 'Card.tsx' }] }, { label: 'theme' }] }]} /></FigureFrame> };
