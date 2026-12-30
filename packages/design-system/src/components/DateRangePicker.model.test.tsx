import { act, fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { DateTimePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import type { DateRange } from './DateRangePicker';

/**
 * The two pickers that take more than a day, against a model of what the reader has said so far.
 *
 * A range is said in two presses, a day and a time in two controls, and both can also be typed, in
 * any order and with the calendar open. The model keeps the answer and the half of one. Days are
 * plain numbers in March 2026 here. `calendar.model.test.tsx` has the sums.
 */

// Each step waits for Base UI to open or close, which makes a sequence slow, so there are few.
const NUM_RUNS = Math.max(1, Math.round(Number(process.env.FC_NUM_RUNS ?? 30) / 3));
const TIMEOUT = Math.max(20_000, NUM_RUNS * 1500);
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

const march = (day: number) => `2026-03-${String(day).padStart(2, '0')}`;
const anyDay = fc.integer({ min: 1, max: 31 });
const limits = fc.option(fc.tuple(anyDay, anyDay).map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const), { nil: undefined });
const dayButton = (day: number) => document.querySelector<HTMLElement>(`[data-slot="date-picker-day"][aria-label*=" ${day} March 2026"]`)!;
const isOpen = () => screen.queryByRole('dialog') !== null && screen.getByRole('dialog').hasAttribute('data-open');
const selected = () =>
  [...document.querySelectorAll('td[aria-selected="true"] [data-slot="date-picker-day"]')].map((day) => day.getAttribute('aria-label')!).filter((label) => label.includes('March')).map((label) => Number(/(\d+) March/.exec(label)![1]));
const spread = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => Math.min(from, to) + index);

type Step =
  | { do: 'open or close' | 'escape' }
  | { do: 'lock or unlock'; how: 'disabled' | 'readOnly' }
  | { do: 'press' | 'point at'; day: number }
  | { do: 'type'; end: 0 | 1; day: number | null }
  | { do: 'time'; time: string | null };

const shared: { weight: number; arbitrary: fc.Arbitrary<Step> }[] = [
  { weight: 3, arbitrary: fc.record({ do: fc.constantFrom('open or close' as const, 'open or close' as const, 'escape' as const) }) },
  { weight: 1, arbitrary: fc.record({ do: fc.constant('lock or unlock' as const), how: fc.constantFrom('disabled' as const, 'readOnly' as const) }) },
  { weight: 7, arbitrary: fc.record({ do: fc.constantFrom('press' as const, 'press' as const, 'point at' as const), day: anyDay }) },
  { weight: 2, arbitrary: fc.record({ do: fc.constant('type' as const), end: fc.constantFrom(0 as const, 1 as const), day: fc.option(anyDay, { nil: null, freq: 3 }) }) },
];
const time = fc.tuple(fc.nat(23), fc.nat(59)).map((parts) => parts.map((part) => String(part).padStart(2, '0')).join(':'));

describe('DateRangePicker model', () => {
  it.each(['uncontrolled', 'controlled'] as const)('has the ends in order, says nothing of half a range, and forgets it on closing (%s)', async (owned) => {
    await fc.assert(
      fc.asyncProperty(limits, fc.integer({ min: 0, max: 6 }), fc.array(fc.oneof(...shared), { minLength: 2, maxLength: 14 }), async (bounds, closedOn, steps) => {
        const said: DateRange[] = [];
        // 1 March 2026 is a Sunday.
        const allowed = (day: number) => (!bounds || (day >= bounds[0] && day <= bounds[1])) && (day - 1) % 7 !== closedOn;
        function Harness({ lock }: { lock?: 'disabled' | 'readOnly' }) {
          const [value, setValue] = useState<DateRange>(['', '']);
          return (
            <DateRangePicker
              label="Away"
              locale="en-GB"
              today={march(11)}
              min={bounds && march(bounds[0])}
              max={bounds && march(bounds[1])}
              isDateDisabled={(day) => new Date(`${day}T00:00:00Z`).getUTCDay() === closedOn}
              {...(owned === 'controlled' && { value })}
              {...(lock && { [lock]: true })}
              onValueChange={(next) => { said.push(next); setValue(next); }}
            />
          );
        }
        const { rerender, unmount } = render(<Harness />);
        const ends = () => [screen.getByLabelText<HTMLInputElement>('From'), screen.getByLabelText<HTMLInputElement>('To')] as const;
        const model = { open: false, value: ['', ''] as [string, string], half: null as number | null, point: null as number | null, said: 0, locked: false };
        try {
          for (const step of steps) {
            if (step.do === 'open or close') {
              fireEvent.click(screen.getByRole('button', { name: 'Choose the days' }));
              model.open = !model.open && !model.locked;
              model.half = null;
            } else if (step.do === 'lock or unlock') {
              model.locked = !model.locked;
              rerender(<Harness lock={model.locked ? step.how : undefined} />);
              model.open = false;
              model.half = null;
            } else if (step.do === 'escape') {
              if (!model.open) continue;
              fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
              model.open = false;
              model.half = null;
            } else if (step.do === 'type') {
              if (model.locked) continue;
              const text = step.day === null ? '' : march(step.day);
              if (model.value[step.end] !== text) {
                model.value[step.end] = text;
                model.said += 1;
              }
              fireEvent.change(ends()[step.end], { target: { value: text } });
            } else if (step.do === 'press' || step.do === 'point at') {
              const button = model.open ? dayButton(step.day) : null;
              if (!button) continue;
              fireEvent.mouseEnter(button);
              model.point = step.day;
              if (step.do === 'press') {
                fireEvent.click(button);
                if (allowed(step.day)) {
                  if (model.half === null) model.half = step.day;
                  else {
                    model.value = [march(Math.min(model.half, step.day)), march(Math.max(model.half, step.day))];
                    model.said += 1;
                    model.half = null;
                    model.open = false;
                  }
                } else if (bounds) {
                  // Focus, and so the end being drawn to, stops at the limit.
                  model.point = Math.min(Math.max(step.day, bounds[0]), bounds[1]);
                }
              }
            } else continue;
            await settle();

            expect(isOpen()).toBe(model.open);
            expect(ends().map((end) => end.value)).toEqual(model.value);
            expect(said).toHaveLength(model.said);
            if (model.said > 0) expect(said.at(-1)).toEqual(model.value);
            if (model.open && document.querySelector('[data-slot="date-picker-month"]')?.textContent === 'March 2026') {
              const [first, last] = model.value.map((text) => (text ? Number(text.slice(-2)) : null)) as [number | null, number | null];
              const drawn = model.half !== null ? spread(model.half, model.point!) : first !== null && last !== null && first <= last ? spread(first, last) : [first, last].filter((day) => day !== null).sort((a, b) => a - b);
              expect(selected(), 'the days marked in the calendar').toEqual([...new Set(drawn)]);
            }
          }
        } finally {
          unmount();
          await settle();
        }
      }),
      { numRuns: NUM_RUNS, verbose: true },
    );
  }, TIMEOUT);
});

