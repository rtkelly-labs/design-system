import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { A11yProvider, useA11y } from './A11yProvider';
import { DisplayPanel } from './A11ySettings';
import { DisplaySettings } from './DisplaySettings';
import type { A11yState } from './a11yInitScript';

const COMPACT = { text: 'standard', density: 'compact' } as const;

function Kept() {
  return <output>{JSON.stringify(useA11y().state)}</output>;
}
const kept = () => JSON.parse(screen.getByRole('status').textContent!) as A11yState;
const at = (chosen: Partial<A11yState>, children: React.ReactNode, settingsHref?: string) => render(
  <A11yProvider settingsHref={settingsHref} storage={{ read: () => chosen, write: () => {} }}>{children}<Kept /></A11yProvider>,
);
const groups = () => screen.getAllByRole('radiogroup').map((group) => document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent);

describe('DisplaySettings', () => {
  it('puts back one group and leaves the others, the pages with their own included', () => {
    at({ text: 'larger', density: 'compact', contrast: 'high', pages: { '/orders': COMPACT } }, <DisplaySettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Appearance back to standard' }));
    expect(kept()).toMatchObject({ text: 'standard', density: 'system', contrast: 'high', pages: { '/orders': COMPACT } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Appearance back to standard' }).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Accessibility back to standard' }));
    expect(kept()).toMatchObject({ contrast: 'system', pages: { '/orders': COMPACT } });
    fireEvent.click(screen.getByRole('button', { name: 'Everything back to standard' }));
    expect(kept().pages).toBeUndefined();
  });

  it('sets the density of the site, even at an address that has its own', () => {
    at({ pages: { [window.location.pathname]: COMPACT } }, <DisplaySettings />);
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Density' })).getByRole('radio', { name: 'Roomy' }));
    expect(kept()).toMatchObject({ density: 'roomy', pages: { [window.location.pathname]: COMPACT } });
  });

  it('lists the pages by name, and removes the one that was pressed', () => {
    at({ pages: { '/orders': { text: 'large', density: 'roomy' }, '/stock': COMPACT } }, <DisplaySettings pageName={(path) => path.slice(1).toUpperCase()} />);
    expect(screen.getByRole('link', { name: 'ORDERS' }).getAttribute('href')).toBe('/orders');
    expect(screen.getByText('Large text, roomy density')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove the settings of ORDERS' }));
    expect(kept().pages).toEqual({ '/stock': COMPACT });
    expect(document.activeElement?.textContent).toBe('Pages with their own settings');
  });
});

describe('a panel, with a page for every setting', () => {
  it('has the quick options, what was changed, and the way to the rest', () => {
    at({ contrast: 'high' }, <DisplayPanel defaultOpen trigger={<button type="button">Display</button>} />, '/display');
    expect(groups()).toEqual(['Text', 'Density', 'Contrast']);
    expect(screen.getByRole('link', { name: 'Accessibility and more' }).getAttribute('href')).toBe('/display');
    // Put back, it stays where it is until the panel closes.
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Contrast' })).getByRole('radio', { name: 'System' }));
    expect(groups()).toEqual(['Text', 'Density', 'Contrast']);
  });

  it('has all of them where there is no such page', () => {
    at({}, <DisplayPanel defaultOpen trigger={<button type="button">Display</button>} />);
    expect(groups()).toHaveLength(6);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
