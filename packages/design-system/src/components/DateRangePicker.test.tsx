import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DateRangePicker } from './DateRangePicker';
import type { DateRangePickerProps } from './DateRangePicker';

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const from = () => screen.getByLabelText<HTMLInputElement>('From');
const to = () => screen.getByLabelText<HTMLInputElement>('To');
const day = (name: RegExp) => screen.getByRole('button', { name });
const selected = () => screen.getAllByRole('gridcell').filter((cell) => cell.getAttribute('aria-selected') === 'true').map((cell) => cell.textContent);
const Away = (props: Partial<DateRangePickerProps>) => <DateRangePicker label="Away" names={['from', 'to']} locale="en-GB" today="2026-03-11" {...props} />;

async function click(target: Element) {
  await act(async () => {
    fireEvent.click(target);
    await settle();
  });
}
const open = () => click(screen.getByRole('button', { name: 'Choose the days' }));

describe('DateRangePicker', () => {
  it('is two dates in a named group, described by its error', () => {
    render(<Away error="Twenty days at most" defaultValue={['2026-03-02', '2026-03-30']} />);
    const group = screen.getByRole('group', { name: 'Away' });
    expect(group.contains(from()) && group.contains(to())).toBe(true);
    expect(document.getElementById(group.getAttribute('aria-describedby')!)?.textContent).toBe('Twenty days at most');
    expect(from().getAttribute('aria-invalid')).toBe('true');
    expect(to().min).toBe('2026-03-02');
  });

  it('gives both days when either is typed, and submits each under its name', () => {
    const onValueChange = vi.fn();
    render(<form data-testid="form"><Away onValueChange={onValueChange} /></form>);
    fireEvent.change(from(), { target: { value: '2026-03-09' } });
    fireEvent.change(to(), { target: { value: '2026-03-13' } });
    expect(onValueChange.mock.calls).toEqual([[['2026-03-09', '']], [['2026-03-09', '2026-03-13']]]);
    const data = new FormData(screen.getByTestId<HTMLFormElement>('form'));
    expect([data.get('from'), data.get('to')]).toEqual(['2026-03-09', '2026-03-13']);
  });

  it('takes the two ends in either order, and says nothing until it has both', async () => {
    const onValueChange = vi.fn();
    render(<Away onValueChange={onValueChange} />);
    await open();
    await click(day(/18 March 2026/));
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.mouseEnter(day(/16 March 2026/));
    expect(selected()).toEqual(['16', '17', '18']);
    await click(day(/16 March 2026/));
    expect(onValueChange.mock.calls).toEqual([[['2026-03-16', '2026-03-18']]]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is chosen from the keyboard, and drawn as it goes', async () => {
    render(<Away />);
    await open();
    const press = async (key: string) => act(async () => { fireEvent.keyDown(document.activeElement!, { key }); await settle(); });
    await click(document.activeElement!);
    await press('ArrowDown');
    expect(selected()).toEqual(['11', '12', '13', '14', '15', '16', '17', '18']);
    await click(document.activeElement!);
    expect([from().value, to().value]).toEqual(['2026-03-11', '2026-03-18']);
  });

  it('forgets a first press when it is closed without a second', async () => {
    render(<Away defaultValue={['2026-03-02', '2026-03-03']} />);
    await open();
    await click(day(/18 March 2026/));
    await act(async () => { fireEvent.keyDown(document.activeElement!, { key: 'Escape' }); await settle(); });
    expect([from().value, to().value]).toEqual(['2026-03-02', '2026-03-03']);
    await open();
    expect(selected()).toEqual(['2', '3']);
    expect(day(/2 March 2026, first day/)).toBeDefined();
  });

  it.each([{ disabled: true }, { readOnly: true }])('closes the calendar when it is locked, and forgets a first press: %o', async (lock) => {
    const { rerender } = render(<Away />);
    await open();
    await click(day(/18 March 2026/));
    await act(async () => { rerender(<Away {...lock} />); await settle(); });
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => { rerender(<Away />); await settle(); });
    expect(screen.queryByRole('dialog')).toBeNull();
    await open();
    expect(selected()).toEqual([]);
  });

  it('opens nothing when it is disabled', () => {
    render(<Away disabled />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Choose the days' }).disabled).toBe(true);
    expect(from().disabled && to().disabled).toBe(true);
  });
});
