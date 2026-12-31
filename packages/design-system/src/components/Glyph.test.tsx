import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Glyph } from './Glyph';

describe('Glyph', () => {
  it('draws a named icon, or else the character it is given', () => {
    const { container } = render(<><Glyph name="terminal" /><Glyph>§</Glyph></>);
    expect(container.querySelector('[data-slot="nerd-icon"]')?.textContent).not.toBe('');
    expect(container.querySelector('[data-slot="glyph"]')?.textContent).toBe('§');
  });

  it.each([['a character', undefined], ['a named icon', 'terminal' as const]])('hides %s from a screen reader until it has a label', (_, name) => {
    const { container, rerender } = render(<Glyph name={name}>§</Glyph>);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();

    rerender(<Glyph name={name} label="Section">§</Glyph>);
    expect(screen.getByRole('img', { name: 'Section' })).toBe(container.firstElementChild);
  });

  it('takes its colour from the accent, and has none without one', () => {
    const { container, rerender } = render(<Glyph accent="danger">!</Glyph>);
    expect(container.firstElementChild?.className).toContain('text-intent-danger');
    rerender(<Glyph>!</Glyph>);
    expect(container.firstElementChild?.className).not.toMatch(/text-(?:intent|accent|content)/);
  });
});
