import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ColophonCard } from './ColophonCard';

describe('ColophonCard', () => {
  it('renders author name, role, bio, and section marker', () => {
    render(
      <ColophonCard
        authorName="JO EXAMPLE"
        authorRole="BUILD ENGINEER"
        bio="Writes about build tooling."
        sectionMarker="§"
      />,
    );

    expect(screen.getByText('JO EXAMPLE')).toBeDefined();
    expect(screen.getByText('BUILD ENGINEER')).toBeDefined();
    expect(screen.getByText('Writes about build tooling.')).toBeDefined();
    expect(screen.getAllByText('§').length).toBeGreaterThan(0);
  });

  it('renders action links with custom icons and labels', () => {
    render(
      <ColophonCard
        authorName="Jo Example"
        links={[
          { label: 'SOURCE', href: 'https://example.com/project', icon: 'code' },
          { label: 'SITE', href: 'https://example.com/blog', icon: 'globe' },
        ]}
      />,
    );

    const sourceLink = screen.getByText('SOURCE').closest('a');
    expect(sourceLink?.getAttribute('href')).toBe('https://example.com/project');
    expect(sourceLink?.getAttribute('target')).toBe('_blank');
  });

  it('holds still under reduced motion', () => {
    const { container } = render(
      <ColophonCard authorName="Jo Example" links={[{ label: 'SITE', href: 'https://example.com/blog', icon: 'globe' }]} />,
    );

    const moving = [...container.querySelectorAll('[class*="animate-"], [class*="translate-"]')];
    expect(moving).toHaveLength(2);
    const [cursor, link] = moving.map((el) => el.getAttribute('class')!.split(/\s+/));
    expect(cursor).toContain('motion-reduce:animate-none');
    expect(link).toEqual(
      expect.arrayContaining([
        'motion-reduce:duration-0',
        'motion-reduce:hover:translate-x-0',
        'motion-reduce:hover:translate-y-0',
      ]),
    );
  });

  it('names nobody: a card with only a name has no role, no bio and no links', () => {
    const { container } = render(<ColophonCard authorName="Jo Example" />);

    expect(screen.getByRole('heading', { name: 'Jo Example' })).toBeDefined();
    for (const slot of ['colophon-card-role', 'colophon-card-bio', 'colophon-card-links']) {
      expect(container.querySelector(`[data-slot="${slot}"]`), slot).toBeNull();
    }
    expect(container.querySelector('a')).toBeNull();
  });

  it('emits no palette-pinned class', () => {
    const FORBIDDEN =
      /brutalist-|--color-white|--border-color|zinc-|-red-\d|bg-black|text-white|border-white/;
    const { container } = render(
      <ColophonCard
        authorName="Audit"
        authorRole="TESTER"
        bio="No hue classes allowed."
      />,
    );

    for (const node of container.querySelectorAll<HTMLElement>('*')) {
      const cls = typeof node.className === 'string' ? node.className : (node.getAttribute('class') ?? '');
      expect(cls, `${node.tagName} pins a palette entry`).not.toMatch(
        FORBIDDEN,
      );
    }
  });
});
