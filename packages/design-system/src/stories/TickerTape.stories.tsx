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

/**
 * The default ticker tape with pinned state for deterministic rendering and telemetry addon.
 */
export const Default: Story = {
  args: {
    paused: true,
    title: 'Latest',
    items: [
      'Raft cluster online',
      'Event log steady at 1.2M writes a second',
      'Source generator 0.8.0 released',
      'Design tokens verified',
    ],
    endAddon: (
      <TelemetryGauge
        state="cruise"
        value={100}
        metricLabel="100%"
        className="border-none shadow-none"
      />
    ),
  },
};

/**
 * Live rolling marquee demonstrating continuous virtual RAF motion and momentum braking on hover.
 */
export const Live: Story = {
  args: {
    items: [
      'Raft cluster online',
      'Event log steady at 1.2M writes a second',
      'Source generator 0.8.0 released',
      'Design tokens verified',
    ],
    paused: false,
    endAddon: (
      <TelemetryGauge
        state="cruise"
        value={100}
        metricLabel="100%"
        className="border-none shadow-none"
      />
    ),
  },
};

/**
 * Ticker tape configured with custom section prefix title and contextual alert dispatches.
 */
export const CustomTitle: Story = {
  args: {
    paused: true,
    title: 'Critical alerts',
    items: [
      'Ingest node 04 degraded, rebalancing',
      'Memory pressure back to normal',
      'All checks passing',
    ],
    endAddon: (
      <TelemetryGauge
        state="braking"
        value={40}
        metricLabel="14 MB/s"
        target={80}
        className="border-none shadow-none"
      />
    ),
  },
};
