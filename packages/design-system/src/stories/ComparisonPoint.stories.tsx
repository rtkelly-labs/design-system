import type { Meta, StoryObj } from '@storybook/react-vite';
import { FigureFrame } from '../components/docs/figures/FigureFrame';
import { ComparisonPoint } from '../components/review/ComparisonPoint';

const meta: Meta<typeof ComparisonPoint> = {
  title: 'Components/Reports/ComparisonPoint',
  component: ComparisonPoint,
  tags: ['autodocs', 'preview'],
  parameters: { docs: { description: { component: 'What a result was compared with, drawn: the commit under review, the one it was held against, and any between them that had no record. It draws only what the result says about how the two are related.' } } },
  render: (args) => <FigureFrame title="What was compared"><ComparisonPoint {...args} /></FigureFrame>,
};

export default meta;
type Story = StoryObj<typeof ComparisonPoint>;

const commit = { id: '9f31c02', subject: 'Read quoted fields that hold a line break' };
const base = { id: '71a9e35', subject: 'Keep column order when writing' };

/** A pull request against the commit it was branched from. */
export const MergeBase: Story = { args: { kind: 'merge-base', commit, base } };

/** The commit wanted had no record, so the nearest earlier one was used. The gap is drawn, not hidden. */
export const EarlierRecord: Story = { args: { kind: 'ancestor', commit, base, distance: 3 } };

/** The target's newest commit. Nothing says the change was built on it, so no line joins them. */
export const Target: Story = { args: { kind: 'target', commit, base } };

/** The first run in a repository. */
export const NotCompared: Story = { args: { kind: 'none', commit, reason: 'This is the first commit with a record.' } };

/** An earlier record on `sketch`. */
export const SketchTheme: Story = { ...EarlierRecord, globals: { level: 'sketch' } };
