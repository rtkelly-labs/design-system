import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modal } from '../components/Modal';
import { Button } from '../components/Button';

const meta: Meta<typeof Modal> = {
  title: 'Components/Overlays/Modal',
  component: Modal,
  tags: ['autodocs', 'stable'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof Modal>;

/** Open on load, so the story shows the thing being documented. */
export const Open: Story = {
  args: {
    open: true,
    title: 'Confirm deploy',
    onOpenChange: () => {},
    children: 'This promotes the current build to production. The previous build stays reachable.',
  },
};

export const WithFooter: Story = {
  args: {
    open: true,
    title: 'Delete domain',
    onOpenChange: () => {},
    children: 'Removing this domain unhosts the site immediately. There is no undo.',
    footer: (
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button>Cancel</Button>
        <Button bracketed variant="danger">Delete</Button>
      </div>
    ),
  },
};

/** Interactive — the close affordance and backdrop only mean something with state. */
export const Toggleable: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <div style={{ padding: '2rem' }}>
        <Button bracketed onClick={() => setOpen(true)}>Open modal</Button>
        <Modal open={open} onOpenChange={setOpen} title="Session expired">
          Re-authenticate to continue. Unsaved changes are kept.
        </Modal>
      </div>
    );
  },
};
