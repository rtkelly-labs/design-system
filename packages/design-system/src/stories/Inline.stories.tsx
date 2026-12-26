import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { FieldAction } from '../components/FieldAction';
import { Inline } from '../components/Inline';
import { Input } from '../components/Input';
import { NerdIcon } from '../components/NerdIcon';
import { Select } from '../components/Select';
import { Tag } from '../components/Tag';

const meta: Meta<typeof Inline> = {
  title: 'Foundations/Inline',
  component: Inline,
  tags: ['autodocs', 'experimental'],
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof Inline>;

const PEOPLE = [
  { value: 'all', label: 'Everyone' },
  { value: 'rk', label: 'RK' },
];

/**
 * A row that declares its step once. Every control in it is told nothing, and
 * every one is `sm` — the field, the select, the labelled button and the square
 * one — spaced by `sm`'s 8px gap and centred on one line. A control's own
 * `size` would override the row; none here needs to.
 */
export const Default: Story = {
  render: () => (
    <Inline controlSize="sm" role="group" aria-label="Filter cards">
      <div className="w-56">
        <Input aria-label="Filter" type="search" placeholder="id or title" />
      </div>
      <div className="w-40">
        <Select aria-label="Assignee" options={PEOPLE} defaultValue="all" />
      </div>
      <Button variant="primary">Add</Button>
      <Button square aria-label="Settings">
        <NerdIcon name="settings" aria-hidden />
      </Button>
      <Badge accent="quiet">12 CARDS</Badge>
    </Inline>
  ),
};

/**
 * `align="baseline"`: marks inside running text line up on the words, not the
 * boxes. A tag and a badge have their own type and their own frame, and on a
 * centre line they would sit a pixel or two off the sentence around them.
 */
export const Baseline: Story = {
  render: () => (
    <Inline align="baseline" gap="sm" as="p" className="m-0 max-w-xl text-base text-content-primary">
      <span>Deployed to</span>
      <Tag text="production" />
      <span>with</span>
      <Badge accent="quiet">3 WARNINGS</Badge>
      <span>and no failed checks.</span>
    </Inline>
  ),
};

/**
 * `align="field"`: a stacked form row. The labels are above their fields, one
 * field carries helper text and one an error, and the submit button — which has
 * no label — is in a `FieldAction`, so it sits level with the controls.
 * The text under a field never moves its neighbours.
 */
export const FieldRow: Story = {
  render: () => (
    <Inline align="field" role="group" aria-label="New card">
      <div className="w-56">
        <Input label="Title" placeholder="card title" helperText="Shown on the board" />
      </div>
      <div className="w-48">
        <Select label="Assignee" options={PEOPLE} defaultValue="all" error="Pick a person" />
      </div>
      <FieldAction>
        <Button variant="primary">Add</Button>
      </FieldAction>
    </Inline>
  ),
};

/** `lg`, the touch step, declared on the row: every control is 48px, the gap 16px. */
export const TouchStep: Story = {
  render: () => (
    <Inline controlSize="lg">
      <Button>Cancel</Button>
      <Button variant="primary">Confirm</Button>
    </Inline>
  ),
};
