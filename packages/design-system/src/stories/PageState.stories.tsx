import type { Meta, StoryObj } from '@storybook/react-vite';
import { PageState } from '../components/PageState';
import { Stack } from '../components/Stack';

const meta: Meta<typeof PageState> = {
  title: 'Components/Layout/PageState',
  component: PageState,
  tags: ['autodocs', 'preview'],
  args: {
    intent: 'danger',
    headline: '2 of 11 jobs are failing',
    children: '9 passed on their last run.',
  },
};

export default meta;
type Story = StoryObj<typeof PageState>;

/** Something needs somebody: how many, then the rest. */
export const Default: Story = {};

/** Nothing needs anybody. It is still said, because it is what the reader came to find out. */
export const AllWell: Story = {
  args: { intent: 'success', headline: 'All 11 jobs are passing', children: 'The last one ran 7 minutes ago.' },
};

/** With no `intent` it is neither good nor bad, and has no icon. */
export const NothingToJudge: Story = {
  args: { intent: undefined, headline: 'No job has run yet', children: 'The first is due at 14:00.' },
};

/** Each intent, with its icon and colour. A long headline wraps under itself. */
export const Intents: Story = {
  render: () => (
    <Stack gap="lg" className="max-w-md">
      <PageState intent="danger" headline="2 of 11 jobs are failing">9 passed on their last run.</PageState>
      <PageState intent="warning" headline="The nightly backup has not run for three days, and the one before it stopped early">It is due at 02:00.</PageState>
      <PageState intent="info" headline="4 pull requests are waiting for you">The oldest has waited 3 days.</PageState>
      <PageState intent="success" headline="All 11 jobs are passing" />
      <PageState headline="No job has run yet" />
    </Stack>
  ),
};
