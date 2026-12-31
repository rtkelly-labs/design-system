import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { A11yProvider, useA11y } from './A11yProvider';
import { DisplayPanel } from './A11ySettings';
import { DisplaySettings } from './DisplaySettings';
import type { A11yState } from './a11yInitScript';

function Kept() {
  return <output>{JSON.stringify(useA11y().state)}</output>;
}
const kept = () => JSON.parse(screen.getByRole('status').textContent!) as A11yState;
const at = (chosen: Partial<A11yState>, children: React.ReactNode, settingsHref?: string) => render(
  <A11yProvider settingsHref={settingsHref} storage={{ read: () => chosen, write: () => {} }}>{children}<Kept /></A11yProvider>,
);
const groups = () => screen.getAllByRole('radiogroup').map((group) => document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent);

describe('DisplaySettings', () => {
  it('puts back one group and leaves the others, the pages with a density included', () => {
    at({ text: 'larger', density: 'compact', contrast: 'high', pageDensity: { '/orders': 'roomy' } }, <DisplaySettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Appearance back to standard' }));
    expect(kept()).toMatchObject({ text: 'standard', density: 'system', contrast: 'high', pageDensity: { '/orders': 'roomy' } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Appearance back to standard' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Accessibility back to standard' }));
    expect(kept()).toMatchObject({ contrast: 'system', pageDensity: { '/orders': 'roomy' } });
    fireEvent.click(screen.getByRole('button', { name: 'Everything back to standard' }));
    expect(kept().pageDensity).toBeUndefined();
  });

  it('sets the density of the site, even at an address that has its own', () => {
    at({ pageDensity: { [window.location.pathname]: 'roomy' } }, <DisplaySettings />);
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Density' })).getByRole('radio', { name: 'Compact' }));
    expect(kept()).toMatchObject({ density: 'compact', pageDensity: { [window.location.pathname]: 'roomy' } });
  });

  it('lists the pages by name, and removes the one that was pressed', () => {
    at({ pageDensity: { '/orders': 'roomy', '/stock': 'compact' } }, <DisplaySettings pageName={(path) => path.slice(1).toUpperCase()} />);
    expect(screen.getByRole('link', { name: 'ORDERS' }).getAttribute('href')).toBe('/orders');
    fireEvent.click(screen.getByRole('button', { name: 'Remove the density of ORDERS' }));
    expect(kept().pageDensity).toEqual({ '/stock': 'compact' });
    expect(document.activeElement?.textContent).toBe('Pages with their own density');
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
