import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Event, Timeline } from '../components/docs/figures/Timeline';
import { FigureFrame } from '../components/docs/figures/FigureFrame';

const meta: Meta<typeof Timeline> = {
  title: 'Docs/Figures/Timeline',
  component: Timeline,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: 'A compact dated sequence with done, current, and upcoming states. Adapted from [mdxcn](https://github.com/keshav-exe/mdxcn), `registry/default/graph-timeline/graph-timeline.tsx`.' } } },
};

export default meta;
type Story = StoryObj<typeof Timeline>;

/** A shipped sequence marks the live documentation milestone. */
export const Shipped: Story = { render: () => <FigureFrame title="Shipped"><Timeline><Event date="Mar 12" state="done">CLI copies the files</Event><Event date="Mar 18" state="now">Docs, live previews</Event><Event date="Apr 02" state="next">Registry listed</Event></Timeline></FigureFrame> };

/** An incident timeline keeps the current rollback visually obvious. */
export const Incident: Story = { render: () => <FigureFrame title="Incident"><Timeline><ul><li>14:02: p95 crossed 800ms</li><li><strong>14:11: rolled back the cache flag</strong></li><li><em>14:40: write the postmortem</em></li></ul></Timeline></FigureFrame> };

/** The timeline maintains its hierarchy on the light sketch level. */
export const SketchTheme: Story = { render: () => <FigureFrame title="Sketch"><Timeline><ul><li>Mon: <strong>now</strong></li><li>Tue: <em>next</em></li></ul></Timeline></FigureFrame>, globals: { level: 'sketch' } };

/** The dates take the room of the longest, so on a phone the words have the rest. A very long one wraps. */
export const LongDates: Story = {
  render: () => (
    <div className="max-w-80">
      <FigureFrame title="Migration">
        <Timeline>
          <Event date="Q1" state="done">The old readers are listed</Event>
          <Event date="From 12 March to 3 April" state="now">Every service writes both formats</Event>
          <Event date="Later" state="next">Remove createLegacySemanticTokenResolver</Event>
        </Timeline>
      </FigureFrame>
    </div>
  ),
  play: async ({ canvas }) => {
    const list = canvas.getByRole('list');
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  },
};
