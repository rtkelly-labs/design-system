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

/** Three thousand requests. Heaps of them are squares, the stronger the more there are, and the ones on their own are still points. The trend is that of the many, and not of the few slow ones. */
export const ManyPoints: Story = {
  args: { points: requests, grouped: true, trend: true, xLabel: 'Kilobytes', yLabel: 'Milliseconds', noun: ['request', 'requests'] },
  parameters: { layout: 'padded' },
};

/** What a page weighs against how long it takes to load. Most are near the line, and the two that are not hardly move it. */
export const Trend: Story = {
  args: {
    title: 'Load time by page weight',
    trend: true,
    xLabel: 'Kilobytes',
    yLabel: 'Seconds to load',
    noun: ['page', 'pages'],
    named: ['/search', '/embed'],
    points: [
      ...[120, 180, 210, 260, 320, 340, 410, 450, 520, 560, 640, 700, 760, 830, 880, 960, 1040, 1120, 1210, 1300].map((x, i) => ({ id: `/page-${i + 1}`, x, y: Math.round(6 + x / 30 + ((i * 7) % 11) - 5) / 10 })),
      { id: '/search', x: 300, y: 4.9 }, { id: '/embed', x: 1180, y: 0.7 },
    ],
  },
  parameters: { layout: 'padded' },
};

/** A third number as the size of a square. Checkout is slow and has many errors, and few requests, so Search matters more. */
export const Sizes: Story = {
  args: {
    title: 'Errors by response time, and how many requests',
    xLabel: 'Milliseconds',
    yLabel: 'Errors in a thousand',
    sizeLabel: 'Requests a day',
    noun: ['service', 'services'],
    named: ['Search', 'Checkout', 'Sign-in'],
    points: [
      { id: 'Search', x: 410, y: 6.1, size: 2_400_000 }, { id: 'Checkout', x: 620, y: 8.4, size: 90_000 }, { id: 'Sign-in', x: 140, y: 1.2, size: 1_100_000 }, { id: 'Catalogue', x: 190, y: 2.4, size: 1_900_000 },
      { id: 'Basket', x: 230, y: 3.1, size: 420_000 }, { id: 'Reviews', x: 350, y: 2.2, size: 260_000 }, { id: 'Images', x: 90, y: 0.4, size: 3_700_000 }, { id: 'Email', x: 480, y: 3.9, size: 40_000 },
    ],
  },
  parameters: { layout: 'padded' },
};

/** The trend is asked for and there is none, so no line is drawn and the words say so. */
export const NoTrend: Story = {
  args: {
    trend: true,
    xLabel: 'Team size',
    yLabel: 'Days to fix',
    noun: ['team', 'teams'],
    points: [3, 9, 5, 12, 7, 4, 11, 6, 10, 8, 5, 9, 3, 12, 7, 10].map((x, i) => ({ id: `Team ${i + 1}`, x, y: [6, 7, 2, 5, 9, 3, 3, 7, 8, 4, 8, 2, 5, 6, 3, 5][i]! })),
  },
  parameters: { layout: 'padded' },
};

/** None. */
export const Empty: Story = { args: { points: [], xLabel: 'Lines', yLabel: 'Commits', noun: ['file', 'files'] } };
