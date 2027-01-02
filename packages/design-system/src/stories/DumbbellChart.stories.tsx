import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DumbbellChart } from '../components/DumbbellChart';

const meta: Meta<typeof DumbbellChart> = {
  title: 'Components/Data/DumbbellChart',
  component: DumbbellChart,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Two numbers for each name, and how far apart they are: before and after, or plan and actual. The line between them is what is read.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof DumbbellChart>;

/** Search gained the most from the new index. Account got a little slower. */
export const Default: Story = {
  args: {
    label: 'Load time by page, before and after the new index',
    fromLabel: 'Before',
    toLabel: 'After',
    valueLabel: 'Seconds',
    rows: [
      { label: 'Search', from: 3.1, to: 1.4 },
      { label: 'Orders', from: 2.6, to: 1.7 },
      { label: 'Reports', from: 4.2, to: 3.6 },
      { label: 'Home', from: 1.2, to: 1.2 },
      { label: 'Account', from: 1.5, to: 1.8 },
    ],
  },
};

/** `Exports` is new, and nothing is known of `Archive` any more. */
export const OneMissing: Story = {
  args: {
    ...Default.args,
    rows: [
      { label: 'Search', from: 3.1, to: 1.4 },
      { label: 'Exports', from: null, to: 2.2 },
      { label: 'Archive', from: 2.9, to: null },
      { label: 'Trash', from: null, to: null },
    ],
  },
};

/** The width of a phone, with long names. */
export const WithLittleRoom: Story = {
  args: {
    label: 'Cost by team, planned and actual',
    fromLabel: 'Plan',
    toLabel: 'Actual',
    formatValue: (value) => `£${Math.round(value / 1000)}k`,
    rows: [
      { label: 'Customer support', from: 42_000, to: 61_000 },
      { label: 'Platform engineering', from: 120_000, to: 104_000 },
      { label: 'Research', from: 30_000, to: 33_000 },
    ],
  },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go through the rows, and each is read out under the chart. */
export const Keyboard: Story = {
  args: { ...Default.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('Changed the most: Search: Before 3.1, After 1.4 (−1.7)');
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(readout).toHaveTextContent('Orders: Before 2.6, After 1.7 (−0.9)');
  },
};

/** There is nothing to show. */
export const Empty: Story = {
  args: { ...Default.args, rows: [] },
};
