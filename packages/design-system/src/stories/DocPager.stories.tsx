import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DocPager } from '../components/docs/DocPager';

const meta: Meta<typeof DocPager> = {
  title: 'Docs/Layout/DocPager',
  component: DocPager,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof DocPager>;

/** A page in the middle of the sequence. */
export const Both: Story = {
  args: {
    prev: { label: 'Semantic theming', href: '/docs/theming' },
    next: { label: 'Composition', href: '/docs/composition' },
  },
};

/** First page: `prev` omitted, and `next` should stay right-aligned. */
export const NextOnly: Story = {
  args: { next: { label: 'Composition', href: '/docs/composition' } },
};

/** The last page. The empty half stays, so Previous keeps its place. */
export const PrevOnly: Story = {
  args: { prev: { label: 'Semantic theming', href: '/docs/theming' } },
};

/** Titles somebody else wrote: a sentence, and a name with no spaces. Both wrap inside their box. */
export const LongTitles: Story = {
  args: {
    prev: { label: 'How a theme set on one panel reaches the text, borders and charts inside it', href: '/docs/theming' },
    next: { label: 'createSemanticTokenResolverWithFallbackLevelsAndOverrides', href: '/docs/resolver' },
  },
  render: (args) => (
    <div className="max-w-sm">
      <DocPager {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole('link')) {
      await expect(link.scrollWidth).toBeLessThanOrEqual(link.clientWidth);
    }
  },
};
