import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { RankChart } from '../components/RankChart';

const meta: Meta<typeof RankChart> = {
  title: 'Components/Data/RankChart',
  component: RankChart,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Who overtook whom: the place of each name at each of several moments. Use it when who is ahead matters more than by how much. The lines are grey, and the one that gained the most places is in colour.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof RankChart>;

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const errors = [
  { name: 'checkout', values: [12, 19, 33, 41, 62, 88] },
  { name: 'payments', values: [54, 51, 47, 44, 40, 38] },
  { name: 'search', values: [71, 64, 30, 28, 31, 27] },
  { name: 'accounts', values: [33, 36, 38, 35, 29, 30] },
  { name: 'notifications', values: [20, 14, 11, 17, 15, 12] },
  { name: 'exports', values: [8, 9, 7, 6, 10, 5] },
];

/** Each service’s place by errors. `checkout` went from fifth to first. */
export const Default: Story = {
  args: { label: 'Services by errors, each month', moments: MONTHS, rows: errors },
};

/** The one the page is about, and the one it is compared with. */
export const WithEmphasis: Story = {
  args: { ...Default.args, emphasis: ['search', 'payments'] },
};

/** `reports` is new in September, and `exports` is gone after October. A line stops where there is no number. */
export const ComingAndGoing: Story = {
  args: {
    label: 'Services by errors, each month',
    moments: MONTHS,
    rows: [
      ...errors.slice(0, 4),
      { name: 'exports', values: [40, 42, 44, 46, null, null] },
      { name: 'reports', values: [null, null, 12, 20, 37, 45] },
    ],
  },
};

/** The fastest page is first. */
export const LowestFirst: Story = {
  args: {
    label: 'Pages by load time, each release',
    lowestFirst: true,
    formatValue: (value) => `${value} ms`,
    moments: ['4.0', '4.1', '4.2', '4.3'],
    rows: [
      { name: 'Home', values: [420, 410, 380, 390] },
      { name: 'Search', values: [610, 590, 350, 340] },
      { name: 'Account', values: [380, 400, 430, 460] },
      { name: 'Checkout', values: [700, 640, 600, 520] },
    ],
  },
};

/** The width of a phone. The names are at the last moment only. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go along a line, and to the place above and below. */
export const Keyboard: Story = {
  args: { ...Default.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('Up the most: checkout, from 5 to 1');
    canvas.getByRole('grid').focus();
    await expect(readout).toHaveTextContent('checkout, Dec: place 1, with 88');
    await userEvent.keyboard('{ArrowLeft}{ArrowDown}');
    await expect(readout).toHaveTextContent('payments, Nov: place 2, with 40');
  },
};

/** There is nothing to rank. */
export const Empty: Story = {
  args: { label: 'Services by errors, each month', moments: MONTHS, rows: [] },
};
