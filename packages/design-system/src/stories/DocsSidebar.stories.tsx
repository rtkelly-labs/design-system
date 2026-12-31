import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DocsSidebar } from '../components/docs/DocsSidebar';

const nav = [
  { label: 'Getting started', href: '/docs' },
  {
    label: 'Foundations',
    items: [
      { label: 'Colour', href: '/docs/colour' },
      { label: 'Typography', href: '/docs/typography' },
      { label: 'Semantic tokens', href: '/docs/semantic-tokens' },
    ],
  },
  {
    label: 'Components',
    items: [
      { label: 'Badge', href: '/docs/badge' },
      { label: 'Modal', href: '/docs/modal' },
    ],
  },
  {
    label: 'Internals',
    defaultCollapsed: true,
    items: [{ label: 'Theme resolution', href: '/docs/theme-resolution' }],
  },
];

const meta: Meta<typeof DocsSidebar> = {
  title: 'Docs/Layout/DocsSidebar',
  component: DocsSidebar,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof DocsSidebar>;

/** The group containing `currentPath` expands; `Internals` stays collapsed. */
export const Default: Story = {
  args: { nav, currentPath: '/docs/semantic-tokens' },
};

/** No `currentPath`, so nothing is marked as the current page. */
export const NothingActive: Story = {
  args: { nav },
};

/** `label={null}` drops the heading above the tree. */
export const WithoutLabel: Story = {
  args: { nav, currentPath: '/docs/badge', label: null },
};

/** On a page set to dense type, the label of the menu is in capitals, as every group label is. The links keep their size. */
export const Dense: Story = {
  args: { nav, currentPath: '/docs/semantic-tokens' },
  render: (args) => (
    <div data-type-set="dense">
      <DocsSidebar {...args} />
    </div>
  ),
};

/** Names from code wrap in the rail instead of running over the page beside it. */
export const LongNames: Story = {
  args: {
    currentPath: '/docs/resolver',
    label: 'Reference for package maintainers and contributors',
    nav: [
      {
        label: 'Theme resolution and fallback levels in nested panels',
        items: [
          { label: 'createSemanticTokenResolverWithFallbackLevels', href: '/docs/resolver' },
          { label: 'What happens when no level matches', href: '/docs/no-level' },
        ],
      },
    ],
  },
  render: (args) => (
    <div className="w-60">
      <DocsSidebar {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const rail = canvas.getByRole('navigation');
    await expect(rail.scrollWidth).toBeLessThanOrEqual(rail.clientWidth);
  },
};
