import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DocsSidebar } from './DocsSidebar';

describe('DocsSidebar', () => {
  it('drops the navigation rail on paper', () => {
    render(<DocsSidebar nav={[{ label: 'Intro', href: '/docs' }]} />);
    expect(screen.getByRole('navigation', { name: 'Documentation' }).className)
      .toContain('print:hidden');
  });

  it('gives a section\'s toggle a hit area of at least 24px that stops short of its link', () => {
    render(<DocsSidebar nav={[{ label: 'Guides', href: '/guides', items: [{ label: 'Theming', href: '/theming' }] }]} />);
    const css = readFileSync(path.resolve('src/prose.css'), 'utf8');
    const rem = (selector: string, property: string) =>
      Number(new RegExp(`\\.${selector} \\{[^}]*\\b${property}: ([\\d.]+)rem`).exec(css)?.[1]);
    const classes = screen.getByRole('button', { name: 'Collapse Guides' }).className;
    const reach = Number(/(?:^|\s)after:-inset-(\d+(?:\.\d+)?)(?:\s|$)/.exec(classes)?.[1] ?? 0) * 0.25;

    expect((rem('docs-sidebar-toggle', 'height') + 2 * reach) * 16).toBeGreaterThanOrEqual(24);
    expect((rem('docs-sidebar-toggle', 'width') + 2 * reach) * 16).toBeGreaterThanOrEqual(24);
    expect(reach).toBeLessThanOrEqual(rem('docs-sidebar-group', 'gap'));
    expect(classes.split(' ')).toEqual(expect.arrayContaining(['relative', 'after:absolute']));
  });
});
