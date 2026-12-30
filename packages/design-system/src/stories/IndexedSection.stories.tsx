import type { Meta, StoryObj } from '@storybook/react-vite';
import { MessageIcon } from '../icons';
import { IndexedSection } from '../components/docs/figures/IndexedSection';
import { FileChangeTree } from '../components/docs/figures/FileChangeTree';
import { MATH_CHANGESET } from './figures/fixtures';

const meta: Meta<typeof IndexedSection> = {
  title: 'Docs/Figures/IndexedSection',
  component: IndexedSection,
  tags: ['autodocs', 'stable'],
  parameters: {
    docs: {
      description: {
        component:
          'A section with a reference to point at: the reference, a heading, an optional actions slot and a body. On its own it is a thin box with the title inside it; inside another frame it is a line. `weight="strong"` gives it a 2px box and a solid reference.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof IndexedSection>;

const commentButton = (
  <button
    type="button"
    aria-label="Comment on this section"
    className="flex size-8 items-center justify-center border-2 border-edge-default text-content-secondary hover:bg-surface-raised"
  >
    <MessageIcon size="sm" />
  </button>
);

/**
 * A lettered reference: section `A` holding a `FileChangeTree` and a comment
 * action — the shape a review sheet draws with.
 */
export const Default: Story = {
  args: {
    index: 'A',
    title: 'What changed',
    actions: commentButton,
    children: <FileChangeTree nodes={MATH_CHANGESET} />,
  },
};

/**
 * A numbered decision record: reference `01`, no actions slot — the body is the
 * prose, and the header carries only the reference and the title.
 */
export const Numbered: Story = {
  args: {
    index: '01',
    title: 'Architecture Decision',
    children: (
      <p className="m-0 text-content-secondary">
        We decouple the indexed section primitive from the coordinate grid frame to allow independent composition across docs and review sheets.
      </p>
    ),
  },
};

/**
 * Reference `02` on the `sketch` rung: the same thin lines, on paper.
 */
export const SketchTheme: Story = {
  args: {
    index: '02',
    title: 'Verification',
    actions: commentButton,
    children: (
      <p className="m-0 text-content-secondary">
        References and borders maintain contrast and alignment in both dark and light sketch theme levels.
      </p>
    ),
  },
  globals: { level: 'sketch' },
};

/**
 * `weight="strong"`, for the section that matters most: a 2px box with a solid
 * reference. The tree inside follows it.
 */
export const Strong: Story = {
  args: { ...Default.args, weight: 'strong' },
};
