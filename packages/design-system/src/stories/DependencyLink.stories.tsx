import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import { DependencyLink } from '../components/code/DependencyLink';
import { DependencyCircle } from '../components/DependencyCircle';
import { buffersUseLeafColumns, leafColumnsUseBuffers } from './codeFixtures';
import { generatorFiles } from './dependencyFixtures';

const meta: Meta<typeof DependencyLink> = {
  title: 'Components/Code/DependencyLink',
  component: DependencyLink,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'One link of a drawing, and the lines of code that make it. Show it when a reader selects a link: how much code is behind one is what says whether it can go. Two things that use each other are in the danger role, and a link with no lines behind it is dashed.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof DependencyLink>;

/** Two files that use each other. One direction is a single line. */
export const EachOther: Story = {
  args: { from: 'LeafColumns', to: 'CompoundBuffers', references: leafColumnsUseBuffers, back: buffersUseLeafColumns },
};

/** One direction only. */
export const OneWay: Story = {
  args: { from: 'CompoundBuffers', to: 'LeafColumns', references: buffersUseLeafColumns },
  globals: { level: 'sketch' },
};

/** Nothing in the code makes it, such as a call over HTTP that somebody drew. The dash means only that. */
export const NotConfirmed: Story = {
  args: { from: 'Web', to: 'Api', references: [], labels: { link: ({ from, to }) => `${from} calls ${to}` } },
};

const LINES: Record<string, typeof leafColumnsUseBuffers> = {
  'LeafColumns>CompoundBuffers': leafColumnsUseBuffers,
  'CompoundBuffers>LeafColumns': buffersUseLeafColumns,
};

/** With a circle: select a file, then ask for the lines behind one of its links. */
export const FromACircle: Story = {
  args: { from: 'LeafColumns', to: 'CompoundBuffers', references: [] },
  parameters: { docs: { description: { story: '`onLinkSelect` on `DependencyCircle` adds a Lines button to each neighbour. This story has the code for one pair of files, `LeafColumns` and `CompoundBuffers`.' } } },
  render: function FromACircleStory() {
    const [link, setLink] = useState<{ from: string; to: string } | null>(null);
    const lines = link && LINES[`${link.from}>${link.to}`];
    return (
      <div className="flex flex-col gap-6">
        <DependencyCircle graph={generatorFiles} title="Files of the source generator" defaultSelectedId="LeafColumns" onLinkSelect={setLink} />
        {lines ? <DependencyLink {...link} references={lines} back={LINES[`${link.to}>${link.from}`]} /> : null}
        {link && !lines ? <p className="m-0 type-note text-content-muted">This story has no code for that link.</p> : null}
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Lines where LeafColumns uses CompoundBuffers' }));
    await expect(canvas.getByRole('region', { name: 'LeafColumns uses CompoundBuffers' })).toBeVisible();
    await expect(canvas.getByText('1 place in 1 file')).toBeVisible();
  },
};
