import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Avatar } from '../components/Avatar';

const meta: Meta<typeof Avatar> = {
  title: 'Components/Content/Avatar',
  component: Avatar,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Avatar>;

/** No `src`, so the initials stand in for the image, in the accent. */
export const Default: Story = {
  args: {
    fallback: 'JD',
    accent: 'primary',
    size: 'md',
  },
};

/** The large size, in the tertiary accent. */
export const PinkAccent: Story = {
  args: {
    fallback: 'AI',
    accent: 'tertiary',
    size: 'lg',
  },
};

/** An image over the initials, at the small size. `alt` says who or what it shows. */
export const WithImage: Story = {
  args: {
    // Drawn in place, so the story asks no other site for anything.
    src: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path fill="royalblue" d="M0 0h8v8H0z"/><path fill="white" d="M2 1h4v3H2zM1 5h6v3H1z"/></svg>')}`,
    alt: 'Build bot',
    fallback: 'BB',
    size: 'sm',
  },
};

/** Neither an image nor initials: the square is empty, and `alt` is what a screen reader is told. */
export const Empty: Story = {
  args: {
    alt: 'Build bot',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Build bot')).toHaveClass('sr-only');
  },
};
