import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { SlopeChart } from '../components/SlopeChart';

const meta: Meta<typeof SlopeChart> = {
  title: 'Components/Data/SlopeChart',
  component: SlopeChart,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component: 'Two numbers for each name, as a line from one to the other: which went up, which went down, and which of them crossed.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof SlopeChart>;

/** Python overtook two others in a year, and Ruby fell behind Go. */
export const Default: Story = {
  args: {
    label: 'Services by language, last year and this year',
    fromLabel: '2025',
    toLabel: '2026',
    rows: [
      { label: 'TypeScript', from: 48, to: 57 },
      { label: 'Java', from: 41, to: 36 },
      { label: 'Python', from: 18, to: 44 },
      { label: 'Ruby', from: 26, to: 11 },
      { label: 'Go', from: 9, to: 14 },
      { label: 'Rust', from: null, to: 5 },
    ],
  },
};

/** Two are picked, and the others are there to compare them with. */
export const WithEmphasis: Story = {
  args: { ...Default.args, emphasis: ['Ruby', 'Go'] },
};

/** Many of them end close together. Each name still has a line of its own. */
export const CloseTogether: Story = {
  args: {
    label: 'Load time by page, before and after the new index',
    fromLabel: 'Before',
    toLabel: 'After',
    formatValue: (value) => `${value.toFixed(1)} s`,
    rows: [
      { label: 'Search', from: 3.1, to: 1.4 }, { label: 'Orders', from: 1.6, to: 1.5 }, { label: 'Home', from: 1.2, to: 1.2 }, { label: 'Account', from: 1.5, to: 1.3 },
      { label: 'Basket', from: 1.4, to: 1.3 }, { label: 'Help', from: 1.3, to: 1.2 }, { label: 'Reports', from: 4.2, to: 3.6 }, { label: 'Invoices', from: 1.5, to: 1.4 },
    ],
  },
};

/** The width of a phone. The names are at the right only. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go through the rows as they are on the right. */
export const Keyboard: Story = {
  args: { ...Default.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('Changed the most: Python: 2025 18, 2026 44 (+26)');
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(readout).toHaveTextContent('Java: 2025 41, 2026 36 (−5)');
  },
};

/** There is nothing to show. */
export const Empty: Story = {
  args: { ...Default.args, rows: [] },
};
