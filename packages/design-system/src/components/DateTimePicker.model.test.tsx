import { fireEvent, render } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DateTimePicker } from './DatePicker';

/**
 * DateTimePicker against a model that counts minutes.
 *
 * A moment here is minutes since the start of March 2026, so which of two comes first is a matter
 * of numbers, where the component compares text. A limit can have a time or not: with none, all of
 * its day is allowed.
 */

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 30);
const TIMEOUT = Math.max(10_000, NUM_RUNS * 250);
const DAY = 24 * 60;

const two = (number: number) => String(number).padStart(2, '0');
const dayText = (moment: number) => `2026-03-${two(Math.floor(moment / DAY) + 1)}`;
const timeText = (moment: number) => `${two(Math.floor((moment % DAY) / 60))}:${two(moment % 60)}`;
const text = (moment: number) => `${dayText(moment)}T${timeText(moment)}`;

/** The first and last minute of a day as often as any other, since that is where a limit goes wrong. */
const minute = fc.oneof(fc.constantFrom(0, 1, DAY - 1), fc.nat(DAY - 1));
const moment = fc.tuple(fc.integer({ min: 9, max: 14 }), minute).map(([day, at]) => day * DAY + at);
const limit = fc.option(fc.record({ at: moment, timed: fc.boolean() }), { nil: undefined });
const step = fc.oneof(
  fc.record({ do: fc.constant('press the day' as const), day: fc.integer({ min: 8, max: 15 }) }),
  fc.record({ do: fc.constant('set the time' as const), at: minute }),
);

describe('DateTimePicker model', () => {
  it('gives a day with a time, inside the limits, whatever is pressed', async () => {
    await fc.assert(
      fc.property(limit, limit, minute, fc.array(step, { minLength: 1, maxLength: 6 }), (one, other, usual, steps) => {
        const [min, max] = one && other && one.at > other.at ? [other, one] : [one, other];
        const given = (which: typeof min) => which && (which.timed ? text(which.at) : dayText(which.at));
        const low = min ? (min.timed ? min.at : min.at - (min.at % DAY)) : -Infinity;
        const high = max ? (max.timed ? max.at : max.at - (max.at % DAY) + DAY - 1) : Infinity;
        fc.pre(low <= high);

        const { container, unmount } = render(
          <DateTimePicker label="Goes live" locale="en-GB" today="2026-03-12" defaultOpen defaultTime={timeText(usual)} min={given(min)} max={given(max)} />,
        );
        try {
          const field = container.querySelector('input')!;
          const popup = document.querySelector('[data-slot="date-picker-popup"]')!;
          let value: number | undefined;
          for (const now of steps) {
            if (now.do === 'press the day') {
              fireEvent.click(popup.querySelector(`[aria-label*=" ${now.day + 1} March 2026"]`)!);
              const allowed = now.day >= Math.floor(low / DAY) && now.day <= Math.floor(high / DAY);
              if (allowed) value = now.day * DAY + (value === undefined ? usual : value % DAY);
            } else {
              const time = popup.querySelector<HTMLInputElement>('[aria-label="Time"]')!;
              expect(time.disabled, 'there is no time of no day').toBe(value === undefined);
              if (value === undefined) continue;
              fireEvent.change(time, { target: { value: timeText(now.at) } });
              value = value - (value % DAY) + now.at;
            }
            if (value !== undefined) value = Math.min(Math.max(value, low), high);
            expect(field.value).toBe(value === undefined ? '' : text(value));
            expect(field.checkValidity(), 'the browser takes what was picked').toBe(true);
          }
        } finally {
          unmount();
        }
      }),
      { numRuns: NUM_RUNS, verbose: true },
    );
  }, TIMEOUT);
});
