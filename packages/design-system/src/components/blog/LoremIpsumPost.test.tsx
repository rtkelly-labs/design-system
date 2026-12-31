import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LoremIpsumPost } from './LoremIpsumPost';

describe('LoremIpsumPost', () => {
  // It is the specimen the article styles are judged on, so it has to hold one of each part.
  it('holds every part of an article', () => {
    const { container } = render(<LoremIpsumPost />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(1);
    for (const slot of ['tldr', 'note-block']) expect(container.querySelector(`[data-slot="${slot}"]`), slot).not.toBeNull();
  });

  it('lets a keyboard reach the code, which scrolls on a narrow screen', () => {
    render(<LoremIpsumPost />);
    expect(screen.getByRole('region', { name: 'tailwind-preset.ts' }).tabIndex).toBe(0);
  });
});
