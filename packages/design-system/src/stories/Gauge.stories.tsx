import type { Meta, StoryObj } from '@storybook/react-vite';
import { Gauge } from '../components/Gauge';

const meta: Meta<typeof Gauge> = {
  title: 'Foundations/Gauge',
  component: Gauge,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Gauge>;

export const Default: Story = {
  args: {
    value: 65,
    length: 12,
    showValue: true,
  },
};

export const WithTargetBenchmark: Story = {
  args: {
    value: 45,
    target: 80,
    length: 16,
    accent: 'primary',
    showValue: true,
  },
};

export const GlyphVariants: Story = {
  render: () => (
    <div className="flex flex-col gap-3 font-mono text-sm">
      <div className="flex items-center gap-4">
        <span className="w-20 text-content-muted">Block:</span>
        <Gauge value={66} target={80} variant="block" showValue />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-20 text-content-muted">Shade:</span>
        <Gauge value={66} target={80} variant="shade" accent="secondary" showValue />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-20 text-content-muted">Line:</span>
        <Gauge value={66} target={80} variant="line" accent="tertiary" showValue />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-20 text-content-muted">Ascii:</span>
        <Gauge value={66} target={80} variant="ascii" accent="warning" showValue />
      </div>
    </div>
  ),
};

export const IntentAccents: Story = {
  render: () => (
    <div className="flex flex-col gap-3 font-mono text-sm">
      <div className="flex items-center gap-4">
        <span className="w-24 text-content-muted">Primary:</span>
        <Gauge value={75} accent="primary" showValue />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-24 text-content-muted">Success:</span>
        <Gauge value={98} accent="success" showValue />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-24 text-content-muted">Warning:</span>
        <Gauge value={60} target={90} accent="warning" showValue />
      </div>
      <div className="flex items-center gap-4">
        <span className="w-24 text-content-muted">Danger:</span>
        <Gauge value={25} target={70} accent="danger" showValue />
      </div>
    </div>
  ),
};
