import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DatePicker, DateTimePicker } from './DatePicker';
import type { DatePickerProps, DateTimePickerProps } from './DatePicker';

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

  it('gives focus back as it closes, not once it has faded out', async () => {
    render(<Start />);
    await click(button());
    fireEvent.click(day('Friday, 13 March 2026'));
    expect(document.activeElement).toBe(button());
  });

  it('opens from the field with Alt and the down arrow', async () => {
    render(<Start />);
    field().focus();
    await press('ArrowDown', { altKey: true });
    expect(screen.getByRole('grid', { name: 'March 2026' })).toBeDefined();
  });

  it('goes to the next day with the left arrow, right to left', async () => {
    // jsdom does not take `direction` from `dir`. On the body, because the calendar opens in a portal.
    document.body.style.direction = 'rtl';
    try {
      render(<Start defaultValue="2026-03-11" />);
      await click(button());
      await press('ArrowLeft');
      expect(focused()).toMatch(/12 March 2026/);
      await press('ArrowRight');
      expect(focused()).toMatch(/11 March 2026/);
    } finally {
      document.body.style.direction = '';
    }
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

describe('DateTimePicker', () => {
  const at = () => document.querySelector<HTMLInputElement>('[data-slot="date-time-picker"] input')!;
  const time = () => screen.getByLabelText<HTMLInputElement>('Time');
  const Live = (props: Partial<DateTimePickerProps>) => <DateTimePicker label="Goes live" name="live" locale="en-GB" today="2026-03-11" {...props} />;
  const open = () => click(screen.getByRole('button', { name: 'Choose a date and time' }));

  it('is one field that holds both, typed or picked', async () => {
    const onValueChange = vi.fn();
    render(<form data-testid="form"><Live onValueChange={onValueChange} /></form>);
    expect(at().type).toBe('datetime-local');
    await open();
    expect(time().disabled).toBe(true);
    await click(day(/18 March 2026/));
    // Still open, for the time.
    fireEvent.change(time(), { target: { value: '14:30' } });
    expect(onValueChange.mock.calls).toEqual([['2026-03-18T09:00'], ['2026-03-18T14:30']]);
    await click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).get('live')).toBe('2026-03-18T14:30');
  });

  it('allows all of a day given as a limit with no time', async () => {
    const onValueChange = vi.fn();
    render(<Live min="2026-03-10" max="2026-03-20" onValueChange={onValueChange} />);
    expect([at().min, at().max]).toEqual(['2026-03-10T00:00', '2026-03-20T23:59']);
    await open();
    await click(day(/20 March 2026/));
    fireEvent.change(time(), { target: { value: '23:30' } });
    await click(day(/10 March 2026/));
    expect(onValueChange.mock.calls).toEqual([['2026-03-20T09:00'], ['2026-03-20T23:30'], ['2026-03-10T23:30']]);
  });

  it('keeps the time when another day is picked', async () => {
    render(<Live defaultValue="2026-03-18T17:45" />);
    await open();
    await click(day(/20 March 2026/));
    expect(at().value).toBe('2026-03-20T17:45');
  });

  it('moves a pick to the nearest time allowed', async () => {
    render(<Live min="2026-03-11T15:00" max="2026-03-20T08:00" />);
    await open();
    await click(day(/11 March 2026/));
    expect(at().value).toBe('2026-03-11T15:00');
    await click(day(/20 March 2026/));
    expect(at().value).toBe('2026-03-20T08:00');
    expect(day(/21 March 2026/).getAttribute('aria-disabled')).toBe('true');
  });
});
