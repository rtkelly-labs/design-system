import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { WaterfallChart } from '../components/WaterfallChart';

const meta: Meta<typeof WaterfallChart> = {
  title: 'Components/Data/WaterfallChart',
  component: WaterfallChart,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component: 'Why a total changed: each step starts where the one before it ended. The totals are added up from the steps.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof WaterfallChart>;

const inPounds = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const pounds = (value: number) => inPounds.format(value);

/** What people who left paid is more than what new customers bring, and upgrades make up for it. */
export const Default: Story = {
  args: {
    label: 'Monthly revenue, from January to February',
    formatValue: pounds,
    steps: [
      { label: 'January', change: 42_000, total: true },
      { label: 'New customers', change: 6_400 },
      { label: 'Upgrades', change: 5_100 },
      { label: 'Downgrades', change: -1_800 },
      { label: 'Cancelled', change: -7_200 },
      { label: 'February', total: true },
    ],
  },
};

/** A total can be in the middle, and it can go under zero. */
export const UnderZero: Story = {
  args: {
    label: 'Profit for the year',
    formatValue: pounds,
    steps: [
      { label: 'Sales', change: 90_000, total: true },
      { label: 'Hosting', change: -38_000 },
      { label: 'Salaries', change: -71_000 },
      { label: 'Operating profit', total: true },
      { label: 'Grant', change: 12_000 },
      { label: 'Tax', change: 0 },
      { label: 'Profit', total: true },
    ],
  },
};

/** The width of a phone. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go through the steps, and each is read out with the total it makes. */
export const Keyboard: Story = {
  args: { ...Default.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('Moved it the most: Cancelled, −£7,200');
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(readout).toHaveTextContent('New customers: +£6,400, which makes £48,400');
  },
};

/** There are no steps. */
export const Empty: Story = {
  args: { label: 'Monthly revenue', steps: [] },
};
