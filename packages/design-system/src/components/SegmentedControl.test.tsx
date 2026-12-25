import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from './SegmentedControl';

const CHOICES = [
  { value: 'wide', label: '16:9' },
  { value: 'tall', label: '4:5' },
  { value: 'square', label: '1:1' },
];

describe('SegmentedControl', () => {
  it('is a radio group named by its label, with the current choice checked', () => {
    render(<SegmentedControl label="Format" choices={CHOICES} value="tall" onValueChange={() => {}} />);
    expect(screen.getByRole('radiogroup', { name: 'Format' })).toBeTruthy();
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
  });

  it('reports a choice and leaves the value to its owner', () => {
    const onValueChange = vi.fn();
    render(<SegmentedControl label="Format" choices={CHOICES} value="tall" onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('radio', { name: '1:1' }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('square');
    expect(screen.getByRole('radio', { name: '4:5' }).getAttribute('aria-checked')).toBe('true');
  });

  it('keeps its name when the label is hidden', () => {
    render(<SegmentedControl label="Format" hideLabel choices={CHOICES} value="tall" onValueChange={() => {}} />);
    expect(screen.getByText('Format').className).toContain('sr-only');
    expect(screen.getByRole('radiogroup', { name: 'Format' })).toBeTruthy();
  });

  it('forwards refs, props and classes', () => {
    const ref = createRef<HTMLDivElement>();
    render(<SegmentedControl ref={ref} id="format" className="ml-auto" label="Format" choices={CHOICES} value="tall" onValueChange={() => {}} />);
    expect(ref.current?.id).toBe('format');
    expect(ref.current?.className).toContain('ml-auto');
    expect(ref.current?.dataset.slot).toBe('segmented-control');
  });
});
