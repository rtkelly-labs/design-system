import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/Toast';
import { ContentStudio, FinanceConsole } from './fixtures';

/**
 * Issue 249's claim is that one shell holds two unrelated admin
 * applications with no change to the shell between them. Pixels show the
 * layouts; these pin the parts a screenshot cannot: the one main each has
 * and how it is moved about in, the sync notification `AdminDashboardLayout` used to own, and
 * that the finance content really did leave the package.
 */
describe('admin applications on IndexShell', () => {
  const open = (name: string) => {
    fireEvent.click(document.querySelector('[data-slot="index-shell-corner"]')!);
    return within(screen.getByRole('navigation', { name }));
  };

  it.each([
    ['FinanceConsole', <FinanceConsole key="f" />, 'Overview'],
    ['ContentStudio', <ContentStudio key="c" />, 'Posts'],
  ])('%s has one main, named for its page', (_, app, name) => {
    render(app);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('main', { name })).toBeTruthy();
  });

  it('follows the finance console navigation', () => {
    render(<FinanceConsole />);
    fireEvent.click(open('Admin console').getByRole('link', { name: /Rule engine/ }));
    expect(screen.getByRole('main', { name: 'Rule engine' })).toBeTruthy();
    expect(open('Admin console').getByRole('link', { name: /Rule engine/ }).getAttribute('aria-current')).toBe('page');
  });

  it('opens the content studio’s menu in the section it is in', () => {
    render(<ContentStudio />);
    fireEvent.click(document.querySelector('[data-slot="index-shell-corner"]')!);
    expect(screen.getByRole('link', { name: /^Posts/ }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('table', { name: 'Posts' })).toBeTruthy();
  });
});

describe('the finance console’s sync', () => {
  it('announces a requested sync when a ToastProvider is present', async () => {
    const onSync = vi.fn();
    render(
      <ToastProvider>
        <FinanceConsole onSync={onSync} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Trigger sync/ }));

    expect(onSync).toHaveBeenCalledTimes(1);
    const region = await screen.findByRole('region', { name: 'Notifications' });
    const toast = await screen.findByRole('dialog', { name: 'Sync requested' });
    expect(region.contains(toast)).toBe(true);
    expect(toast.getAttribute('data-intent')).toBe('info');
  });

  it('shows one toast however many times the button is pressed', async () => {
    render(
      <ToastProvider>
        <FinanceConsole />
      </ToastProvider>,
    );

    const button = screen.getByRole('button', { name: /Trigger sync/ });
    fireEvent.click(button);
    fireEvent.click(button);

    await screen.findByRole('dialog', { name: 'Sync requested' });
    expect(screen.getAllByRole('dialog', { name: 'Sync requested' })).toHaveLength(1);
  });

  it('still works without a provider', () => {
    const onSync = vi.fn();
    render(<FinanceConsole onSync={onSync} />);

    fireEvent.click(screen.getByRole('button', { name: /Trigger sync/ }));

    expect(onSync).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('region', { name: 'Notifications' })).toBeNull();
  });
});

describe('the package', () => {
  it('ships no admin application', () => {
    const index = readFileSync(path.resolve(__dirname, '../../index.ts'), 'utf8');
    expect(index).not.toMatch(/admin/i);
  });
});
