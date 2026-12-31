import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { NoteBlock } from './NoteBlock';

describe('NoteBlock', () => {
  it.each([
    ['note', 'Note'],
    ['tip', 'Pro tip'],
    ['warning', 'Warning'],
    ['important', 'Important'],
  ] as const)('says what kind a %s is in words, not only in colour', (type, title) => {
    render(<NoteBlock type={type}>Read this first.</NoteBlock>);
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText('Read this first.')).toBeTruthy();
  });

  it('is a note unless told otherwise, and takes a title of its own', () => {
    const { rerender } = render(<NoteBlock>Body</NoteBlock>);
    expect(screen.getByText('Note')).toBeTruthy();
    rerender(<NoteBlock title="Before you upgrade">Body</NoteBlock>);
    expect(screen.getByText('Before you upgrade')).toBeTruthy();
    expect(screen.queryByText('Note')).toBeNull();
  });

  it('gives its frame to the caller', () => {
    const ref = createRef<HTMLDivElement>();
    render(<NoteBlock ref={ref} id="upgrade" className="my-2" style={{ borderColor: 'red' }}>Body</NoteBlock>);
    expect(ref.current?.getAttribute('data-slot')).toBe('note-block');
    expect(ref.current?.id).toBe('upgrade');
    expect(ref.current?.className).toContain('my-2');
    expect(ref.current?.style.borderColor).toBe('red');
  });
});
