import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { StagedFiles } from './StagedFiles';
import type { StagedFile } from './StagedFiles';

const FILES: StagedFile[] = [
  { id: '1', name: 'january.csv', bytes: 2048, state: 'sent' },
  { id: '2', name: 'february.csv', bytes: 4096, state: 'sending', percent: 40 },
  { id: '3', name: 'march.csv', bytes: 1024, state: 'failed', note: 'The server closed the connection.' },
  { id: '4', name: 'april.csv', bytes: 512, state: 'ready' },
];

describe('StagedFiles', () => {
  it('draws nothing for no files, and is already there to announce the first', () => {
    const { container, rerender } = render(<StagedFiles label="Files" files={[]} className="mt-4" />);
    const status = screen.getByRole('status');
    expect(container.firstElementChild!.className).toBe('sr-only');
    expect([container.textContent, screen.queryByRole('list')]).toEqual(['', null]);
    rerender(<StagedFiles label="Files" files={FILES.slice(0, 1)} className="mt-4" />);
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('1 file, 1 sent');
  });

  it('says how far each file has got, and sums it up for a screen reader', () => {
    render(<StagedFiles label="Files to send" files={FILES} />);
    expect(screen.getByRole('list', { name: 'Files to send' }).childElementCount).toBe(4);
    expect(screen.getByRole('status').textContent).toBe('4 files, 1 sent, 1 failed');
    expect(screen.getByRole('progressbar', { name: 'Sending february.csv' }).getAttribute('aria-valuenow')).toBe('40');
    expect(screen.getByText('The server closed the connection.')).toBeTruthy();
    expect(screen.getByText('512 B')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('says a file was not sent when it is given an empty note', () => {
    render(<StagedFiles label="Files" files={[{ ...FILES[2]!, note: '' }]} />);
    expect(screen.getByText('It was not sent.')).toBeTruthy();
  });

  it('offers to send again only what failed, and names every button for its file', () => {
    const onRetry = vi.fn();
    const onRemove = vi.fn();
    render(<StagedFiles label="Files" files={FILES} onRetry={onRetry} onRemove={onRemove} />);
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Remove january.csv', 'Stop sending february.csv', 'Retry sending march.csv', 'Remove march.csv', 'Remove april.csv',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry sending march.csv' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove april.csv' }));
    expect([onRetry.mock.calls, onRemove.mock.calls]).toEqual([[['3']], [['4']]]);
  });

  it('does not send the form it is in', () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(<form onSubmit={onSubmit}><StagedFiles label="Files" files={FILES} onRemove={() => {}} onRetry={() => {}} /></form>);
    for (const button of screen.getAllByRole('button')) fireEvent.click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps focus in the list when a file is taken out', () => {
    function List() {
      const [files, setFiles] = useState(FILES);
      return <StagedFiles label="Files" files={files} onRemove={(id) => setFiles(files.filter((file) => file.id !== id))} />;
    }
    render(<List />);
    for (const [press, next] of [['Remove january.csv', 'Stop sending february.csv'], ['Remove april.csv', 'Remove march.csv']] as const) {
      const button = screen.getByRole('button', { name: press });
      act(() => button.focus());
      fireEvent.click(button);
      expect(document.activeElement?.getAttribute('aria-label')).toBe(next);
    }
  });

  it('moves focus to a file that is still there when the next one went first', () => {
    const { rerender } = render(<StagedFiles label="Files" files={FILES} onRemove={() => {}} />);
    const button = screen.getByRole('button', { name: 'Remove january.csv' });
    act(() => button.focus());
    fireEvent.click(button);
    rerender(<StagedFiles label="Files" files={FILES.filter(({ id }) => id !== '2')} onRemove={() => {}} />);
    expect(document.activeElement).toBe(button);
    rerender(<StagedFiles label="Files" files={FILES.slice(2)} onRemove={() => {}} />);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove march.csv');
  });

  it('keeps focus on a file that is stopped and stays in the list', () => {
    const onRemove = vi.fn();
    function List() {
      const [files, setFiles] = useState(FILES);
      const stop = (id: string) => {
        onRemove(id);
        setFiles(files.map((file) => (file.id === id ? { ...file, state: 'ready' as const } : file)));
      };
      return <StagedFiles label="Files" files={files} onRemove={stop} />;
    }
    render(<List />);
    const button = screen.getByRole('button', { name: 'Stop sending february.csv' });
    act(() => button.focus());
    fireEvent.click(button);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove february.csv');
    fireEvent.click(document.activeElement!);
    expect(onRemove.mock.calls).toEqual([['2'], ['2']]);
  });

  it('keeps focus on the file when it is sent again and the button goes', () => {
    function List() {
      const [files, setFiles] = useState(FILES);
      return <StagedFiles label="Files" files={files} onRetry={(id) => setFiles(files.map((file) => (file.id === id ? { ...file, state: 'sending' } : file)))} />;
    }
    render(<List />);
    const button = screen.getByRole('button', { name: 'Retry sending march.csv' });
    act(() => button.focus());
    fireEvent.click(button);
    expect(button.isConnected).toBe(false);
    expect(document.activeElement).toBe(screen.getByText('march.csv').closest('li'));
  });
});
