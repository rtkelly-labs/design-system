/* eslint-disable design-system/no-colour-literals -- the colours are the data */
import { useState } from 'react';
import type { FormEvent } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ColorField } from './ColorField';
import type { ColorFieldProps } from './ColorField';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Held({ start = '#1f6feb', onValueChange, ...props }: Partial<ColorFieldProps> & { start?: string }) {
  const [value, setValue] = useState(start);
  return (
    <ColorField
      label="Label colour"
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
    />
  );
}
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Label colour' });
const well = () => screen.getByLabelText<HTMLInputElement>('Label colour: choose');

describe('ColorField', () => {
  it('keeps what is typed, and the well shows it once it is a colour', () => {
    render(<Held />);
    expect(well().value).toBe('#1f6feb');
    fireEvent.change(field(), { target: { value: '#f0' } });
    expect(field().value).toBe('#f0');
    expect(well().value).toBe('#1f6feb');
    fireEvent.change(field(), { target: { value: 'rgb(255, 0, 0)' } });
    expect(well().value).toBe('#ff0000');
  });

  it('writes what the picker chose into the field', () => {
    render(<Held />);
    fireEvent.change(well(), { target: { value: '#00ff00' } });
    expect(field().value).toBe('#00ff00');
  });

  it('picks from the screen only where the browser can', async () => {
    const { unmount } = render(<Held />);
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    const open = vi.fn().mockResolvedValueOnce({ sRGBHex: '#abcdef' }).mockRejectedValueOnce(new DOMException('', 'AbortError'));
    vi.stubGlobal('EyeDropper', class { open = open; });
    const onValueChange = vi.fn();
    render(<Held onValueChange={onValueChange} />);
    const pick = screen.getByRole('button', { name: 'Label colour: pick from the screen' });
    fireEvent.click(pick);
    await waitFor(() => expect(field().value).toBe('#abcdef'));
    fireEvent.click(pick);
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['is locked', (view: RenderResult, onValueChange: () => void) => view.rerender(<Held readOnly onValueChange={onValueChange} />)],
    ['is disabled', (view: RenderResult, onValueChange: () => void) => view.rerender(<Held disabled onValueChange={onValueChange} />)],
    ['goes away', (view: RenderResult) => view.unmount()],
  ])('drops a pick from the screen when the field %s first', async (_, change) => {
    let choose = (_color: { sRGBHex: string }) => {};
    vi.stubGlobal('EyeDropper', class {
      open = ({ signal }: { signal?: AbortSignal } = {}) => new Promise((resolve, reject) => {
        choose = resolve;
        signal?.addEventListener('abort', () => reject(signal.reason));
      });
    });
    const onValueChange = vi.fn();
    const view = render(<Held onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('button'));
    change(view, onValueChange);
    await act(async () => choose({ sRGBHex: '#abcdef' }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('says what is wrong with it', () => {
    render(<Held start="#12" error="Enter a hex colour" />);
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(field().getAttribute('aria-describedby')!)!.textContent).toBe('Enter a hex colour');
  });

  it('cannot be changed any way while it is read-only', () => {
    vi.stubGlobal('EyeDropper', class {});
    render(<Held readOnly />);
    expect(field().readOnly).toBe(true);
    expect([well(), screen.getByRole<HTMLButtonElement>('button')].every((one) => one.disabled)).toBe(true);
  });

  it('does not send the form it is in when a colour is picked', () => {
    vi.stubGlobal('EyeDropper', class { open = () => new Promise(() => {}); });
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(<form onSubmit={onSubmit}><Held /></form>);
    fireEvent.click(screen.getByRole('button'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('is disabled as a whole', () => {
    vi.stubGlobal('EyeDropper', class {});
    render(<Held disabled />);
    expect([field(), well(), screen.getByRole<HTMLButtonElement>('button')].every((one) => one.disabled)).toBe(true);
  });
});
