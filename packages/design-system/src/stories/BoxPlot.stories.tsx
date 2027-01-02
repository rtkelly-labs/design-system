import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { BoxPlot } from '../components/BoxPlot';

const meta: Meta<typeof BoxPlot> = {
  title: 'Components/Data/BoxPlot',
  component: BoxPlot,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'How numbers are spread out, for each of several names: where the middle one is, where half of them are, and the ones that are far out. Two averages can be the same when one team always takes a day and the other takes an hour or a week.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof BoxPlot>;

/** The same numbers each time: spread evenly through a bell curve, then stretched to the right as waiting times are. */
const waits = (count: number, middle: number, spread: number, far: readonly number[] = []) => [
  ...Array.from({ length: count }, (_, i) => {
    const at = (i + 0.5) / count;
    return Number((middle * Math.exp(spread * Math.log(at / (1 - at)) * 0.55)).toFixed(1));
  }),
  ...far,
];

/** Web’s median is shorter than Platform’s, and its waits are far less alike. */
export const Default: Story = {
  args: {
    label: 'Time to review, by team',
    valueLabel: 'Hours',
    rows: [
      { label: 'Platform', values: waits(40, 9, 0.35) },
      { label: 'Web', values: waits(52, 7, 0.75) },
      { label: 'Payments', values: waits(28, 5, 0.6) },
      { label: 'Design', values: waits(24, 3, 0.5) },
    ],
  },
};

/** Six reviews are not enough to have quarters, so they are drawn as they are. */
export const FewNumbers: Story = {
  args: {
    label: 'Time to review, by team',
    valueLabel: 'Hours',
    rows: [
      { label: 'Platform', values: waits(40, 9, 0.35) },
      { label: 'Docs', values: [2, 3.5, 4, 11, 12, 26] },
      { label: 'Security', values: [5, 30] },
      { label: 'Research', values: [] },
    ],
  },
};

/** One build took all night. It is counted at the end of its row, so the others can still be compared. */
export const OneFarOut: Story = {
  args: {
    label: 'Build time, by project',
    valueLabel: 'Minutes',
    rows: [
      { label: 'storefront', values: waits(60, 6, 0.4, [540]) },
      { label: 'api', values: waits(60, 4, 0.5) },
      { label: 'mobile', values: waits(60, 11, 0.3, [95, 120]) },
    ],
  },
};

/** When a database has counted them already, give it the five numbers. */
export const FromFiveNumbers: Story = {
  args: {
    label: 'Response time, by region',
    formatValue: (value) => `${value} ms`,
    rows: [
      { label: 'Dublin', summary: { low: 18, q1: 41, median: 62, q3: 95, high: 176, count: 48_210 } },
      { label: 'Virginia', summary: { low: 22, q1: 58, median: 81, q3: 120, high: 213, count: 91_340 } },
      { label: 'Sydney', summary: { low: 140, q1: 198, median: 231, q3: 280, high: 402, count: 7_050 } },
    ],
  },
};

/** Most pages come from the cache and the rest do not, so each region has two middles. A box would hide that. */
const cached = (fast: number, slow: number) => [...waits(60, fast, 0.3), ...waits(36, slow, 0.2)];

/** Each region has two middles, one from the cache and one without it. A box hides that, and a violin is wide at both. */
export const Violins: Story = {
  args: {
    label: 'Response time, by region',
    shape: 'violin',
    valueLabel: 'Milliseconds',
    rows: [
      { label: 'Dublin', values: cached(40, 210) },
      { label: 'Virginia', values: cached(62, 260) },
      { label: 'Sydney', values: waits(90, 250, 0.35) },
    ],
  },
};

/** The same by month. The hills move to the left as the cache is filled, and `Mar` is the month it was switched on. */
export const Ridges: Story = {
  args: {
    label: 'Response time, by month',
    shape: 'ridge',
    valueLabel: 'Milliseconds',
    rows: [['Jan', 0], ['Feb', 0], ['Mar', 24], ['Apr', 48], ['May', 72], ['Jun', 90]].map(([label, fast]) => ({ label: String(label), values: [...waits(Number(fast), 60, 0.35), ...waits(110 - Number(fast), 260, 0.3)] })),
  },
};

/** Each review is a dot, so that how many there are is seen as well. */
export const EachNumber: Story = {
  args: { ...Default.args, shape: 'dots' },
};

/** The width of a phone. */
export const WithLittleRoom: Story = {
  args: { ...OneFarOut.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go through the rows, and each is read out under the chart. */
export const Keyboard: Story = {
  args: { ...FromFiveNumbers.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('The line is the median');
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(readout).toHaveTextContent('Virginia: median 81 ms. Half are from 58 ms to 120 ms.');
  },
};

/** There is nothing to show. */
export const Empty: Story = {
  args: { label: 'Time to review, by team', rows: [] },
};
