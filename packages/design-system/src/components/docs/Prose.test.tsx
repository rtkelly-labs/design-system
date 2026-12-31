import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Prose } from './Prose';

describe('Prose', () => {
  it('leaves the article’s own markup as it is', () => {
    const { container } = render(<Prose><h2>Install</h2><p>One command.</p></Prose>);
    expect(container.firstElementChild?.innerHTML).toBe('<h2>Install</h2><p>One command.</p>');
  });

  it('puts the house typography on, until it is turned off', () => {
    const { container, rerender } = render(<Prose>Text</Prose>);
    expect(container.firstElementChild?.className).toContain('prose-headings:font-display');
    rerender(<Prose brutalist={false}>Text</Prose>);
    expect(container.firstElementChild?.className).not.toContain('prose-headings:font-display');
    expect(container.firstElementChild?.className).toContain('prose-ladder');
  });

  it('lets the caller set the width, and passes attributes on', () => {
    render(<Prose className="max-w-none" id="article" title="Guide">Text</Prose>);
    const article = screen.getByTitle('Guide');
    expect(article.id).toBe('article');
    expect(article.className).toContain('max-w-none');
    expect(article.className).not.toContain('max-w-[var(--docs-content-max)]');
  });
});
