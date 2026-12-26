import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../components/Button';
import { FieldAction } from '../components/FieldAction';
import { Inline } from '../components/Inline';
import { Input } from '../components/Input';
import { Select } from '../components/Select';

const meta: Meta<typeof FieldAction> = {
  title: 'Foundations/FieldAction',
  component: FieldAction,
  tags: ['autodocs', 'experimental'],
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof FieldAction>;

const PEOPLE = [
  { value: 'all', label: 'Everyone' },
  { value: 'rk', label: 'RK' },
];

/**
 * A form row and the button that submits it. The button has no label, so
 * `FieldAction` gives it an empty one, and it sits level with the controls.
 * Helper text under a field moves nothing beside it.
 */
export const Default: Story = {
  render: () => (
    <Inline align="field" role="group" aria-label="New card">
      <div className="w-56">
        <Input label="Title" placeholder="card title" helperText="Shown on the board" />
      </div>
      <div className="w-48">
        <Select label="Assignee" options={PEOPLE} defaultValue="all" />
      </div>
      <FieldAction>
        <Button variant="primary">Add</Button>
      </FieldAction>
    </Inline>
  ),
};

/**
 * Two buttons share one `FieldAction`: put them in an `Inline`, which spaces
 * them by the row's step. `FieldAction` itself holds one thing.
 */
export const TwoActions: Story = {
  render: () => (
    <Inline align="field" role="group" aria-label="Rename">
      <div className="w-56">
        <Input label="Name" defaultValue="staging" />
      </div>
      <FieldAction>
        <Inline>
          <Button>Cancel</Button>
          <Button variant="primary">Save</Button>
        </Inline>
      </FieldAction>
    </Inline>
  ),
};

/** On a smaller step the controls shrink and the label line does not, so the row still lines up. */
export const SmallStep: Story = {
  render: () => (
    <Inline align="field" controlSize="sm" role="group" aria-label="Invite">
      <div className="w-56">
        <Input label="Email" type="email" placeholder="name@example.com" error="Enter an email address" />
      </div>
      <FieldAction>
        <Button variant="primary">Invite</Button>
      </FieldAction>
    </Inline>
  ),
};
