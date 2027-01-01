import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Tag } from './Tag';

describe('Tag', () => {
  it('is a button when it has something to do and nowhere to go', () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(<form onSubmit={onSubmit}><Tag text="react" onClick={onClick} /></form>);
    fireEvent.click(screen.getByRole('button', { name: '#react' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('is a link with an href, and plain text with neither', () => {
    const { rerender } = render(<Tag text="react" href="/react" onClick={() => {}} />);
    expect(screen.getByRole('link', { name: '#react' })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<Tag text="react" />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('#react')).toBeTruthy();
  });

  // `hover:bg-surface-*` is what the theme outlines in high contrast, where the text and edge colours do not change.
  it('answers the pointer only when it can be pressed', () => {
    render(<><Tag text="link" href="/link" /><Tag text="button" onClick={() => {}} /><Tag text="plain" /></>);
    expect(screen.getByRole('link').className).toContain('hover:bg-surface-');
    expect(screen.getByRole('button').className).toContain('hover:bg-surface-');
    expect(screen.getByText('#plain').className).not.toContain('hover:');
  });
});
