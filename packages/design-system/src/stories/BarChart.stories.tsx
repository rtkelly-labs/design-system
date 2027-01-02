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

const TICKETS: BarChartDatum[] = [['Cart', [14, 9, 4]], ['Search', [8, 21, 6]], ['Mail', [17, 12, 11]], ['Admin', [5, 7, 2]]].flatMap(([label, values]) => (values as number[]).map((value, i) => ({ label: String(label), value, series: ['Low', 'Medium', 'High'][i] })));

/**
 * Several bars for each name, when the bars are to be compared with each other. A key over the chart names each `series`.
 * These are steps of one thing, so they are `ordered`: one hue, from light to strong.
 */
export const SideBySide: Story = {
  args: { data: TICKETS, colorStrategy: 'ordered', width: 660, height: 300, ariaLabel: 'Open tickets by team and priority' },
  play: async ({ canvas }) => { await expect(canvas.getByText('Medium')).toBeVisible(); },
};

/** The same bars with less room for their values, so they turn sideways. */
export const SideBySideOnAPhone: Story = { args: { ...SideBySide.args, width: 320 } };

/** The same rows `stacked`, when the total matters more than its parts. The total is printed, and each part shows its own on hover. */
export const Stacked: Story = { args: { ...SideBySide.args, stacked: true } };

const VISITS: BarChartDatum[] = ['Mon', 'Tue', 'Wed', 'Thu'].flatMap((label, day) => ['Web', 'Phone', 'Tablet', 'Partner'].map((series, i) => ({ label, series, value: [31, 24, 12, 9][i]! + ((day * (i + 2)) % 7) })));

/** Different things, in no order. Each has a hue and a strength of its own, so they can be told apart without the hue. */
export const DifferentThings: Story = {
  args: { data: VISITS, stacked: true, width: 660, height: 300, ariaLabel: 'Visits by day, in thousands' },
};

/** A series that is good or bad has an intent as the `accent` of its bars. Colour is for that and nothing else here. */
export const GoodOrBad: Story = {
  args: {
    data: [['Mon', 42, 3], ['Tue', 38, 9], ['Wed', 45, 1], ['Thu', 40, 6]].flatMap(([label, passed, failed]): BarChartDatum[] => [
      { label: String(label), series: 'Passed', value: Number(passed), accent: 'success' },
      { label: String(label), series: 'Failed', value: Number(failed), accent: 'danger' },
    ]),
    stacked: true, width: 660, height: 300, ariaLabel: 'Builds by day',
  },
};

/** One series is what the chart is about. It is in colour and first, where the bars are easiest to compare, and the rest are greys. */
export const OneThatMatters: Story = {
  args: { ...DifferentThings.args, data: [...VISITS].sort((a, b) => Number(b.series === 'Phone') - Number(a.series === 'Phone')), colorStrategy: 'emphasis', emphasisSeries: 'Phone' },
};

/** More series than colours. From the fifth on they have lines across them. Past six, use a table. */
export const SixParts: Story = {
  args: {
    data: ['Q1', 'Q2', 'Q3'].flatMap((label, q) => ['Pay', 'Rent', 'Travel', 'Tools', 'Training', 'Other'].map((series, i) => ({ label, series, value: [62, 20, 14, 11, 9, 6][i]! + q * ((i * 3) % 5) }))),
    stacked: true, orientation: 'horizontal', width: 540, height: 240, ariaLabel: 'Spending by quarter, in thousands',
  },
};

/** One bar made of its parts, for what share each has. */
export const OneStackedBar: Story = {
  args: { data: [{ label: 'Disk', series: 'Photos', value: 212 }, { label: 'Disk', series: 'Apps', value: 96 }, { label: 'Disk', series: 'Free', value: 148 }], stacked: true, orientation: 'horizontal', width: 540, height: 110, formatValue: (value) => `${value} GB`, ariaLabel: 'What is on the disk' },
};

/** A `target` is drawn across every bar and named in the key, where it is clear of the values. A bar past a limit can have `danger` as its `accent`. */
export const WithATarget: Story = {
  args: { data: SERVICES.slice(0, 4).map((service) => ({ ...service, accent: service.value > 9000 ? 'danger' : undefined })), target: { value: 9000, label: 'Limit' }, width: 660, height: 280, ariaLabel: 'Requests by service' },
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
    <div className="max-w-[420px] border border-dashed border-edge-subtle p-2">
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
