import type { Meta, StoryObj } from '@storybook/react-vite';
import { TelemetryGauge } from '../components/TelemetryGauge';
import { TickerTape } from '../components/TickerTape';

const meta: Meta<typeof TickerTape> = {
  title: 'Foundations/TickerTape',
  component: TickerTape,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof TickerTape>;

const items = [
  'Raft cluster is online',
  'Event log sustained 1.2M operations a second',
  'Source generator v0.8.0 was promoted',
  'Design system tokens are verified',
];

const endAddon = <TelemetryGauge state="cruise" stateLabel="CPU" value={52} metricLabel="52%" className="border-none" />;

/**
 * Held on its first item, so the drawing is the same every time. Press play to start it. The end slot
 * is drawn where the tape has room for it.
 */
export const Default: Story = {
  args: { defaultPaused: true, items, endAddon },
};

/** Running: each item is held for about five seconds, then replaced by the next. */
export const Live: Story = {
  args: { items, endAddon },
};

/** At phone width the item takes a line of its own, and a long one wraps. The tape is as tall as its longest item throughout. */
export const Narrow: Story = {
  render: (args) => (
    <div className="max-w-88">
      <TickerTape {...args} />
    </div>
  ),
  args: {
    defaultPaused: true,
    title: 'Critical alerts',
    items: ['Ingest node 04 is degraded and is being rebalanced across the cluster', 'Memory pressure is back to normal', 'Every gate passed'],
  },
};
