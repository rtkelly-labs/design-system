import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRef, useState } from 'react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocsLayout } from './DocsLayout';
import { DocsSidebar } from './DocsSidebar';

function Page({ onClose, sidebar = <a id="start" href="/start">Getting started</a> }: { onClose?: () => void; sidebar?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <DocsLayout
      header={
        <button type="button" onClick={() => setOpen(true)}>
          Open navigation
        </button>
      }
      sidebar={sidebar}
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

// jsdom's viewport is 1024px, which is `lg`, and it cannot be resized.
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
  beforeEach(() => {
    mockWidth(false);
  });
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
    delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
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

  it('has one copy of the sidebar, in the drawer while it is there and in the rail otherwise', async () => {
    const { container } = render(<Page />);
    const copies = () => document.querySelectorAll('#start');
    const rail = container.querySelector('aside')!;
    expect(rail.contains(copies()[0]!)).toBe(true);

    const counts: number[] = [];
    const observer = new MutationObserver(() => counts.push(copies().length));
    observer.observe(document.body, { childList: true, subtree: true });
    const { drawer } = await openDrawer();
    expect(copies()).toHaveLength(1);
    expect(drawer.contains(document.getElementById('start'))).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(rail.contains(document.getElementById('start'))).toBe(true));
    observer.disconnect();
    expect(Math.max(...counts)).toBe(1);
  });

  it('keeps the sections a reader closed in the drawer', async () => {
    render(<Page sidebar={<DocsSidebar nav={[{ label: 'Guides', items: [{ label: 'Theming', href: '/theming' }] }]} />} />);
    const first = await openDrawer();
    fireEvent.click(within(first.drawer).getByRole('button', { name: 'Collapse Guides' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const { drawer } = await openDrawer();
    expect(within(drawer).getByRole('button', { name: 'Expand Guides' })).toBeTruthy();
  });

  // In px the grid and the rail disagree when the reader's text size isn't 16px,
  // and the article lands in the sidebar's narrow column.
  it('switches its columns at the widths the rail is hidden at, in rem', () => {
    const css = readFileSync(path.resolve('src/prose.css'), 'utf8');
    const queries = [...css.matchAll(/@media (\([^{]*?\)) \{([\s\S]*?)\n\}/g)]
      .filter(([, , body]) => /\.docs-(layout-|header-sidebar-toggle|header-nav)/.test(body!))
      .map(([, query]) => query);

    expect(queries).toEqual([
      '(width >= 64rem)',
      '(width >= 80rem)',
      '(width < 80rem)',
      '(width >= 64rem)',
      '(width < 64rem)',
    ]);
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

  it('moves the sidebar and focus from the drawer to the rail as the viewport widens', async () => {
    const setWide = mockWidth(false);
    const { container } = render(<Page />);
    const { toggle, drawer } = await openDrawer();
    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));

    // jsdom has no transitions and loads no stylesheet. These stand in for a
    // drawer still sliding out, and for the button the header hides at `lg`.
    Element.prototype.getAnimations = () => [{ finished: new Promise(() => {}) } as unknown as Animation];
    (toggle as HTMLButtonElement).disabled = true;
    setWide(true);
    await act(async () => { await new Promise((resolve) => requestAnimationFrame(resolve)); });

    expect(document.querySelectorAll('#start')).toHaveLength(1);
    expect(document.activeElement).toBe(container.querySelector('aside'));
  });

  it('is not opened without a way to close it', () => {
    // @ts-expect-error — the drawer holds focus, so opening it needs `onCloseSidebar`.
    const stuck = <DocsLayout sidebar="Links" sidebarOpen>Content</DocsLayout>;
    // @ts-expect-error — nor does a ref or an HTML attribute stand in for it.
    const stuckWithProps = <DocsLayout ref={createRef<HTMLDivElement>()} id="docs" sidebar="Links" sidebarOpen>Content</DocsLayout>;
    expect([stuck, stuckWithProps]).toHaveLength(2);
  });

  it('gives a caller its root, open or closed', () => {
    mockWidth(false);
    const ref = createRef<HTMLDivElement>();
    const { container, rerender } = render(
      <DocsLayout ref={ref} id="docs" sidebar="Links" sidebarOpen onCloseSidebar={() => {}}>Content</DocsLayout>,
    );
    expect(ref.current).toBe(container.querySelector('[data-slot="docs-layout"]'));
    expect(ref.current?.id).toBe('docs');

    rerender(<DocsLayout ref={ref} id="docs" sidebar="Links">Content</DocsLayout>);
    expect(ref.current).toBe(container.querySelector('#docs'));
  });

  it('opens no drawer when already open at lg, and opens it once the viewport narrows', async () => {
    const setWide = mockWidth(true);
    const onClose = vi.fn();
    render(
      <DocsLayout sidebar={<a href="/start">Getting started</a>} sidebarOpen onCloseSidebar={onClose}>
        <p>Content</p>
      </DocsLayout>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('link', { name: 'Getting started' }).closest('aside')).not.toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    setWide(false);
    expect(await screen.findByRole('dialog', { name: 'Navigation' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks to close once per widening, with an inline callback and a parent that ignores it', () => {
    const setWide = mockWidth(false);
    const onClose = vi.fn();
    const layout = () => (
      <DocsLayout sidebar={<a href="/start">Getting started</a>} sidebarOpen onCloseSidebar={() => onClose()}>
        <p>Content</p>
      </DocsLayout>
    );
    const { rerender } = render(layout());

    setWide(true);
    rerender(layout());
    rerender(layout());
    expect(onClose).toHaveBeenCalledTimes(1);

    setWide(false);
    setWide(true);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('puts a skip link to the content before the header', () => {
    const { container } = render(<Page />);
    const first = container.querySelector('a, button');

    expect(first?.textContent).toBe('Skip to content');
    expect(container.querySelector(first!.getAttribute('href')!)?.tagName).toBe('MAIN');
  });
});
