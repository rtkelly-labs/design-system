import { describe, expect, it } from 'vitest';
import { addDays, addMonths, clampDate, formatDate, isCalendarDate, monthWeeks, startOfWeek, todayHere } from './calendarDate';

describe('calendarDate', () => {
  it('knows a day there is from one there is not', () => {
    expect(isCalendarDate('2028-02-29')).toBe(true);
    for (const wrong of ['2026-02-29', '2026-13-01', '2026-1-1', '', 'soon']) expect(isCalendarDate(wrong)).toBe(false);
  });

  it('moves by days over the ends of months, years and clock changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });

  it('keeps the date between months, or stops at the last day of a shorter one', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('does not take a half-typed year for one in the 1900s', () => {
    expect(isCalendarDate('0020-05-01')).toBe(true);
    expect(addDays('0020-05-01', 1)).toBe('0020-05-02');
  });

  it('starts a week on the day it is told to', () => {
    expect(startOfWeek('2026-03-11', 1)).toBe('2026-03-09');
    expect(startOfWeek('2026-03-11', 0)).toBe('2026-03-08');
    expect(startOfWeek('2026-03-08', 1)).toBe('2026-03-02');
  });

  it('draws a month in whole weeks that hold every day of it', () => {
    const march = monthWeeks('2026-03-11', 1);
    expect(march).toHaveLength(6);
    expect(march[0]![0]).toBe('2026-02-23');
    expect(march.at(-1)!.at(-1)).toBe('2026-04-05');
    // Four weeks exactly: February 2027 starts on a Monday.
    expect(monthWeeks('2027-02-10', 1)).toHaveLength(4);
  });

  it('draws the last month of four digits, and goes no further', () => {
    for (const weekStartsOn of [0, 1, 5]) {
      const days = monthWeeks('9999-12-31', weekStartsOn).flat();
      expect(days).toContain('9999-12-01');
      expect(days).toContain('9999-12-31');
      expect(new Set(days).size).toBe(days.length);
    }
    expect(clampDate(addMonths('9999-12-05', 1))).toBe('9999-12-31');
    expect(clampDate(addDays('9999-12-31', 1), undefined, '2030-01-01')).toBe('2030-01-01');
  });

  it('stops at the first day a field can hold, and does not come round to the last', () => {
    expect(clampDate(addDays('0001-01-01', -1))).toBe('0001-01-01');
    expect(clampDate(addMonths('0001-01-01', -13))).toBe('0001-01-01');
  });

  it('keeps a day inside the limits', () => {
    expect(clampDate('2026-01-01', '2026-02-01', '2026-03-01')).toBe('2026-02-01');
    expect(clampDate('2026-04-01', '2026-02-01', '2026-03-01')).toBe('2026-03-01');
    expect(clampDate('2026-04-01')).toBe('2026-04-01');
  });

  it('takes today from the clock on the wall, and writes a day as itself in any zone', () => {
    expect(todayHere(new Date(2026, 2, 11, 23, 59))).toBe('2026-03-11');
    expect(todayHere(new Date(2026, 2, 11, 0, 1))).toBe('2026-03-11');
    expect(formatDate('2026-03-11', { dateStyle: 'long' }, 'en-GB')).toBe('11 March 2026');
  });
});
