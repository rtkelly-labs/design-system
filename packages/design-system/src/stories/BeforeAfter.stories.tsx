import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { BeforeAfter, Slope } from '../components/docs/figures/BeforeAfter';
import { FigureFrame } from '../components/docs/figures/FigureFrame';

const meta: Meta<typeof BeforeAfter> = {
  title: 'Docs/Figures/BeforeAfter',
  component: BeforeAfter,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: 'Before/after comparisons with directional change. Adapted from [mdxcn](https://github.com/keshav-exe/mdxcn), `registry/default/graph-slope/graph-slope.tsx`.' } } },
};

export default meta;
type Story = StoryObj<typeof BeforeAfter>;

/** Each row is a `<Slope>`, or a Markdown list item. Values keep their units while the accessible row carries the comparison. */
export const Default: Story = { render: () => <FigureFrame title="Latency"><BeforeAfter fromLabel="before" toLabel="after"><Slope from="160 ms" to="142 ms">p95</Slope><Slope from="420 ms" to="390 ms">p99</Slope></BeforeAfter></FigureFrame> };

/** Explicit items avoid parsing when values come from application data. */
export const ExplicitItems: Story = { args: { fromLabel: 'yesterday', toLabel: 'today', palette: 'multi', items: [{ label: 'requests', from: 8200, to: 12400 }, { label: 'errors', from: '2.4%', to: '1.2%' }] }, render: (args) => <FigureFrame title="Traffic"><BeforeAfter {...args} /></FigureFrame> };

/** A neutral comparison has a stable resting state in sketch. */
export const SketchTheme: Story = { render: () => <FigureFrame title="Sketch"><BeforeAfter fromLabel="old" toLabel="new"><ul><li>size: 10 → 10</li><li>speed: 4 → 8</li></ul></BeforeAfter></FigureFrame>, globals: { level: 'sketch' } };

/** On a phone the values take only the room they need, and a long name wraps instead of being cut. */
export const LongNames: Story = {
  render: () => (
    <div className="max-w-80">
      <FigureFrame title="Release 0.9">
        <BeforeAfter
          fromLabel="yesterday"
          toLabel="today"
          items={[
            { label: 'requests', from: 8200, to: 12400 },
            { label: 'median time to the first byte', from: '1,240 ms', to: '980 ms' },
            { label: 'createSemanticTokenResolver', from: '18 kB', to: '18 kB' },
          ]}
        />
      </FigureFrame>
    </div>
  ),
  play: async ({ canvas }) => {
    const box = canvas.getByRole('list').getBoundingClientRect();
    for (const name of ['requests', 'median time to the first byte', 'createSemanticTokenResolver']) {
      const label = canvas.getByText(name);
      await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
      await expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(box.right);
    }
  },
};
