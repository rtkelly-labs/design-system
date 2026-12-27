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
});
