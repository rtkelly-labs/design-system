import { fireEvent, render, screen } from '@testing-library/react';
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

  it('takes its size from its row, as a button does', () => {
    render(<SegmentedControl label="Format" choices={CHOICES} value="tall" onValueChange={() => {}} />);
    expect(screen.getByRole('radiogroup').className).toContain('min-h-control');
    const choice = screen.getByRole('radio', { name: '4:5' }).className.split(' ');
    expect(choice).toEqual(expect.arrayContaining(['px-control', 'text-control']));
    expect(choice.filter((one) => /^(min-h|h|px)-\d|^text-control-/.test(one))).toEqual([]);
  });

  // jsdom cannot emulate forced colours; `tests/visual.spec.ts` measures the drawing.
  it('marks the current choice with a system colour in forced colours', () => {
    render(<SegmentedControl label="Format" choices={CHOICES} value="tall" onValueChange={() => {}} />);
    const chosen = screen.getByRole('radio', { name: '4:5' }).className;
    // Without this the browser's plate behind the word is the colour of the word.
    expect(screen.getByText('4:5').className).toContain('forced-colors:in-data-checked:forced-color-adjust-none');
    expect(chosen).toContain('forced-colors:data-checked:bg-[Highlight]');
    expect(chosen).toContain('forced-colors:data-checked:text-[HighlightText]');
  });
});
