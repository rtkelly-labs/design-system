import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FileDrop } from './FileDrop';

const csv = new File(['a,b'], 'march.csv', { type: 'text/csv' });
const exe = new File(['x'], 'setup.exe');

const input = () => screen.getByLabelText<HTMLInputElement>('Statements');
const described = () => document.getElementById(input().getAttribute('aria-describedby')!)?.textContent;
/** `true` when nothing cancelled it, which is when a browser would open the file itself. */
const drag = (kind: 'dragEnter' | 'dragOver' | 'dragLeave' | 'drop', dataTransfer: object, on: Element = input()) => fireEvent[kind](on, { dataTransfer });
const holding = (files: File[], folders: File[] = []) => ({
  types: ['Files'],
  files,
  items: files.map((file) => ({ kind: 'file', webkitGetAsEntry: () => ({ isDirectory: folders.includes(file) }) })),
});

describe('FileDrop', () => {
  it('is a file input named by its label, and hands over what is chosen', () => {
    const onFiles = vi.fn();
    const ref = createRef<HTMLInputElement>();
    render(<FileDrop ref={ref} label="Statements" helperText="One a month." accept=".csv" multiple onFiles={onFiles} />);
    expect(ref.current).toBe(input());
    expect(input()).toMatchObject({ type: 'file', accept: '.csv', multiple: true });
    expect(described()).toBe('One a month.');
    fireEvent.change(input(), { target: { files: [csv] } });
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([csv], []);
    expect(input().value).toBe('');
  });

  it('holds a drop to the same rules as the picker, and says what was left out', () => {
    const onFiles = vi.fn();
    render(<FileDrop label="Statements" accept=".csv" multiple onFiles={onFiles} />);
    expect(drag('drop', holding([csv, exe]))).toBe(false);
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([csv], [{ file: exe, reason: 'type' }]);
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(described()).toBe('setup.exe is not a type of file this takes.');
    drag('drop', holding([csv]));
    expect(screen.queryByText(/setup\.exe/)).toBeNull();
  });

  it.each([
    ['size', { maxBytes: 2 }, [csv], [], 'march.csv is 3 B, and the most is 2 B.'],
    ['count', {}, [csv, exe], [], 'Only one file at a time, so setup.exe was left out.'],
    ['folder', {}, [csv], [csv], 'march.csv is a folder. Choose the files in it.'],
    ['several', { accept: '.pdf', multiple: true }, [csv, exe], [], 'march.csv is not a type of file this takes. 1 more was not taken.'],
  ])('says why: %s', (_, rules, files, folders, said) => {
    render(<FileDrop label="Statements" {...rules} onFiles={() => {}} />);
    drag('drop', holding(files, folders));
    expect(described()).toBe(said);
  });

  it('announces a refusal as it happens, since focus is elsewhere after a drop', () => {
    const { rerender } = render(<FileDrop label="Statements" accept=".csv" onFiles={() => {}} />);
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    drag('drop', holding([exe]));
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('setup.exe is not a type of file this takes.');
    rerender(<FileDrop label="Statements" accept=".csv" error="Add at least one." onFiles={() => {}} />);
    expect(status.textContent).toBe('');
  });

  it('announces the same refusal again when the same file is given again', () => {
    render(<FileDrop label="Statements" accept=".csv" onFiles={() => {}} />);
    drag('drop', holding([exe]));
    const said = screen.getByRole('status').firstChild;
    drag('drop', holding([exe]));
    expect(screen.getByRole('status').firstChild).not.toBe(said);
    expect(screen.getByRole('status').textContent).toBe('setup.exe is not a type of file this takes.');
  });

  it('does not give one size as both the file and the limit', () => {
    render(<FileDrop label="Statements" maxBytes={1024 ** 2} onFiles={() => {}} />);
    drag('drop', holding([new File([new Uint8Array(1024 ** 2 + 1)], 'march.csv')]));
    expect(described()).toBe('march.csv is just over 1 MiB, which is the most.');
  });

  it('keeps the limit a file broke when the limit changes', () => {
    const { rerender } = render(<FileDrop label="Statements" maxBytes={2} onFiles={() => {}} />);
    drag('drop', holding([csv]));
    rerender(<FileDrop label="Statements" maxBytes={4} onFiles={() => {}} />);
    expect(described()).toBe('march.csv is 3 B, and the most is 2 B.');
  });

  it('shows that it would take what is held over it', () => {
    render(<FileDrop label="Statements" onFiles={() => {}} />);
    const over = () => input().hasAttribute('data-over');
    expect(drag('dragOver', { types: ['Files'] })).toBe(false);
    expect(over()).toBe(true);
    drag('dragLeave', { types: ['Files'] });
    expect(over()).toBe(false);
  });

  it('leaves alone a drag that is not files, and every drag while it is disabled', () => {
    const onFiles = vi.fn();
    const { rerender } = render(<FileDrop label="Statements" onFiles={onFiles} />);
    expect(drag('dragOver', { types: ['text/plain'] })).toBe(true);
    expect(drag('drop', { types: ['text/plain'], files: [] })).toBe(true);
    rerender(<FileDrop label="Statements" disabled onFiles={onFiles} />);
    expect(drag('drop', holding([csv]))).toBe(true);
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('shows the error it is given over its own', () => {
    render(<FileDrop label="Statements" accept=".csv" error="Add at least one." onFiles={() => {}} />);
    drag('drop', holding([exe]));
    expect(screen.getByText('Add at least one.')).toBeTruthy();
    expect(screen.queryByText(/setup\.exe/)).toBeNull();
  });
});
