import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocsLayout } from './DocsLayout';

function Page({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <DocsLayout
      header={
        <button type="button" onClick={() => setOpen(true)}>
          Open navigation
        </button>
      }
      sidebar={<a href="/start">Getting started</a>}
      sidebarOpen={open}
      onCloseSidebar={() => {
        onClose?.();
        setOpen(false);
      }}
    >
      <p>Content</p>
    </DocsLayout>
  );
}

// jsdom ships no `matchMedia`, so without this the layout reads as narrow.
function mockWidth(wide: boolean) {
  const listeners = new Set<() => void>();
  let matches = wide;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: () => ({
      get matches() {
        return matches;
      },
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }),
  });
  return (next: boolean) => {
    matches = next;
    act(() => listeners.forEach((fn) => fn()));
  };
}

async function openDrawer() {
  const toggle = screen.getByRole('button', { name: 'Open navigation' });
  toggle.focus();
  fireEvent.click(toggle);
  return { toggle, drawer: await screen.findByRole('dialog', { name: 'Navigation' }) };
}

describe('DocsLayout', () => {
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('opens the sidebar in a drawer that takes focus and hides the page behind (issue 309)', async () => {
    render(<Page />);
    const { toggle, drawer } = await openDrawer();

    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));
    expect(within(drawer).getByRole('link', { name: 'Getting started' })).toBeTruthy();
    expect(toggle.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('closes on Escape and gives focus back to what opened it', async () => {
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);
    const { toggle, drawer } = await openDrawer();
    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(toggle));
  });

  it('does not claim Escape while the drawer is closed', () => {
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('takes the rail out of the page below lg, so its links leave the tab order', () => {
    const { container } = render(<Page />);
    expect(container.querySelector('aside')?.className).toContain('max-lg:hidden');
  });

  it('opens no drawer at lg, and closes an open one as the viewport widens', async () => {
    const setWide = mockWidth(false);
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);
    await openDrawer();

    setWide(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('puts a skip link to the content before the header', () => {
    const { container } = render(<Page />);
    const first = container.querySelector('a, button');

    expect(first?.textContent).toBe('Skip to content');
    expect(container.querySelector(first!.getAttribute('href')!)?.tagName).toBe('MAIN');
  });
});
