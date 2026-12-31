import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Link } from './Link';
import { LinkProvider } from './LinkProvider';
import type { LinkComponentProps } from './LinkProvider';

function RouterLink({ children, ...props }: LinkComponentProps) {
  return <a {...props} data-router="">{children}</a>;
}

const arrow = () => screen.getByRole('link').querySelector('svg');

describe('Link', () => {
  it('goes through the router, and marks the current page', () => {
    render(
      <LinkProvider component={RouterLink} isCurrent={(href) => href === '/runs'}>
        <Link href="/runs">Runs</Link>
      </LinkProvider>,
    );
    const link = screen.getByRole('link', { name: 'Runs' });
    expect(link.hasAttribute('data-router')).toBe(true);
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it.each(['https://example.com', '//example.com'])('says that %s opens a new tab', (href) => {
    render(<Link href={href}>Release notes</Link>);
    // The test DOM trims each inline child, so the space a browser puts here is optional.
    const link = screen.getByRole('link', { name: /^Release notes\s?\(opens in a new tab\)$/ });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(arrow()).not.toBeNull();
  });

  it.each(['/runs', '#limits', 'mailto:help@example.com', 'tel:+441234567890'])('draws no arrow on %s', (href) => {
    render(<Link href={href}>Go</Link>);
    expect(screen.getByRole('link', { name: 'Go' }).hasAttribute('target')).toBe(false);
    expect(arrow()).toBeNull();
  });

  it('follows the target the caller sets', () => {
    const { rerender } = render(<Link href="https://example.com" target="_self">Go</Link>);
    expect(arrow()).toBeNull();
    rerender(<Link href="/report" target="_blank">Go</Link>);
    expect(arrow()).not.toBeNull();
  });

  it('leaves the arrow and its words out when asked', () => {
    render(<Link href="https://example.com" externalMark={false}>Go</Link>);
    expect(screen.getByRole('link', { name: 'Go' }).getAttribute('target')).toBe('_blank');
    expect(arrow()).toBeNull();
  });

  it('is always underlined, and sets no type of its own', () => {
    render(<Link href="/runs">Runs</Link>);
    const { className } = screen.getByRole('link');
    expect(className).toMatch(/(^| )underline( |$)/);
    expect(className).not.toMatch(/no-underline|font-|text-(xs|sm|base|lg)|type-/);
  });
});
