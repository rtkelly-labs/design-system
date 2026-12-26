import type { Meta, StoryObj } from '@storybook/react-vite';
import { LONG, RecordList, TYPICAL } from './shapes/RecordList';

/**
 * The first application shape (`docs/adr/0008-application-shapes.md`): a record-list page on
 * `AppShell`, rendered with its content and as its shape.
 *
 * `data-render="shape"` on an ancestor turns every piece of content marked `data-shape` into a
 * placeholder of a fixed size for its kind, so the page lays out the same whatever it says. The
 * two shape stories below hold different content — one ordinary, one with every string as long as
 * it plausibly gets — and render identically, which the visual suite asserts pixel for pixel. The
 * page's outline, the same structure as text, is committed beside it as
 * `shapes/record-list.shape.txt`.
 */
const meta: Meta<typeof RecordList> = {
  title: 'SaaS/RecordList',
  component: RecordList,
  tags: ['experimental', 'autodocs', 'tier:page'],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof RecordList>;

/** The page with ordinary content: what a user sees. */
export const Content: Story = {
  args: { content: TYPICAL, render: 'content' },
};

/** The page with every string as long as it plausibly gets, to show what the shape is holding steady against. */
export const LongContent: Story = {
  args: { content: LONG, render: 'content' },
};

/** The same page as its shape: every label, title, figure and cell a placeholder of a fixed size. */
export const Shape: Story = {
  args: { content: TYPICAL, render: 'shape' },
};

/** The long content as its shape. Identical to `Shape`, pixel for pixel: the shape does not depend on what the page says. */
export const ShapeOfLongContent: Story = {
  args: { content: LONG, render: 'shape' },
};
