import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { BookIcon } from '../icons';
import { DocsHeader } from '../components/docs/DocsHeader';

const nav = [
  { label: 'Docs', href: '/docs', active: true },
  { label: 'Components', href: '/docs/components' },
  { label: 'GitHub', href: 'https://github.com/rtkelly-labs/design-system', external: true },
];

const meta: Meta<typeof DocsHeader> = {
  title: 'Docs/Layout/DocsHeader',
  component: DocsHeader,
  tags: ['autodocs', 'stable'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof DocsHeader>;

/** The brand and the top-level sections. */
export const Default: Story = {
  args: { title: 'Design System', nav },
};

/** An icon before the brand. */
export const WithIcon: Story = {
  args: { title: 'Design System', nav, icon: BookIcon },
};

/** Omitting `onSearch` hides the search button entirely. */
export const WithSearch: Story = {
  args: { title: 'Design System', nav, onSearch: () => {}, searchShortcut: '⌘K' },
};

/** No sections, for a small site. */
export const BrandOnly: Story = {
  args: { title: 'Design System' },
};
