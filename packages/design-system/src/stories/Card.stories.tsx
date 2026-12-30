import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';

const meta: Meta<typeof Card> = {
  title: 'Components/Content/Card',
  component: Card,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Card>;

/**
 * The **inferred** form: no `variant`, no `title`, so the component picks the
 * panel from the presence of children. This is what every call site predating
 * `variant` looks like, and the reason `variant` exists — adding a title here
 * would silently turn this into a floated blog card.
 */
export const Default: Story = {
  render: () => (
    <Card style={{ maxWidth: '400px' }}>
      <Badge accent="primary">v1.1.0</Badge>
      <h3 style={{ fontFamily: 'var(--ds-font-display)', fontSize: '1.25rem', margin: '0.75rem 0' }}>
        Container
      </h3>
      <p style={{ fontSize: '0.875rem', marginBottom: '1.25rem' }}>
        Zero border-radius. Quiet by default: a 1px frame and no shadow.
      </p>
      <Button variant="primary">Details</Button>
    </Card>
  ),
};

/**
 * `variant="panel"` — a bordered box with padding, an optional accent stripe on
 * the left edge and a badge. No filename bar, no width constraint, no opinion
 * about what goes inside.
 *
 * Note both of these carry a `title` and stay panels. Without the explicit
 * `variant` they would each render as a full blog card instead, which is
 * exactly the surprise the prop removes.
 */
export const Panel: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: '1rem', maxWidth: '420px' }}>
      <Card variant="panel" accent="info" badge="Draft" title="Scoped themes" description="A panel is a box with a stripe." />
      <Card variant="panel" accent="success" badge="Shipped" title="Contrast gate" description="The stripe is the whole colour budget." />
    </div>
  ),
};

/**
 * `variant="card"` — a filename bar across the top, then title, description and
 * a trailing `Learn more →` when `href` is set. It carries its own width
 * and float classes, so it belongs in a card grid rather than standing alone in
 * a layout you control.
 */
export const FullCard: Story = {
  render: () => (
    <Card
      variant="card"
      title="Where a theme stops applying"
      description="A custom property substitutes where it is declared, not where it is used."
      href="#article"
      asciiArt="[///]"
      accent="primary"
    />
  ),
};

/**
 * The two forms from *identical content*, differing only in `variant`. Left is
 * a panel, right is a card, and both carry the same title and description.
 *
 * With `variant` omitted both of these would be the right-hand one — which is
 * the inference stated as plainly as it can be.
 */
export const SameContentBothForms: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ maxWidth: '320px' }}>
        <Card
          variant="panel"
          accent="primary"
          title="Scoped themes"
          description="A custom property substitutes where it is declared."
        />
      </div>
      <Card
        variant="card"
        accent="primary"
        title="Scoped themes"
        description="A custom property substitutes where it is declared."
      />
    </div>
  ),
};

/**
 * The frame is drawn inside the card's size. The four cards of each row are as large as each other
 * and their text starts at the same place, so a card that turns strong or takes an accent when its
 * status changes moves nothing.
 */
export const SameSizeAtAnyWeight: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: '1rem', justifyItems: 'start' }}>
      {(['panel', 'card'] as const).map((variant) => (
        <div key={variant} data-testid={variant} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 260px)', gap: '1rem', alignItems: 'start' }}>
          {([{}, { weight: 'strong' }, { accent: 'danger' }, { weight: 'strong', accent: 'danger' }] as const).map((look, index) => (
            <Card key={index} variant={variant} title="prod-eu" description="Waiting for approval." className="md:w-full" {...look} />
          ))}
        </div>
      ))}
    </div>
  ),
};

/**
 * **Emphasis is a budget** (DESIGN.md §6). A quiet page: three cards with no `weight`, which is
 * quiet, beside the one card that needs attention, `weight="strong"` — the 2px frame and the
 * hard offset shadow, and the badge and button inside drawn strong with it. The page has one
 * primary action, `<Button variant="primary" weight="strong">`; every other button outside the strong card is quiet.
 *
 * Warning and danger are filled marks at either weight — the word on a ground — so the failed
 * build in a quiet card still reads; success stays an ink.
 */
export const EmphasisBudget: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: '1.5rem', maxWidth: '760px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <h2 style={{ fontFamily: 'var(--ds-font-display)', fontSize: '1.5rem', margin: 0 }}>Deployments</h2>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Button size="sm">Export</Button>
          <Button size="sm" variant="primary" weight="strong">New deployment</Button>
        </div>
      </div>
      <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <Card variant="panel" weight="strong" title="Needs you" description="prod-eu is waiting for approval.">
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
            <Badge accent="warning">Awaiting approval</Badge>
            <Button size="sm" variant="secondary">Review</Button>
          </div>
        </Card>
        <Card variant="panel" title="prod-us" description="Rolled out 14 minutes ago.">
          <div style={{ marginTop: '1rem' }}><Badge accent="success">Healthy</Badge></div>
        </Card>
        <Card variant="panel" title="staging" description="Build 4127 failed at step 3.">
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
            <Badge accent="danger">Failed</Badge>
            <Button size="sm">Logs</Button>
          </div>
        </Card>
        <Card variant="panel" title="preview-482" description="Idle since Tuesday.">
          <div style={{ marginTop: '1rem' }}><Badge status accent="quiet">Idle</Badge></div>
        </Card>
      </div>
    </div>
  ),
};
