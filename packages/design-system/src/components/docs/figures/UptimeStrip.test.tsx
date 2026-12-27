import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UptimeStrip } from './UptimeStrip';

describe('UptimeStrip', () => {
  it('calculates uptime while excluding empty slots', () => {
    render(<UptimeStrip days="ok ok degraded down empty" from="Mar 1" to="Mar 5" />);
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByText(/50 percent uptime over 4 days, Mar 1 to Mar 5/)).toBeTruthy();
  });

  it('makes an outage the one mark in the danger colour, whatever the glyph set', () => {
    for (const glyphs of [undefined, 'bar', ['·', '█']] as const) {
      const { container, unmount } = render(<UptimeStrip days="ok degraded down empty" glyphs={glyphs} />);
      const marks = [...container.querySelectorAll('[data-slot="figure-tick"]')];
      expect(marks.map((mark) => mark.className.includes('bg-intent-danger'))).toEqual([false, false, true, false]);
      expect(marks[2].textContent).toBe('✕');
      expect(new Set(marks.map((mark) => mark.textContent)).size).toBe(4);
      unmount();
    }
  });

  it('says how many days were down, and names the empty mark only when there is one', () => {
    const { rerender } = render(<UptimeStrip days="ok down down" />);
    expect(screen.getByText('33 percent uptime over 3 days, 2 down.')).toBeTruthy();
    expect(screen.queryByText(/no data/)).toBeNull();
    rerender(<UptimeStrip days="ok empty" />);
    expect(screen.getByText(/no data/)).toBeTruthy();
  });

  it('supports a short row and zero known days', () => {
    render(<UptimeStrip days={[]} columns={7} />);
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('0 percent uptime over 0 days.')).toBeTruthy();
  });
});
