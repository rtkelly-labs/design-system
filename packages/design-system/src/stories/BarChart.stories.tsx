import type { Meta, StoryObj } from '@storybook/react-vite';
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
