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

/** Every part at once: icon, figure, change and a line of context. */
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

/**
 * In a flex row, where nothing gives a card a width: each takes 14rem and its inset, and the row wraps. In a grid,
 * or with a width of its own, it fills what it is given.
 */
export const InAFlexRow: Story = {
  args: { title: 'System health', value: '99.98%' },
  render: () => (
    <div className="flex flex-wrap gap-4">
      <StatCard title="System health" value="99.98%" change="+0.04%" subtitle="42 nodes healthy" />
      <StatCard title="Compute latency" value="14.2 ms" change="-3.1 ms" subtitle="Under the 20 ms target" />
      <StatCard title="Security audit" value="100%" change="Passed" subtitle="No critical alerts" />
    </div>
  ),
};

/** A name with no space in it breaks inside the card, and does not run past its edge. */
export const LongName: Story = {
  args: { title: 'publishing_statements_eu_west_2_archive', value: '1,118' },
  render: (args) => <div className="w-60"><StatCard {...args} /></div>,
};

/** A fall that is good news: `changeType` says so, and the sign does not decide the colour. */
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

/** The change can be a word when there is no number to give. */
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
