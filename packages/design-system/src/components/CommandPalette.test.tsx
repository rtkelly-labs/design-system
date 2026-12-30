import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CommandPalette } from './CommandPalette';
import type { Command } from './CommandPalette';

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const field = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Search commands' });
const shown = () => screen.queryAllByRole('option').map((option) => option.textContent);
const current = () => document.getElementById(field().getAttribute('aria-activedescendant') ?? '')?.textContent;

async function press(key: string) {
  await act(async () => {
    fireEvent.keyDown(document.activeElement!, { key });
    await settle();
  });
}
async function type(text: string) {
  await act(async () => {
    fireEvent.input(field(), { target: { value: text } });
    await settle();
  });
}

async function setUp(more: Partial<Command>[] = [], props = {}) {
  const run = vi.fn();
  const commands: Command[] = [
    { id: 'new', label: 'New project', group: 'Create', onSelect: () => run('new', screen.queryByRole('dialog', { hidden: true })?.getAttribute('data-open')) },
    { id: 'settings', label: 'Open settings', group: 'Go to', keywords: 'preferences', onSelect: () => run('settings') },
    { id: 'invite', label: 'Invite a person', group: 'Create', onSelect: () => run('invite') },
    { id: 'billing', label: 'Billing', group: 'Go to', disabled: true, onSelect: () => run('billing') },
    ...(more as Command[]),
  ];
  function Page() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>Open</button>
        <CommandPalette open={open} onOpenChange={setOpen} commands={commands} {...props} />
      </>
    );
  }
  render(<Page />);
  screen.getByRole('button', { name: 'Open' }).focus();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    await settle();
  });
  return run;
}

describe('CommandPalette', () => {
  it('opens in its field, with every command under its group and the first highlighted', async () => {
    await setUp();
    expect(screen.getByRole('dialog', { name: 'Commands' }).getAttribute('data-slot')).toBe('command-palette');
    expect(document.activeElement).toBe(field());
    expect(shown()).toEqual(['New project', 'Invite a person', 'Open settings', 'Billing']);
    expect(screen.getByRole('group', { name: 'Create' })).toBeDefined();
    expect(current()).toBe('New project');
  });

  it('finds a command by every word typed, in its label, group or keywords', async () => {
    await setUp();
    await type('PREF go');
    expect(shown()).toEqual(['Open settings']);
    expect(current()).toBe('Open settings');
    await type('pref create');
    expect(shown()).toEqual([]);
    expect(document.querySelector('[data-slot="command-palette-empty"]')?.textContent).toBe('Nothing matches');
  });

  it('moves with the arrows without leaving the field, then runs, closes and gives focus back', async () => {
    const onSelect = vi.fn();
    const run = await setUp([], { onSelect });
    await press('ArrowDown');
    expect(document.activeElement).toBe(field());
    expect(current()).toBe('Invite a person');
    await press('Enter');
    expect(run.mock.calls).toEqual([['invite']]);
    expect(onSelect.mock.calls[0]![0].id).toBe('invite');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open' }));
  });

  it('closes on Escape, and runs nothing', async () => {
    const run = await setUp();
    await type('new');
    await press('Escape');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(run).not.toHaveBeenCalled();
  });

  it('starts again each time it opens', async () => {
    await setUp();
    await type('new');
    await press('Escape');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Open' })); await settle(); });
    expect(field().value).toBe('');
  });

  it('does not run a disabled command', async () => {
    const run = await setUp();
    await type('billing');
    await press('Enter');
    await act(async () => { fireEvent.click(screen.getByRole('option', { name: 'Billing' })); await settle(); });
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeDefined();
  });

  it('says that more are loading, and not that nothing matches', async () => {
    await setUp([], { loading: true, commands: [] });
    expect(screen.getByRole('dialog').textContent).toContain('Loading commands');
    expect(document.querySelector('[data-slot="command-palette-empty"]')?.textContent).toBe('');
  });

  it('has closed by the time the command runs', async () => {
    const ran = vi.fn();
    function Page() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <output>{open ? 'up' : 'gone'}</output>
          <CommandPalette open={open} onOpenChange={setOpen} commands={[{ id: 'print', label: 'Print', onSelect: () => ran(document.querySelector('output')?.textContent) }]} />
        </>
      );
    }
    render(<Page />);
    await act(settle);
    await press('Enter');
    expect(ran).toHaveBeenCalledWith('gone');
  });
});
