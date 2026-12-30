import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { DependencyCircle } from '../components/DependencyCircle';
import { generatorFiles } from './dependencyFixtures';

const meta: Meta<typeof DependencyCircle> = {
  title: 'Components/Data/DependencyCircle',
  component: DependencyCircle,
  tags: ['autodocs', 'preview'],
  args: { onSelectedChange: fn() },
  parameters: {
    docs: {
      description: {
        component:
          'What uses what, on a circle. Every item sits on the rim beside its group, and the links are bundled through the middle, so it holds far more than a map of boxes. Select a name to dim everything else, see which way each link goes, and list both directions. Two items that use each other are drawn in the danger role. A dashed link is one nothing has confirmed. For fewer than about ten items, or to explain a flow, use a map.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof DependencyCircle>;

/** Thirty-five files in eight namespaces, nothing selected. */
export const Files: Story = {
  args: { graph: generatorFiles, title: 'Files of the source generator' },
  parameters: { docs: { description: { story: 'A real C# source generator. At rest the circle shows where the tangles are, and the two pairs of files that use each other. One of those pairs is inside a single namespace, where a drawing of namespaces cannot show it.' } } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^LeafColumns,/ }));
    await expect(args.onSelectedChange).toHaveBeenLastCalledWith('LeafColumns');
    await expect(canvas.getByRole('region', { name: 'LeafColumns details' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Clear selection' }));
    await expect(args.onSelectedChange).toHaveBeenLastCalledWith(null);
    await expect(canvas.queryByRole('region')).toBeNull();
  },
};

/** One file selected: its links, their direction, and both lists. */
export const Selected: Story = {
  args: { graph: generatorFiles, title: 'Files of the source generator', defaultSelectedId: 'CompoundBuffers' },
  parameters: { docs: { description: { story: '`defaultSelectedId="CompoundBuffers"`. An arrowhead is at the file that is used. The list beside it says the same in words, and each name in it is a button.' } } },
};

/** A whole group selected, by its heading. */
export const GroupSelected: Story = {
  args: { graph: generatorFiles, title: 'Files of the source generator', defaultSelectedId: 'Emitter' },
  parameters: { docs: { description: { story: 'A heading selects its group. The lists then name other groups, with how many links each stands for.' } } },
};

/** Links nothing has confirmed are dashed, and named in the key. */
export const Inferred: Story = {
  args: {
    title: 'Projects',
    graph: {
      nodes: ['Web', 'Api', 'Jobs', 'Domain', 'Storage', 'Contracts'].map((id) => ({ id })),
      edges: [
        { from: 'Web', to: 'Contracts', weight: 12 },
        { from: 'Web', to: 'Api', inferred: true },
        { from: 'Api', to: 'Domain', weight: 30 },
        { from: 'Api', to: 'Contracts', weight: 9 },
        { from: 'Jobs', to: 'Domain', weight: 14 },
        { from: 'Jobs', to: 'Storage', inferred: true },
        { from: 'Domain', to: 'Storage', weight: 6 },
      ],
    },
  },
  parameters: { docs: { description: { story: 'No groups, and two links marked `inferred`: a call over HTTP and one through a queue, which no project file states. A dash means only that.' } } },
};

/** Nothing to draw. */
export const Empty: Story = {
  args: { graph: { nodes: [], edges: [] } },
  parameters: { docs: { description: { story: 'No items, so the component says so in words.' } } },
};
