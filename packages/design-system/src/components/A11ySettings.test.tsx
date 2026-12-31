import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { A11yMenu, A11ySettings, describeA11y } from './A11ySettings';
import { A11yProvider } from './A11yProvider';
import { A11Y_DEFAULT } from './a11yInitScript';
import { DocsHeader } from './docs/DocsHeader';
import { AppShell } from './AppShell';
import { ThemeProvider } from './ThemeProvider';

describe('where the settings are offered', () => {
  const header = <DocsHeader title="Docs" />;
  const shell = <AppShell label="Menu" groups={[]} defaultOpen shortcut={false}>page</AppShell>;

  it('is in a docs header and an index only where there is a provider', () => {
    const { rerender } = render(<>{header}{shell}</>);
    expect(screen.queryByRole('button', { name: /Display/ })).toBeNull();
    rerender(<A11yProvider persist={false}>{header}{shell}</A11yProvider>);
    expect(screen.getByRole('button', { name: 'Display' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Display Standard' })).toBeTruthy();
  });

  it('is left out of an index whose page offers it already', () => {
    render(<A11yProvider persist={false}><AppShell label="Menu" groups={[]} defaultOpen shortcut={false} accessibility={false}>page</AppShell></A11yProvider>);
    expect(screen.queryByRole('button', { name: /Display/ })).toBeNull();
    expect(document.querySelector('[data-slot="app-shell-bar"], [data-slot="app-shell-options"]')).toBeNull();
  });

  it('opens from its button', async () => {
    render(<A11yProvider persist={false}><A11yMenu /></A11yProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Display' }));
    expect(await screen.findByRole('dialog', { name: 'Display' })).toBeTruthy();
    expect(screen.getAllByRole('radiogroup')).toHaveLength(5);
  });

  it('says what was changed', () => {
    expect(describeA11y(A11Y_DEFAULT)).toBe('Standard');
    expect(describeA11y({ ...A11Y_DEFAULT, contrast: 'high' })).toBe('High contrast');
    expect(describeA11y({ ...A11Y_DEFAULT, contrast: 'high', motion: 'reduced' })).toBe('2 changed');
    expect(describeA11y({ ...A11Y_DEFAULT, pageDensity: { '/inbox': 'compact' } })).toBe('Density by page');
  });
});

describe('the theme', () => {
  const both = (page: ReactNode) => render(<ThemeProvider scoped defaultLevel="slate"><A11yProvider persist={false}>{page}</A11yProvider></ThemeProvider>);
  const level = () => document.querySelector('[data-slot="theme-provider"]')?.getAttribute('data-theme');
  const themes = () => screen.getByRole('radiogroup', { name: 'Theme' });

  it('is the first setting, takes effect at once, and is not undone by going back to standard', () => {
    both(<A11ySettings />);
    expect(screen.getAllByRole('radiogroup')[0]).toBe(themes());
    fireEvent.click(within(themes()).getByRole('radio', { name: 'Sketch' }));
    expect(level()).toBe('sketch');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Back to standard' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'High' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to standard' }));
    expect(level()).toBe('sketch');
  });

  it('is left out with no provider to keep it', () => {
    render(<A11yProvider persist={false}><A11ySettings /></A11yProvider>);
    expect(screen.queryByRole('radiogroup', { name: 'Theme' })).toBeNull();
  });

  it('is in one place in a docs header', async () => {
    both(<DocsHeader title="Docs" />);
    expect(screen.queryByRole('button', { name: /Theme level/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Display' }));
    expect(await screen.findByRole('radiogroup', { name: 'Theme' })).toBeTruthy();
  });

  it('is in the footer of an index', async () => {
    both(<AppShell label="Menu" groups={[]} defaultOpen shortcut={false}>page</AppShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Display Standard' }));
    await screen.findByRole('dialog', { name: 'Display' });
    fireEvent.click(within(themes()).getByRole('radio', { name: 'Sketch' }));
    expect(level()).toBe('sketch');
  });
});