describe('DateTimePicker model', () => {
  it('has a day and a time or neither, and a pick is inside the limits', async () => {
    const withTime = fc.oneof(...shared, { weight: 3, arbitrary: fc.record({ do: fc.constant('time' as const), time: fc.option(time, { nil: null, freq: 5 }) }) });
    await fc.assert(
      fc.asyncProperty(fc.option(fc.tuple(anyDay, time, anyDay, time), { nil: undefined }), fc.array(withTime, { minLength: 2, maxLength: 14 }), async (bounds, steps) => {
        const [min, max] = bounds ? [`${march(bounds[0])}T${bounds[1]}`, `${march(bounds[2])}T${bounds[3]}`].sort() as [string, string] : [undefined, undefined];
        const said: string[] = [];
        const picker = (lock?: 'disabled' | 'readOnly') => (
          <DateTimePicker label="Goes live" locale="en-GB" today={march(11)} min={min} max={max} onValueChange={(next) => said.push(next)} {...(lock && { [lock]: true })} />
        );
        const { rerender, unmount } = render(picker());
        const field = () => document.querySelector<HTMLInputElement>('[data-slot="date-time-picker"] input')!;
        const nearest = (value: string) => (min && value < min ? min : max && value > max ? max : value);
        const model = { open: false, value: '', locked: false };
        try {
          for (const step of steps) {
            if (step.do === 'open or close') {
              fireEvent.click(screen.getByRole('button', { name: 'Choose a date and time' }));
              model.open = !model.open && !model.locked;
            } else if (step.do === 'lock or unlock') {
              model.locked = !model.locked;
              rerender(picker(model.locked ? step.how : undefined));
              model.open = false;
            } else if (step.do === 'escape') {
              if (!model.open) continue;
              fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
              model.open = false;
            } else if (step.do === 'type') {
              if (model.locked) continue;
              model.value = step.day === null ? '' : `${march(step.day)}T10:15`;
              fireEvent.change(field(), { target: { value: model.value } });
            } else if (step.do === 'time') {
              if (!model.open) continue;
              const input = screen.getByLabelText<HTMLInputElement>('Time');
              expect(input.disabled, 'there is no time of no day').toBe(model.value === '');
              if (input.disabled) continue;
              fireEvent.change(input, { target: { value: step.time ?? '' } });
              if (step.time) model.value = nearest(`${model.value.slice(0, 10)}T${step.time}`);
            } else if (step.do === 'press') {
              const button = model.open ? dayButton(step.day) : null;
              if (!button) continue;
              fireEvent.click(button);
              const day = march(step.day);
              if (!min || !max || (day >= min.slice(0, 10) && day <= max.slice(0, 10))) model.value = nearest(`${day}T${model.value.slice(11) || '09:00'}`);
            } else continue;
            await settle();

            expect(isOpen()).toBe(model.open);
            expect(field().value).toBe(model.value);
            if (said.length > 0) expect(said.at(-1)).toBe(model.value);
            if (model.open) expect(screen.getByLabelText<HTMLInputElement>('Time').value, 'the time under the calendar').toBe(model.value.slice(11));
          }
        } finally {
          unmount();
          await settle();
        }
      }),
      { numRuns: NUM_RUNS, verbose: true },
    );
  }, TIMEOUT);
});
