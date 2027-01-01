import { fireEvent, render, screen } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './Select';

// The list is portalled to `body`, outside the form, where neither an inherited set nor a swapped
// setting reaches it. In a page the values come from `[data-type-set]` rules; here they are inline.
const settings = { '--ds-role-body-size': '0.875rem', '--ds-font-body': 'Georgia', '--ds-heading-hyphens': 'auto' } as CSSProperties;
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
    expect(root.style.getPropertyValue('--ds-heading-hyphens')).toBe('auto');
  });

  it('takes what the form has made of a control size', async () => {
    render(<div style={{ '--ds-control-sm-size': '1.25rem' } as CSSProperties}><Select size="sm" label="Region" options={[{ label: 'Europe', value: 'eu' }]} /></div>);
    expect((await open()).style.getPropertyValue('--ds-control-sm-size')).toBe('1.25rem');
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

  it('carries a setting the form has reset, over the page’s own', async () => {
    document.body.style.setProperty('--ds-role-body-case', 'uppercase');
    // On the field itself: jsdom inherits past a reset on an ancestor, which a browser does not.
    render(<Select style={{ '--ds-role-body-case': 'initial' } as CSSProperties} label="Region" options={[{ label: 'Europe', value: 'eu' }]} />);
    expect((await open()).style.getPropertyValue('--ds-role-body-case')).toBe('initial');
    document.body.style.removeProperty('--ds-role-body-case');
  });

  it('runs the cleanup a caller’s ref returns', () => {
    const cleanup = vi.fn();
    const { unmount } = render(<Select ref={() => cleanup} label="Region" options={[{ label: 'Europe', value: 'eu' }]} />);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('still hands the trigger to a caller’s ref', () => {
    let node: HTMLElement | null = null;
    render(<Select ref={(each) => { node = each; }} label="Region" options={[{ label: 'Europe', value: 'eu' }]} />);
    expect(node).toBe(screen.getByRole('combobox'));
  });
});
