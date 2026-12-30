import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FolderIcon, PaletteIcon, PersonIcon, SettingsIcon } from '../icons';
import { Button } from '../components/Button';
import { CommandPalette } from '../components/CommandPalette';
import type { Command, CommandPaletteProps } from '../components/CommandPalette';

const COMMANDS: Command[] = [
  { id: 'new', label: 'New project', group: 'Create', icon: <FolderIcon size="sm" />, shortcut: ['N'] },
  { id: 'invite', label: 'Invite a person', group: 'Create', icon: <PersonIcon size="sm" />, keywords: 'member team user' },
  { id: 'settings', label: 'Open settings', group: 'Go to', icon: <SettingsIcon size="sm" />, keywords: 'preferences', shortcut: ['G', 'S'] },
  { id: 'theme', label: 'Change the theme', group: 'Go to', icon: <PaletteIcon size="sm" />, keywords: 'dark light colour' },
  { id: 'billing', label: 'Billing', group: 'Go to', disabled: true },
];

const meta: Meta<typeof CommandPalette> = {
  title: 'Components/Overlays/CommandPalette',
  component: CommandPalette,
  tags: ['autodocs', 'preview'],
  args: {
    open: true,
    onOpenChange: () => {},
    commands: COMMANDS,
  },
  parameters: { layout: 'fullscreen', docs: { story: { inline: false, iframeHeight: 560 } } },
};

export default meta;
type Story = StoryObj<typeof CommandPalette>;

/** Open, before anything is typed: every command under its group, the first one highlighted. */
export const Default: Story = {};

/** `loading` says that more are on their way. The ones already there can be used. */
export const Loading: Story = {
  args: { commands: COMMANDS.slice(0, 2), loading: true },
};

/** No commands to offer, in words of your own. */
export const Empty: Story = {
  args: { commands: [], emptyText: 'You can read this project, and change nothing in it' },
};

function Behind(args: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState('nothing yet');
  return (
    <div className="flex flex-col items-start gap-3 p-6 type-body text-content-primary">
      <Button onClick={() => setOpen(true)}>Search commands</Button>
      <span>Last run: {last}</span>
      <CommandPalette {...args} open={open} onOpenChange={setOpen} onSelect={(command) => setLast(command.label)} />
    </div>
  );
}

/** Behind a button, which gets focus back when the palette closes. */
export const FromAButton: Story = {
  render: (args) => <Behind {...args} />,
};
