import { fireEvent, render, screen } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { describe, expect, it } from 'vitest';
import { Select } from './Select';

// The list is portalled to `body`, outside the form, where neither an inherited set nor a swapped
// setting reaches it. In a page the values come from `[data-type-set]` rules; here they are inline.
const settings = { '--ds-role-body-size': '0.875rem', '--ds-font-body': 'Georgia' } as CSSProperties;
const open = async () => {
  fireEvent.click(screen.getByRole('combobox'));
  // The portal's root, round the popup.
  return (await screen.findByRole('listbox')).closest('[data-slot="select-popup"]')!.parentElement!;
};
const region = <Select label="Region" options={[{ label: 'Europe', value: 'eu' }]} />;

describe('a portalled list', () => {
  it('takes the type settings of the form it belongs to', async () => {
    render(<div style={settings}>{region}</div>);
    const root = await open();
    expect(root.style.getPropertyValue('--ds-role-body-size')).toBe('0.875rem');
    expect(root.style.getPropertyValue('--ds-font-body')).toBe('Georgia');
  });

  it('writes nothing where the form changes nothing', async () => {
    render(region);
    expect((await open()).style.cssText).not.toMatch(/--ds-(role|font)/);
  });

  it('follows a change made while it was closed', async () => {
    const { rerender } = render(<div style={settings}>{region}</div>);
    await open();
    fireEvent.click(screen.getByRole('option', { name: 'Europe' }));
    rerender(<div>{region}</div>);
    expect((await open()).style.cssText).not.toMatch(/--ds-(role|font)/);
  });

  it('still hands the trigger to a caller’s ref', () => {
    let node: HTMLElement | null = null;
    render(<Select ref={(each) => { node = each; }} label="Region" options={[{ label: 'Europe', value: 'eu' }]} />);
    expect(node).toBe(screen.getByRole('combobox'));
  });
});
