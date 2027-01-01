import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar } from './Avatar';

/**
 * The failure path is the point.
 *
 * This rendered a bare `<img src>` with no `onError`, so a URL that 404s showed
 * the browser's broken-image glyph — the one state a fallback exists for, and
 * the one it never reached. Base UI's `Avatar.Image` only renders once the image
 * has loaded, so the fallback covers every other case including the moment
 * before it does.
 */
describe('Avatar', () => {
  it('shows the fallback when there is no src', () => {
    render(<Avatar fallback="JD" />);
    expect(screen.getByText('JD')).toBeDefined();
  });

  it('shows the fallback until the image has loaded, not a broken image', () => {
    render(<Avatar src="https://example.invalid/missing.png" fallback="JD" />);
    expect(screen.getByText('JD')).toBeDefined();
  });

  it('names nobody: with no initials and no image, the square is empty', () => {
    const { container } = render(<Avatar />);
    expect(container.querySelector('[data-slot="avatar"]')?.textContent).toBe('');
  });

  it('says what it stands for when it has no initials to show', () => {
    render(<Avatar alt="Build bot" />);
    expect(screen.getByText('Build bot').className).toContain('sr-only');
  });
});
