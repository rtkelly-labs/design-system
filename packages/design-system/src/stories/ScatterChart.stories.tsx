import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { ScatterChart } from '../components/ScatterChart';
import { generatorFileSizes } from './dependencyFixtures';

const meta: Meta<typeof ScatterChart> = {
  title: 'Components/Data/ScatterChart',
  component: ScatterChart,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Things measured two ways, one on each axis, to find the ones that are high on both. For code, size against how often a file changes shows where work gets hard. Point at one, or use the arrow keys, to read it below the chart.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof ScatterChart>;

const files = generatorFileSizes.map(({ id, lines, commits }) => ({ id, x: lines, y: commits }));

/** The files of a source generator, and how many of its last 49 commits changed each. The one at the top right is long, and is always being changed. */
export const Hotspots: Story = {
  args: {
    points: files,
    xLabel: 'Lines',
    yLabel: 'Commits',
    noun: ['file', 'files'],
    named: ['ColumnHelpersComponent', 'TargetParser'],
    defaultSelectedId: 'CodeEmitter',
  },
};

/** The arrow keys go through the points from left to right, and Enter selects one. */
export const Keyboard: Story = {
  args: { ...Hotspots.args, defaultSelectedId: null },
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{End}{ArrowLeft}{Enter}');
    await expect(canvas.getByRole('gridcell', { selected: true })).toHaveAccessibleName(/^CodeEmitter/);
  },
};

/** Any two measures, with their own formats. */
export const Requests: Story = {
  args: {
    title: 'Slow and busy routes',
    xLabel: 'Requests a minute',
    yLabel: 'Slowest one in twenty',
    noun: ['route', 'routes'],
    formatY: (value) => `${value}ms`,
    named: ['GET /search'],
    points: [
      { id: 'GET /search', x: 1200, y: 840 }, { id: 'GET /cart', x: 1900, y: 120 }, { id: 'POST /order', x: 210, y: 610 },
      { id: 'GET /item', x: 2600, y: 90 }, { id: 'POST /login', x: 480, y: 260 }, { id: 'GET /health', x: 60, y: 4 },
    ],
  },
  globals: { level: 'sketch' },
};

/** Points close together. A name goes to the nearest clear place, with a line to its point, and one with none is left out. */
export const CloseTogether: Story = {
  args: {
    xLabel: 'Lines',
    yLabel: 'Commits',
    noun: ['file', 'files'],
    named: ['cart/checkout.ts', 'cart/totals.ts', 'auth/session.ts', 'order/order.ts'],
    points: [
      { id: 'cart/checkout.ts', x: 1420, y: 61 }, { id: 'cart/totals.ts', x: 1390, y: 60 }, { id: 'auth/session.ts', x: 1350, y: 58 }, { id: 'order/order.ts', x: 1410, y: 57 },
      { id: 'web/app.tsx', x: 240, y: 75 }, { id: 'lib/money.ts', x: 90, y: 12 },
    ],
  },
  parameters: { layout: 'padded' },
};

/** Requests of two kinds, the same each time. Most take longer the more they send, and a few take long whatever they send. */
const requests = Array.from({ length: 3000 }, (_, i) => {
  // Low-discrepancy numbers: they fill a range evenly and need no random ones.
  const [a, b, c] = [0.754877666, 0.569840291, 0.438289].map((step) => (0.5 + step * (i + 1)) % 1) as [number, number, number];
  const bell = Math.sqrt(-2 * Math.log(1 - 0.998 * a)) * Math.cos(2 * Math.PI * b);
  const size = Math.round(40 + 160 * c ** 1.6);
  return { id: `request ${i}`, x: size, y: Math.max(2, Math.round(i % 29 === 0 ? 330 + 40 * bell : 20 + 1.1 * size + 24 * bell)) };
});

/** Three thousand requests. Heaps of them are squares, the stronger the more there are, and the ones on their own are still points. */
export const ManyPoints: Story = {
  args: { points: requests, grouped: true, xLabel: 'Kilobytes', yLabel: 'Milliseconds', noun: ['request', 'requests'] },
  parameters: { layout: 'padded' },
};

/** None. */
export const Empty: Story = { args: { points: [], xLabel: 'Lines', yLabel: 'Commits', noun: ['file', 'files'] } };
