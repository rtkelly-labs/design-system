import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { Tag } from '../components/Tag';

const meta: Meta<typeof Tag> = {
  title: 'Components/Content/Tag',
  component: Tag,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Tag>;

/** Only `text`. The `#` is the default prefix, and spaces become hyphens. */
export const Default: Story = {
  args: { text: 'typescript' },
};

/** With `href` the tag renders as an anchor rather than a span. */
export const AsLink: Story = {
  args: { text: 'design-systems', href: '#design-systems' },
};

/** With `onClick` and no `href` it is a button, which the keyboard can reach and press. */
export const AsButton: Story = {
  args: { text: 'design-systems', onClick: fn() },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: '#design-systems' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

/** Another prefix, for a tag that is not a topic. */
export const CustomPrefix: Story = {
  args: { text: 'v0.1.3', prefix: '@' },
};

/** Every tag looks the same, because a tag names a topic and never a status. */
export const Row: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
      <Tag text="react" />
      <Tag text="storybook" />
      <Tag text="tailwind" />
      <Tag text="archived" />
    </div>
  ),
};
