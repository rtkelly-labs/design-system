import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { NoteBlock } from '../components/NoteBlock';
import { ResourceState } from '../components/ResourceState';

const meta: Meta<typeof NoteBlock> = {
  title: 'Components/Content/NoteBlock',
  component: NoteBlock,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof NoteBlock>;

/** An aside worth reading that asks nothing of the reader. */
export const Note: Story = {
  args: {
    type: 'note',
    children: 'Branch domains map to exactly one branch; per-PR builds keep their generated URLs.',
  },
};

/** A better way to do what the page describes. */
export const Tip: Story = {
  args: {
    type: 'tip',
    children: 'Leaving the composition ref unset composes nothing, which is what you want locally.',
  },
};

/** Something that goes wrong if it is missed. */
export const Warning: Story = {
  args: {
    type: 'warning',
    children: 'A preview that proposes deleting a domain is a bug in the registry, not something to apply.',
  },
};

/** What has to be known first, with a `title` in place of the type’s own word. */
export const Important: Story = {
  args: {
    type: 'important',
    title: 'Read before applying',
    children: 'Existing resources must be imported first — declaring them makes the provider try to create them.',
  },
};

/** An address has no space in it. It breaks inside the frame, also where a column could be made wider by it. */
export const LongAddress: Story = {
  args: { type: 'warning', title: 'Could not load', children: 'https://api.example.com/v1/statements/publishing_statements_eu_west_2 answered 503' },
  render: (args) => (
    <div className="grid w-60">
      <NoteBlock {...args} />
      <ResourceState state={{ data: undefined, error: String(args.children) }}>{() => null}</ResourceState>
    </div>
  ),
};

/** All four together, which is how the severity ramp is actually judged. */
export const AllTypes: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <NoteBlock type="note">A neutral aside.</NoteBlock>
      <NoteBlock type="tip">Something worth doing.</NoteBlock>
      <NoteBlock type="warning">Something that bites.</NoteBlock>
      <NoteBlock type="important">Something that must not be skipped.</NoteBlock>
    </div>
  ),
};
