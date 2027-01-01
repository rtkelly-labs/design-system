import React from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Slide } from '@umbound/design-system-slides';

const meta: Meta<typeof Slide> = {
  title: 'Packages/Slides/Slide',
  component: Slide,
  tags: ['autodocs', 'experimental'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof Slide>;

/** A single slide. `SlideDeck` composes these with navigation around them. */
export const Default: Story = {
  args: {
    title: 'One stack, two levels',
    children: <p>Slate and Sketch resolve from the same semantic layer.</p>,
    footer: 'Design systems meetup, 12 March',
  },
};

/** A line under the title, in the accent. */
export const WithSubtitle: Story = {
  args: {
    title: 'Composition',
    subtitle: 'One URL, two tiers',
    children: (
      <p>
        The system publishes primitives; the site documents what it builds on top —{' '}
        <strong>ryankelly.dev (site)</strong>.
      </p>
    ),
  },
};

/**
 * `speakerNotes` renders nothing *here*, and that is the point: they are for
 * the presenter, not the audience, so a bare `Slide` shows no trace of them.
 * `Packages/Slides/SlideDeck → WithSpeakerNotes` is where they surface.
 */
export const WithSpeakerNotes: Story = {
  args: {
    title: 'Adopt, do not manage',
    children: <p>Adoption cannot delete what it does not own.</p>,
    speakerNotes: 'Mention that import is mandatory: declaring an existing domain tries to create it.',
  },
};
