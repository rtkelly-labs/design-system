import type { Meta, StoryObj } from '@storybook/react-vite';
import { Step, Steps } from '../components/docs/figures/Steps';
import { FigureFrame } from '../components/docs/figures/FigureFrame';
import { HandIcon } from '../icons';

const meta: Meta<typeof Steps> = {
  title: 'Docs/Content/Steps',
  component: Steps,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: 'A numbered MDX procedure, as plain instructions or with progress. For a run that a machine reports, use `Pipeline`. Adapted from [mdxcn](https://github.com/keshav-exe/mdxcn), `registry/default/steps/steps.tsx`.' } } },
};

export default meta;
type Story = StoryObj<typeof Steps>;

/** Explicit Step children are the clearest form for authored MDX. */
export const Default: Story = { render: () => <FigureFrame title="Install"><Steps><Step title="Copy" state="done">Copy the source into your repository.</Step><Step title="Register" state="now">Export it from the MDX component map.</Step><Step title="Document" state="next">Add a tested Storybook example.</Step></Steps></FigureFrame> };

/** Ordered Markdown remains available when the source is mostly prose. */
export const MarkdownList: Story = { render: () => <FigureFrame title="Release"><Steps><ol><li>Write the component</li><li><strong>Run the tests</strong></li><li><em>Publish the docs</em></li></ol></Steps></FigureFrame> };

/** Procedures keep their hierarchy and state cues in sketch. */
export const SketchTheme: Story = { render: () => <FigureFrame title="Sketch"><Steps><Step title="One" state="done">Finished.</Step><Step title="Two" state="now">In progress.</Step></Steps></FigureFrame>, globals: { level: 'sketch' } };

/** With no `state` on any step, the procedure is plain instructions. */
export const Instructions: Story = { render: () => <Steps label="Install"><Step title="Copy">Copy the source into your repository.</Step><Step title="Register">Export it from the MDX component map.</Step><Step title="Document">Add a tested Storybook example.</Step></Steps> };

/** `weight="strong"` on the figure, for the procedure a page is about: each step in a box, and a tick in what is done. */
export const Strong: Story = { render: () => <FigureFrame title="Install" weight="strong"><Steps><Step title="Copy" state="done">Copy the source into your repository.</Step><Step title="Register" state="now">Export it from the MDX component map.</Step><Step title="Document" state="next">Add a tested Storybook example.</Step></Steps></FigureFrame> };

/** A step can have its own `marker`, an icon or a short reference, and `stateLabels` changes the words. */
export const CustomMarkers: Story = { render: () => <Steps label="Release" stateLabels={{ now: 'You are here' }}><Step title="Prepare" marker="A" state="done">Write the changelog.</Step><Step title="Check" marker="B" state="now">Run the full checks.</Step><Step title="Approve" marker={<HandIcon />} state="next">Waits for a person.</Step></Steps> };
