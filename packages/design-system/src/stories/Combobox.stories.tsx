import { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Combobox, MultiCombobox } from '../components/Combobox';
import type { ComboboxOption, ComboboxProps } from '../components/Combobox';

const REPOSITORIES: ComboboxOption[] = [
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

const REGIONS: ComboboxOption[] = [
  ['Europe', 'Dublin', 'Frankfurt', 'London', 'Paris', 'Stockholm'],
  ['Americas', 'Montreal', 'Oregon', 'São Paulo', 'Virginia'],
  ['Asia Pacific', 'Mumbai', 'Seoul', 'Singapore', 'Sydney', 'Tokyo'],
].flatMap(([group, ...names]) => names.map((name) => ({ label: name, value: name, group })));

/** An option's `group` is the heading it is listed under. Typing narrows inside the groups, and one with nothing left goes. */
export const Grouped: Story = {
  args: { label: 'Region', name: 'region', options: REGIONS, placeholder: 'Search regions' },
};

/** `MultiCombobox` takes any number. What is chosen is under the field, each with a button to take it away. */
export const Several: Story = {
  render: () => (
    <div className="max-w-sm">
      <MultiCombobox label="Regions" name="region" options={REGIONS} defaultValue={['Dublin', 'Virginia', 'São Paulo']} placeholder="Add a region" helperText="Where it rolls out first" />
    </div>
  ),
};

/**
 * `onSearch` says what was typed, and the caller gives the `options` that
 * match and says when it is `loading`. The server here is a timer.
 */
export const FetchedAsYouType: Story = {
  render: function Fetched() {
    const [text, setText] = useState('');
    const [found, setFound] = useState({ text: '', options: REPOSITORIES.slice(0, 5) });
    useEffect(() => {
      const wait = setTimeout(() => {
        const matches = REPOSITORIES.filter((option) => option.label.includes(text.toLowerCase()));
        setFound({ text, options: matches.slice(0, 5) });
      }, 600);
      return () => clearTimeout(wait);
    }, [text]);
    return (
      <div className="max-w-sm">
        <Combobox label="Repository" options={found.options} onSearch={setText} loading={found.text !== text} loadingText="Looking…" placeholder="Search every repository" />
      </div>
    );
  },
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
      <MultiCombobox label="Several" options={REPOSITORIES} defaultValue={['billing', 'checkout']} />
      <MultiCombobox label="Several, disabled" options={REPOSITORIES} defaultValue={['orders']} disabled />
    </div>
  ),
};
