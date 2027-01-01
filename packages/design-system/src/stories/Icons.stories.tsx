import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  CodeIcon,
  type Icon,
  type IconSize,
  NetworkIcon,
  SearchIcon,
  SlidersIcon,
  TerminalIcon,
  WorkflowIcon,
} from '../icons';
import * as drawn from '../icons/drawn';
import * as material from '../icons/material';

const SIZES: IconSize[] = ['sm', 'md', 'lg', 'xl', '2xl'];
const named = (set: Record<string, Icon>) => Object.entries(set).sort(([a], [b]) => a.localeCompare(b));

const meta: Meta<typeof CloseIcon> = {
  title: 'Components/Icons/Icons',
  component: CloseIcon,
  tags: ['autodocs', 'stable'],
  parameters: {
    docs: {
      description: {
        component:
          'Material Symbols, Sharp, at weight 400. Each is its own export, so an application loads the ones it uses. `DESIGN.md` §6 has the rules, and how to draw one Material does not have.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof CloseIcon>;

/** Every icon that ships. */
export const All: Story = {
  render: () => (
    <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-4 gap-y-3 p-0 text-sm">
      {named({ ...material, ...drawn }).map(([name, Each]) => (
        <li key={name} className="flex items-center gap-3">
          <Each size="lg" />
          {name.replace(/Icon$/, '')}
        </li>
      ))}
    </ul>
  ),
};

/** The set sizes. The line thickens with the icon. */
export const Sizes: Story = {
  render: () => (
    <div className="grid gap-6">
      {SIZES.map((size) => (
        <div key={size} className="flex items-center gap-6">
          <span className="w-10 text-sm text-content-muted">{size}</span>
          <CloseIcon size={size} />
          <CheckIcon size={size} />
          <ArrowRightIcon size={size} />
          <SearchIcon size={size} />
        </div>
      ))}
    </div>
  ),
};

/** With no size, an icon follows the text it is in. */
export const InText: Story = {
  render: () => (
    <div className="grid gap-4">
      <p className="text-xs">Read the guide <ArrowRightIcon /></p>
      <p className="text-base">Read the guide <ArrowRightIcon /></p>
      <p className="text-2xl font-bold">Read the guide <ArrowRightIcon /></p>
    </div>
  ),
};

/** The icons Material does not have, each among some that it does. Look for the one that stands out. */
export const DrawnHere: Story = {
  render: () => (
    <div className="grid gap-8">
      {named(drawn).map(([name, Each]) => (
        <div key={name} className="grid gap-3">
          <span className="text-sm text-content-muted">{name.replace(/Icon$/, '')}</span>
          {(['sm', 'lg', '2xl'] as const).map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-6">
              {[WorkflowIcon, SlidersIcon, Each, NetworkIcon, TerminalIcon, CodeIcon].map((One, index) => <One key={index} size={size} />)}
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};
