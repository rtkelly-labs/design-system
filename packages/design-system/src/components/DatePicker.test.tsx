import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DatePicker } from './DatePicker';
import type { DatePickerProps } from './DatePicker';

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const field = () => document.querySelector<HTMLInputElement>('[data-slot="date-picker-input"]')!;
const button = () => screen.getByRole('button', { name: 'Choose a date' });
const month = () => document.querySelector('[data-slot="date-picker-month"]')?.textContent;
const day = (name: string | RegExp) => screen.getByRole('button', { name });
const focused = () => document.activeElement?.getAttribute('aria-label');

function Start(props: Partial<DatePickerProps>) {
  return <DatePicker label="Starts on" name="start" locale="en-GB" today="2026-03-11" {...props} />;
}

async function click(target: Element) {
  await act(async () => {
    fireEvent.click(target);
    await settle();
  });
}
async function press(key: string, options: KeyboardEventInit = {}) {
  await act(async () => {
    fireEvent.keyDown(document.activeElement!, { key, ...options });
    await settle();
  });
}

describe('DatePicker', () => {
  it('is the browser’s date field, named by its label and described by its error', () => {
    render(<Start error="Too soon" min="2026-01-01" />);
    expect(screen.getByLabelText('Starts on')).toBe(field());
    expect(field().type).toBe('date');
    expect(field().min).toBe('2026-01-01');
    expect(field().getAttribute('aria-invalid')).toBe('true');
  });

  it('gives what is typed, and submits it', () => {
    const onValueChange = vi.fn();
    render(<form data-testid="form"><Start onValueChange={onValueChange} /></form>);
    fireEvent.input(field(), { target: { value: '2026-04-02' } });
    expect(onValueChange.mock.calls).toEqual([['2026-04-02']]);
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).get('start')).toBe('2026-04-02');
  });

  it('opens on the chosen day, and on today with none', async () => {
    const { unmount } = render(<Start defaultValue="2026-05-20" />);
    await click(button());
    expect(month()).toBe('May 2026');
    expect(focused()).toMatch(/^Wednesday,? 20 May 2026$/);
    expect(document.activeElement?.closest('[role="gridcell"]')?.getAttribute('aria-selected')).toBe('true');
    unmount();

    render(<Start />);
    await click(button());
    expect(month()).toBe('March 2026');
    expect(document.activeElement?.getAttribute('aria-current')).toBe('date');
  });

  it('chooses a day, closes, and gives focus back', async () => {
    const onValueChange = vi.fn();
    render(<Start onValueChange={onValueChange} />);
    await click(button());
    await click(day(/18 March 2026/));
    expect(onValueChange.mock.calls).toEqual([['2026-03-18']]);
    expect(field().value).toBe('2026-03-18');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it('opens from the field with Alt and the down arrow', async () => {
    render(<Start />);
    field().focus();
    await press('ArrowDown', { altKey: true });
    expect(screen.getByRole('grid', { name: 'March 2026' })).toBeDefined();
  });

  it('moves by day, week, month and year from the keyboard', async () => {
    render(<Start defaultValue="2026-03-11" />);
    await click(button());
    const at = async (key: string, expected: RegExp, options?: KeyboardEventInit) => {
      await press(key, options);
      expect(focused()).toMatch(expected);
    };
    await at('ArrowRight', /12 March 2026/);
    await at('ArrowDown', /19 March 2026/);
    await at('Home', /16 March 2026/);
    await at('End', /22 March 2026/);
    await at('PageDown', /22 April 2026/);
    await at('PageUp', /22 April 2025/, { shiftKey: true });
    expect(month()).toBe('April 2025');
    // One tab stop, wherever it has gone.
    expect(document.querySelectorAll('[data-slot="date-picker-day"][tabindex="0"]')).toHaveLength(1);
  });

  it('keeps to min and max, and does not choose a day that is taken', async () => {
    const onValueChange = vi.fn();
    render(<Start min="2026-03-10" max="2026-03-20" isDateDisabled={(date) => date === '2026-03-12'} onValueChange={onValueChange} />);
    await click(button());
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous month' }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next month' }).disabled).toBe(true);
    await press('ArrowUp');
    expect(focused()).toMatch(/10 March/);
    for (const taken of [/ 12 March 2026/, / 9 March 2026/, / 21 March 2026/]) {
      expect(day(taken).getAttribute('aria-disabled')).toBe('true');
      await click(day(taken));
    }
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('opens on a day that means never', async () => {
    render(<Start defaultValue="9999-12-31" />);
    await click(button());
    expect(month()).toBe('December 9999');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next month' }).disabled).toBe(true);
    expect(day(/ 1 January 10000/).getAttribute('aria-disabled')).toBe('true');
    await press('ArrowRight');
    expect(focused()).toMatch(/31 December 9999/);
  });

  it('leaves a tap to the phone’s own picker, and refuses the browser’s for a mouse', () => {
    render(<Start />);
    const press = (pointerType: string) => fireEvent(field(), Object.assign(new MouseEvent('click', { bubbles: true, cancelable: true }), { pointerType }));
    expect(press('touch')).toBe(true);
    expect(press('mouse')).toBe(false);
  });

  it('starts the week on Monday, or on the day it is told to', async () => {
    render(<Start weekStartsOn={0} defaultOpen />);
    expect(screen.getAllByRole('columnheader')[0]!.textContent).toBe('Sun');
  });

  it('opens nothing when it is disabled', () => {
    render(<Start disabled />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Choose a date' }).disabled).toBe(true);
  });

  it('goes on from a taken day that was pressed', async () => {
    const onValueChange = vi.fn();
    render(<Start isDateDisabled={(date) => date === '2026-03-19'} onValueChange={onValueChange} />);
    await click(button());
    await click(day(/19 March 2026/));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(focused()).toMatch(/19 March 2026/);
    await press('ArrowRight');
    expect(focused()).toMatch(/20 March 2026/);
  });

  it.each([{ disabled: true }, { readOnly: true }])('closes the calendar when it is locked, and leaves it closed: %o', async (lock) => {
    const { rerender } = render(<Start />);
    await click(button());
    expect(month()).toBe('March 2026');
    await act(async () => { rerender(<Start {...lock} />); await settle(); });
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => { rerender(<Start />); await settle(); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
