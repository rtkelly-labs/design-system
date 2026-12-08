import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../components/Button';
import { ButtonGroup } from '../components/ButtonGroup';

const meta: Meta<typeof ButtonGroup> = {
  title: 'Components/Actions & Forms/Button Group',
  component: ButtonGroup,
  tags: ['autodocs', 'stable', 'tier:molecule'],
};

export default meta;
type Story = StoryObj<typeof ButtonGroup>;

/**
 * A row of related actions, rendered `role="group"`. The usual pairing is a
 * `quiet` cancel beside the action it cancels. Beyond the layout, the group is
 * where the danger rule is enforced — the next two stories show it.
 */
export const Default: Story = {
  render: () => (
    <ButtonGroup aria-label="Draft actions">
      <Button>CANCEL</Button>
      <Button variant="secondary">SAVE DRAFT</Button>
      <Button variant="primary" bracketed>
        PUBLISH
      </Button>
    </ButtonGroup>
  ),
};

/**
 * Danger beside a neighbour that is neutral, so nothing but its own text and
 * outline says which action is destructive. This is the shape the rule asks
 * for: `quiet` or `secondary` beside `danger`. `Modal` and `AlertDialog`
 * footers are groups, so this is what a confirmation does by default.
 */
export const DangerBesideQuiet: Story = {
  render: () => (
    <ButtonGroup aria-label="Delete project">
      <Button>CANCEL</Button>
      <Button variant="danger" bracketed>
        DELETE PROJECT
      </Button>
    </ButtonGroup>
  ),
};

/**
 * Danger beside a filled accent. No accent shares a hue with `danger` on
 * either Level, so the group raises no warning here: `tertiary` is pink on
 * `midnight` and cyan on `sketch`, and `danger` is red on both. The rule still
 * runs in development and would log one `console.warn` if a Level gave an
 * accent danger's hue. A neutral neighbour, as in the story above, remains the
 * clearer pairing.
 */
export const DangerBesideAccent: Story = {
  render: () => (
    <ButtonGroup aria-label="Keep or delete">
      <Button variant="tertiary">KEEP</Button>
      <Button variant="danger">DELETE</Button>
    </ButtonGroup>
  ),
};
