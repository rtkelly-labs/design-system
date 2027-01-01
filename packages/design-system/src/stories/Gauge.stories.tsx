import type { Meta, StoryObj } from '@storybook/react-vite';
import { Gauge } from '../components/Gauge';

const meta: Meta<typeof Gauge> = {
  title: 'Foundations/Gauge',
  component: Gauge,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Gauge>;

/** A share of a whole in twelve characters, with the figure beside it. */
export const Default: Story = {
  args: {
    value: 65,
    length: 12,
    showValue: true,
  },
};

/** A `target` marks where the value is meant to reach. */
export const WithTargetBenchmark: Story = {
  args: {
    value: 45,
    target: 80,
    length: 16,
    accent: 'primary',
    showValue: true,
  },
};

/** The three sets of characters it can be drawn with, at one value. */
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
    </div>
  ),
};

/** The accent says how the value reads. It is the caller’s choice, not worked out from the number. */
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

/** `brackets` puts a character at each end, to match what a program prints. */
export const Bracketed: Story = { args: { value: 65, length: 12, brackets: ['[', ']'], showValue: true } };
