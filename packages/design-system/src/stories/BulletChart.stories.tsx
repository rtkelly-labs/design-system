import type { Meta, StoryObj } from '@storybook/react-vite';
import { BulletChart } from '../components/BulletChart';
import { ThemeProvider } from '../components/ThemeProvider';

const meta: Meta<typeof BulletChart> = {
  title: 'Components/Data/BulletChart',
  component: BulletChart,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof BulletChart>;

/** Just short of its target, inside the top band. */
export const PrimaryBenchmark: Story = {
  args: {
    value: 82,
    target: 90,
    bands: [50, 75, 100],
    accent: 'primary',
    width: 200,
    height: 24,
    title: 'Deployment Velocity',
  },
};

/** Past its target, in the success accent. */
export const TargetExceeded: Story = {
  args: {
    value: 96,
    target: 85,
    bands: [40, 70, 100],
    accent: 'success',
    width: 200,
    height: 24,
    title: 'Cache Hit Rate',
  },
};

/** Well under its target and still in the lowest band, in the danger accent. */
export const CriticalThreshold: Story = {
  args: {
    value: 38,
    target: 80,
    bands: [50, 75, 100],
    accent: 'danger',
    width: 200,
    height: 24,
    title: 'Storage Headroom',
  },
};

/** On the light level, with a `summary` for a reader who cannot see the bar. */
export const SketchTheme: Story = {
  render: (args) => (
    <ThemeProvider defaultLevel="sketch" scoped persist={false} followSystem={false}>
      <BulletChart {...args} />
    </ThemeProvider>
  ),
  args: {
    value: 82,
    target: 90,
    bands: [50, 75, 100],
    accent: 'primary',
    width: 200,
    height: 24,
    title: 'Deployment Velocity',
    summary: '82 against a target of 90',
  },
};
