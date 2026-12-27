import type { Meta, StoryObj } from '@storybook/react-vite';
import { Divider } from '../components/Divider';

const meta: Meta<typeof Divider> = {
  title: 'Components/Layout/Divider',
  component: Divider,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Divider>;

/** A hairline, solid on `midnight` and dashed on `sketch`. */
export const Default: Story = {};

/** Between two parts of a page. Space does most of the separating, and the line confirms it. */
export const BetweenSections: Story = {
  render: () => (
    <div className="max-w-xl font-sans text-content-primary">
      <p className="m-0">The writer flushes a row group when it reaches the size you set.</p>
      <Divider />
      <p className="m-0">The reader opens one row group at a time, so memory follows that size.</p>
    </div>
  ),
};

/** `className` sets the space around it. */
export const Tight: Story = {
  render: () => (
    <div className="max-w-xl font-sans text-content-primary">
      <p className="m-0">Rows written: 1,204</p>
      <Divider className="my-2" />
      <p className="m-0">Rows skipped: 3</p>
    </div>
  ),
};
