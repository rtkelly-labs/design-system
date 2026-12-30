import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RangeSlider, Slider } from './Slider';

async function press(target: Element, key: string) {
  await act(async () => {
    fireEvent.keyDown(target, { key });
  });
}

const thumb = () => screen.getByRole('slider') as HTMLInputElement;

describe('Slider', () => {
  it('draws its thumb and fill before any script has run', () => {
    const markup = renderToStaticMarkup(<Slider label="Sample rate" defaultValue={25} />);
    expect(markup).toContain('data-slot="slider-thumb"');
    expect(markup).not.toContain('visibility:hidden');
  });

  it('is a slider named by its label and described by its helper text', () => {
    render(<Slider label="Sample rate" helperText="Share kept" defaultValue={25} />);
    const described = thumb().getAttribute('aria-describedby') ?? '';
    expect(screen.getByRole('slider', { name: 'Sample rate' })).toBe(thumb());
    expect(described.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')).toContain('Share kept');
  });

  it('is invalid with an error, and is described by it', () => {
    render(<Slider label="Sample rate" error="Too high" defaultValue={90} />);
    expect(thumb().getAttribute('aria-invalid')).toBe('true');
    const described = thumb().getAttribute('aria-describedby') ?? '';
    expect(described.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')).toContain('Too high');
  });

  it('takes its name from aria-label when there is no label', () => {
    render(<Slider aria-label="Volume" />);
    expect(screen.getByRole('slider', { name: 'Volume' })).toBeDefined();
  });

  it('moves by step and largeStep, and gives the value alone', async () => {
    const onValueChange = vi.fn();
    render(<Slider label="Rate" defaultValue={20} step={5} largeStep={25} onValueChange={onValueChange} />);
    await press(thumb(), 'ArrowRight');
    await press(thumb(), 'PageUp');
    expect(onValueChange.mock.calls).toEqual([[25], [50]]);
  });

  it('writes the value in the format it is given', () => {
    const { rerender } = render(<Slider label="Rate" defaultValue={0.25} max={1} step={0.01} locale="en-GB" format={{ style: 'percent' }} />);
    expect(document.querySelector('[data-slot="slider-value"]')?.textContent).toBe('25%');
    rerender(<Slider label="Rate" hideValue />);
    expect(document.querySelector('[data-slot="slider-value"]')).toBeNull();
  });

  it('submits its value, and not when disabled', () => {
    const { rerender } = render(<form data-testid="form"><Slider label="Rate" name="rate" defaultValue={30} /></form>);
    const data = () => new FormData(screen.getByTestId<HTMLFormElement>('form'));
    expect(data().get('rate')).toBe('30');
    rerender(<form data-testid="form"><Slider label="Rate" name="rate" defaultValue={30} disabled /></form>);
    expect(data().get('rate')).toBeNull();
  });
});

describe('RangeSlider', () => {
  it('names each end, and gives both on a change', async () => {
    const onValueChange = vi.fn();
    render(<RangeSlider label="Price" defaultValue={[10, 40]} thumbLabels={['From', 'To']} onValueChange={onValueChange} />);
    await press(screen.getByRole('slider', { name: 'To' }), 'ArrowRight');
    expect(onValueChange).toHaveBeenLastCalledWith([10, 41]);
    expect(screen.getByRole('group', { name: 'Price' })).toBeDefined();
  });

  it('starts at the whole range, and does not let one end pass the other', async () => {
    render(<RangeSlider label="Hours" max={24} />);
    const [low, high] = screen.getAllByRole('slider') as HTMLInputElement[];
    expect([low!.value, high!.value]).toEqual(['0', '24']);
    await press(low!, 'End');
    expect(Number(low!.value)).toBeLessThanOrEqual(Number(high!.value));
  });
});
