import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PageTitle } from '../components/PageTitle';

const meta: Meta<typeof PageTitle> = {
  title: 'Components/Layout/PageTitle',
  component: PageTitle,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof PageTitle>;

/** A title over a rule. */
export const Default: Story = {
  args: { children: 'Nested theme panels' },
};

/** The subtitle says what the title leaves out. */
export const WithSubtitle: Story = {
  args: {
    children: 'Nested theme panels',
    subtitle: 'Why var() substitution decides where a theme stops applying',
  },
};

/** In a double rule, for a page whose headline is its one heavy object. */
export const Framed: Story = {
  args: { children: 'Nested theme panels', framed: true },
};
