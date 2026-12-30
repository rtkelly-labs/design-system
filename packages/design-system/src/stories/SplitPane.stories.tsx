import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { CodeView } from '../components/code/CodeView';
import { SplitPane } from '../components/SplitPane';
import { TreeView } from '../components/TreeView';
import { COMPOUND_BUFFERS_PATH, rentalLines, returnLines } from './codeFixtures';

const files = (
  <TreeView
    label="Files"
    defaultSelectedId="CompoundBuffers"
    defaultExpandedIds={['Compound']}
    items={[
      { id: 'Columnar', label: 'Columnar', children: [{ id: 'BatchReadComponent', label: 'BatchReadComponent.cs' }] },
      { id: 'Compound', label: 'Compound', children: ['CompoundBuffers', 'CompoundMapping', 'CompoundSchema', 'LeafColumns'].map((id) => ({ id, label: `${id}.cs` })) },
    ]}
  />
);

const meta: Meta<typeof SplitPane> = {
  title: 'Components/Layout/SplitPane',
  component: SplitPane,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Two panes with a divider between them that can be dragged, for a tool where how much room each side needs depends on the reader. The divider takes focus, and the arrow keys move it. In a narrow space, panes that are side by side stack, and the divider goes.',
      },
    },
  },
  argTypes: { start: { control: false }, end: { control: false } },
};
export default meta;
type Story = StoryObj<typeof SplitPane>;

/** Files beside the code. Drag the divider, or focus it and use the arrow keys. */
export const Horizontal: Story = {
  args: { label: 'Files', defaultSize: 30, start: files, end: <CodeView path={COMPOUND_BUFFERS_PATH} code={[rentalLines]} /> },
};

/** One over the other. The root has the height that they share. */
export const Vertical: Story = {
  args: {
    label: 'First excerpt',
    orientation: 'vertical',
    className: 'h-96',
    start: <CodeView path={COMPOUND_BUFFERS_PATH} code={[rentalLines]} />,
    end: <CodeView path={COMPOUND_BUFFERS_PATH} code={[returnLines]} />,
  },
  globals: { level: 'sketch' },
};

/** The keyboard moves the divider, and stops at its ends. A pointer can press it on both sides of its line. */
export const Keyboard: Story = {
  args: { ...Horizontal.args, maxSize: 60 },
  play: async ({ canvas, userEvent }) => {
    const divider = canvas.getByRole('separator', { name: 'Files' });
    divider.focus();
    await userEvent.keyboard('{ArrowRight}{Shift>}{ArrowRight}{/Shift}');
    await expect(divider).toHaveAttribute('aria-valuenow', '42');
    await userEvent.keyboard('{End}{ArrowRight}');
    await expect(divider).toHaveAttribute('aria-valuenow', '60');
    const line = divider.getBoundingClientRect();
    for (const x of [line.left - 6, line.right + 6]) await expect(document.elementFromPoint(x, line.top + line.height / 4)).toBe(divider);
  },
};

/** In a narrow space the panes stack. Where the root has a height, a long first pane leaves half of it to the second, and each scrolls by itself. */
export const Stacked: Story = {
  args: {
    label: 'First excerpt',
    endLabel: 'Second excerpt',
    className: 'h-96 max-w-sm',
    start: <ol>{Array.from({ length: 30 }, (_, index) => <li key={index}>{`Step ${index + 1}`}</li>)}</ol>,
    end: <CodeView path={COMPOUND_BUFFERS_PATH} code={[returnLines]} />,
  },
  play: async ({ canvas }) => {
    const first = await canvas.findByRole('region', { name: 'First excerpt' });
    await expect(first.parentElement!.lastElementChild!.clientHeight).toBeGreaterThan(150);
  },
};
