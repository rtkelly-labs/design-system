import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatCard } from '../components/StatCard';
import { ActivityIcon, CpuIcon, DollarIcon, ShieldCheckIcon } from '../icons';

const meta: Meta<typeof StatCard> = {
  title: 'Components/Data/StatCard',
  component: StatCard,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof StatCard>;

export const SystemHealth: Story = {
  args: {
    title: 'System health',
    value: '99.98%',
    change: '+0.04%',
    changeType: 'positive',
    subtitle: '42 nodes healthy',
    icon: ActivityIcon,
    accent: 'primary',
  },
};

export const ComputeLatency: Story = {
  args: {
    title: 'Compute latency',
    value: '14.2 ms',
    change: '-3.1 ms',
    changeType: 'positive',
    subtitle: 'Under the 20 ms target',
    icon: CpuIcon,
    accent: 'tertiary',
  },
};

export const SecurityAudit: Story = {
  args: {
    title: 'Security audit',
    value: '100%',
    change: 'Passed',
    changeType: 'positive',
    icon: ShieldCheckIcon,
    accent: 'success',
    subtitle: 'No critical alerts',
  },
};
