import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TableOfContents } from './TableOfContents';

describe('TableOfContents', () => {
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  // An explicit `behavior: 'smooth'` beats the page's `scroll-behavior: auto`,
  // which is how prose.css honours `prefers-reduced-motion`.
  it('leaves smooth scrolling to the page, so reduced motion is respected', () => {
    // jsdom has no `scrollIntoView`.
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(
      <>
        <TableOfContents toc={[{ id: 'install', title: 'Install', depth: 2 }]} spy={false} />
        <h2 id="install">Install</h2>
      </>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Install' }));

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.calls[0]?.[0]?.behavior).toBeUndefined();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Install' }));
  });

  it('runs a click handler on the root as well as its own', () => {
    Element.prototype.scrollIntoView = vi.fn();
    const onClick = vi.fn();
    render(
      <>
        <TableOfContents toc={[{ id: 'install', title: 'Install', depth: 2 }]} spy={false} onClick={onClick} aria-label="Contents" />
        <h2 id="install">Install</h2>
      </>,
    );
    expect(screen.getByRole('navigation', { name: 'Contents' })).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Install' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Install' }));
  });
});
