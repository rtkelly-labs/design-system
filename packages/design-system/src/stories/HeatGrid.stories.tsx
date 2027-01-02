import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { HeatGrid } from '../components/HeatGrid';
import { correlations } from '../lib/correlation';

const meta: Meta<typeof HeatGrid> = {
  title: 'Components/Data/HeatGrid',
  component: HeatGrid,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Two sets of names and a number for each pair: the larger the number, the stronger the fill. Use it to find where the high ones are, when there are too many of both for bars. Point at a cell, or use the arrow keys, to read it below the grid.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof HeatGrid>;

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const services = [
  { name: 'checkout', values: [12, 18, 15, 22, 48, 9, 6] },
  { name: 'payments', values: [8, 11, 9, 14, 31, 5, 3] },
  { name: 'search', values: [5, 4, 7, 6, 12, 2, 2] },
  { name: 'accounts', values: [3, 2, 4, 3, 5, 1, 0] },
  { name: 'notifications', values: [1, 0, 2, 1, 3, 0, 0] },
];

/** Errors for each service and day. Friday's are the most, and mostly in two services. */
export const Default: Story = {
  args: { label: 'Errors by service and day', columns: DAYS, rows: services },
};

const HOURS = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);
/** Busy from nine to five on weekdays, with a dip at lunch, and quiet at weekends. */
const visits = DAYS.map((name, day) => ({
  name,
  values: HOURS.map((_, hour) => {
    const working = Math.exp(-(((hour - 10.5) / 2.2) ** 2)) + Math.exp(-(((hour - 15) / 2.4) ** 2));
    const evening = 0.35 * Math.exp(-(((hour - 20) / 1.8) ** 2));
    return Math.round((day < 5 ? 14_200 * working : 2_400 * working) + 9_000 * evening + 180);
  }),
}));

/** A week of hours has no room for a number in each cell. Some of the times are left out, because they follow on from each other. */
export const HoursOfTheWeek: Story = {
  args: { label: 'Visits by day and hour', columns: HOURS, rows: visits },
};

/** Names with no room across are written down, and no name is left out. */
export const LongNames: Story = {
  args: {
    label: 'Use of each feature by team, in percent',
    columns: ['Saved searches', 'Scheduled reports', 'Two-step sign-in', 'Shared dashboards', 'API tokens', 'Audit log', 'Custom roles', 'Webhooks', 'Data export', 'Annotations'],
    rows: [
      { name: 'Platform engineering', values: [62, 18, 100, 71, 94, 55, 48, 88, 23, 36] },
      { name: 'Customer support', values: [91, 44, 98, 80, 4, 12, 9, 6, 67, 15] },
      { name: 'Finance', values: [38, 89, 100, 52, 2, 41, 11, 0, 93, 8] },
      { name: 'Marketing', values: [57, 76, 83, 90, 6, 3, 5, 14, 61, 42] },
    ],
  },
};

/** One endpoint has far more than the rest. Shades with as many cells each still show what is high among the others. */
export const AFewFarLarger: Story = {
  args: {
    label: 'Slow requests by endpoint and region',
    scale: 'quantile',
    columns: ['Dublin', 'Virginia', 'Tokyo', 'Sydney'],
    rows: [
      { name: 'GET /search', values: [18_400, 23_900, 9_700, 4_100] },
      { name: 'POST /orders', values: [240, 310, 120, 85] },
      { name: 'GET /orders/:id', values: [96, 130, 61, 37] },
      { name: 'PUT /profile', values: [12, 19, 8, 3] },
    ],
  },
};

/** Eight services, measured five ways. Errors go up with how long requests take, and down with how much is tested. */
const measures = [
  { name: 'Response time', values: [120, 340, 95, 410, 220, 180, 510, 90] },
  { name: 'Errors', values: [14, 41, 9, 52, 30, 12, 60, 8] },
  { name: 'Tests', values: [88, 52, 91, 40, 61, 79, 45, 93] },
  { name: 'Lines changed', values: [300, 420, 800, 390, 150, 620, 510, 260] },
  { name: 'People', values: [4, 9, 3, 8, 7, 4, 6, 5] },
];

/** How far each two measures go together, with `correlations`. Under zero, one goes down as the other goes up. */
export const BothWaysFromZero: Story = {
  args: { label: 'How far the measures of each service go together', columns: measures.map(({ name }) => name), rows: correlations(measures), scale: 'diverging', valueDomain: [-1, 1] },
};

/** A month that has not happened yet has no number, which is not the same as none of them left. */
export const WithMissingCells: Story = {
  args: {
    label: 'Customers who stayed, by the month they joined, in percent',
    columns: ['Month 0', 'Month 1', 'Month 2', 'Month 3', 'Month 4'],
    formatValue: (value) => `${value}%`,
    rows: [
      { name: 'August', values: [100, 71, 62, 58, 55] },
      { name: 'September', values: [100, 74, 66, 61, null] },
      { name: 'October', values: [100, 69, 57, null, null] },
      { name: 'November', values: [100, 78, null, null, null] },
      { name: 'December', values: [100, null, null, null, null] },
    ],
  },
};

/** The width of a phone. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go through the cells from the highest, and Enter selects one. */
export const Keyboard: Story = {
  args: { ...Default.args, onCellSelect: fn() },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    canvas.getByRole('grid').focus();
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('checkout, Fri: 48');
    await userEvent.keyboard('{ArrowDown}{ArrowLeft}');
    await expect(readout).toHaveTextContent('payments, Thu: 14');
    await userEvent.keyboard('{Enter}');
    await expect(args.onCellSelect).toHaveBeenCalledWith({ row: 'payments', column: 'Thu', value: 14 });
  },
};

/** There is nothing to show. */
export const Empty: Story = {
  args: { label: 'Errors by service and day', columns: DAYS, rows: [] },
};
