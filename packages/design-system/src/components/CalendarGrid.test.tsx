import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarGrid } from './CalendarGrid';

const days = [{ date: '2026-05-11', value: 4 }, { date: '2026-05-12', value: 9 }, { date: '2026-05-19', value: 6 }];

describe('CalendarGrid', () => {
  it('reads out the day itself, and not the day its week starts on', () => {
    render(<CalendarGrid label="Deploys" days={days} />);
    screen.getByRole('grid', { name: 'Deploys', description: '7 rows by 2 columns. Highest: Tue, May 12, 2026: 9.' });
    screen.getByRole('gridcell', { name: 'Tue, May 19, 2026: 6' });
    screen.getByRole('gridcell', { name: 'Wed, May 13, 2026: no data' });
  });
  it('can start the week on a Sunday', () => {
    render(<CalendarGrid label="Deploys" days={days} weekStartsOn={0} />);
    expect(screen.getAllByRole('rowheader')[0]!.textContent).toBe('Sun');
  });
  it('gives the day that is picked', () => {
    const onDaySelect = vi.fn();
    render(<CalendarGrid label="Deploys" days={days} onDaySelect={onDaySelect} />);
    fireEvent.click(screen.getByRole('gridcell', { name: /May 19/ }));
    expect(onDaySelect).toHaveBeenCalledWith('2026-05-19');
  });
  it('says when there are no days', () => {
    render(<CalendarGrid label="Deploys" days={[]} />);
    screen.getByText('No data to show.');
  });
});
