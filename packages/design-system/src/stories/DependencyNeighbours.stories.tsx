import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DependencyNeighbours } from '../components/code/DependencyNeighbours';
import { generatorFiles } from './dependencyFixtures';

const meta: Meta<typeof DependencyNeighbours> = {
  title: 'Components/Code/DependencyNeighbours',
  component: DependencyNeighbours,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'One thing in the middle, what uses it on the left, and what it uses on the right. Press a neighbour to put it in the middle. `DependencyCircle` shows everything at once, to find where to look; this shows one step from where you are, with names that can be read, however large the graph is.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof DependencyNeighbours>;

/** A file that is used by nine others, one of which it also uses. */
export const File: Story = { args: { graph: generatorFiles, defaultCentreId: 'LeafColumns' } };

/** Press a neighbour and it becomes the middle, which takes focus. */
export const Walk: Story = {
  args: { graph: generatorFiles, defaultCentreId: 'LeafColumns' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'ReadBudget' }));
    await expect(canvas.getByRole('group', { name: /^ReadBudget, uses 3/ })).toHaveFocus();
    await expect(canvas.getByRole('button', { name: 'LeafColumns' })).toBeVisible();
  },
};

/** Systems that somebody drew. The dashed link is one that nothing has confirmed. */
export const Systems: Story = {
  args: {
    defaultCentreId: 'api',
    graph: {
      nodes: [{ id: 'web', label: 'Web' }, { id: 'jobs', label: 'Jobs' }, { id: 'api', label: 'Api' }, { id: 'db', label: 'Database' }, { id: 'mail', label: 'Mail service' }],
      edges: [{ from: 'web', to: 'api', weight: 12 }, { from: 'jobs', to: 'api' }, { from: 'api', to: 'db', weight: 6 }, { from: 'api', to: 'mail', inferred: true }],
    },
    onLinkSelect: () => {},
  },
  globals: { level: 'sketch' },
};

/** Nothing uses it. */
export const OneSide: Story = { args: { graph: generatorFiles, defaultCentreId: 'ParquetIncrementalGenerator' } };
