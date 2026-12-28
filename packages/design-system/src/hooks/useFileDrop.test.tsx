import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useFileDrop } from './useFileDrop';

function Page({ onFiles }: { onFiles: () => void }) {
  const { over, dropProps } = useFileDrop({ onFiles, multiple: true });
  return <main {...dropProps} data-over={over}><p>Inside</p><iframe title="Frame" /></main>;
}

const files = { types: ['Files'], files: [new File(['x'], 'a.txt')] };

describe('useFileDrop', () => {
  it('stays over while a drag moves across what is inside, and not once it has left', () => {
    render(<Page onFiles={() => {}} />);
    const page = screen.getByRole('main');
    fireEvent.dragEnter(page, { dataTransfer: files });
    const leaveFor = (to: Element) => {
      // jsdom does not take `relatedTarget` for a drag, and a browser gives it.
      const event = createEvent.dragLeave(page, { dataTransfer: files });
      Object.defineProperty(event, 'relatedTarget', { value: to });
      fireEvent(page, event);
    };
    leaveFor(screen.getByText('Inside'));
    expect(page.dataset.over).toBe('true');
    // The page in a frame hears the rest of the drag, and this one does not.
    for (const outside of [document.body, screen.getByTitle('Frame')]) {
      fireEvent.dragEnter(page, { dataTransfer: files });
      expect(page.dataset.over).toBe('true');
      leaveFor(outside);
      expect(page.dataset.over).toBe('false');
    }
  });

  it('gives a drop to the innermost of two', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    function Both() {
      const { over, dropProps } = useFileDrop({ onFiles: outer });
      return <div {...dropProps} data-testid="outer" data-over={over}><Page onFiles={inner} /></div>;
    }
    render(<Both />);
    const area = screen.getByTestId('outer');
    fireEvent.dragEnter(area, { dataTransfer: files });
    expect(area.dataset.over).toBe('true');
    fireEvent.dragEnter(screen.getByText('Inside'), { dataTransfer: files });
    expect(area.dataset.over).toBe('false');
    expect(screen.getByRole('main').dataset.over).toBe('true');
    fireEvent.drop(screen.getByText('Inside'), { dataTransfer: files });
    expect(inner).toHaveBeenCalledOnce();
    expect(outer).not.toHaveBeenCalled();
    expect([area, screen.getByRole('main')].map((one) => one.dataset.over)).toEqual(['false', 'false']);
  });
});
