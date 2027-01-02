import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Timeline, Event } from './Timeline';

describe('Timeline', () => {
  it('maps Markdown emphasis to current and upcoming states', () => {
    render(<Timeline><ul><li>09:00: done</li><li>10:00: <strong>now</strong></li><li>11:00: <em>next</em></li></ul></Timeline>);
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '●09:00 done, done',
      '●10:00 now, happening now',
      '○11:00 next, still to come',
    ]);
  });

  it('says no state when every event has happened, since the marks are all alike', () => {
    render(<Timeline events={[{ date: '14:02', label: 'Degraded' }, { date: '14:20', label: 'Recovered' }]} />);
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['●14:02 Degraded', '●14:20 Recovered']);
  });

  it('accepts explicit Event items', () => {
    render(<Timeline><Event date="Mar 18" state="done">deployed</Event></Timeline>);
    expect(screen.getByText('deployed')).toBeTruthy();
    expect(screen.getByText(/1 timeline event/)).toBeTruthy();
  });

  it.each([
    ['after', ({ label, state }: { label: string; state: string }) => `${label} (${state})`, 'Umzug (now)'],
    ['before', ({ label, state }: { label: string; state: string }) => `${state}: ${label}`, 'now: Umzug'],
    ['without', ({ state }: { state: string }) => state, 'Umzug now'],
  ])('writes an event as its message does, with the state %s the label', (_, event, text) => {
    render(<Timeline labels={{ event }} events={[{ date: '10:00', label: 'Umzug', state: 'now' }]} />);
    expect(screen.getByRole('listitem').textContent).toBe(`●10:00 ${text}`);
  });
});
