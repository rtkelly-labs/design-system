import type { Meta, StoryObj } from '@storybook/react-vite';
import { InlineAction } from '../components/InlineAction';
import { Link } from '../components/Link';

const meta: Meta<typeof Link> = {
  title: 'Components/Actions & Forms/Link',
  component: Link,
  tags: ['autodocs', 'stable'],
  args: { href: '#run-log', children: 'the run log' },
};

export default meta;
type Story = StoryObj<typeof Link>;

/** In a sentence. The link takes the size, weight and typeface of the words round it. */
export const InSentence: Story = {
  render: (args) => (
    <div className="flex max-w-prose flex-col gap-4 text-content-primary">
      <p className="m-0 type-body">
        The nightly run failed. Read <Link {...args} />, then follow the steps in{' '}
        <Link href="https://example.com/recovery">the recovery guide</Link>.
      </p>
      <p className="m-0 type-note">
        A run stops after 30 minutes: <Link href="#limits">see the limits</Link>.
      </p>
      <p className="m-0 type-code">
        <Link href="#run-4821">run-4821</Link>
      </p>
    </div>
  ),
};

/**
 * A link that opens a new tab has an arrow, and a screen reader hears "opens in a new tab". Turn it
 * off with `externalMark={false}` where the text already says it.
 */
export const External: Story = {
  render: () => (
    <div className="flex flex-col gap-3 type-body text-content-primary">
      <Link href="https://example.com/notes">Release notes</Link>
      <p className="m-0">
        In a new tab: <Link href="https://example.com/notes" externalMark={false}>release notes</Link>
      </p>
      <Link href="mailto:help@example.com">help@example.com</Link>
    </div>
  ),
};

/** Beside `InlineAction`, which acts on this page where a link leaves it. The two are drawn the same. */
export const BesideAnAction: Story = {
  render: () => (
    <p className="m-0 flex flex-wrap gap-4 type-body text-content-primary">
      <Link href="#run">Open the run</Link>
      <InlineAction onClick={() => undefined}>Run it again</InlineAction>
    </p>
  ),
};
