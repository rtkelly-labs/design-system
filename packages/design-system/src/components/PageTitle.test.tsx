import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageTitle } from './PageTitle';

describe('PageTitle', () => {
  it('stands on a line and is balanced by default', () => {
    render(<PageTitle>Quality gate</PageTitle>);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.className).toContain('border-b-2');
    expect(heading.className).not.toContain('border-double');
    expect(heading.className).toContain('text-balance');
  });

  it('takes a box where the title is the page\'s heavy object', () => {
    render(<PageTitle framed>Quality gate</PageTitle>);
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('border-double');
  });
});
