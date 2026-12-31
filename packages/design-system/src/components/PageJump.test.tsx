import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { FormEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { PageJump } from './PageJump';

async function open() {
  const onPageChange = vi.fn();
  const onOuterSubmit = vi.fn((event: FormEvent) => event.preventDefault());
  render(
    <form onSubmit={onOuterSubmit}>
      <PageJump trigger={<Button>More pages</Button>} totalPages={1200} currentPage={7} onPageChange={onPageChange} />
    </form>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'More pages' }));
  const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Page number, 1 to 1,200' });
  const go = (text: string) => {
    fireEvent.change(field, { target: { value: text } });
    fireEvent.submit(field.form!);
  };
  return { field, go, onPageChange, onOuterSubmit };
}

describe('PageJump', () => {
  it('opens with the field ready to type in, and says where the reader is', async () => {
    const { field } = await open();
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(field.placeholder).toBe('7');
  });

  it('goes to the page, and closes', async () => {
    const { go, onPageChange } = await open();
    go('1200');
    expect(onPageChange.mock.calls).toEqual([[1200]]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it.each(['0', '1201', '2.5', '-1', 'two'])('says there is no page %s, and stays', async (text) => {
    const { field, go, onPageChange } = await open();
    go(text);
    expect(onPageChange).not.toHaveBeenCalled();
    expect(screen.getByText(`There is no page ${text}.`)).toBeTruthy();
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('does nothing with an empty field', async () => {
    const { go, onPageChange } = await open();
    go('');
    expect(onPageChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('does not submit the form the table is in', async () => {
    const { go, onOuterSubmit } = await open();
    go('3');
    expect(onOuterSubmit).not.toHaveBeenCalled();
  });
});
