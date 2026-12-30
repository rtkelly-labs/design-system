import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { CodeInspector } from './CodeInspector';

const meta: Meta = {
  title: 'SaaS/Code Inspector',
  tags: ['autodocs', 'experimental'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'The parts for inspecting code on one screen: a tree of files, four drawings of what uses what, the lines behind a link, and the facts of the selected file. One selected file and one selected link drive all of them. Every part is controlled, so the screen holds two pieces of state and nothing is kept in step by hand. It is a composition in `src/stories/CodeInspector.tsx` to copy from, not a component. The code is a real C# source generator.',
      },
    },
  },
};
export default meta;
type Story = StoryObj;

/** Two files that use each other, and the lines in both that do it. */
export const CircularUse: Story = {
  render: () => <CodeInspector defaultLink={{ from: 'LeafColumns', to: 'CompoundBuffers' }} />,
};

/** The whole codebase around the same file. */
export const Circle: Story = {
  render: () => <CodeInspector defaultDrawing="circle" />,
  globals: { level: 'sketch' },
};

/** Size against change, to choose where to look first. The selected file is the one that is high on both. */
export const Hotspots: Story = {
  render: () => <CodeInspector defaultDrawing="hotspots" defaultFile="CodeEmitter" />,
};

/** A file chosen in the tree is the one in the drawing and in the facts, and stays so in the next drawing. */
export const OneSelection: Story = {
  render: () => <CodeInspector defaultLink={{ from: 'LeafColumns', to: 'CompoundBuffers' }} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('treeitem', { name: 'CompoundMapping' }));
    const facts = within(canvas.getByRole('region', { name: 'Selected file' }));
    await expect(facts.getByRole('heading', { name: 'CompoundMapping' })).toBeVisible();
    await expect(canvas.getByText('No link selected')).toBeVisible();
    await userEvent.click(canvas.getByRole('radio', { name: 'Hotspots' }));
    await expect(canvas.getByText(/^CompoundMapping\. Lines: 872\./)).toBeVisible();
  },
};
