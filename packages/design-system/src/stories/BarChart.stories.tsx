import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { BarChart, type BarChartDatum } from '../components/BarChart';
import { barsBetween } from '../lib/between';
import { ResponsiveChartContainer } from '../components/ResponsiveChartContainer';
import { ThemeProvider } from '../components/ThemeProvider';

const SAMPLE_DATA: BarChartDatum[] = [
  { label: 'HTTP 200', value: 3420, accent: 'success' },
  { label: 'HTTP 304', value: 890, accent: 'primary' },
  { label: 'HTTP 400', value: 120, accent: 'warning' },
  { label: 'HTTP 404', value: 240, accent: 'secondary' },
  { label: 'HTTP 500', value: 45, accent: 'danger' },
];

const meta: Meta<typeof BarChart> = {
  title: 'Components/Data/BarChart',
  component: BarChart,
  // The width tracker `responsive` uses, exported for a custom chart: a part of BarChart.
  subcomponents: { ResponsiveChartContainer },
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof BarChart>;

/** The default: categories along the bottom, bars rising from them. */
export const Vertical: Story = {
  args: {
    data: SAMPLE_DATA,
    width: 540,
    height: 280,
    orientation: 'vertical',
    accent: 'primary',
  },
};

/** Bars running sideways, which leaves room for longer category names. */
export const Horizontal: Story = {
  args: {
    data: SAMPLE_DATA,
    width: 540,
    height: 280,
    orientation: 'horizontal',
    accent: 'secondary',
  },
};

const SIGNED_DATA = [
  { label: 'Parse', value: -12 },
  { label: 'Compile', value: 34 },
  { label: 'Link', value: -48 },
  { label: 'Test', value: 9 },
];

/** Changes rather than amounts: a negative bar runs the other way from the zero line. */
export const NegativeValues: Story = {
  args: { data: SIGNED_DATA, width: 540, height: 280, ariaLabel: 'Change in build time by step, in milliseconds' },
};

/** The same changes with the steps down the side. */
export const NegativeValuesHorizontal: Story = {
  args: { ...NegativeValues.args, orientation: 'horizontal' },
};

/**
 * Part of the way to its values, on an axis that is held with `valueDomain`. `barsBetween` gives the data for any
 * moment from 0 to 1, and whatever moves the chart gives the moment.
 */
export const PartWay: Story = {
  args: { data: barsBetween([], SAMPLE_DATA, 0.4), valueDomain: [0, 4000], formatValue: (value) => value.toFixed(0), width: 540, height: 280 },
};

const SERVICES = [['checkout-api', 12840], ['billing-worker', 9320], ['search-indexer', 7410], ['notifications', 6105], ['image-resizer', 2260], ['web', 640]].map(([label, value]) => ({ label: String(label), value: Number(value) }));

/** A name goes on two lines where that makes it fit, and a long value is printed as `12.8k`. It is read out in full. */
export const LongNames: Story = {
  args: { data: SERVICES, width: 660, height: 280, ariaLabel: 'Requests by service' },
};

/** The same bars with less room. Their names no longer fit under them, so they turn sideways. */
export const LongNamesOnAPhone: Story = {
  args: { ...LongNames.args, width: 320 },
  play: async ({ canvas }) => { await expect(canvas.getByText('notifications')).toBeVisible(); },
};

/** No data. The chart keeps its size and says `emptyMessage` instead. */
export const EmptyState: Story = {
  args: {
    data: [],
    width: 540,
    height: 200,
    emptyMessage: 'No metrics recorded',
  },
};

/**
 * `responsive` inside a parent with no height of its own, like a card or a tab
 * panel. The chart keeps its `height` and takes the parent's width.
 */
export const Responsive: Story = {
  render: (args) => (
    <div className="w-[420px] border border-dashed border-edge-subtle p-2">
      <BarChart {...args} />
    </div>
  ),
  args: {
    data: SAMPLE_DATA,
    height: 240,
    responsive: true,
  },
};

/** `ResponsiveChartContainer` gives a chart its parent's width, where more than the drawing depends on it. Here it is how many bars there are. `initialSize` is what it draws with before it has measured, such as on a server. */
export const ByWidth: Story = {
  render: (args) => (
    <div className="h-64 max-w-80">
      <ResponsiveChartContainer initialSize={{ width: 320, height: 256 }}>{({ width }) => <BarChart {...args} width={width} data={SAMPLE_DATA.slice(0, width < 400 ? 3 : 5)} />}</ResponsiveChartContainer>
    </div>
  ),
  args: { height: 240 },
};

/** With `onBarClick` the chart is one tab stop and the arrows move between bars. */
export const Interactive: Story = {
  args: {
    data: SAMPLE_DATA,
    width: 540,
    height: 280,
    onBarClick: () => {},
  },
};

/** The same chart on the light level, whatever level the page is on. */
export const SketchTheme: Story = {
  render: (args) => (
    <ThemeProvider defaultLevel="sketch" scoped persist={false} followSystem={false}>
      <BarChart {...args} />
    </ThemeProvider>
  ),
  args: {
    data: SAMPLE_DATA,
    width: 540,
    height: 280,
    orientation: 'vertical',
    accent: 'primary',
  },
};
