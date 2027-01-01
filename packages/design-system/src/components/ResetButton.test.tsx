import { fireEvent, render, screen } from '@testing-library/react';
import type { FormEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ResetButton } from './ResetButton';

describe('ResetButton', () => {
  it('keeps focus when there is nothing left to put back, and then does nothing', () => {
    const onClick = vi.fn();
    const { rerender } = render(<ResetButton unchanged={false} onClick={onClick}>Reset</ResetButton>);
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Reset' });
    expect(button.hasAttribute('aria-disabled')).toBe(false);
    button.focus();
    fireEvent.click(button);
    rerender(<ResetButton unchanged onClick={onClick}>Reset</ResetButton>);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not send the form it is in', () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(<form onSubmit={onSubmit}><ResetButton unchanged>Reset</ResetButton></form>);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
