import type { Meta, StoryObj } from '@storybook/react-vite';
import { CommitGraph } from '../components/docs/figures/CommitGraph';
import { FigureFrame } from '../components/docs/figures/FigureFrame';
import { StatusMark } from '../components/review/StatusMark';

const meta: Meta<typeof CommitGraph> = {
  title: 'Docs/Figures/CommitGraph',
  component: CommitGraph,
  tags: ['autodocs', 'preview'],
  parameters: { docs: { description: { component: 'A list of commits with their branches and merges drawn beside it. It draws anything that sits on a parent, so a stack of pull requests is the same figure. Every commit is a row of text, so nothing is only in the drawing.' } } },
};

export default meta;
type Story = StoryObj<typeof CommitGraph>;

/** A release branch and a feature branch, both merged back. The dashed line runs on to history that is not shown. */
export const BranchesAndMerges: Story = {
  args: {
    commits: [
      { id: '9f31c02', parents: ['5be10d4', 'e07a6b1'], subject: 'Merge the CSV reader', refs: ['main'] },
      { id: 'e07a6b1', parents: ['c4d2f98'], subject: 'Read quoted fields that hold a line break' },
      { id: '5be10d4', parents: ['71a9e35', 'd8820fc'], subject: 'Merge the 2.1 release' },
      { id: 'd8820fc', parents: ['71a9e35'], subject: 'Set the version to 2.1.0', refs: ['release/2.1', 'v2.1.0'] },
      { id: 'c4d2f98', parents: ['71a9e35'], subject: 'Add a streaming CSV reader' },
      { id: '71a9e35', parents: ['0b6cc17'], subject: 'Keep column order when writing' },
    ],
  },
  render: (args) => <FigureFrame title="Release 2.1"><CommitGraph {...args} /></FigureFrame>,
};

const pr = (number: number) => `#${number}`;

/** Pull requests in place of commits. Each one's parent is the one it is stacked on, and two can share one. */
export const PullRequestStack: Story = {
  args: {
    label: 'Stacked pull requests, the last to merge first',
    trunk: 'main',
    commits: [
      { id: pr(214), parents: [pr(213)], subject: 'Show totals under the table', href: pr(214), note: <StatusMark vocabulary="outcome" status="none" label="Draft" /> },
      { id: pr(215), parents: [pr(212)], subject: 'Export the table as CSV', href: pr(215), note: <StatusMark vocabulary="outcome" status="fail" label="Checks failed" /> },
      { id: pr(213), parents: [pr(212)], subject: 'Sort by any column', href: pr(213), state: 'current', note: <StatusMark vocabulary="outcome" status="needs-review" /> },
      { id: pr(212), parents: ['main'], subject: 'Load rows as they scroll into view', href: pr(212), note: <StatusMark vocabulary="outcome" status="pass" label="Approved" /> },
      { id: 'main' },
    ],
  },
  render: (args) => <FigureFrame title="Orders table"><CommitGraph {...args} /></FigureFrame>,
};

/** The same drawing on paper, with a subject long enough to wrap. The lines keep up with the text. */
export const SketchTheme: Story = {
  args: {
    commits: [
      { id: 'b70', parents: ['b69', 'b68'], subject: 'Merge the retry fix' },
      { id: 'b69', parents: ['b67'], subject: 'Say which file could not be read, and why, in the message a person sees and not only in the log', note: 'Asked for in three separate reports' },
      { id: 'b68', parents: ['b67'], subject: 'Retry a dropped upload' },
      { id: 'b67', subject: 'First working version' },
    ],
  },
  render: (args) => <div className="max-w-sm"><FigureFrame title="Uploads"><CommitGraph {...args} /></FigureFrame></div>,
  globals: { level: 'sketch' },
};
