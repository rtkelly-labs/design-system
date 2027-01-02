import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Calendar } from './calendar';
import { LocaleProvider } from './LocaleProvider';

// `calendar.model.test.tsx` covers which day the keyboard moves to. These are what the days say and take.
const base = { locale: 'en-GB', today: '2026-03-12', onChoose: () => {} };
const day = (name: string) => screen.getByRole('button', { name });

describe('Calendar', () => {
  it('is a grid named by its month, with the days of the week from Monday', () => {
    render(<Calendar {...base} value="2026-03-18" />);
    expect(screen.getByRole('grid', { name: 'March 2026' })).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((head) => head.getAttribute('abbr'))).toEqual(
      ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    );
  });

  it('follows the page\'s locale, and its own before it', () => {
    const { rerender } = render(<LocaleProvider locale="de-DE"><Calendar {...base} locale={undefined} value="2026-03-18" /></LocaleProvider>);
    expect(screen.getByRole('grid', { name: 'März 2026' })).toBeTruthy();
    expect(screen.getAllByRole('columnheader')[0]!.getAttribute('abbr')).toBe('Montag');
    expect(day('Mittwoch, 18. März 2026')).toBeTruthy();
    rerender(<LocaleProvider locale="de-DE"><Calendar {...base} value="2026-03-18" /></LocaleProvider>);
    expect(screen.getByRole('grid', { name: 'March 2026' })).toBeTruthy();
  });

  it('marks today, and selects the chosen day only', () => {
    render(<Calendar {...base} value="2026-03-18" />);
    expect(day('Thursday, 12 March 2026').getAttribute('aria-current')).toBe('date');
    expect(screen.getAllByRole('gridcell', { selected: true }).map((cell) => cell.textContent)).toEqual(['18']);
  });

  it('says which days are the ends of a range, and selects those between', () => {
    render(<Calendar {...base} value={['2026-03-10', '2026-03-12']} />);
    expect(screen.getByRole('grid').getAttribute('aria-multiselectable')).toBe('true');
    expect(day('Tuesday, 10 March 2026, first day')).toBeTruthy();
    expect(day('Thursday, 12 March 2026, last day')).toBeTruthy();
    expect(screen.getAllByRole('gridcell', { selected: true }).map((cell) => cell.textContent)).toEqual(['10', '11', '12']);
  });

  it('draws a half-chosen range to the day under the pointer, on either side', () => {
    render(<Calendar {...base} value={['', '']} anchor="2026-03-12" />);
    fireEvent.mouseEnter(day('Tuesday, 10 March 2026'));
    expect(screen.getAllByRole('gridcell', { selected: true }).map((cell) => cell.textContent)).toEqual(['10', '11', '12']);
    fireEvent.mouseEnter(day('Friday, 13 March 2026'));
    expect(screen.getAllByRole('gridcell', { selected: true }).map((cell) => cell.textContent)).toEqual(['12', '13']);
  });

  it('gives the day that is pressed, and refuses one that is taken or outside the limits', () => {
    const onChoose = vi.fn();
    render(<Calendar {...base} value="2026-03-18" min="2026-03-05" isDateDisabled={(each) => each === '2026-03-17'} onChoose={onChoose} />);
    for (const taken of ['Tuesday, 17 March 2026', 'Wednesday, 4 March 2026']) {
      expect(day(taken).getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(day(taken));
    }
    expect(onChoose).not.toHaveBeenCalled();
    fireEvent.click(day('Friday, 20 March 2026'));
    expect(onChoose.mock.calls).toEqual([['2026-03-20']]);
  });

  it('turns to the next month, and stops where no day can be chosen', () => {
    render(<Calendar {...base} value="2026-03-18" min="2026-03-05" max="2026-04-10" />);
    expect(screen.getByRole('button', { name: 'Previous month' }).getAttribute('aria-disabled')).toBe('true');
    const next = screen.getByRole('button', { name: 'Next month' });
    next.focus();
    fireEvent.click(next);
    expect(screen.getByRole('grid', { name: 'April 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next month' }).getAttribute('aria-disabled')).toBe('true');
    // `disabled` would say so too, and a browser drops the focus of a button that gets it.
    expect(next.matches(':disabled')).toBe(false);
    expect(document.activeElement).toBe(next);
    fireEvent.click(next);
    expect(screen.getByRole('grid', { name: 'April 2026' })).toBeTruthy();
  });

  it('passes a ref, a class and attributes to its frame', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Calendar {...base} ref={ref} value="" className="gap-4" id="calendar" />);
    expect(ref.current?.id).toBe('calendar');
    expect(ref.current?.className).toContain('gap-4');
  });
});
