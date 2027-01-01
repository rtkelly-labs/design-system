import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { LoremIpsumPost } from '../components/blog/LoremIpsumPost';
import { ThemeProvider } from '../components/ThemeProvider';

const meta: Meta<typeof LoremIpsumPost> = {
  title: 'Blog/LoremIpsumPost',
  tags: ['stable'],
  component: LoremIpsumPost,
};

export default meta;
type Story = StoryObj<typeof LoremIpsumPost>;

/** The specimen, held on the dark level. */
export const FoundationalBlogPost: Story = {
  render: () => (
    <ThemeProvider defaultLevel="slate" persist={false} followSystem={false}>
      <LoremIpsumPost />
    </ThemeProvider>
  ),
};
