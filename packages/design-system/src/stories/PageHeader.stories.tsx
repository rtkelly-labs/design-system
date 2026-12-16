import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Terminal } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { NerdIcon } from '../components/NerdIcon';

const meta: Meta<typeof PageHeader> = {
  title: 'Components/Layout/PageHeader',
  component: PageHeader,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof PageHeader>;

/** The title alone, bracketed. The page's one bracketed mark, or one of two. */
export const Default: Story = {
  args: { title: 'Deployments' },
};

/** A `>` strapline under the title, saying what the page lists. */
export const WithSubtitle: Story = {
  args: {
    title: 'Deployments',
    subtitle: 'Every build, newest first',
  },
};

/** `icon` takes a component, not an element — the header sizes it itself. */
export const WithIcon: Story = {
  args: {
    title: 'Console',
    subtitle: 'Streaming build output',
    icon: Terminal,
    accent: 'info',
  },
};

/** `children` sits below the subtitle, for badges and notes. */
export const WithChildren: Story = {
  render: () => (
    <PageHeader title="Deployments" subtitle="Every build, newest first" accent="primary">
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <Badge accent="success">14 PASSING</Badge>
        <Badge accent="warning">1 SKIPPED</Badge>
      </div>
    </PageHeader>
  ),
};

/**
 * `actions` on the title's line, centred on it and at its end (ADR 0012). The
 * header declares no step here, so the buttons are `md`; `controlSize` on the
 * header sets theirs without telling any button. On a phone they wrap under
 * the title.
 */
export const WithActions: Story = {
  render: () => (
    <PageHeader
      title="Deployments"
      subtitle="Every build, newest first"
      actions={
        <>
          <Button>EXPORT</Button>
          <Button variant="primary">DEPLOY</Button>
          <Button square aria-label="Settings">
            <NerdIcon name="settings" aria-hidden />
          </Button>
        </>
      }
    />
  ),
};
