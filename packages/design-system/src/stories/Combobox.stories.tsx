import type { Meta, StoryObj } from '@storybook/react-vite';
import { Combobox } from '../components/Combobox';
import type { ComboboxProps } from '../components/Combobox';
import type { SelectOption } from '../components/Select';

const REPOSITORIES: SelectOption[] = [
  'api-gateway', 'auth-service', 'billing', 'checkout', 'data-export', 'design-system', 'email-worker', 'feature-flags',
  'image-proxy', 'ingest', 'ledger', 'notifications', 'orders', 'payments', 'reporting', 'search', 'webhooks',
].map((name) => ({ label: name, value: name }));

const meta: Meta<typeof Combobox> = {
  title: 'Components/Actions & Forms/Combobox',
  component: Combobox,
  tags: ['autodocs', 'preview'],
  args: {
    label: 'Repository',
    name: 'repository',
    options: REPOSITORIES,
    placeholder: 'Search repositories',
  },
  render: (args: ComboboxProps) => (
    <div className="max-w-sm">
      <Combobox {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof Combobox>;

/** Empty. Type to narrow the list, or press the chevron to see all of it. */
export const Default: Story = {
  args: { helperText: 'Where the check runs' },
};

/** With an option chosen there is a button to clear it. */
export const Chosen: Story = {
  args: { defaultValue: 'design-system' },
};

/** `error` is the message and the danger edge, as on `Input`. */
export const WithError: Story = {
  args: { error: 'Choose a repository to check', required: true },
};

/** The closed states side by side, at the height and edge of the fields beside them. */
export const AllStates: Story = {
  render: () => (
    <div className="grid max-w-3xl grid-cols-1 gap-6 sm:grid-cols-2">
      <Combobox label="Empty" options={REPOSITORIES} placeholder="Search repositories" />
      <Combobox label="Chosen" options={REPOSITORIES} defaultValue="billing" />
      <Combobox label="Invalid" options={REPOSITORIES} error="Required" />
      <Combobox label="Disabled" options={REPOSITORIES} defaultValue="orders" disabled />
      <Combobox label="Small" options={REPOSITORIES} defaultValue="ingest" size="sm" />
      <Combobox label="Accent" options={REPOSITORIES} defaultValue="ledger" accent="tertiary" />
    </div>
  ),
};
