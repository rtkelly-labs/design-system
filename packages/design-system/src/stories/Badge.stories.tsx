import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../components/Badge';

const meta: Meta<typeof Badge> = {
  title: 'Components/Content/Badge',
  component: Badge,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Badge>;

/**
 * The badge at its default accent — the shape and weight before any role is
 * chosen.
 */
export const Default: Story = {
  args: { children: 'Active' },
};

/** Emphasis tokens: hierarchy, not meaning — which pill should catch the eye. */
export const Emphasis: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
      <Badge accent="primary">Primary</Badge>
      <Badge accent="secondary">Secondary</Badge>
      <Badge accent="tertiary">Tertiary</Badge>
      <Badge accent="quiet">Quiet</Badge>
    </div>
  ),
};

/** Intent tokens: communicated meaning. Reach for these when the state matters. */
export const Intent: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
      <Badge accent="info">Syncing</Badge>
      <Badge accent="success">Healthy</Badge>
      <Badge accent="warning">Degraded</Badge>
      <Badge accent="danger">Failed</Badge>
    </div>
  ),
};
